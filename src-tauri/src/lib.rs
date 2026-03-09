// Phase 2 TODO: Replace localStorage credentials with OS-level secure storage.
// Recommended approach:
//   1. Add tauri-plugin-store (or tauri-plugin-stronghold for encrypted vault)
//   2. Implement save_credentials / load_credentials / delete_credentials commands
//   3. On macOS use Keychain, on Windows use Credential Manager via the plugin
//
// Phase 3 TODO: Stream recording support.
// Recommended approach:
//   1. Bundle FFmpeg as a sidecar binary via tauri.conf.json > bundle > externalBin
//   2. Add a record_stream Tauri command that spawns ffmpeg -i <url> -c copy <output>
//   3. Expose start/stop recording controls from the frontend VideoPlayer component

mod transcoder;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_http::init())
        .manage(transcoder::TranscoderState::new())
        .invoke_handler(tauri::generate_handler![
            transcoder::check_ffmpeg,
            transcoder::start_transcode,
            transcoder::stop_transcode,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
