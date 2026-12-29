use rusqlite::types::{FromSql, FromSqlError, FromSqlResult, ToSql, ToSqlOutput, ValueRef};
use rusqlite::{OptionalExtension, Transaction, params};

use super::super::types::{HostSort, Preferences, Terminal, Theme, WorkspaceError};

impl ToSql for Terminal {
    fn to_sql(&self) -> rusqlite::Result<ToSqlOutput<'_>> {
        Ok(match self {
            Self::Warp => "warp",
            Self::Iterm => "iterm",
            Self::Apple => "terminal",
            Self::System => "system",
            Self::GnomeTerminal => "gnomeTerminal",
            Self::GnomeConsole => "gnomeConsole",
            Self::Ptyxis => "ptyxis",
            Self::Konsole => "konsole",
            Self::Ghostty => "ghostty",
            Self::Kitty => "kitty",
            Self::Alacritty => "alacritty",
            Self::Wezterm => "wezterm",
            Self::Xterm => "xterm",
        }
        .into())
    }
}

impl FromSql for Terminal {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        match value.as_str()? {
            "warp" => Ok(Self::Warp),
            "iterm" => Ok(Self::Iterm),
            "terminal" => Ok(Self::Apple),
            "system" => Ok(Self::System),
            "gnomeTerminal" => Ok(Self::GnomeTerminal),
            "gnomeConsole" => Ok(Self::GnomeConsole),
            "ptyxis" => Ok(Self::Ptyxis),
            "konsole" => Ok(Self::Konsole),
            "ghostty" => Ok(Self::Ghostty),
            "kitty" => Ok(Self::Kitty),
            "alacritty" => Ok(Self::Alacritty),
            "wezterm" => Ok(Self::Wezterm),
            "xterm" => Ok(Self::Xterm),
            _ => Err(FromSqlError::InvalidType),
        }
    }
}

impl ToSql for HostSort {
    fn to_sql(&self) -> rusqlite::Result<ToSqlOutput<'_>> {
        Ok(match self {
            Self::Config => "config",
            Self::Name => "name",
            Self::LastConnected => "lastConnected",
        }
        .into())
    }
}

impl FromSql for HostSort {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        match value.as_str()? {
            "config" => Ok(Self::Config),
            "name" => Ok(Self::Name),
            "lastConnected" => Ok(Self::LastConnected),
            _ => Err(FromSqlError::InvalidType),
        }
    }
}

impl ToSql for Theme {
    fn to_sql(&self) -> rusqlite::Result<ToSqlOutput<'_>> {
        Ok(match self {
            Self::System => "system",
            Self::Light => "light",
            Self::Dark => "dark",
        }
        .into())
    }
}

impl FromSql for Theme {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        match value.as_str()? {
            "system" => Ok(Self::System),
            "light" => Ok(Self::Light),
            "dark" => Ok(Self::Dark),
            _ => Err(FromSqlError::InvalidType),
        }
    }
}

pub fn saved(tx: &Transaction<'_>) -> Result<bool, WorkspaceError> {
    Ok(
        tx.query_row("SELECT EXISTS(SELECT 1 FROM settings)", [], |row| {
            row.get(0)
        })?,
    )
}

pub fn read(tx: &Transaction<'_>) -> Result<Preferences, WorkspaceError> {
    Ok(tx
        .query_row(
            "SELECT terminal, host_sort, sort_reversed, theme, language FROM settings WHERE id = 1",
            [],
            |row| {
                Ok(Preferences {
                    terminal: row.get(0)?,
                    host_sort: row.get(1)?,
                    sort_reversed: row.get(2)?,
                    theme: row.get(3)?,
                    language: row.get(4)?,
                })
            },
        )
        .optional()?
        .unwrap_or_default())
}

pub fn save(preferences: &Preferences, tx: &Transaction<'_>) -> Result<(), WorkspaceError> {
    tx.execute(
        "INSERT OR REPLACE INTO settings(id, terminal, host_sort, sort_reversed, theme, language)
         VALUES (1, ?, ?, ?, ?, ?)",
        params![
            preferences.terminal,
            preferences.host_sort,
            preferences.sort_reversed,
            preferences.theme,
            preferences.language
        ],
    )?;
    Ok(())
}
