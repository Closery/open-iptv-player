use serde::Serialize;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use tauri::State;
use tiny_http::{Header, Response, Server, StatusCode};

pub struct TranscoderState {
    ffmpeg: Mutex<Option<Child>>,
    output_dir: Mutex<Option<PathBuf>>,
    port: Mutex<u16>,
    http_server: Mutex<Option<Arc<Server>>>,
}

impl TranscoderState {
    pub fn new() -> Self {
        Self {
            ffmpeg: Mutex::new(None),
            output_dir: Mutex::new(None),
            port: Mutex::new(0),
            http_server: Mutex::new(None),
        }
    }
}

#[derive(Serialize, Clone)]
pub struct TranscodeResult {
    pub hls_url: String,
    pub port: u16,
}

#[tauri::command]
pub fn check_ffmpeg() -> Result<String, String> {
    Command::new("ffmpeg")
        .arg("-version")
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .output()
        .map(|o| {
            String::from_utf8_lossy(&o.stdout)
                .lines()
                .next()
                .unwrap_or("ffmpeg found")
                .to_string()
        })
        .map_err(|_| "FFmpeg not found. Install with: brew install ffmpeg".to_string())
}

#[tauri::command]
pub fn start_transcode(
    url: String,
    state: State<'_, TranscoderState>,
) -> Result<TranscodeResult, String> {
    stop_inner(&state);

    let dir = std::env::temp_dir().join(format!("iptv_hls_{}", std::process::id()));
    if dir.exists() {
        let _ = std::fs::remove_dir_all(&dir);
    }
    std::fs::create_dir_all(&dir).map_err(|e| format!("temp dir: {e}"))?;

    let m3u8 = dir.join("stream.m3u8");
    let seg_pattern = dir.join("seg_%05d.ts");

    let child = Command::new("ffmpeg")
        .args([
            "-i",
            &url,
            "-y",
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-f",
            "hls",
            "-hls_time",
            "4",
            "-hls_list_size",
            "0",
            "-hls_playlist_type",
            "event",
            "-hls_segment_filename",
            seg_pattern.to_str().unwrap(),
            m3u8.to_str().unwrap(),
        ])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("FFmpeg failed to start: {e}"))?;

    let server = Arc::new(
        Server::http("127.0.0.1:0").map_err(|e| format!("HTTP server: {e}"))?
    );

    let port = match server.server_addr() {
        tiny_http::ListenAddr::IP(addr) => addr.port(),
        #[cfg(unix)]
        tiny_http::ListenAddr::Unix(_) => {
            return Err("unexpected unix socket address".to_string())
        }
    };

    let serve_dir = dir.clone();
    let srv = Arc::clone(&server);
    std::thread::spawn(move || serve_loop(srv, serve_dir));

    *state.ffmpeg.lock().unwrap() = Some(child);
    *state.output_dir.lock().unwrap() = Some(dir);
    *state.port.lock().unwrap() = port;
    *state.http_server.lock().unwrap() = Some(server);

    for _ in 0..150 {
        if m3u8.exists() && std::fs::metadata(&m3u8).map(|m| m.len() > 0).unwrap_or(false) {
            return Ok(TranscodeResult {
                hls_url: format!("http://127.0.0.1:{port}/stream.m3u8"),
                port,
            });
        }
        std::thread::sleep(std::time::Duration::from_millis(100));
    }

    stop_inner(&state);
    Err("Timeout: FFmpeg did not produce HLS output within 15 seconds.".to_string())
}

#[tauri::command]
pub fn stop_transcode(state: State<'_, TranscoderState>) -> Result<(), String> {
    stop_inner(&state);
    Ok(())
}

fn stop_inner(state: &TranscoderState) {
    if let Some(mut child) = state.ffmpeg.lock().unwrap().take() {
        let _ = child.kill();
        let _ = child.wait();
    }

    if let Some(server) = state.http_server.lock().unwrap().take() {
        server.unblock();
    }

    std::thread::sleep(std::time::Duration::from_millis(100));

    if let Some(dir) = state.output_dir.lock().unwrap().take() {
        let _ = std::fs::remove_dir_all(dir);
    }
}

fn serve_loop(server: Arc<Server>, dir: PathBuf) {
    for request in server.incoming_requests() {
        let d = dir.clone();
        std::thread::spawn(move || handle_request(request, &d));
    }
}

fn handle_request(request: tiny_http::Request, dir: &PathBuf) {
    let cors =
        Header::from_bytes(&b"Access-Control-Allow-Origin"[..], &b"*"[..]).unwrap();

    if request.method() == &tiny_http::Method::Options {
        let resp = Response::empty(StatusCode(204))
            .with_header(cors)
            .with_header(
                Header::from_bytes(
                    &b"Access-Control-Allow-Methods"[..],
                    &b"GET, OPTIONS"[..],
                )
                .unwrap(),
            )
            .with_header(
                Header::from_bytes(
                    &b"Access-Control-Allow-Headers"[..],
                    &b"*"[..],
                )
                .unwrap(),
            );
        let _ = request.respond(resp);
        return;
    }

    let raw_url = request.url().to_string();
    let clean_path = raw_url.split('?').next().unwrap_or(&raw_url);
    let name = clean_path.trim_start_matches('/');

    if name.contains("..") || name.contains('\\') {
        let resp = Response::empty(StatusCode(403)).with_header(cors);
        let _ = request.respond(resp);
        return;
    }

    let file_path = dir.join(name);

    let content_type: &[u8] = if name.ends_with(".m3u8") {
        b"application/vnd.apple.mpegurl"
    } else if name.ends_with(".ts") {
        b"video/mp2t"
    } else if name.ends_with(".vtt") {
        b"text/vtt"
    } else {
        b"application/octet-stream"
    };

    let cache_control: &[u8] = if name.ends_with(".m3u8") {
        b"no-cache, no-store"
    } else {
        b"public, max-age=3600"
    };

    match std::fs::read(&file_path) {
        Ok(data) => {
            let resp = Response::from_data(data)
                .with_header(cors)
                .with_header(
                    Header::from_bytes(&b"Content-Type"[..], content_type).unwrap(),
                )
                .with_header(
                    Header::from_bytes(&b"Cache-Control"[..], cache_control).unwrap(),
                );
            let _ = request.respond(resp);
        }
        Err(_) => {
            let resp = Response::empty(StatusCode(404)).with_header(cors);
            let _ = request.respond(resp);
        }
    }
}
