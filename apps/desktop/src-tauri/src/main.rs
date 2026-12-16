#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::Manager;

mod db;

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let database = db::initialize(app.handle())?;
            app.manage(database);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            db::save_song,
            db::replace_all_songs,
            db::get_song,
            db::list_songs,
            db::delete_song,
            db::count_songs
        ])
        .run(tauri::generate_context!())
        .expect("failed to run Musician's Notebook");
}
