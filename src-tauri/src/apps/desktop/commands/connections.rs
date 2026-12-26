use crate::domains::connections::{
    self, Outcome, PingOutcome, Refusal, TrustError, UnlockError,
    use_cases::{
        replace_server_key,
        trust_server::{self, Offers},
        unlock_key::{self, Passphrases},
    },
};
use crate::domains::hosts::types::BlockSession;
use tauri::Manager;
use zeroize::Zeroizing;

#[tauri::command]
pub async fn test_host_draft(app: tauri::AppHandle, session: BlockSession) -> Outcome {
    let Some(home) = std::env::home_dir().filter(|path| path.is_absolute()) else {
        return Outcome::Unsupported;
    };
    tauri::async_runtime::spawn_blocking(move || {
        let outcome = connections::use_cases::test_connection::execute_draft(
            &app.state::<Passphrases>(),
            &home,
            &session,
        );
        app.state::<Offers>().remember(&outcome);
        outcome
    })
    .await
    .unwrap_or(Outcome::Unsupported)
}

#[tauri::command]
pub async fn ping_host(revision: String, row: usize) -> PingOutcome {
    let Some(home) = std::env::home_dir().filter(|path| path.is_absolute()) else {
        return PingOutcome::Refused(Refusal::UntrustedConfig);
    };
    tauri::async_runtime::spawn_blocking(move || {
        connections::use_cases::ping::execute(&home, &revision, row)
    })
    .await
    .unwrap_or(PingOutcome::Unreachable)
}

#[tauri::command]
pub async fn test_connection(
    app: tauri::AppHandle,
    revision: String,
    row: usize,
    path: Option<String>,
) -> Outcome {
    let Some(home) = std::env::home_dir().filter(|path| path.is_absolute()) else {
        return Outcome::Unsupported;
    };
    tauri::async_runtime::spawn_blocking(move || {
        let outcome = connections::use_cases::test_connection::execute(
            &app.state::<Passphrases>(),
            &home,
            &revision,
            row,
            path.as_deref(),
        );
        app.state::<Offers>().remember(&outcome);
        outcome
    })
    .await
    .unwrap_or(Outcome::Unsupported)
}

/// Accepts only a key that a server presented to an earlier connection.
#[tauri::command]
pub async fn trust_server(
    app: tauri::AppHandle,
    address: String,
    fingerprint: String,
) -> Result<(), TrustError> {
    let home = std::env::home_dir()
        .filter(|path| path.is_absolute())
        .ok_or(TrustError::Failed)?;
    tauri::async_runtime::spawn_blocking(move || {
        trust_server::execute(&app.state::<Offers>(), &home, &address, &fingerprint)
    })
    .await
    .map_err(|_| TrustError::Failed)?
}

/// Replaces the saved key of a server, and accepts only a new key the user reviewed.
#[tauri::command]
pub async fn replace_server_key(
    app: tauri::AppHandle,
    address: String,
    fingerprint: String,
) -> Result<(), TrustError> {
    let home = std::env::home_dir()
        .filter(|path| path.is_absolute())
        .ok_or(TrustError::Failed)?;
    tauri::async_runtime::spawn_blocking(move || {
        replace_server_key::execute(&app.state::<Offers>(), &home, &address, &fingerprint)
    })
    .await
    .map_err(|_| TrustError::Failed)?
}

/// Accepts only the path of a key that an earlier connection could not open.
#[tauri::command]
pub async fn unlock_key(
    app: tauri::AppHandle,
    path: String,
    passphrase: String,
) -> Result<(), UnlockError> {
    let passphrase = Zeroizing::new(passphrase);
    tauri::async_runtime::spawn_blocking(move || {
        unlock_key::execute(&app.state::<Passphrases>(), &path, passphrase)
    })
    .await
    .map_err(|_| UnlockError::Failed)?
}
