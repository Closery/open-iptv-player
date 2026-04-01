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

#[tauri::command]
fn open_with_vlc(url: String) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .args(["-a", "VLC", &url])
            .spawn()
            .map_err(|_| "VLC not found. Install it from https://www.videolan.org".to_string())?;
    }
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", "vlc", &url])
            .spawn()
            .map_err(|_| "VLC not found. Install it from https://www.videolan.org".to_string())?;
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("vlc")
            .arg(&url)
            .spawn()
            .map_err(|_| "VLC not found. Install it via your package manager.".to_string())?;
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_mpv::init())
        .manage(transcoder::TranscoderState::new())
        .invoke_handler(tauri::generate_handler![
            transcoder::check_ffmpeg,
            transcoder::start_transcode,
            transcoder::stop_transcode,
            open_with_vlc,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
