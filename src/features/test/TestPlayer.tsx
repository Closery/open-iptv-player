import { useState, useRef, useEffect, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import Hls from "hls.js";
import "./TestPlayer.css";

interface TranscodeResult {
  hls_url: string;
  port: number;
}

export default function TestPlayer() {
  const [url, setUrl] = useState("");
  const [hlsUrl, setHlsUrl] = useState<string | null>(null);
  const [status, setStatus] = useState(
    "Enter an MKV stream URL to test transcoding.",
  );
  const [loading, setLoading] = useState(false);
  const [ffmpegVersion, setFfmpegVersion] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);

  useEffect(() => {
    invoke<string>("check_ffmpeg")
      .then(setFfmpegVersion)
      .catch(() => setFfmpegVersion(null));

    return () => {
      hlsRef.current?.destroy();
      invoke("stop_transcode").catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!hlsUrl || !videoRef.current) return;
    const video = videoRef.current;

    hlsRef.current?.destroy();
    hlsRef.current = null;

    if (Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true, lowLatencyMode: false });
      hlsRef.current = hls;
      hls.loadSource(hlsUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => {});
        setStatus("Playing");
      });
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (data.fatal) {
          setStatus(`Player error: ${data.type} – ${data.details}`);
        }
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = hlsUrl;
      video.addEventListener(
        "loadedmetadata",
        () => {
          video.play().catch(() => {});
          setStatus("Playing (native HLS)");
        },
        { once: true },
      );
    }
  }, [hlsUrl]);

  const handleStart = useCallback(async () => {
    if (!url) return;
    setLoading(true);
    setStatus("Starting FFmpeg transcode… this may take a few seconds.");
    setHlsUrl(null);
    try {
      const result = await invoke<TranscodeResult>("start_transcode", { url });
      setStatus("Transcode ready – loading player…");
      setHlsUrl(result.hls_url);
    } catch (e) {
      setStatus(`Error: ${e}`);
    } finally {
      setLoading(false);
    }
  }, [url]);

  const handleStop = useCallback(async () => {
    hlsRef.current?.destroy();
    hlsRef.current = null;
    setHlsUrl(null);
    await invoke("stop_transcode").catch(() => {});
    setStatus("Stopped.");
  }, []);

  return (
    <div className="test-player">
      <div className="test-header">
        <h2>Transcode Player Test</h2>
        <p className="test-ffmpeg">
          {ffmpegVersion
            ? `✓ ${ffmpegVersion}`
            : "✗ FFmpeg not found — install with: brew install ffmpeg"}
        </p>
      </div>

      <div className="test-controls">
        <input
          type="text"
          className="test-url-input"
          placeholder="Paste MKV / stream URL here…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleStart()}
        />
        <div className="test-buttons">
          <button
            className="test-btn start"
            onClick={handleStart}
            disabled={loading || !url || !ffmpegVersion}
          >
            {loading ? "Transcoding…" : "Start"}
          </button>
          <button
            className="test-btn stop"
            onClick={handleStop}
            disabled={!hlsUrl && !loading}
          >
            Stop
          </button>
        </div>
        <p className="test-status">{status}</p>
      </div>

      {hlsUrl && (
        <div className="test-video-wrapper">
          <video ref={videoRef} className="test-video" controls playsInline />
        </div>
      )}
    </div>
  );
}
