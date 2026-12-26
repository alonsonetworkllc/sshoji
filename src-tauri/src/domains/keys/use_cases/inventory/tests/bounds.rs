use super::*;

#[test]
fn stops_at_depth_limit_and_keeps_explicit_files() {
    let (_dir, home, report) = fixture("IdentityFile ~/missing\nHost db\n");
    let deep = home.join(".ssh").join("child/".repeat(18));
    fs::create_dir_all(&deep).unwrap();
    fs::write(deep.join("outside"), PUBLIC).unwrap();
    let selected = home.join("article");
    fs::write(&selected, "not a key").unwrap();
    let inventory = execute(&home, &report, &[selected], &[]);
    assert!(inventory.partial);
    assert_eq!(inventory.keys.len(), 2);
    assert!(inventory.keys.iter().any(|k| k.status == Status::Invalid));
    assert!(inventory.keys.iter().any(|k| {
        k.status == Status::Missing
            && k.links
                .iter()
                .any(|l| l.alias == "db" && l.origin == Origin::Inherited)
    }));
}

#[test]
fn marks_expensive_pattern_sets_partial() {
    let aliases = "h ".repeat(1800);
    let (_dir, home, report) = fixture(&format!("Host {aliases}\n"));
    fs::write(home.join(".ssh/id_ed25519"), PUBLIC).unwrap();
    assert!(report.diagnostics.is_empty());
    assert!(execute(&home, &report, &[], &[]).partial);
}
