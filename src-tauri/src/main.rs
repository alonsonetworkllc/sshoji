#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod apps;
mod clients;
mod domains;

fn main() {
    apps::desktop::run().expect("failed to start sshoji");
}
