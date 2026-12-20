"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import {
  Bot, Phone, Star, MessageSquare, FileText, ChevronDown, ChevronRight,
  Radio, Wrench, User, ArrowUpRight, Clock, CheckCircle2, AlertCircle,
  RefreshCw, Mic,
} from "lucide-react"
import { DashboardPageLayout } from "@/components/dashboard/page-layout"
import { api } from "@/lib/api"

// ── Design tokens ──────────────────────────────────────────────────
const PINK       = "oklch(0.58 0.24 350)"
const CARD_BG    = "oklch(1 0 0)"
const CARD_BORDER= "oklch(0.91 0.008 350)"
const TEXT       = "oklch(0.14 0.008 270)"
const TEXT_MUTED = "oklch(0.55 0.008 270)"
const TEXT_FAINT = "oklch(0.65 0.008 270)"
const INPUT_BG   = "oklch(0.97 0.004 350)"
const GREEN      = "oklch(0.50 0.18 145)"
const AMBER      = "oklch(0.55 0.18 75)"
const VIOLET     = "oklch(0.52 0.20 285)"
const RED        = "oklch(0.56 0.22 25)"

// ── Outcome config ─────────────────────────────────────────────────
const OUTCOME = {
  booked:   { label: "Booked",   color: GREEN,  bg: `${GREEN}15`  },
  ordered:  { label: "Ordered",  color: VIOLET, bg: `${VIOLET}15` },
  enquiry:  { label: "Enquiry",  color: AMBER,  bg: `${AMBER}15`  },
  complaint:{ label: "Complaint",color: RED,    bg: `${RED}15`    },
  missed:   { label: "Missed",   color: TEXT_FAINT, bg: `${TEXT_FAINT}15` },
  escalated:{ label: "Escalated",color: RED,    bg: `${RED}15`    },
  other:    { label: "Other",    color: TEXT_MUTED, bg: `${TEXT_FAINT}10` },
}

function Badge({ outcome }) {
  const o = OUTCOME[outcome] ?? OUTCOME.other
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 100,
      background: o.bg, color: o.color, letterSpacing: "0.03em",
    }}>
      {o.label}
    </span>
  )
}

function formatDur(secs) {
  if (!secs) return "—"
  const m = Math.floor(secs / 60)
  const s = secs % 60
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}

function formatTime(ts) {
  if (!ts) return ""
  const d = new Date(ts)
  return d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
}

