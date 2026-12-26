use std::collections::HashMap;
use std::path::Path;

use sha2::{Digest, Sha256};

use super::super::repositories::config::write;
use super::super::repositories::config::{BYTE_LIMIT, Config, Failure, FileId};
use super::super::types::{
    Code, DeclaredOption, Diagnostic, EditError, EditReason, HostBlock, HostReport, Kind, Setting,
    Source, Status,
};
use super::patch;

pub(super) mod syntax;
use syntax::Directive;

pub(super) const MAIN: &str = "~/.ssh/config";
const OUTPUT_LIMIT: usize = 4 * 1024 * 1024;

/// Inspect the user's config without evaluating commands or resolving inheritance.
pub fn execute(home: &Path) -> HostReport {
    let mut report = HostReport::default();
    if let Err(failure) = read(home, &mut report, None) {
        match failure {
            Failure::Missing => {
                report.status = Status::Missing;
                report.sources.push(Source {
                    path: "config".into(),
                    id: None,
                    text: String::new(),
                });
            }
            Failure::Problem(code) => {
                report.status = if code == Code::Malformed {
                    Status::Malformed
                } else {
                    Status::Unreadable
                };
                report.diagnostics.push(Diagnostic {
                    code,
                    file: MAIN.into(),
                    line: 1,
                });
            }
        }
    }
    annotate(home, &mut report);
    report
}

struct Replacement<'a> {
    source: &'a Source,
    text: &'a str,
}

/// Read the config as if one source held different text, without writing it.
pub(super) fn with_replacement(
    home: &Path,
    mut report: HostReport,
    index: usize,
    text: String,
) -> Result<HostReport, EditError> {
    let mut drafted = HostReport {
        create_reason: report.create_reason,
        trusted_sources: report.trusted_sources,
        ..HostReport::default()
    };
    let replacement = Replacement {
        source: &report.sources[index],
        text: &text,
    };
    read(home, &mut drafted, Some(replacement)).map_err(|_| EditError::Stale)?;
    // Trust carries over only if every other file is unchanged since the first read.
    report.sources[index].text = text;
    if drafted.sources != report.sources {
        return Err(EditError::Stale);
    }
    drafted.revision = report.revision;
    Ok(drafted)
}

/// Whether sshoji could still read the whole config with one source holding different text.
pub(super) fn complete(home: &Path, source: &Source, text: &str) -> bool {
    let mut drafted = HostReport::default();
    match read(home, &mut drafted, Some(Replacement { source, text })) {
        Ok(()) => {
            let size: usize = drafted.sources.iter().map(|source| source.text.len()).sum();
            drafted.diagnostics.is_empty() && size <= BYTE_LIMIT
        }
        Err(failure) => matches!(failure, Failure::Missing),
    }
}

fn annotate(home: &Path, report: &mut HostReport) {
    let mut digest = Sha256::new();
    let mut protection = HashMap::new();
    let mut seen = HashMap::new();
    for source in &report.sources {
        let label = source.label();
        digest.update(label.len().to_le_bytes());
        digest.update(label.as_bytes());
        digest.update([u8::from(source.id.is_some())]);
        if let Some((device, inode)) = source.id {
            digest.update(device.to_le_bytes());
            digest.update(inode.to_le_bytes());
            digest.update(source.text.len().to_le_bytes());
            digest.update(source.text.as_bytes());
        }
        let reason = if !cfg!(any(target_os = "macos", target_os = "linux")) {
            Some(EditReason::Platform)
        } else if !report.diagnostics.is_empty() {
            Some(EditReason::Incomplete)
        } else {
            match write::check(home, source) {
                Ok(()) => None,
                Err(EditError::Stale) => {
                    report.diagnostics.push(Diagnostic {
                        code: Code::Unreadable,
                        file: label.clone(),
                        line: 1,
                    });
                    Some(EditReason::Incomplete)
                }
                Err(_) => Some(EditReason::Unsafe),
            }
        };
        digest.update([u8::from(reason.is_some())]);
        // Editing one file included twice would also change a different row or scope.
        if let Some(id) = source.id
            && let Some(previous) = seen.insert(id, label.clone())
        {
            protection.insert(previous, Some(EditReason::Ambiguous));
            protection.insert(label, Some(EditReason::Ambiguous));
        } else {
            protection.insert(label, reason);
        }
    }
    report.revision = format!("{:x}", digest.finalize());
    if !report.diagnostics.is_empty() {
        protection
            .values_mut()
            .for_each(|reason| *reason = Some(EditReason::Incomplete));
    }
    // Read-only reasons such as global scope can mask unsafe file permissions.
    report.trusted_sources = !protection.is_empty() && protection.values().all(Option::is_none);
    report.create_reason = protection
        .get(MAIN)
        .copied()
        .unwrap_or(Some(EditReason::Incomplete));

    for block in &mut report.blocks {
        block.read_only = patch::reason(block)
            .or(block.read_only)
            .or_else(|| protection[&block.file]);
    }
}

