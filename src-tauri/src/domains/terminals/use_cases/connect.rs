use std::{
    fs::{self, File},
    io::{self, Write},
    path::{Path, PathBuf},
    time::{Duration, SystemTime},
};

use uuid::Uuid;

use crate::domains::{
    hosts::types::HostReport,
    terminals::types::ConnectError,
    workspace::{
        types::{Action, Terminal, Workspace, WorkspaceError},
        use_cases::{organize, settings},
    },
};

const LEFTOVER: Duration = Duration::from_secs(60);

#[cfg(target_os = "macos")]
fn command(alias: &str, _: Option<&str>) -> String {
    format!("exec ssh -- '{alias}'\n")
}

#[cfg(not(target_os = "macos"))]
const CLOSE: [(&str, &str); 10] = [
    ("es", "Presiona Entrar para cerrar esta ventana."),
    ("pt", "Pressione Enter para fechar esta janela."),
    (
        "de",
        "Drücken Sie die Eingabetaste, um dieses Fenster zu schließen.",
    ),
    ("fr", "Appuyez sur Entrée pour fermer cette fenêtre."),
    ("it", "Premi Invio per chiudere questa finestra."),
    ("zh", "按回车键关闭此窗口。"),
    ("ja", "Enterキーを押すと、このウインドウが閉じます。"),
    ("ru", "Нажмите Enter, чтобы закрыть это окно."),
    ("uk", "Натисніть Enter, щоб закрити це вікно."),
    ("hi", "यह विंडो बंद करने के लिए Enter दबाएँ।"),
];

/// Linux terminals close with their command. ssh ends with 255 when it could not connect, so the
/// window stays until the user has read why, in the language of the interface.
#[cfg(not(target_os = "macos"))]
fn command(alias: &str, language: Option<&str>) -> String {
    let language = language.unwrap_or("${LC_ALL:-${LC_MESSAGES:-$LANG}}");
    let translations: String = CLOSE
        .iter()
        .map(|(code, text)| format!("    {code}*) printf '\\n{text} ' ;;\n"))
        .collect();
    format!(
        "ssh -- '{alias}'
[ $? -eq 255 ] || exit 0
case \"{language}\" in
{translations}    *) printf '\\nPress Enter to close this window. ' ;;
esac
read -r _
"
    )
}

/// Hands one SSH session per machine to the user's terminal, and records when each one opened.
/// Nothing opens unless every machine is known.
pub fn execute(
    data: &Path,
    report: &HostReport,
    ids: &[String],
    mut open: impl FnMut(Terminal, &Path) -> Result<(), ConnectError>,
) -> Result<Workspace, ConnectError> {
    let mut view = organize::execute(data, report, Action::Read)?;
    let mut aliases = Vec::with_capacity(ids.len());
    for id in ids {
        let machine = view
            .machines
            .iter()
            .find(|machine| machine.id == *id && machine.attached)
            .ok_or(WorkspaceError::Stale)?;
        if machine.alias.chars().any(char::is_control) {
            return Err(WorkspaceError::Invalid.into());
        }
        aliases.push(machine.alias.clone());
    }
    let preferences = settings::read(data)?;
    let terminal = preferences.terminal.ok_or(ConnectError::NoTerminal)?;
    let language = preferences.language.as_deref();
    for (id, alias) in ids.iter().zip(&aliases) {
        let script =
            write(&data.join("connect"), alias, language).map_err(|_| WorkspaceError::Failed)?;
        if let Err(error) = open(terminal, &script) {
            let _ = fs::remove_file(&script);
            return Err(error);
        }
        let at = SystemTime::now()
            .duration_since(SystemTime::UNIX_EPOCH)
            .map_err(|_| WorkspaceError::Failed)?
            .as_secs() as i64;
        let id = id.clone();
        view = organize::execute(data, report, Action::RecordConnection { id, at })?;
    }
    Ok(view)
}

pub(in crate::domains::terminals) fn write(
    folder: &Path,
    alias: &str,
    language: Option<&str>,
) -> io::Result<PathBuf> {
    prepare(folder)?;
    let path = folder.join(format!("{}.command", Uuid::new_v4()));
    let mut options = File::options();
    options.write(true).create_new(true);
    #[cfg(unix)]
    std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o700);
    let command = command(&alias.replace('\'', r"'\''"), language);
    let written = options
        .open(&path)?
        .write_all(format!("#!/bin/sh\nrm -f -- \"$0\"\n{command}").as_bytes());
    if written.is_err() {
        let _ = fs::remove_file(&path);
    }
    written.map(|()| path)
}

/// Keeps the folder private and removes scripts that no terminal ran.
fn prepare(folder: &Path) -> io::Result<()> {
    fs::create_dir_all(folder)?;
    #[cfg(unix)]
    fs::set_permissions(folder, std::os::unix::fs::PermissionsExt::from_mode(0o700))?;
    for entry in fs::read_dir(folder)?.flatten() {
        let path = entry.path();
        let old = entry
            .metadata()
            .and_then(|details| details.modified())
            .is_ok_and(|time| time.elapsed().is_ok_and(|age| age > LEFTOVER));
        if old
            && path
                .extension()
                .is_some_and(|extension| extension == "command")
        {
            let _ = fs::remove_file(path);
        }
    }
    Ok(())
}
