---
description: What users can configure and organize in the SSH desktop workspace.
---

# SSH workspace


## Hosts


Users can view and edit existing SSH configurations and create new ones. They can group configurations and give them descriptions, annotations and icons. SQLite stores the information OpenSSH does not support.

Users can edit a whole `Host` block, including `Host *`. The **All directives** dialog shows each setting, explains its effect and lets users enter a value without adding a field first. Applied settings appear in the host view and editor.

When users save, they review the file diff in a dialog over their draft.

Each literal alias has its own description, icon, annotations and groups. `Host work staging` defines two machines even though they share settings. Wildcards and negations describe rules, not machines.

## Keys


SSHUI may inspect the exact key files named by literal `IdentityFile` paths outside `~/.ssh`. That permission does not include neighboring files. Users can select additional files or folders for the current session.

Users can manage keys in `~/.ssh` and elsewhere on their system, create new keys and import existing ones. Dropping a downloaded SSH key into the app imports it into `~/.ssh` automatically. Users can find which key maps to which configuration.
