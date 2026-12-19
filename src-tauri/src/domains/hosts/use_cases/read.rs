use std::path::Path;

use super::super::repositories::config::{Config, Failure, FileId};
use super::super::types::{Code, Diagnostic, HostBlock, HostReport, Kind, Setting, Status};

mod syntax;
use syntax::Directive;

const MAIN: &str = "~/.ssh/config";

/// Inspect the user's config without evaluating commands or resolving inheritance.
pub fn execute(home: &Path) -> HostReport {
    let mut report = HostReport {
        status: Status::Empty,
        blocks: Vec::new(),
        diagnostics: Vec::new(),
    };
    if let Err(failure) = read(home, &mut report) {
        match failure {
            Failure::Missing => report.status = Status::Missing,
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
    report
}

fn read(home: &Path, report: &mut HostReport) -> Result<(), Failure> {
    let mut config = Config::open(home)?;
    let (id, text) = config.read(Path::new("config"), &[])?;
    Reader {
        report,
        config,
        stack: vec![id],
        files_left: 255,
        output_left: 4 * 1024 * 1024,
    }
    .source(MAIN, &text, None, &[]);
    Ok(())
}

struct Reader<'a> {
    report: &'a mut HostReport,
    config: Config,
    stack: Vec<FileId>,
    files_left: usize,
    output_left: usize,
}

impl Reader<'_> {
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
            let cost =
                128 + file.len() + raw.len() + inherited.iter().map(String::len).sum::<usize>();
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
                        kind,
                        file: file.into(),
                        line,
                        aliases,
                        conditions,
                        settings: Vec::new(),
                    });
                }
                Directive::Setting(name, value) if !orphaned => {
                    let blocks = &mut self.report.blocks;
                    let index = *active.get_or_insert_with(|| {
                        blocks.push(HostBlock {
                            kind: Kind::Global,
                            file: file.into(),
                            line,
                            aliases: Vec::new(),
                            conditions: Vec::new(),
                            settings: Vec::new(),
                        });
                        blocks.len() - 1
                    });
                    blocks[index].settings.push(Setting {
                        name,
                        value,
                        file: file.into(),
                        line,
                    });
                }
                Directive::Include(patterns) => {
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
                    let label = format!("~/.ssh/{}", path.display());
                    #[cfg(windows)]
                    let label = label.replace('\\', "/");
                    self.stack.push(id);
                    self.source(&label, &text, active, scope);
                    self.stack.pop();
                }
                Err(Failure::Missing) => self.diagnostic(file, line, Code::Unreadable),
                Err(Failure::Problem(code)) => self.diagnostic(file, line, code),
            }
        }
        Ok(())
    }
}
