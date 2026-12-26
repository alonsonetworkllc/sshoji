use super::*;
use std::fs;

#[test]
fn applies_inherited_settings_in_source_order() {
    let home = tempfile::tempdir().unwrap();
    fs::create_dir(home.path().join(".ssh")).unwrap();
    fs::write(
        home.path().join(".ssh/config"),
        "Host WORK
 HostName other.invalid
 IdentityFile ~/.ssh/other
Host work
 HostName 127.0.0.1
 User alice
Host * !other
 User ignored
 IdentityFile ~/.ssh/shared
 ServerAliveInterval 300
 ServerAliveCountMax 2
",
    )
    .unwrap();
    let report = read::execute(home.path());
    let selected = plan(home.path(), &report, &report.revision, 1, None).unwrap();
    assert_eq!(selected.target.host, "127.0.0.1");
    assert_eq!(selected.target.user, "alice");
    assert_eq!(selected.target.key, home.path().join(".ssh/shared"));
}
