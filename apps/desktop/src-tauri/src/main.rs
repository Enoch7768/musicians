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
            db::replace_all_notebook,
            db::get_song,
            db::list_songs,
            db::delete_song,
            db::count_songs,
            db::save_setlist,
            db::get_setlist,
            db::list_setlists,
            db::delete_setlist,
            db::replace_all_setlists,
            db::save_collection,
            db::get_collection,
            db::list_collections,
            db::delete_collection,
            db::replace_all_collections
        ])
        .run(tauri::generate_context!())
        .expect("failed to run Musician's Notebook");
}
