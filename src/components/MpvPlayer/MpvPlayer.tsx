import { useEffect, useRef, useState, useCallback } from "react"
import {
	init,
	destroy,
	command,
	setProperty,
	getProperty,
	observeProperties,
	setVideoMarginRatio,
} from "tauri-plugin-mpv-api"
import type { UnlistenFn } from "@tauri-apps/api/event"
import "./MpvPlayer.css"

interface MpvPlayerProps {
	url: string
	title?: string
	onClose?: () => void
}

const OBSERVED_PROPERTIES = [
	"pause",
	"time-pos",
	"duration",
	"eof-reached",
	"filename",
] as const

const SIDEBAR_WIDTH_PX = 220

let globalMpvReady = false
let globalInitPromise: Promise<void> | null = null

function formatTime(seconds: number | undefined): string {
	if (seconds == null || isNaN(seconds)) return "0:00"
	const h = Math.floor(seconds / 3600)
	const m = Math.floor((seconds % 3600) / 60)
	const s = Math.floor(seconds % 60)
	if (h > 0)
		return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`
	return `${m}:${s.toString().padStart(2, "0")}`
}

export default function MpvPlayer({ url, title, onClose }: MpvPlayerProps) {
	const [ready, setReady] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const [paused, setPaused] = useState(false)
	const [timePos, setTimePos] = useState<number | undefined>()
	const [duration, setDuration] = useState<number | undefined>()
	const [volume, setVolume] = useState(100)
	const [showControls, setShowControls] = useState(true)

	const unlistenRef = useRef<UnlistenFn | null>(null)
	const hideTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
	const seekingRef = useRef(false)
	const destroyedRef = useRef(false)

	const scheduleHide = useCallback(() => {
		clearTimeout(hideTimerRef.current)
		setShowControls(true)
		hideTimerRef.current = setTimeout(() => {
			if (!paused) setShowControls(false)
		}, 3000)
	}, [paused])

	useEffect(() => {
		destroyedRef.current = false

		async function setup() {
			try {
				if (globalInitPromise) {
					await globalInitPromise.catch(() => {})
				}

				if (globalMpvReady) {
					await destroy().catch(() => {})
					globalMpvReady = false
				}

				if (destroyedRef.current) return

				document.body.classList.add("mpv-active")

				const sidebarRatio = SIDEBAR_WIDTH_PX / window.innerWidth

				globalInitPromise = (async () => {
					await init({
						args: [
							"--vo=gpu-next",
							"--hwdec=auto-safe",
							"--keep-open=yes",
							"--force-window=yes",
							"--idle=yes",
						],
						observedProperties: OBSERVED_PROPERTIES,
						ipcTimeoutMs: 5000,
						showMpvOutput: true,
					})
					globalMpvReady = true
				})()

				await globalInitPromise

				if (destroyedRef.current) {
					await destroy().catch(() => {})
					globalMpvReady = false
					return
				}

				await setVideoMarginRatio({ left: sidebarRatio })

				const unlisten = await observeProperties(
					OBSERVED_PROPERTIES,
					({ name, data }) => {
						if (destroyedRef.current) return
						switch (name) {
							case "pause":
								setPaused(data as boolean)
								break
							case "time-pos":
								if (!seekingRef.current)
									setTimePos(data as number | undefined)
								break
							case "duration":
								setDuration(data as number | undefined)
								break
							case "eof-reached":
								if (data === true) setPaused(true)
								break
						}
					},
				)
				unlistenRef.current = unlisten

				if (destroyedRef.current) {
					unlisten()
					await destroy().catch(() => {})
					globalMpvReady = false
					return
				}

				await command("loadfile", [url])
				setReady(true)
			} catch (e) {
				globalMpvReady = false
				globalInitPromise = null
				if (!destroyedRef.current)
					setError(
						`mpv init failed: ${e instanceof Error ? e.message : String(e)}`,
					)
			}
		}

		setup()

		return () => {
			destroyedRef.current = true
			unlistenRef.current?.()
			unlistenRef.current = null
			clearTimeout(hideTimerRef.current)
			document.body.classList.remove("mpv-active")

			if (globalMpvReady) {
				destroy().catch(() => {})
				globalMpvReady = false
			}
			globalInitPromise = null
		}
	}, [])

	useEffect(() => {
		if (!ready || destroyedRef.current) return
		command("loadfile", [url]).catch(console.error)
	}, [url, ready])

	const handleResize = useCallback(() => {
		if (!ready || !globalMpvReady) return
		const ratio = SIDEBAR_WIDTH_PX / window.innerWidth
		setVideoMarginRatio({ left: ratio }).catch(() => {})
	}, [ready])

	useEffect(() => {
		window.addEventListener("resize", handleResize)
		return () => window.removeEventListener("resize", handleResize)
	}, [handleResize])

	const togglePause = useCallback(async () => {
		if (!ready || !globalMpvReady) return
		try {
			const current = await getProperty("pause")
			await setProperty("pause", !current)
		} catch {
			/* mpv might be shutting down */
		}
	}, [ready])

	const handleSeek = useCallback(
		async (e: React.ChangeEvent<HTMLInputElement>) => {
			if (!ready || !globalMpvReady) return
			const target = parseFloat(e.target.value)
			seekingRef.current = true
			setTimePos(target)
			try {
				await command("seek", [target, "absolute"])
			} catch {
				/* ignore */
			}
			setTimeout(() => {
				seekingRef.current = false
			}, 300)
		},
		[ready],
	)

	const handleVolumeChange = useCallback(
		async (e: React.ChangeEvent<HTMLInputElement>) => {
			if (!ready || !globalMpvReady) return
			const val = parseInt(e.target.value, 10)
			setVolume(val)
			try {
				await setProperty("volume", val)
			} catch {
				/* ignore */
			}
		},
		[ready],
	)

	const handleClose = useCallback(async () => {
		destroyedRef.current = true
		unlistenRef.current?.()
		unlistenRef.current = null
		document.body.classList.remove("mpv-active")
		if (globalMpvReady) {
			await destroy().catch(() => {})
			globalMpvReady = false
		}
		onClose?.()
	}, [onClose])

	if (error) {
		return (
			<div className="mpv-error">
				<p>{error}</p>
				<p className="mpv-error-hint">
					mpv yüklü olmalı: <code>brew install mpv</code>
				</p>
				{onClose && (
					<button className="mpv-close-btn" onClick={onClose}>
						Close
					</button>
				)}
			</div>
		)
	}

	return (
		<div
			className="mpv-player"
			onMouseMove={scheduleHide}
			onClick={scheduleHide}
		>
			{!ready && (
				<div className="mpv-loading">
					<span>Loading mpv...</span>
				</div>
			)}

			<div className="mpv-click-area" onClick={togglePause} />

			<div
				className={`mpv-overlay ${showControls ? "visible" : "hidden"}`}
			>
				<div className="mpv-top-bar">
					{title && <span className="mpv-title">{title}</span>}
					<button
						className="mpv-btn mpv-close-btn"
						onClick={handleClose}
					>
						✕
					</button>
				</div>

				<div className="mpv-bottom-bar">
					<button className="mpv-btn" onClick={togglePause}>
						{paused ? "▶" : "⏸"}
					</button>

					<span className="mpv-time">{formatTime(timePos)}</span>

					<input
						type="range"
						className="mpv-seek"
						min={0}
						max={duration || 0}
						step={0.1}
						value={timePos || 0}
						onChange={handleSeek}
					/>

					<span className="mpv-time">{formatTime(duration)}</span>

					<div className="mpv-volume-group">
						<span className="mpv-volume-icon">
							{volume === 0 ? "🔇" : volume < 50 ? "🔉" : "🔊"}
						</span>
						<input
							type="range"
							className="mpv-volume"
							min={0}
							max={100}
							value={volume}
							onChange={handleVolumeChange}
						/>
					</div>
				</div>
			</div>
		</div>
	)
}
