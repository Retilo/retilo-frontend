"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import { Room, RoomEvent, Track } from "livekit-client"
import { Phone, Mic, MicOff, RefreshCw, LogOut, Radio, User, Bot } from "lucide-react"
import { DashboardPageLayout } from "@/components/dashboard/page-layout"
import { api } from "@/lib/api"

// ── helpers ──────────────────────────────────────────────────────────────────
function formatDur(secs) {
  const m = Math.floor(secs / 60)
  const s = secs % 60
  return `${m}:${String(s).padStart(2, "0")}`
}

// ── styles (inline to keep this self-contained) ───────────────────────────────
const C = {
  bg:       "oklch(0.985 0.003 350)",
  surface:  "oklch(1 0 0)",
  border:   "oklch(0.91 0.008 350)",
  accent:   "oklch(0.52 0.20 285)",      // violet
  accentDim:"oklch(0.52 0.20 285 / 10%)",
  red:      "oklch(0.60 0.22 25)",
  redDim:   "oklch(0.60 0.22 25 / 12%)",
  green:    "oklch(0.60 0.18 150)",
  greenDim: "oklch(0.60 0.18 150 / 10%)",
  amber:    "oklch(0.72 0.14 65)",
  text:     "oklch(0.14 0.008 270)",
  dim:      "oklch(0.55 0.008 270)",
  dimmer:   "oklch(0.72 0.006 270)",
}

// ── small components ──────────────────────────────────────────────────────────
function Pill({ color, bg, children }) {
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 20,
      background: bg, color: color, border: `1px solid ${color}30`, letterSpacing: "0.04em",
    }}>{children}</span>
  )
}

function LiveDot() {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
      <span style={{
        width: 7, height: 7, borderRadius: "50%", background: C.red,
        animation: "lk-pulse 1.5s infinite",
        display: "inline-block",
      }} />
    </span>
  )
}

function StatusDot({ state }) {
  const color = state === "connected" ? C.green : state === "connecting" ? C.amber : C.dimmer
  return <span style={{ width: 8, height: 8, borderRadius: "50%", background: color, display: "inline-block", flexShrink: 0 }} />
}

