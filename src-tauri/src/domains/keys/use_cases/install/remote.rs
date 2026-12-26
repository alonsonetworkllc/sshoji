use std::io::{Read, Write};

use super::{Access, Account, Failure, accounts};

/// Room for tens of thousands of users.
const MAX_OUTPUT: u64 = 4 * 1024 * 1024;

const ACCOUNTS: &str = r#"
echo sshoji-accounts;
id -un;
printf "%s\n" "$HOME" "$SHELL";
if [ "$(id -u)" = 0 ]; then echo root;
elif sudo -n /bin/sh -c : </dev/null >/dev/null 2>&1; then echo sudo;
else echo own; fi;
getent passwd 2>/dev/null || cat /etc/passwd
"#;

/// Runs as the user who gets the key, so it can never write where that user could not.
/// Arguments: mode, home. The key comes on stdin and the result is the exit status.
const INSTALL: &str = r##"
umask 077;
set -f;
PATH=$PATH:/usr/sbin:/sbin;
mode=$1;
me=$(id -u);
file=authorized_keys;
read -r type data comment || exit 1;
safe() {
  set -- "$2" $(ls -ldn "$1");
  case $2 in ?????w*|????????w*) return 1;; esac;
  [ "$4" = "$me" ] || [ "$4" = "$1" ];
};
cd -P -- "$2" 2>/dev/null || exit 42;
safe . 0 || exit 43;
if [ -L .ssh ]; then exit 44; fi;
if [ -e .ssh ]; then
  [ -d .ssh ] && safe .ssh "$me" || exit 43;
  [ -w .ssh ] || exit 45;
else
  [ -w . ] || exit 45;
  if [ "$mode" = check ]; then exit 40; fi;
  mkdir -m 700 .ssh || exit 45;
fi;
cd .ssh || exit 45;
if [ -L "$file" ]; then exit 44; fi;
if [ -e "$file" ]; then
  [ -f "$file" ] && [ -r "$file" ] && safe "$file" "$me" || exit 43;
  set -- $(ls -ldn "$file");
  [ "$2" = 1 ] || exit 44;
  while read -r entry || [ -n "$entry" ]; do
    set -- $entry;
    case $1 in "#"*) continue;; esac;
    case " $* " in *" $type $data "*) exit 41;; esac;
  done < "$file";
fi;
if [ "$mode" = check ]; then exit 40; fi;
new=$(mktemp "$file.XXXXXX") || exit 45;
trap "rm -f $new" EXIT;
trap "exit 45" HUP INT TERM;
if [ -e "$file" ]; then cp -p "$file" "$new" || exit 45; fi;
locked=;
[ -w "$new" ] || { locked=1; chmod u+w "$new" || exit 45; };
if [ -n "$(tail -c 1 "$new")" ]; then echo >> "$new" || exit 45; fi;
printf "%s\n" "$type $data${comment:+ $comment}" >> "$new" || exit 45;
if [ -n "$locked" ]; then chmod u-w "$new" || exit 45; fi;
mv -f "$new" "$file" || exit 45;
if command -v restorecon >/dev/null 2>&1; then restorecon . "$file" >/dev/null 2>&1; fi;
exit 40
"##;

/// Lets root become another user. Arguments: the script above, mode, user, home.
const SWITCH: &str = r#"
cd /;
PATH=$PATH:/usr/sbin:/sbin;
if command -v runuser >/dev/null 2>&1; then
  exec runuser -u "$3" -- /bin/sh -c "$1" sshoji "$2" "$4";
fi;
if command -v sudo >/dev/null 2>&1; then
  exec sudo -n -u "$3" -- /bin/sh -c "$1" sshoji "$2" "$4";
fi;
exec su -s /bin/sh "$3" -c "$1" sshoji "$2" "$4"
"#;

#[derive(Clone, Copy, Debug)]
pub(super) enum Mode {
    Check,
    Install,
}

pub(super) fn accounts(session: &ssh2::Session) -> Result<(Access, Vec<Account>), Failure> {
    let (_, output) = exec(session, &script(ACCOUNTS, &[]), b"")?;
    accounts::parse(&output).ok_or(Failure::Commands)
}

pub(super) fn quote(value: &str) -> String {
    format!("'{}'", value.replace('\'', r"'\''"))
}

/// One line, because csh cannot quote a line break.
fn one_line(script: &str) -> String {
    script.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn script(source: &str, arguments: &[&str]) -> String {
    let mut command = format!("/bin/sh -c {} sshoji", quote(&one_line(source)));
    for argument in arguments {
        command.push(' ');
        command.push_str(&quote(argument));
    }
    command
}

pub(super) fn command(access: Access, account: &Account, mode: Mode) -> String {
    let mode = match mode {
        Mode::Check => "check",
        Mode::Install => "install",
    };
    if account.current {
        return script(INSTALL, &[mode, &account.home]);
    }
    let sudo = if access == Access::Sudo {
        "sudo -n "
    } else {
        ""
    };
    let install = one_line(INSTALL);
    let switched = script(SWITCH, &[&install, mode, &account.name, &account.home]);
    format!("{sudo}{switched}")
}

pub(super) fn run(session: &ssh2::Session, command: &str, key: &str) -> Result<(), Failure> {
    let (status, _) = exec(session, command, format!("{key}\n").as_bytes())?;
    result(status)
}

/// ssh2 reports 0 when the server sent no status, so success needs a status of its own.
pub(super) fn result(status: i32) -> Result<(), Failure> {
    match status {
        40 => Ok(()),
        41 => Err(Failure::Already),
        42 => Err(Failure::NoHome),
        43 => Err(Failure::Unsafe),
        44 => Err(Failure::Linked),
        45 => Err(Failure::Unwritable),
        _ => Err(Failure::Failed),
    }
}

fn exec(session: &ssh2::Session, command: &str, input: &[u8]) -> Result<(i32, Vec<u8>), Failure> {
    let mut channel = session.channel_session().map_err(|_| Failure::Lost)?;
    channel.exec(command).map_err(|_| Failure::Commands)?;
    // A command that stopped early closes its input. Its exit status says why.
    let _ = channel.write_all(input);
    let _ = channel.send_eof();
    let mut output = Vec::new();
    let read = (&mut channel).take(MAX_OUTPUT + 1).read_to_end(&mut output);
    read.map_err(|_| Failure::Lost)?;
    if output.len() as u64 > MAX_OUTPUT {
        return Err(Failure::Commands);
    }
    channel.wait_close().map_err(|_| Failure::Lost)?;
    let status = channel.exit_status().map_err(|_| Failure::Lost)?;
    Ok((status, output))
}
