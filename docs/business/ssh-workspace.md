---
description: What users can configure and organize in the SSH desktop workspace.
---

# SSH workspace


## Hosts


Users can view and edit existing SSH configurations and create new ones. They can group configurations and give them descriptions, annotations and icons. SQLite stores the information OpenSSH does not support.

Users can edit a whole `Host` block, including `Host *`. The form shows common settings and opens the full list of SSH directives in a modal.

## Keys


Users can manage keys in `~/.ssh` and elsewhere on their system, create new keys and import existing ones. Dropping a downloaded SSH key into the app imports it into `~/.ssh` automatically. Users can find which key maps to which configuration.