// ── Transcript bubble ──────────────────────────────────────────────
function Bubble({ role, text }) {
  const isAgent = role === "agent" || role === "assistant"
  return (
    <div style={{
      display: "flex",
      flexDirection: isAgent ? "row" : "row-reverse",
      gap: 8,
      marginBottom: 8,
      alignItems: "flex-start",
    }}>
      <div style={{
        width: 26, height: 26, borderRadius: "50%", flexShrink: 0,
        background: isAgent ? `${PINK}15` : `${VIOLET}15`,
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        {isAgent
          ? <Bot style={{ width: 13, height: 13, color: PINK }} />
          : <User style={{ width: 13, height: 13, color: VIOLET }} />
        }
      </div>
      <div style={{
        maxWidth: "72%",
        padding: "8px 12px",
        borderRadius: isAgent ? "4px 14px 14px 14px" : "14px 4px 14px 14px",
        background: isAgent ? INPUT_BG : `${VIOLET}10`,
        border: `1px solid ${isAgent ? CARD_BORDER : `${VIOLET}25`}`,
        fontSize: 12.5,
        color: TEXT,
        lineHeight: 1.55,
      }}>
        {text}
      </div>
    </div>
  )
}

// ── Tool call row ──────────────────────────────────────────────────
function ToolCall({ tool, input, output, ok, ms }) {
  const [open, setOpen] = useState(false)
  return (
    <div style={{
      marginBottom: 6,
      borderRadius: 8,
      border: `1px solid ${ok ? `${GREEN}30` : `${RED}30`}`,
      background: ok ? `${GREEN}06` : `${RED}06`,
      overflow: "hidden",
    }}>
      <button
        onClick={() => setOpen(v => !v)}
        style={{
          display: "flex", alignItems: "center", gap: 7,
          width: "100%", padding: "7px 10px",
          background: "none", border: "none", cursor: "pointer", textAlign: "left",
        }}
      >
        <Wrench style={{ width: 11, height: 11, color: ok ? GREEN : RED, flexShrink: 0 }} />
        <span style={{ fontSize: 11, fontWeight: 600, color: ok ? GREEN : RED, fontFamily: "monospace" }}>{tool}</span>
        {ms && <span style={{ fontSize: 10, color: TEXT_FAINT, marginLeft: "auto" }}>{ms}ms</span>}
        {open
          ? <ChevronDown style={{ width: 11, height: 11, color: TEXT_FAINT, flexShrink: 0 }} />
          : <ChevronRight style={{ width: 11, height: 11, color: TEXT_FAINT, flexShrink: 0 }} />
        }
      </button>
      {open && (
        <div style={{ padding: "0 10px 8px", borderTop: `1px solid ${ok ? `${GREEN}20` : `${RED}20`}` }}>
          {input && (
            <div style={{ marginTop: 6 }}>
              <div style={{ fontSize: 9, fontWeight: 700, color: TEXT_FAINT, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 3 }}>Input</div>
              <pre style={{ fontSize: 10.5, color: TEXT_MUTED, whiteSpace: "pre-wrap", wordBreak: "break-word", margin: 0 }}>
                {typeof input === "object" ? JSON.stringify(input, null, 2) : String(input)}
              </pre>
            </div>
          )}
          {output && (
            <div style={{ marginTop: 6 }}>
              <div style={{ fontSize: 9, fontWeight: 700, color: TEXT_FAINT, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 3 }}>Output</div>
              <pre style={{ fontSize: 10.5, color: TEXT_MUTED, whiteSpace: "pre-wrap", wordBreak: "break-word", margin: 0 }}>
                {typeof output === "object" ? JSON.stringify(output, null, 2) : String(output)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ── Voice call card ────────────────────────────────────────────────
function CallCard({ call }) {
  const [expanded, setExpanded] = useState(false)

  const transcript = Array.isArray(call.transcript) ? call.transcript : []
  const toolTrace  = Array.isArray(call.tool_trace)  ? call.tool_trace  : []
  const hasData    = transcript.length > 0 || toolTrace.length > 0 || call.transcript_summary

  return (
    <div style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}`, borderRadius: 16, overflow: "hidden" }}>
      {/* Header row */}
      <button
        onClick={() => hasData && setExpanded(v => !v)}
        style={{
          display: "flex", alignItems: "center", gap: 12, width: "100%",
          padding: "14px 18px", background: "none", border: "none",
          cursor: hasData ? "pointer" : "default", textAlign: "left",
        }}
      >
        {/* Direction icon */}
        <div style={{
          width: 36, height: 36, borderRadius: 10, flexShrink: 0,
          background: call.direction === "inbound" ? `${VIOLET}12` : `${GREEN}12`,
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          {call.direction === "inbound"
            ? <Phone style={{ width: 15, height: 15, color: VIOLET }} />
            : <Mic  style={{ width: 15, height: 15, color: GREEN  }} />
          }
        </div>

        {/* Info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 2 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: TEXT }}>
              {call.caller_number || call.called_number || "Unknown caller"}
            </span>
            {call.outcome && <Badge outcome={call.outcome} />}
            {call.call_successful === "success" && (
              <CheckCircle2 style={{ width: 12, height: 12, color: GREEN }} />
            )}
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <span style={{ fontSize: 11, color: TEXT_FAINT }}>
              <Clock style={{ width: 10, height: 10, display: "inline", marginRight: 3 }} />
              {formatDur(call.duration_secs)}
            </span>
            {call.language_detected && (
              <span style={{ fontSize: 11, color: TEXT_FAINT }}>{call.language_detected.toUpperCase()}</span>
            )}
            {toolTrace.length > 0 && (
              <span style={{ fontSize: 10, color: VIOLET, fontWeight: 600 }}>
                {toolTrace.length} tool call{toolTrace.length !== 1 ? "s" : ""}
              </span>
            )}
          </div>
        </div>

        {/* Time + chevron */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
          <span style={{ fontSize: 11, color: TEXT_FAINT }}>{formatTime(call.created_at)}</span>
          {hasData && (
            expanded
              ? <ChevronDown style={{ width: 14, height: 14, color: TEXT_FAINT }} />
              : <ChevronRight style={{ width: 14, height: 14, color: TEXT_FAINT }} />
          )}
        </div>
      </button>

      {/* Expanded: transcript + tool trace */}
      {expanded && (
        <div style={{ borderTop: `1px solid ${CARD_BORDER}`, padding: "14px 18px" }}>

          {/* Summary */}
          {call.transcript_summary && (
            <div style={{
              marginBottom: 14, padding: "10px 12px",
              borderRadius: 10, background: `${PINK}08`,
              border: `1px solid ${PINK}25`,
            }}>
              <div style={{ fontSize: 9, fontWeight: 700, color: PINK, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>AI Summary</div>
              <p style={{ fontSize: 12, color: TEXT, lineHeight: 1.55, margin: 0 }}>{call.transcript_summary}</p>
            </div>
          )}

          {/* Tool trace */}
          {toolTrace.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: TEXT_FAINT, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 7 }}>
                Agent tool calls
              </div>
              {toolTrace.map((t, i) => (
                <ToolCall key={i} {...t} />
              ))}
            </div>
          )}

          {/* Transcript */}
          {transcript.length > 0 && (
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: TEXT_FAINT, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>
                Transcript · {transcript.length} turns
              </div>
              {transcript.map((msg, i) => (
                <Bubble
                  key={i}
                  role={msg.role ?? (msg.speaker === "agent" ? "agent" : "user")}
                  text={msg.message ?? msg.content ?? msg.text ?? JSON.stringify(msg)}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ── Voice Calls tab ────────────────────────────────────────────────
function VoiceTab() {
  const [calls, setCalls]     = useState([])
  const [loading, setLoading] = useState(true)
  const [rooms, setRooms]     = useState([])
  const router = useRouter()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [callsRes, roomsRes] = await Promise.allSettled([
        api.get("/v1/voice/calls", { params: { limit: 30 } }),
        api.get("/v1/voice/supervise/rooms"),
      ])
      if (callsRes.status === "fulfilled") setCalls(callsRes.value.data.data ?? [])
      if (roomsRes.status === "fulfilled") setRooms(roomsRes.value.data.data ?? [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const stats = {
    total:    calls.length,
    booked:   calls.filter(c => c.outcome === "booked").length,
    ordered:  calls.filter(c => c.outcome === "ordered").length,
    enquiry:  calls.filter(c => c.outcome === "enquiry").length,
  }

  if (loading) return (
    <div className="space-y-3">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="h-20 rounded-2xl animate-pulse" style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}` }} />
      ))}
    </div>
  )

  return (
    <div className="space-y-5">

      {/* Live rooms alert */}
      {rooms.length > 0 && (
        <button
          onClick={() => router.push("/dashboard/voice/supervise")}
          style={{
            display: "flex", alignItems: "center", gap: 10, width: "100%",
            padding: "12px 16px", borderRadius: 12, border: `1px solid ${RED}40`,
            background: `${RED}08`, cursor: "pointer", textAlign: "left",
          }}
        >
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: RED, animation: "pulse 1.5s infinite", flexShrink: 0 }} />
          <span style={{ fontSize: 13, fontWeight: 600, color: RED }}>{rooms.length} live call{rooms.length !== 1 ? "s" : ""} in progress</span>
          <span style={{ fontSize: 12, color: TEXT_FAINT }}>Tap to supervise</span>
          <ArrowUpRight style={{ width: 14, height: 14, color: RED, marginLeft: "auto" }} />
        </button>
      )}

      {/* Stats strip */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
        {[
          { label: "Total calls", value: stats.total,   color: TEXT   },
          { label: "Booked",      value: stats.booked,  color: GREEN  },
          { label: "Ordered",     value: stats.ordered, color: VIOLET },
          { label: "Enquiries",   value: stats.enquiry, color: AMBER  },
        ].map(({ label, value, color }) => (
          <div key={label} style={{ padding: "14px 16px", borderRadius: 14, background: CARD_BG, border: `1px solid ${CARD_BORDER}` }}>
            <div style={{ fontSize: 24, fontWeight: 700, color, lineHeight: 1 }}>{value}</div>
            <div style={{ fontSize: 10.5, color: TEXT_FAINT, marginTop: 3 }}>{label}</div>
          </div>
        ))}
      </div>

      {/* Call list */}
      {calls.length === 0 ? (
        <div style={{ textAlign: "center", padding: "48px 0", color: TEXT_FAINT }}>
          <Phone style={{ width: 32, height: 32, margin: "0 auto 10px", opacity: 0.3 }} />
          <p style={{ fontSize: 13 }}>No calls yet. Your voice agent will log calls here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {calls.map(c => <CallCard key={c.id} call={c} />)}
        </div>
      )}
    </div>
  )
}

// ── Reviews Agent tab (inline, same as AutopilotTab in reviews page) ──
function ReviewsAgentTab() {
  const [data, setData]       = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get("/v1/gmb/autopilot/activity")
      .then(r => setData(r.data.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) return (
    <div className="space-y-3">
      {[...Array(3)].map((_, i) => (
        <div key={i} className="h-24 rounded-2xl animate-pulse" style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}` }} />
      ))}
    </div>
  )

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12 }}>
        {[
          { label: "AI replies this month", value: data?.stats?.repliesThisMonth ?? 0, icon: MessageSquare, color: GREEN  },
          { label: "AI posts this month",   value: data?.stats?.postsThisMonth   ?? 0, icon: FileText,      color: VIOLET },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} style={{ padding: "18px 20px", borderRadius: 16, background: CARD_BG, border: `1px solid ${CARD_BORDER}`, display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: `${color}15`, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon style={{ width: 18, height: 18, color }} />
            </div>
            <div>
              <div style={{ fontSize: 26, fontWeight: 700, color: TEXT, lineHeight: 1 }}>{value}</div>
              <div style={{ fontSize: 11, color: TEXT_FAINT, marginTop: 2 }}>{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent auto-replies */}
      <div>
        <div style={{ fontSize: 10, fontWeight: 700, color: TEXT_FAINT, textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 10 }}>
          Recent auto-replies
        </div>
        {!data?.recentReplies?.length ? (
          <div style={{ textAlign: "center", padding: "32px 0", borderRadius: 16, background: CARD_BG, border: `1px solid ${CARD_BORDER}`, color: TEXT_FAINT }}>
            <Bot style={{ width: 28, height: 28, margin: "0 auto 8px", opacity: 0.3 }} />
            <p style={{ fontSize: 12 }}>No auto-replies yet. Enable AI replies on your location settings.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {data.recentReplies.map((r, i) => (
              <div key={i} style={{ padding: "14px 16px", borderRadius: 14, background: CARD_BG, border: `1px solid ${CARD_BORDER}` }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: TEXT }}>{r.reviewer || "Anonymous"}</span>
                    <div style={{ display: "flex", gap: 2 }}>
                      {[1,2,3,4,5].map(s => (
                        <Star key={s} style={{ width: 11, height: 11, fill: s <= r.rating ? "#F59E0B" : "none", color: s <= r.rating ? "#F59E0B" : "#D1D5DB" }} />
                      ))}
                    </div>
                  </div>
                  <span style={{ fontSize: 10, color: TEXT_FAINT }}>
                    {r.replied_at ? new Date(r.replied_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : ""}
                  </span>
                </div>
                {r.review && <p style={{ fontSize: 12, color: TEXT_MUTED, fontStyle: "italic", marginBottom: 8, lineHeight: 1.5 }}>"{r.review}"</p>}
                {r.reply_text && (
                  <div style={{ padding: "9px 11px", borderRadius: 10, background: `${GREEN}08`, border: `1px solid ${GREEN}25` }}>
                    <div style={{ fontSize: 9, fontWeight: 700, color: GREEN, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 3 }}>AI Reply</div>
                    <p style={{ fontSize: 12, color: TEXT, lineHeight: 1.5, margin: 0 }}>{r.reply_text}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent auto-posts */}
      {!!data?.recentPosts?.length && (
        <div>
          <div style={{ fontSize: 10, fontWeight: 700, color: TEXT_FAINT, textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 10 }}>
            Recent auto-posts
          </div>
          <div className="space-y-3">
            {data.recentPosts.map((p, i) => (
              <div key={i} style={{ padding: "12px 16px", borderRadius: 14, background: CARD_BG, border: `1px solid ${CARD_BORDER}` }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                  <span style={{ fontSize: 11, color: TEXT_FAINT }}>{p.location_title || "Your location"}</span>
                  <span style={{ fontSize: 10, color: TEXT_FAINT }}>{p.created_at ? new Date(p.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : ""}</span>
                </div>
                <p style={{ fontSize: 13, color: TEXT, lineHeight: 1.5, margin: 0 }}>{p.summary}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Main page ──────────────────────────────────────────────────────
const TABS = [
  { key: "voice",   label: "Voice Calls",   icon: Phone        },
  { key: "reviews", label: "Reviews Agent", icon: Star         },
  { key: "swiggy",  label: "Swiggy Chats",  icon: MessageSquare },
]

export default function CopilotPage() {
  const router   = useRouter()
  const [tab, setTab] = useState("voice")
  const [pulse, setPulse] = useState(true)

  useEffect(() => {
    if (!localStorage.getItem("retilo_token")) { router.replace("/auth"); return }
    const t = setInterval(() => setPulse(v => !v), 2000)
    return () => clearInterval(t)
  }, [router])

  return (
    <DashboardPageLayout
      title="Vigil"
      subtitle="Everything your agents said, did, and decided — while you were away"
      actions={
        <div style={{ display: "flex", alignItems: "center", gap: 7, padding: "5px 11px", borderRadius: 100, background: `${GREEN}12`, border: `1px solid ${GREEN}30` }}>
          <span style={{ width: 7, height: 7, borderRadius: "50%", background: GREEN, opacity: pulse ? 1 : 0.4, transition: "opacity 0.6s" }} />
          <span style={{ fontSize: 11, fontWeight: 700, color: GREEN, letterSpacing: "0.03em" }}>Agent active</span>
        </div>
      }
    >
      <div style={{ maxWidth: 820, margin: "0 auto", padding: "24px 32px 60px" }}>

        {/* Tab switcher */}
        <div style={{ display: "flex", gap: 4, padding: 4, borderRadius: 14, background: "oklch(0.94 0.005 350)", width: "fit-content", marginBottom: 24 }}>
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              style={{
                display: "flex", alignItems: "center", gap: 6, padding: "7px 16px",
                borderRadius: 10, border: "none", cursor: "pointer", fontSize: 12, fontWeight: 600,
                transition: "all 0.15s",
                background: tab === key ? CARD_BG : "transparent",
                color: tab === key ? TEXT : TEXT_MUTED,
                boxShadow: tab === key ? "0 1px 4px rgba(0,0,0,0.08)" : "none",
              }}
            >
              <Icon style={{ width: 13, height: 13 }} />
              {label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        {tab === "voice"   && <VoiceTab />}
        {tab === "reviews" && <ReviewsAgentTab />}
        {tab === "swiggy"  && (
          <div style={{ textAlign: "center", padding: "64px 0", color: TEXT_FAINT }}>
            <MessageSquare style={{ width: 36, height: 36, margin: "0 auto 12px", opacity: 0.25 }} />
            <p style={{ fontSize: 14, fontWeight: 600, color: TEXT_MUTED, marginBottom: 6 }}>Swiggy chat logs coming soon</p>
            <p style={{ fontSize: 12 }}>Booking conversations from Swiggy Dineout will appear here.</p>
          </div>
        )}

      </div>

      <style>{`@keyframes pulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.4;transform:scale(0.75)} }`}</style>
    </DashboardPageLayout>
  )
}
