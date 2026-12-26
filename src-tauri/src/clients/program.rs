use std::{
    env,
    ffi::{OsStr, OsString},
    path::{Path, PathBuf},
    process::Command,
};

/// What an AppImage sets to a fixed value instead of a path. The user's own value is already lost.
const FIXED: [&str; 3] = ["ARGV0", "GDK_BACKEND", "GTK_THEME"];

/// Starts a program that is not part of sshoji, with the environment and folder it has outside the app.
pub fn command(program: impl AsRef<OsStr>) -> Command {
    let mut command = Command::new(program);
    let changes = changes();
    if !changes.is_empty() {
        command.current_dir(folder(env::var_os("OWD")));
    }
    for (name, value) in changes {
        match value {
            Some(value) => command.env(name, value),
            None => command.env_remove(name),
        };
    }
    command
}

/// The folder the user started the AppImage from. AppRun itself moves into the bundle.
fn folder(started_in: Option<OsString>) -> PathBuf {
    started_in
        .map(PathBuf::from)
        .filter(|folder| folder.is_dir())
        .unwrap_or_else(|| "/".into())
}

/// The variables to replace, or to remove when there is no value.
///
/// An AppImage points programs and libraries at its own files, which other programs cannot use.
pub fn changes() -> Vec<(OsString, Option<OsString>)> {
    match env::var_os("APPDIR") {
        Some(bundle) if cfg!(target_os = "linux") => outside(Path::new(&bundle), env::vars_os()),
        _ => Vec::new(),
    }
}

fn outside(
    bundle: &Path,
    variables: impl Iterator<Item = (OsString, OsString)>,
) -> Vec<(OsString, Option<OsString>)> {
    if !bundle.is_absolute() {
        return Vec::new();
    }
    variables
        .filter_map(|(name, value)| {
            if FIXED.iter().any(|fixed| name == *fixed) {
                return Some((name, None));
            }
            if !env::split_paths(&value).any(|entry| entry.starts_with(bundle)) {
                return None;
            }
            // AppRun leaves an empty entry where a variable had no value before.
            let kept = env::join_paths(
                env::split_paths(&value)
                    .filter(|entry| !entry.as_os_str().is_empty() && !entry.starts_with(bundle)),
            )
            .ok()
            .filter(|kept| !kept.is_empty());
            Some((name, kept))
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn cleaned(bundle: &str, variables: &[(&str, &str)]) -> Vec<(String, Option<String>)> {
        outside(
            Path::new(bundle),
            variables
                .iter()
                .map(|(name, value)| (name.into(), value.into())),
        )
        .into_iter()
        .map(|(name, value)| {
            let text = |text: OsString| text.into_string().unwrap();
            (text(name), value.map(text))
        })
        .collect()
    }

    #[test]
    fn removes_only_what_points_into_the_bundle() {
        let bundle = "/tmp/.mount_sshoji";
        let variables = [
            ("APPDIR", "/tmp/.mount_sshoji"),
            (
                "PATH",
                "/tmp/.mount_sshoji/usr/bin/:/usr/local/bin:/usr/bin",
            ),
            ("LD_LIBRARY_PATH", "/tmp/.mount_sshoji/usr/lib/:"),
            ("PYTHONHOME", "/tmp/.mount_sshoji/usr/"),
            (
                "XDG_DATA_DIRS",
                "/tmp/.mount_sshoji/usr/share:/usr/share::/opt/share",
            ),
            ("ARGV0", "./sshoji.AppImage"),
            ("GDK_BACKEND", "x11"),
            ("GTK_THEME", "Adwaita:dark"),
            ("HOME", "/home/user"),
            ("MANPATH", "/usr/man:"),
            ("NEIGHBOR", "/tmp/.mount_sshoji2/lib"),
            ("URL", "https://example.test/tmp/.mount_sshoji"),
        ];
        let wanted = [
            ("APPDIR", None),
            ("PATH", Some("/usr/local/bin:/usr/bin")),
            ("LD_LIBRARY_PATH", None),
            ("PYTHONHOME", None),
            ("XDG_DATA_DIRS", Some("/usr/share:/opt/share")),
            ("ARGV0", None),
            ("GDK_BACKEND", None),
            ("GTK_THEME", None),
        ]
        .map(|(name, value)| (name.to_owned(), value.map(str::to_owned)));
        // "https" and "//example.test/…" are the entries of the URL; neither is in the bundle.
        assert_eq!(cleaned(bundle, &variables), wanted);
    }

    #[test]
    fn a_missing_start_folder_does_not_stop_the_program() {
        let home = tempfile::tempdir().unwrap();
        let gone = home.path().join("gone");
        assert_eq!(folder(Some(home.path().into())), home.path());
        assert_eq!(folder(Some(gone.into())), Path::new("/"));
        assert_eq!(folder(None), Path::new("/"));
    }

    #[test]
    fn an_empty_bundle_path_changes_nothing() {
        assert_eq!(cleaned("", &[("PATH", "/usr/bin"), ("ARGV0", "x")]), []);
    }
}