fn read(
    home: &Path,
    report: &mut HostReport,
    replacement: Option<Replacement>,
) -> Result<(), Failure> {
    let mut config = Config::open(home)?;
    let path = Path::new("config");
    let (id, text) = match config.read(path, &[]) {
        Ok((id, text)) => (Some(id), text),
        // A first host can be drafted before the config file exists.
        Err(Failure::Missing) if replacement.as_ref().is_some_and(|r| r.source.id.is_none()) => {
            (None, String::new())
        }
        Err(failure) => return Err(failure),
    };
    let mut reader = Reader {
        report,
        config,
        replacement,
        stack: id.into_iter().collect(),
        files_left: 255,
        output_left: OUTPUT_LIMIT,
    };
    let text = reader.replace(path, id, text);
    reader.source(MAIN, &text, None, &[]);
    report.output_used = OUTPUT_LIMIT - reader.output_left;
    report.sources.push(Source {
        path: path.into(),
        id,
        text,
    });
    Ok(())
}

fn line_cost(file: &str, raw: &str) -> usize {
    128 + file.len() + raw.len()
}

// Only unconditional declarations change; include and inherited-scope costs stay fixed.
pub(super) fn fits(report: &HostReport, file: &str, before: &str, after: &str) -> bool {
    let cost = |text: &str| {
        text.lines()
            .map(str::trim)
            .filter(|line| !line.is_empty() && !line.starts_with('#'))
            .map(|raw| line_cost(file, raw))
            .sum::<usize>()
    };
    report.output_used + cost(after) <= OUTPUT_LIMIT + cost(before)
}

struct Reader<'a> {
    report: &'a mut HostReport,
    config: Config,
    replacement: Option<Replacement<'a>>,
    stack: Vec<FileId>,
    files_left: usize,
    output_left: usize,
}

