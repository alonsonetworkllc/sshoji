#[cfg(target_os = "linux")]
pub(super) mod linux;

#[cfg(target_os = "linux")]
pub use linux::{installed, open};
#[cfg(target_os = "macos")]
pub use macos::{installed, open};

#[cfg(target_os = "macos")]
mod macos {
    use std::{path::Path, process::Command};

    use objc2_app_kit::NSWorkspace;
    use objc2_foundation::NSString;

    use crate::domains::terminals::types::ConnectError;
    use crate::domains::workspace::types::{Terminal, WorkspaceError};

    const TERMINALS: [(Terminal, &str); 3] = [
        (Terminal::Warp, "dev.warp.Warp-Stable"),
        (Terminal::Iterm, "com.googlecode.iterm2"),
        (Terminal::Apple, "com.apple.Terminal"),
    ];

    fn present(bundle: &str) -> bool {
        NSWorkspace::sharedWorkspace()
            .URLForApplicationWithBundleIdentifier(&NSString::from_str(bundle))
            .is_some()
    }

    pub fn installed() -> Vec<Terminal> {
        TERMINALS
            .into_iter()
            .filter(|(_, bundle)| present(bundle))
            .map(|(terminal, _)| terminal)
            .collect()
    }

    pub fn open(terminal: Terminal, script: &Path) -> Result<(), ConnectError> {
        let (_, bundle) = TERMINALS
            .into_iter()
            .find(|(entry, bundle)| *entry == terminal && present(bundle))
            .ok_or(ConnectError::TerminalMissing)?;
        let status = Command::new("/usr/bin/open")
            .args(["-b", bundle])
            .arg(script)
            .status();
        match status {
            Ok(status) if status.success() => Ok(()),
            _ => Err(WorkspaceError::Failed.into()),
        }
    }
}

#[cfg(not(any(target_os = "macos", target_os = "linux")))]
pub fn installed() -> Vec<crate::domains::workspace::types::Terminal> {
    Vec::new()
}

#[cfg(not(any(target_os = "macos", target_os = "linux")))]
pub fn open(
    _: crate::domains::workspace::types::Terminal,
    _: &std::path::Path,
) -> Result<(), super::types::ConnectError> {
    Err(super::types::ConnectError::TerminalMissing)
}
