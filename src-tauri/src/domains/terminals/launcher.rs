#[cfg(target_os = "macos")]
pub use macos::{installed, open};

#[cfg(target_os = "macos")]
mod macos {
    use std::{path::Path, process::Command};

    use objc2_app_kit::NSWorkspace;
    use objc2_foundation::NSString;

    use crate::domains::terminals::types::ConnectError;
    use crate::domains::workspace::types::{Terminal, WorkspaceError};

    fn bundle(terminal: Terminal) -> &'static str {
        match terminal {
            Terminal::Warp => "dev.warp.Warp-Stable",
            Terminal::Iterm => "com.googlecode.iterm2",
            Terminal::Apple => "com.apple.Terminal",
        }
    }

    fn present(terminal: Terminal) -> bool {
        NSWorkspace::sharedWorkspace()
            .URLForApplicationWithBundleIdentifier(&NSString::from_str(bundle(terminal)))
            .is_some()
    }

    pub fn installed() -> Vec<Terminal> {
        [Terminal::Warp, Terminal::Iterm, Terminal::Apple]
            .into_iter()
            .filter(|terminal| present(*terminal))
            .collect()
    }

    pub fn open(terminal: Terminal, script: &Path) -> Result<(), ConnectError> {
        if !present(terminal) {
            return Err(ConnectError::TerminalMissing);
        }
        let status = Command::new("/usr/bin/open")
            .args(["-b", bundle(terminal)])
            .arg(script)
            .status();
        match status {
            Ok(status) if status.success() => Ok(()),
            _ => Err(WorkspaceError::Failed.into()),
        }
    }
}

#[cfg(not(target_os = "macos"))]
pub fn installed() -> Vec<crate::domains::workspace::types::Terminal> {
    Vec::new()
}

#[cfg(not(target_os = "macos"))]
pub fn open(
    _: crate::domains::workspace::types::Terminal,
    _: &std::path::Path,
) -> Result<(), super::types::ConnectError> {
    Err(super::types::ConnectError::TerminalMissing)
}