impl Reader<'_> {
    fn replace(&self, path: &Path, id: Option<FileId>, text: String) -> String {
        match &self.replacement {
            Some(Replacement { source, text: new })
                if source.path == path && source.id == id && source.text == text =>
            {
                (*new).to_owned()
            }
            _ => text,
        }
    }
    fn diagnostic(&mut self, file: &str, line: usize, code: Code) {
        if code == Code::Malformed {
            self.report.status = Status::Malformed;
        }
        self.report.diagnostics.push(Diagnostic {
            code,
            file: file.into(),
            line,
        });
    }

    fn source(&mut self, file: &str, text: &str, parent: Option<usize>, inherited: &[String]) {
        let mut active = parent;
        let mut scope = inherited.to_vec();
        let mut orphaned = false;
        for (offset, raw) in text.lines().enumerate() {
            let line = offset + 1;
            let raw = raw.trim();
            if raw.is_empty() || raw.starts_with('#') {
                continue;
            }
            if self.report.status == Status::Empty {
                self.report.status = Status::Ready;
            }
            // Nested includes can copy a long source path or condition onto many short lines.
            let cost = line_cost(file, raw) + inherited.iter().map(String::len).sum::<usize>();
            if self.output_left < cost {
                self.diagnostic(file, line, Code::Limit);
                return;
            }
            self.output_left -= cost;
            let end = raw.find([' ', '\t', '=']).unwrap_or(raw.len());
            let keyword = raw[..end].to_ascii_lowercase();
            let directive = match syntax::parse(&keyword, &raw[end..]) {
                Ok(directive) => directive,
                Err(code) => {
                    if matches!(keyword.as_str(), "host" | "match") {
                        orphaned = true;
                    }
                    self.diagnostic(file, line, code);
                    continue;
                }
            };
            match directive {
                Directive::Block(kind, values) => {
                    orphaned = false;
                    scope.truncate(inherited.len());
                    let mut conditions = inherited.to_vec();
                    let aliases = if kind == Kind::Host {
                        scope.push(format!("Host {}", values.join(" ")));
                        values
                    } else {
                        scope.push(format!("Match {}", values.join(" ")));
                        conditions.extend(values);
                        Vec::new()
                    };
                    active = Some(self.report.blocks.len());
                    self.report.blocks.push(HostBlock {
                        read_only: None,
                        kind,
                        file: file.into(),
                        line,
                        aliases,
                        conditions,
                        settings: Vec::new(),
                        directives: Vec::new(),
                    });
                }
                Directive::Setting(..) | Directive::Other(_) if !orphaned => {
                    let blocks = &mut self.report.blocks;
                    let index = *active.get_or_insert_with(|| {
                        blocks.push(HostBlock {
                            read_only: Some(EditReason::Conditional),
                            kind: Kind::Global,
                            file: file.into(),
                            line,
                            aliases: Vec::new(),
                            conditions: Vec::new(),
                            settings: Vec::new(),
                            directives: Vec::new(),
                        });
                        blocks.len() - 1
                    });
                    if let Directive::Setting(name, value) = directive {
                        blocks[index].settings.push(Setting {
                            name,
                            value,
                            file: file.into(),
                            line,
                        });
                    } else if let Directive::Other(values) = directive {
                        blocks[index].directives.push(DeclaredOption {
                            name: raw[..end].into(),
                            value: super::block::options::summary(&keyword, values.clone()),
                            arguments: values,
                            file: file.into(),
                            line,
                        });
                    }
                }
                Directive::Include(patterns) => {
                    if let Some(index) = active {
                        self.report.blocks[index].read_only = Some(EditReason::Ambiguous);
                    }
                    for pattern in patterns {
                        let cost = 128 + file.len();
                        if self.stack.len() >= 16 || self.files_left == 0 || self.output_left < cost
                        {
                            self.diagnostic(file, line, Code::Limit);
                            break;
                        }
                        self.output_left -= cost;
                        match self.config.relative(&pattern) {
                            Err(code) => self.diagnostic(file, line, code),
                            Ok(_) if orphaned => (),
                            Ok(path) => {
                                if let Err(code) = self.include(path, active, &scope, file, line) {
                                    self.diagnostic(file, line, code);
                                }
                            }
                        }
                    }
                }
                _ => (),
            }
        }
    }

    fn include(
        &mut self,
        pattern: &Path,
        active: Option<usize>,
        scope: &[String],
        file: &str,
        line: usize,
    ) -> Result<(), Code> {
        let expansion = self.config.expand(pattern)?;
        if expansion.unreadable {
            self.diagnostic(file, line, Code::Unreadable);
        }
        let glob = pattern
            .as_os_str()
            .as_encoded_bytes()
            .iter()
            .any(|b| matches!(b, b'*' | b'?' | b'['));
        for path in expansion.paths {
            if self.files_left == 0 {
                return Err(Code::Limit);
            }
            let result = self.config.read(&path, &self.stack);
            if glob && matches!(result, Err(Failure::Missing)) {
                continue;
            }
            self.files_left -= 1;
            match result {
                Ok((id, text)) => {
                    let text = self.replace(&path, Some(id), text);
                    let source = Source {
                        path,
                        id: Some(id),
                        text,
                    };
                    self.stack.push(id);
                    self.source(&source.label(), &source.text, active, scope);
                    self.stack.pop();
                    self.report.sources.push(source);
                }
                Err(Failure::Missing) => self.diagnostic(file, line, Code::Unreadable),
                Err(Failure::Problem(code)) => self.diagnostic(file, line, code),
            }
        }
        Ok(())
    }
}
