---
description: What users can configure and organize in the SSH desktop workspace.
---

# SSH workspace

The app is called sshoji, always in lowercase. Its icon is a ninja's shadow behind a sliding paper door, and its accent color is ocean blue. It runs on macOS and Linux, and its text names the system it runs on.


## Open and install


The app opens from its icon or by typing `sshoji` in a terminal. The command only opens the window and returns the prompt. If the app is already open, its window comes to the front and no second copy starts.

## Hosts


Users can view and edit existing SSH configurations and create new ones. They can group configurations and give them descriptions, annotations and icons. SQLite stores the information OpenSSH does not support.

Users can edit a whole `Host` block, including `Host *`. The **All directives** dialog shows each setting, explains its effect and lets users enter a value without adding a field first. Applied settings appear in the host view and editor.

When users save, they review the file diff in a dialog over their draft. They can undo a saved change by restoring the backup made before it.

Deleting a host declaration requires review. The Delete key opens that review for every selected host. `Host *` applies to all hosts. An identity file in the inspector opens the key or can be replaced, not edited as free text.

Each literal alias has its own description, icon, annotations and groups. `Host work staging` defines two machines even though they share settings. Wildcards and negations describe rules, not machines.

## Keys


sshoji may inspect the exact key files named by literal `IdentityFile` paths outside `~/.ssh`. That permission does not include neighboring files. Users can select additional files for the current session. They can also save the folders where they keep keys, such as a project's `.devops` folder, so those keys are listed every time. sshoji stores only each folder's path. Forgetting a folder deletes no files.

Users can manage keys in `~/.ssh` and elsewhere on their system, create new keys and import existing ones. Dropping a downloaded SSH key into the app imports it into `~/.ssh` automatically. Users can find which key maps to which configuration.

Only a name is required to generate a key. Users choose the key type and opt in to passphrase protection. They can repair unsafe permissions. Removing an assignment never deletes a key file.

The context menu of a selected host or key acts on the whole selection.

Moving a key to Trash requires confirmation. Only an unassigned key directly in `~/.ssh` is eligible. List the hosts that still use a key before asking users to detach it. External files stay read-only.

## Keys on servers


List the users who can log in. Install a public key for the user you sign in as, and for others when you are root or sudo works without a password. Show the change and ask first. Run only fixed commands, and only after the user starts this action. Never ask for a sudo password.

## Groups


Groups apply to both hosts and keys by default. Users can choose either scope, change the color and icon, and drag items into a group. Removing a membership does not delete the item.

## Connection tests


A user can request one bounded SSH authentication attempt for a configured host and identity. Verify the known host key first. The user can add a new server to `known_hosts`. If a server shows a different key than the saved one, the user can replace the saved key after reviewing both and a warning about interception. Never trust a different key silently. Connect through configured jump servers, and verify each one with its own user and key. If a key has a passphrase, ask for it and keep it only in memory until sshoji quits. Run no remote command, local hooks or forwarding, except the connection a jump server opens to the next server. Do not silently try other keys.

A user can also ping a host without a key. It only checks that the host's port answers.

## Connect


Users can choose the language, shown as flags, and light or dark mode in **Settings**. On the first start, sshoji opens Settings so the user can choose a language, an appearance and a terminal. Connect opens the host in the terminal app the user chose there. Users can mark hosts as favorites and sort the list by name or by last connection.

## Port forwards


Users save the ports they want to forward for each host, under **Identity files**. Saved forwards stay in sshoji, not in the SSH configuration. Each has its own on/off switch, and nothing forwards until the user turns it on. A dot beside the switch shows whether the forward is off, connecting, connected or failed, and its tooltip explains the state.

The port on this computer identifies a forward, because the computer cannot open the same port twice. Two hosts cannot save the same one. Forwards open a port on this computer only, not on the host. Only apps on this computer can use it, unless the user allows other devices to connect to that forward. Always show which port is on this computer and which address is on the server's side.

The target can be any name the server can look up, such as a private Route 53 entry. This computer does not need to know the name.

Users can mark a forward as a favorite with its star. A favorite never turns on by itself.

The **Port forwards** button at the top of Hosts, Keys and Files shows how many forwards are on. It opens a list of the favorites, then any others that are on or failed, then the rest. Users can turn any of them on or off there and go to its host. A row stays in its section until the list closes.

Users can test each forward, whether it is on or off. The test says whether the server can reach the target, and if not, why.

## Files


Users can browse the files on a host over SSH as an expandable tree, with the facts `ls -la` shows. Two panes sit side by side. Each shows a host or this computer, never the same one on both sides. Dragging files or folders from one pane to the other copies them.

Users can also delete and rename items and create folders in either pane.

Warn before a change made in Files touches `~/.ssh` on this computer. Do not block it.
