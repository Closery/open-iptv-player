import { useRef, useEffect, useCallback, useState } from "react";
import Hls from "hls.js";
import { getCurrentWindow } from "@tauri-apps/api/window";
import "./VideoPlayer.css";

interface VideoPlayerProps {
  url: string;
  title?: string;
  autoPlay?: boolean;
  onClose?: () => void;
}

export default function VideoPlayer({
  url,
  title,
  autoPlay = true,
  onClose,
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !url) return;

    const cleanup = () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };

    cleanup();

    const isHls = url.includes(".m3u8") || url.includes("/live/");

    if (isHls && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 90,
      });
      hlsRef.current = hls;

      hls.loadSource(url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (autoPlay) video.play().catch(() => {});
      });
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              hls.recoverMediaError();
              break;
            default:
              cleanup();
              break;
          }
        }
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = url;
      if (autoPlay) video.play().catch(() => {});
    } else {
      video.src = url;
      if (autoPlay) video.play().catch(() => {});
    }

    return cleanup;
  }, [url, autoPlay]);

  const toggleFullscreen = useCallback(async () => {
    const nextState = !isFullscreen;
    const appWindow = getCurrentWindow();
    appWindow.setFullscreen(nextState);

    setIsFullscreen(nextState);
  }, [isFullscreen]);

  return (
    <div
      className={`video-player ${isFullscreen ? "video-player--fullscreen" : ""}`}
    >
      <div className="player-header">
        {title && <span className="player-title">{title}</span>}

        <div className="player-actions">
          <button
            className="player-btn"
            onClick={toggleFullscreen}
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          >
            {isFullscreen ? "⊡" : "⛶"}
          </button>

          {!isFullscreen && onClose && (
            <button
              className="player-btn close-btn"
              onClick={onClose}
              title="Close"
            >
              ✕
            </button>
          )}
        </div>
      </div>
      <video ref={videoRef} className="player-video" controls playsInline />
    </div>
  );
}