// ── main page ─────────────────────────────────────────────────────────────────
export default function SupervisePage() {
  const [rooms, setRooms]           = useState([])
  const [loading, setLoading]       = useState(false)
  const [selected, setSelected]     = useState(null)   // room object
  const [status, setStatus]         = useState("idle") // idle | connecting | connected | disconnected
  const [statusMsg, setStatusMsg]   = useState("")
  const [transcript, setTranscript] = useState([])
  const [barge, setBarge]           = useState(false)
  const [bargeMsg, setBargeMsg]     = useState("")
  const [elapsed, setElapsed]       = useState(0)

  const roomRef      = useRef(null)
  const audioRef     = useRef(null)
  const timerRef     = useRef(null)
  const startRef     = useRef(null)
  const streamRef    = useRef(null)
  const txScrollRef  = useRef(null)

  // Auto-scroll transcript
  useEffect(() => {
    if (txScrollRef.current) txScrollRef.current.scrollTop = txScrollRef.current.scrollHeight
  }, [transcript])

  // Polling for room list
  const loadRooms = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.get("/v1/voice/supervise/rooms")
      setRooms(res.data?.data?.rooms || [])
    } catch (e) {
      console.warn("supervise rooms:", e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadRooms()
    const t = setInterval(loadRooms, 8000)
    return () => clearInterval(t)
  }, [loadRooms])

  // Duration timer
  useEffect(() => {
    if (status === "connected" && startRef.current) {
      timerRef.current = setInterval(() => {
        setElapsed(Math.floor((Date.now() - startRef.current) / 1000))
      }, 1000)
    } else {
      clearInterval(timerRef.current)
    }
    return () => clearInterval(timerRef.current)
  }, [status])

  // ── connect to a room ───────────────────────────────────────────────────────
  async function connect(room, canPublish = false) {
    try {
      setStatus("connecting")
      setStatusMsg("Getting access token…")
      const res = await api.post(
        `/v1/voice/supervise/${encodeURIComponent(room.name)}/token?barge=${canPublish ? 1 : 0}`
      )
      const { token, url } = res.data?.data || {}
      if (!token || !url) throw new Error(res.data?.message || "No token returned")

      setStatusMsg("Joining room…")
      const lk = new Room({ adaptiveStream: false, dynacast: false })

      lk.on(RoomEvent.Connected, () => {
        setStatus("connected")
        setStatusMsg(canPublish ? "Barge-in active — caller can hear you" : "Listening silently")
      })
      lk.on(RoomEvent.Disconnected, () => {
        setStatus("disconnected")
        setStatusMsg("Disconnected")
      })
      lk.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind === Track.Kind.Audio && audioRef.current) {
          track.attach(audioRef.current)
        }
      })
      lk.on(RoomEvent.DataReceived, (data) => {
        try {
          const msg = JSON.parse(new TextDecoder().decode(data))
          if (msg.type === "transcript") {
            setTranscript(prev => [...prev, { role: msg.role, text: msg.text, ts: msg.ts }])
          }
        } catch {}
      })
      lk.on(RoomEvent.ParticipantDisconnected, () => setTimeout(loadRooms, 2000))

      await lk.connect(url, token)
      roomRef.current = lk
      startRef.current = room.creationTime ? room.creationTime * 1000 : Date.now()
    } catch (e) {
      setStatus("disconnected")
      setStatusMsg("Error: " + (e.response?.data?.message || e.message))
    }
  }

  async function selectRoom(room) {
    if (selected?.name === room.name) return
    await disconnect()
    setSelected(room)
    setTranscript([])
    setElapsed(0)
    setBarge(false)
    setBargeMsg("")
    await connect(room, false)
  }

  async function disconnect() {
    if (roomRef.current) {
      try { await roomRef.current.disconnect() } catch {}
      roomRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
    clearInterval(timerRef.current)
    setStatus("idle")
    setStatusMsg("")
    setSelected(null)
    setBarge(false)
    setBargeMsg("")
    setElapsed(0)
  }

  async function toggleBarge() {
    if (!selected) return
    if (!barge) {
      // Upgrade token and reconnect with publish rights
      try {
        if (roomRef.current) await roomRef.current.disconnect()
        await connect(selected, true)
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        streamRef.current = stream
        await roomRef.current?.localParticipant?.setMicrophoneEnabled(true)
        setBarge(true)
        setBargeMsg("Your mic is live — the caller hears you")
      } catch (e) {
        setBargeMsg("Barge failed: " + e.message)
      }
    } else {
      await roomRef.current?.localParticipant?.setMicrophoneEnabled(false)
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop())
        streamRef.current = null
      }
      setBarge(false)
      setBargeMsg("")
    }
  }

  // ── render ──────────────────────────────────────────────────────────────────
  return (
    <DashboardPageLayout
      title="Call Supervision"
      subtitle="Listen to live calls or barge in"
      actions={
        <button
          onClick={loadRooms}
          disabled={loading}
          style={{
            display: "flex", alignItems: "center", gap: 6, padding: "7px 14px",
            borderRadius: 8, border: `1px solid ${C.border}`, background: C.surface,
            color: C.dim, fontSize: 13, fontWeight: 600, cursor: "pointer",
          }}
        >
          <RefreshCw size={14} style={{ opacity: loading ? 0.4 : 1 }} />
          Refresh
        </button>
      }
    >
      <style>{`
        @keyframes lk-pulse { 0%,100%{opacity:1} 50%{opacity:.35} }
        @keyframes lk-fadein { from{opacity:0;transform:translateY(4px)} to{opacity:1;transform:translateY(0)} }
      `}</style>

      <audio ref={audioRef} autoPlay style={{ display: "none" }} />

      <div style={{ display: "grid", gridTemplateColumns: "300px 1fr", height: "calc(100vh - 73px)", overflow: "hidden" }}>

        {/* ── Left: active rooms ─────────────────────────────────────────── */}
        <div style={{ borderRight: `1px solid ${C.border}`, overflowY: "auto", background: C.surface }}>
          <div style={{ padding: "12px 16px", borderBottom: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: C.dim, letterSpacing: "0.07em", textTransform: "uppercase" }}>
              Active Calls
            </span>
            <span style={{ fontSize: 11, color: C.dim }}>{rooms.length} live</span>
          </div>

          {rooms.length === 0 ? (
            <div style={{ padding: "48px 20px", textAlign: "center", color: C.dimmer }}>
              <Phone size={28} style={{ opacity: 0.3, margin: "0 auto 12px" }} />
              <p style={{ fontSize: 13, lineHeight: 1.6 }}>No active calls.<br />Calls appear here when someone rings.</p>
            </div>
          ) : rooms.map(r => {
            const caller = r.callerNumber || r.name.split("_")[1] || r.name
            const age = r.creationTime ? Math.floor((Date.now() / 1000 - r.creationTime)) : 0
            const isActive = selected?.name === r.name
            return (
              <div
                key={r.name}
                onClick={() => selectRoom(r)}
                style={{
                  padding: "14px 16px",
                  borderBottom: `1px solid ${C.border}`,
                  cursor: "pointer",
                  background: isActive ? C.accentDim : "transparent",
                  borderLeft: isActive ? `3px solid ${C.accent}` : "3px solid transparent",
                  transition: "background 0.1s",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
                  <LiveDot />
                  <span style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{caller}</span>
                </div>
                <div style={{ display: "flex", gap: 10, fontSize: 11, color: C.dim }}>
                  <span>⏱ {formatDur(age)}</span>
                  <span>{r.numParticipants} participants</span>
                  <Pill color={C.accent} bg={C.accentDim}>SIP</Pill>
                </div>
              </div>
            )
          })}
        </div>

        {/* ── Right: supervision view ────────────────────────────────────── */}
        <div style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
          {!selected ? (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, color: C.dimmer, textAlign: "center", padding: 40 }}>
              <Radio size={40} style={{ opacity: 0.25 }} />
              <p style={{ fontSize: 13, lineHeight: 1.6, maxWidth: 260 }}>
                Select an active call on the left to start supervising.<br />You can listen silently or barge in.
              </p>
            </div>
          ) : (
            <>
              {/* Call header */}
              <div style={{
                padding: "14px 20px", borderBottom: `1px solid ${C.border}`,
                display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10,
              }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <LiveDot />
                    <span style={{ fontSize: 15, fontWeight: 700, color: C.text }}>
                      {selected.callerNumber || selected.name}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: C.dim, marginTop: 3, display: "flex", gap: 12 }}>
                    <span>{selected.name}</span>
                    <span>{formatDur(elapsed)}</span>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {/* Barge-in */}
                  <button
                    onClick={toggleBarge}
                    style={{
                      display: "flex", alignItems: "center", gap: 6,
                      padding: "8px 16px", borderRadius: 8, border: "none",
                      background: barge ? C.red : C.amber,
                      color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer",
                    }}
                  >
                    {barge ? <MicOff size={14} /> : <Mic size={14} />}
                    {barge ? "Stop Barge" : "Barge In"}
                  </button>
                  {/* Leave */}
                  <button
                    onClick={disconnect}
                    style={{
                      display: "flex", alignItems: "center", gap: 6,
                      padding: "8px 14px", borderRadius: 8,
                      border: `1px solid ${C.border}`, background: C.surface,
                      color: C.dim, fontSize: 13, fontWeight: 600, cursor: "pointer",
                    }}
                  >
                    <LogOut size={14} />
                    Leave
                  </button>
                </div>
              </div>

              {/* Transcript */}
              <div ref={txScrollRef} style={{ flex: 1, overflowY: "auto", padding: 20, display: "flex", flexDirection: "column", gap: 8 }}>
                {transcript.length === 0 ? (
                  <div style={{ textAlign: "center", color: C.dimmer, fontSize: 12, paddingTop: 40 }}>
                    {status === "connecting" ? "Connecting to call…" : "Connected — waiting for speech…"}
                  </div>
                ) : transcript.map((t, i) => (
                  <div key={i} style={{
                    display: "flex", gap: 10, alignItems: "flex-start",
                    animation: "lk-fadein 0.2s ease",
                    flexDirection: t.role === "user" ? "row-reverse" : "row",
                  }}>
                    <div style={{
                      width: 28, height: 28, borderRadius: "50%", flexShrink: 0,
                      background: t.role === "assistant" ? C.accentDim : C.greenDim,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      border: `1px solid ${t.role === "assistant" ? C.accent : C.green}30`,
                    }}>
                      {t.role === "assistant"
                        ? <Bot size={13} style={{ color: C.accent }} />
                        : <User size={13} style={{ color: C.green }} />}
                    </div>
                    <div style={{
                      maxWidth: 520, padding: "9px 13px", borderRadius: t.role === "assistant" ? "0 10px 10px 10px" : "10px 0 10px 10px",
                      background: C.surface, border: `1px solid ${C.border}`,
                      fontSize: 13, lineHeight: 1.6, color: C.text,
                    }}>
                      {t.text}
                    </div>
                  </div>
                ))}
              </div>

              {/* Status bar */}
              <div style={{
                padding: "9px 20px", background: C.surface,
                borderTop: `1px solid ${C.border}`,
                display: "flex", alignItems: "center", justifyContent: "space-between",
                fontSize: 11, color: C.dim,
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                  <StatusDot state={status} />
                  {statusMsg || status}
                </div>
                {bargeMsg && (
                  <span style={{ color: barge ? C.red : C.dimmer, fontWeight: barge ? 600 : 400 }}>
                    {bargeMsg}
                  </span>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </DashboardPageLayout>
  )
}
