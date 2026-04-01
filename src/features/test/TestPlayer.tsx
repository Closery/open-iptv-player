import { useState, useRef, useEffect, useCallback } from "react"
import { invoke } from "@tauri-apps/api/core"
import Hls from "hls.js"
import "./TestPlayer.css"

interface TranscodeResult {
	hls_url: string
	port: number
}

export default function TestPlayer() {
	const [url, setUrl] = useState("")
	const [hlsUrl, setHlsUrl] = useState<string | null>(null)
	const [status, setStatus] = useState(
		"Enter an MKV stream URL to test transcoding.",
	)
	const [logs, setLogs] = useState<string[]>([])
	const [loading, setLoading] = useState(false)
	const [ffmpegVersion, setFfmpegVersion] = useState<string | null>(null)
	const videoRef = useRef<HTMLVideoElement>(null)
	const hlsRef = useRef<Hls | null>(null)

	const addLog = useCallback((msg: string) => {
		const ts = new Date().toISOString().slice(11, 23)
		console.log(`[TestPlayer ${ts}] ${msg}`)
		setLogs((prev) => [`${ts} ${msg}`, ...prev].slice(0, 30))
	}, [])

	useEffect(() => {
		invoke<string>("check_ffmpeg")
			.then(setFfmpegVersion)
			.catch(() => setFfmpegVersion(null))

		return () => {
			hlsRef.current?.destroy()
			invoke("stop_transcode").catch(() => {})
		}
	}, [])

	useEffect(() => {
		if (!hlsUrl || !videoRef.current) return
		const video = videoRef.current

		hlsRef.current?.destroy()
		hlsRef.current = null

		addLog(`HLS.isSupported() = ${Hls.isSupported()}`)
		addLog(
			`canPlayType(mpegurl) = "${video.canPlayType("application/vnd.apple.mpegurl")}"`,
		)

		if (Hls.isSupported()) {
			const hls = new Hls({
				enableWorker: true,
				lowLatencyMode: false,
				maxBufferLength: 30,
				maxMaxBufferLength: 60,
				fragLoadingMaxRetry: 4,
				fragLoadingRetryDelay: 1000,
				manifestLoadingMaxRetry: 4,
				manifestLoadingRetryDelay: 1000,
			})
			hlsRef.current = hls

			hls.on(Hls.Events.MANIFEST_LOADING, () =>
				addLog("manifest: loading…"),
			)
			hls.on(Hls.Events.MANIFEST_PARSED, (_e, data) => {
				addLog(`manifest: parsed — ${data.levels.length} level(s)`)
				setStatus("Manifest ready — buffering…")
				video.play().catch((e) => addLog(`play() rejected: ${e}`))
			})
			hls.on(Hls.Events.LEVEL_LOADED, (_e, data) => {
				addLog(
					`level loaded: ${data.details.fragments.length} frags, ` +
						`live=${data.details.live}`,
				)
			})
			hls.on(Hls.Events.FRAG_LOADING, (_e, data) => {
				addLog(`frag loading: ${data.frag.relurl}`)
			})
			hls.on(Hls.Events.FRAG_LOADED, (_e, data) => {
				addLog(
					`frag loaded: ${data.frag.relurl} (${(data.frag.stats.total / 1024).toFixed(0)} KB)`,
				)
			})
			hls.on(Hls.Events.FRAG_PARSING_INIT_SEGMENT, () =>
				addLog("frag: parsing init segment"),
			)
			hls.on(Hls.Events.BUFFER_CREATED, () =>
				addLog("buffer: SourceBuffers created"),
			)
			hls.on(Hls.Events.BUFFER_APPENDING, (_e, data) =>
				addLog(`buffer: appending ${data.type}`),
			)
			hls.on(Hls.Events.BUFFER_APPENDED, () => {
				setStatus("Playing")
			})
			hls.on(Hls.Events.ERROR, (_e, data) => {
				const msg = `[${data.fatal ? "FATAL" : "warn"}] ${data.type} / ${data.details}`
				addLog(msg)
				if (!data.fatal) return
				setStatus(`Error: ${data.type} – ${data.details}`)
				if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
					addLog("recovering: startLoad()")
					hls.startLoad()
				} else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
					addLog("recovering: recoverMediaError()")
					hls.recoverMediaError()
				} else {
					addLog("unrecoverable error, destroying HLS")
					hls.destroy()
				}
			})

			hls.loadSource(hlsUrl)
			hls.attachMedia(video)
		} else if (video.canPlayType("application/vnd.apple.mpegurl")) {
			addLog("using native HLS (HLS.js not supported)")
			video.src = hlsUrl
			video.addEventListener(
				"loadedmetadata",
				() => {
					video.play().catch((e) => addLog(`play() rejected: ${e}`))
					setStatus("Playing (native HLS)")
				},
				{ once: true },
			)
		} else {
			addLog("ERROR: neither HLS.js nor native HLS is available")
			setStatus("Error: no HLS playback support in this environment")
		}
	}, [hlsUrl, addLog])

	const handleStart = useCallback(async () => {
		if (!url) return
		setLoading(true)
		setLogs([])
		setStatus("Starting FFmpeg transcode… this may take a few seconds.")
		setHlsUrl(null)
		try {
			const result = await invoke<TranscodeResult>("start_transcode", {
				url,
			})
			setStatus("Transcode ready – loading player…")
			setHlsUrl(result.hls_url)
		} catch (e) {
			setStatus(`Error: ${e}`)
		} finally {
			setLoading(false)
		}
	}, [url])

	const handleStop = useCallback(async () => {
		hlsRef.current?.destroy()
		hlsRef.current = null
		setHlsUrl(null)
		// setLogs([]);
		await invoke("stop_transcode").catch(() => {})
		setStatus("Stopped.")
	}, [])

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
					<video
						ref={videoRef}
						className="test-video"
						controls
						playsInline
					/>
				</div>
			)}

			{logs.length > 0 && (
				<div className="test-log">
					{logs.map((l, i) => (
						<div
							key={i}
							className={`test-log-line${l.includes("FATAL") || l.includes("Error") ? " test-log-error" : l.includes("warn") ? " test-log-warn" : ""}`}
						>
							{l}
						</div>
					))}
				</div>
			)}
		</div>
	)
}
