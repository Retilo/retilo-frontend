"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { DashboardPageLayout } from "@/components/dashboard/page-layout"
import { motion, AnimatePresence } from "motion/react"
import {
  Zap, Brain, Cpu, Phone, CheckCircle2, XCircle,
  Play, Loader2, ChevronRight, Clock, AlertCircle,
  ShoppingBag, TrendingUp, BarChart2, Wifi, WifiOff,
} from "lucide-react"

// ── Color tokens (match dashboard system) ─────────────────────────
const PINK       = "oklch(0.58 0.24 350)"
const CARD_BG    = "oklch(1 0 0)"
const CARD_BORDER= "oklch(0.91 0.008 350)"
const TEXT       = "oklch(0.14 0.008 270)"
const TEXT_MUTED = "oklch(0.55 0.008 270)"
const TEXT_FAINT = "oklch(0.65 0.008 270)"
const BG         = "oklch(0.985 0.003 350)"

// ── API ───────────────────────────────────────────────────────────
const BASE_URL = process.env.NEXT_PUBLIC_SERVER_BASE_URL ?? "https://api.retilo.com"

function getToken() {
  if (typeof window === "undefined") return ""
  return localStorage.getItem("retilo_token") ?? ""
}

// ── Types ─────────────────────────────────────────────────────────
type StageId = "signal" | "plan" | "dispatch" | "outcome"
type StageStatus = "idle" | "active" | "done" | "error"

interface StageState {
  status: StageStatus
  detail?: string
  at?: string
}

interface AgentEvent {
  id: string
  runId: string
  type: string
  payload: Record<string, unknown>
  at: string
}

// ── Stage definitions ─────────────────────────────────────────────
const STAGE_DEFS: Array<{
  id:    StageId
  label: string
  icon:  React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  color: string
  glow:  string
  desc:  string
}> = [
  { id: "signal",   label: "Signal",    icon: Zap,          color: "#F59E0B", glow: "rgba(245,158,11,0.35)",   desc: "Demand intelligence" },
  { id: "plan",     label: "Plan",      icon: Brain,         color: "#8B5CF6", glow: "rgba(139,92,246,0.35)",   desc: "AI reasoning" },
  { id: "dispatch", label: "Dispatch",  icon: Cpu,           color: "#3B82F6", glow: "rgba(59,130,246,0.35)",   desc: "Specialist activated" },
  { id: "outcome",  label: "Outcome",   icon: CheckCircle2,  color: "#10B981", glow: "rgba(16,185,129,0.35)",   desc: "Result" },
]

function eventToStage(type: string): StageId | null {
  if (type === "signal_detected")                           return "signal"
  if (type === "plan_created")                              return "plan"
  if (type === "action_started" || type === "approval_requested") return "dispatch"
  if (type === "action_completed" || type === "action_failed")    return "outcome"
  return null
}

// ── Pipeline node ─────────────────────────────────────────────────
function PipelineNode({
  def, state, isLast,
}: {
  def:    typeof STAGE_DEFS[0]
  state:  StageState
  isLast: boolean
}) {
  const Icon = def.icon
  const { status } = state
  const isIdle   = status === "idle"
  const isActive = status === "active"
  const isDone   = status === "done"
  const isError  = status === "error"

  return (
    <div className="flex items-center">
      <div className="flex flex-col items-center gap-3 w-24">

        {/* Outer ring + node */}
        <div className="relative">
          {/* Animated outer ring for active state */}
          {isActive && (
            <motion.div
              animate={{ scale: [1, 1.35, 1], opacity: [0.6, 0, 0.6] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
              className="absolute inset-0 rounded-full"
              style={{ background: def.color, zIndex: 0 }}
            />
          )}

          <motion.div
            animate={
              isActive ? { boxShadow: [`0 0 0px ${def.glow}`, `0 0 24px ${def.glow}`, `0 0 0px ${def.glow}`] }
              : isDone  ? { boxShadow: `0 0 16px ${def.glow}` }
              : {}
            }
            transition={isActive ? { duration: 1.6, repeat: Infinity } : { duration: 0.4 }}
            className="relative w-16 h-16 rounded-full flex items-center justify-center transition-all duration-500"
            style={{
              background: isIdle  ? "white"              :
                          isError ? "#FEF2F2"             :
                          isDone  ? `${def.color}18`      :
                                    `${def.color}15`,
              border: `2px solid ${isIdle ? `${def.color}35` : isError ? "#EF4444" : def.color}`,
              zIndex: 1,
            }}
          >
            {isDone ? (
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300 }}>
                <CheckCircle2 className="w-6 h-6" style={{ color: def.color }} />
              </motion.div>
            ) : isError ? (
              <XCircle className="w-6 h-6" style={{ color: "#EF4444" }} />
            ) : isActive ? (
              <motion.div
                animate={def.id === "plan" ? { rotate: 360 } : { scale: [1, 1.2, 1] }}
                transition={def.id === "plan" ? { duration: 2, repeat: Infinity, ease: "linear" } : { duration: 1, repeat: Infinity }}
              >
                <Icon className="w-6 h-6" style={{ color: def.color }} />
              </motion.div>
            ) : (
              <Icon className="w-6 h-6" style={{ color: `${def.color}70` }} />
            )}
          </motion.div>
        </div>

        {/* Label */}
        <div className="text-center">
          <div
            className="text-[12px] font-semibold"
            style={{ color: isIdle ? TEXT_MUTED : TEXT }}
          >
            {def.label}
          </div>
          <div
            className="text-[10px] mt-0.5 leading-tight"
            style={{ color: TEXT_FAINT }}
          >
            {isActive ? (
              <motion.span animate={{ opacity: [1, 0.4, 1] }} transition={{ duration: 1, repeat: Infinity }}>
                running…
              </motion.span>
            ) : (isDone || isError) && state.detail ? (
              state.detail
            ) : (
              def.desc
            )}
          </div>
        </div>
      </div>

      {/* Connector */}
      {!isLast && (
        <div className="flex items-center pb-9 mx-1">
          <div className="relative w-14 h-[2px] overflow-hidden rounded-full" style={{ background: `${def.color}20` }}>
            {/* Fill bar when done */}
            <motion.div
              className="absolute inset-y-0 left-0 rounded-full"
              animate={{ width: isDone ? "100%" : "0%" }}
              transition={{ duration: 0.5 }}
              style={{ background: def.color }}
            />
            {/* Traveling dot when active */}
            {isActive && (
              <motion.div
                className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full"
                animate={{ left: ["-12px", "56px"] }}
                transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }}
                style={{ background: def.color }}
              />
            )}
          </div>
          <ChevronRight
            className="w-3.5 h-3.5 -ml-0.5"
            style={{ color: isDone ? def.color : `${def.color}30` }}
          />
        </div>
      )}
    </div>
  )
}

// ── Signal summary card ────────────────────────────────────────────
function SignalCard({ payload }: { payload: Record<string, unknown> | null }) {
  if (!payload) return null
  const signals = payload.signals as Record<string, unknown> | null

  return (
    <div className="rounded-xl p-4 space-y-2.5" style={{ background: "#FFFBEB", border: "1px solid #FDE68A" }}>
      <div className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "#D97706" }}>
        Demand Signals
      </div>
      {signals ? (
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(signals as Record<string, unknown>).slice(0, 6).map(([k, v]) => (
            <div key={k} className="flex items-center gap-1.5">
              <div className="w-1 h-1 rounded-full" style={{ background: "#F59E0B" }} />
              <span className="text-[11px]" style={{ color: TEXT }}>
                <span style={{ color: TEXT_MUTED }}>{k}:</span> {String(v)}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-[11px]" style={{ color: TEXT_MUTED }}>No signal data</div>
      )}
    </div>
  )
}

// ── Plan card ─────────────────────────────────────────────────────
function PlanCard({ payload }: { payload: Record<string, unknown> | null }) {
  if (!payload) return null
  const { reasoning, urgency, actions } = payload as {
    reasoning?: string
    urgency?: string
    actions?: Array<{ id: string; specialist: string; requiresApproval: boolean }>
  }

  const urgencyColor =
    urgency === "high"   ? "#EF4444" :
    urgency === "medium" ? "#F59E0B" :
    urgency === "low"    ? "#10B981" : "#6B7280"

  return (
    <div className="rounded-xl p-4 space-y-3" style={{ background: "#F5F3FF", border: "1px solid #DDD6FE" }}>
      <div className="flex items-center justify-between">
        <div className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "#7C3AED" }}>
          Supervisor Plan
        </div>
        {urgency && (
          <span className="text-[9.5px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-md" style={{ color: urgencyColor, background: `${urgencyColor}18` }}>
            {urgency}
          </span>
        )}
      </div>
      {reasoning && (
        <p className="text-[11.5px] leading-relaxed" style={{ color: TEXT }}>
          {reasoning}
        </p>
      )}
      {actions && actions.length > 0 && (
        <div className="space-y-1.5 pt-1">
          {actions.map((a, i) => (
            <div key={a.id || i} className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "#8B5CF6" }} />
              <span className="text-[11px] font-medium" style={{ color: TEXT_MUTED }}>
                {a.specialist}
              </span>
              {a.requiresApproval && (
                <span className="text-[9px] px-1.5 py-0.5 rounded" style={{ color: "#D97706", background: "#FEF3C7" }}>needs approval</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Dispatch card ─────────────────────────────────────────────────
function DispatchCard({ payload }: { payload: Record<string, unknown> | null }) {
  if (!payload) return null
  const { specialist, objective } = payload as { specialist?: string; objective?: string }

  return (
    <div className="rounded-xl p-4 space-y-2.5" style={{ background: "#EFF6FF", border: "1px solid #BFDBFE" }}>
      <div className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "#1D4ED8" }}>
        Specialist Activated
      </div>
      {specialist && (
        <div className="text-[13px] font-semibold" style={{ color: TEXT }}>
          {specialist.charAt(0).toUpperCase() + specialist.slice(1)}Agent
        </div>
      )}
      {objective && (
        <p className="text-[11.5px] leading-relaxed" style={{ color: TEXT_MUTED }}>
          {objective}
        </p>
      )}
    </div>
  )
}

// ── Outcome card ──────────────────────────────────────────────────
function OutcomeCard({ payload, isError }: { payload: Record<string, unknown> | null; isError: boolean }) {
  if (!payload) return null
  const accent = isError ? "#EF4444" : "#10B981"
  const result = payload.result as Record<string, unknown> | undefined

  return (
    <div className="rounded-xl p-4 space-y-2.5" style={{ background: isError ? "#FEF2F2" : "#F0FDF4", border: `1px solid ${isError ? "#FECACA" : "#BBF7D0"}` }}>
      <div className="text-[10px] font-bold uppercase tracking-widest" style={{ color: isError ? "#DC2626" : "#15803D" }}>
        {isError ? "Failed" : "Completed"}
      </div>
      {!!result?.status && (
        <div className="text-[13px] font-semibold" style={{ color: TEXT }}>
          {String(result.status)}
        </div>
      )}
      {!!result?.postText && (
        <p className="text-[11.5px] leading-relaxed italic" style={{ color: TEXT_MUTED }}>
          &ldquo;{String(result.postText)}&rdquo;
        </p>
      )}
      {!!payload.error && (
        <p className="text-[11.5px]" style={{ color: "#DC2626" }}>{String(payload.error)}</p>
      )}
    </div>
  )
}

// ── Event log entry ───────────────────────────────────────────────
function EventRow({ event, index }: { event: AgentEvent; index: number }) {
  const colors: Record<string, string> = {
    signal_detected:    "#F59E0B",
    plan_created:       "#8B5CF6",
    action_started:     "#3B82F6",
    approval_requested: "#F97316",
    action_completed:   "#10B981",
    action_failed:      "#EF4444",
  }
  const color = colors[event.type] ?? "#6B7280"
  const timeStr = new Date(event.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })

  return (
    <motion.div
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3, delay: index * 0.06 }}
      className="flex items-start gap-2.5 py-2 border-b"
      style={{ borderColor: CARD_BORDER }}
    >
      <div className="w-1.5 h-1.5 rounded-full mt-1 flex-shrink-0" style={{ background: color }} />
      <div className="flex-1 min-w-0">
        <span className="text-[11px] font-mono font-medium" style={{ color }}>
          {event.type}
        </span>
        {!!event.payload?.specialist && (
          <span className="text-[10px] ml-1.5" style={{ color: TEXT_FAINT }}>
            [{String(event.payload.specialist)}]
          </span>
        )}
      </div>
      <span className="text-[9.5px] font-mono flex-shrink-0" style={{ color: TEXT_FAINT }}>
        {timeStr}
      </span>
    </motion.div>
  )
}

// ── Main page ─────────────────────────────────────────────────────
export default function AgentPipelinePage() {
  const [runId,       setRunId]       = useState<string | null>(null)
  const [events,      setEvents]      = useState<AgentEvent[]>([])
  const [pipeline,    setPipeline]    = useState<Record<StageId, StageState>>({
    signal:   { status: "idle" },
    plan:     { status: "idle" },
    dispatch: { status: "idle" },
    outcome:  { status: "idle" },
  })
  const [activeStage, setActiveStage] = useState<StageId | null>(null)
  const [streamLive,  setStreamLive]  = useState(false)
  const [triggering,  setTriggering]  = useState(false)
  const [error,       setError]       = useState<string | null>(null)
  const logRef        = useRef<HTMLDivElement>(null)
  const readerRef     = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null)
  const abortRef      = useRef<AbortController | null>(null)

  // Auto-scroll event log
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [events])

  const applyEvent = useCallback((ev: AgentEvent) => {
    setEvents(prev => {
      if (prev.some(e => e.id === ev.id)) return prev
      return [...prev, ev]
    })

    const stageId = eventToStage(ev.type)
    if (!stageId) return

    const isError = ev.type === "action_failed"

    setPipeline(prev => {
      const next = { ...prev }

      // Mark all prior stages done
      const stageOrder: StageId[] = ["signal", "plan", "dispatch", "outcome"]
      const idx = stageOrder.indexOf(stageId)
      for (let i = 0; i < idx; i++) {
        if (next[stageOrder[i]].status === "active" || next[stageOrder[i]].status === "idle") {
          next[stageOrder[i]] = { ...next[stageOrder[i]], status: "done" }
        }
      }

      // Set current stage
      const detailMap: Record<string, string | undefined> = {
        signal_detected:    "Swiggy demand spike",
        plan_created:       (ev.payload?.urgency as string) ?? undefined,
        action_started:     (ev.payload?.specialist as string) ?? undefined,
        approval_requested: "awaiting approval",
        action_completed:   (ev.payload?.specialist as string) ?? undefined,
        action_failed:      "failed",
      }

      next[stageId] = {
        status: isError ? "error" : "done",
        detail: detailMap[ev.type],
        at:     ev.at,
      }

      return next
    })

    setActiveStage(stageId)
  }, [])

  // SSE stream using fetch (EventSource doesn't support custom headers)
  const startStream = useCallback(async (rid: string) => {
    abortRef.current?.abort()
    abortRef.current = new AbortController()

    setStreamLive(true)

    try {
      const res = await fetch(`${BASE_URL}/v1/agent/pipeline/stream?runId=${rid}`, {
        headers: {
          Authorization: `Bearer ${getToken()}`,
          Accept:        "text/event-stream",
        },
        signal: abortRef.current.signal,
      })

      if (!res.ok || !res.body) {
        setStreamLive(false)
        return
      }

      const reader  = res.body.getReader()
      readerRef.current = reader
      const decoder = new TextDecoder()
      let buffer    = ""
      let eventName = "message"

      while (true) {
        const { value, done } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split("\n")
        buffer = lines.pop() ?? ""

        for (const line of lines) {
          if (line.startsWith("event: ")) {
            eventName = line.slice(7).trim()
          } else if (line.startsWith("data: ")) {
            const raw = line.slice(6).trim()
            if (!raw) continue
            try {
              const data = JSON.parse(raw)
              if (eventName === "agent_event") applyEvent(data as AgentEvent)
            } catch (_) { /* malformed chunk */ }
            eventName = "message"
          }
        }
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name !== "AbortError") {
        console.error("SSE stream error", err)
      }
    } finally {
      setStreamLive(false)
    }
  }, [applyEvent])

  const handleFireDemo = async () => {
    setTriggering(true)
    setError(null)
    setEvents([])
    setPipeline({ signal: { status: "idle" }, plan: { status: "idle" }, dispatch: { status: "idle" }, outcome: { status: "idle" } })
    setActiveStage(null)
    abortRef.current?.abort()

    try {
      const res  = await fetch(`${BASE_URL}/v1/agent/demo/trigger`, {
        method:  "POST",
        headers: {
          Authorization:  `Bearer ${getToken()}`,
          "Content-Type": "application/json",
        },
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body?.message ?? "Trigger failed")

      const rid = body.data?.runId as string
      setRunId(rid)
      await startStream(rid)
    } catch (err: unknown) {
      setError((err as Error)?.message ?? "Unknown error")
    } finally {
      setTriggering(false)
    }
  }

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  // Find payloads for the detail panel
  const signalPayload   = events.find(e => e.type === "signal_detected")?.payload ?? null
  const planPayload     = events.find(e => e.type === "plan_created")?.payload ?? null
  const dispatchPayload = events.find(e => e.type === "action_started" || e.type === "approval_requested")?.payload ?? null
  const outcomePayload  = events.find(e => e.type === "action_completed" || e.type === "action_failed")?.payload ?? null
  const isOutcomeError  = !!events.find(e => e.type === "action_failed")

  const isComplete = pipeline.outcome.status === "done" || pipeline.outcome.status === "error"

  return (
    <DashboardPageLayout
      title="AI Pipeline"
      subtitle="Real-time view of the Swiggy agent"
      actions={
        <div className="flex items-center gap-3">
          {/* Stream status pill */}
          <div
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium"
            style={{
              background: streamLive ? "rgba(16,185,129,0.1)" : "oklch(0.94 0.005 350)",
              color:      streamLive ? "#10B981" : TEXT_MUTED,
              border:     `1px solid ${streamLive ? "rgba(16,185,129,0.25)" : CARD_BORDER}`,
            }}
          >
            {streamLive ? (
              <>
                <motion.div
                  animate={{ scale: [1, 1.4, 1] }}
                  transition={{ duration: 1, repeat: Infinity }}
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: "#10B981" }}
                />
                Live
              </>
            ) : (
              <>
                <WifiOff className="w-3 h-3" />
                Idle
              </>
            )}
          </div>

          {/* Fire demo button */}
          <button
            onClick={handleFireDemo}
            disabled={triggering || streamLive}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-semibold transition-all disabled:opacity-50 hover:opacity-90 active:scale-[0.97]"
            style={{ background: PINK }}
          >
            {triggering ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Running…
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Fire Demo
              </>
            )}
          </button>
        </div>
      }
    >
      <div className="p-6 space-y-5">

        {/* Error banner */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm"
              style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)", color: "#EF4444" }}
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Pipeline canvas */}
        <div
          className="rounded-2xl overflow-hidden"
          style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}` }}
        >
          {/* Top label bar */}
          <div
            className="flex items-center justify-between px-6 py-3 border-b"
            style={{ borderColor: CARD_BORDER, background: "oklch(0.975 0.004 350)" }}
          >
            <div className="flex items-center gap-2">
              <div className="flex gap-1">
                {["#FF5F57","#FFBD2E","#28C840"].map(c => (
                  <div key={c} className="w-2.5 h-2.5 rounded-full" style={{ background: c }} />
                ))}
              </div>
              <span className="text-[11px] font-medium ml-1" style={{ color: TEXT_MUTED }}>
                swiggy-ai-pipeline
              </span>
            </div>
            {runId && (
              <span className="text-[10px] font-mono" style={{ color: TEXT_FAINT }}>
                run:{runId.slice(0, 8)}
              </span>
            )}
            {triggering && (
              <div className="flex items-center gap-1.5">
                <Loader2 className="w-3 h-3 animate-spin" style={{ color: PINK }} />
                <span className="text-[11px]" style={{ color: TEXT_MUTED }}>Claude Sonnet reasoning…</span>
              </div>
            )}
            {isComplete && !triggering && (
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold"
                style={{ background: isOutcomeError ? "rgba(239,68,68,0.1)" : "rgba(16,185,129,0.1)", color: isOutcomeError ? "#EF4444" : "#10B981" }}
              >
                {isOutcomeError ? <XCircle className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                {isOutcomeError ? "Failed" : "Complete"}
              </div>
            )}
          </div>

          {/* Nodes */}
          <div className="flex items-start justify-center gap-0 py-10 px-6 overflow-x-auto">
            {STAGE_DEFS.map((def, i) => (
              <PipelineNode
                key={def.id}
                def={def}
                state={pipeline[def.id]}
                isLast={i === STAGE_DEFS.length - 1}
              />
            ))}
          </div>

          {/* Footer hint */}
          {!runId && !triggering && (
            <div
              className="flex items-center justify-center gap-2 py-3 border-t"
              style={{ borderColor: CARD_BORDER }}
            >
              <ShoppingBag className="w-3.5 h-3.5" style={{ color: TEXT_FAINT }} />
              <p className="text-[11px]" style={{ color: TEXT_FAINT }}>
                Press <strong style={{ color: TEXT_MUTED }}>Fire Demo</strong> to simulate a Swiggy demand spike
              </p>
            </div>
          )}
        </div>

        {/* Detail + event log grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

          {/* Stage detail panel */}
          <div
            className="rounded-2xl p-5 space-y-3 min-h-[220px]"
            style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}` }}
          >
            <div className="text-[10px] font-bold uppercase tracking-widest" style={{ color: TEXT_FAINT }}>
              Stage Detail
            </div>
            <AnimatePresence mode="wait">
              {activeStage === "signal" && signalPayload ? (
                <motion.div key="signal" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <SignalCard payload={signalPayload} />
                </motion.div>
              ) : activeStage === "plan" && planPayload ? (
                <motion.div key="plan" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <PlanCard payload={planPayload} />
                </motion.div>
              ) : activeStage === "dispatch" && dispatchPayload ? (
                <motion.div key="dispatch" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <DispatchCard payload={dispatchPayload} />
                </motion.div>
              ) : activeStage === "outcome" && outcomePayload ? (
                <motion.div key="outcome" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <OutcomeCard payload={outcomePayload} isError={isOutcomeError} />
                </motion.div>
              ) : (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col items-center justify-center h-32 gap-2"
                >
                  <TrendingUp className="w-6 h-6" style={{ color: "oklch(0.82 0.008 270)" }} />
                  <p className="text-xs" style={{ color: TEXT_FAINT }}>Stage details appear here as the pipeline runs</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Live event log */}
          <div
            className="rounded-2xl p-5 flex flex-col min-h-[220px]"
            style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}` }}
          >
            <div className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: TEXT_FAINT }}>
              Event Log
            </div>
            <div
              ref={logRef}
              className="flex-1 overflow-y-auto space-y-0 pr-1"
              style={{ maxHeight: "160px", scrollbarWidth: "thin" }}
            >
              {events.length === 0 ? (
                <div className="flex items-center justify-center h-20">
                  <p className="text-[11px]" style={{ color: TEXT_FAINT }}>No events yet</p>
                </div>
              ) : (
                events.map((ev, i) => <EventRow key={ev.id ?? i} event={ev} index={i} />)
              )}
            </div>
          </div>
        </div>

        {/* Business context strip */}
        <div
          className="rounded-2xl p-5"
          style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}` }}
        >
          <div className="text-[10px] font-bold uppercase tracking-widest mb-4" style={{ color: TEXT_FAINT }}>
            Demo Scenario
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Demand Score",    value: "87 / 100",    icon: TrendingUp,  color: "#F59E0B" },
              { label: "Empty Tables",    value: "8 tonight",    icon: BarChart2,   color: "#8B5CF6" },
              { label: "Signal",          value: "Weekend dinner", icon: Zap,       color: "#3B82F6" },
              { label: "Platform",        value: "Swiggy Dineout", icon: ShoppingBag, color: "#FC8019" },
            ].map(({ label, value, icon: Icon, color }) => (
              <div key={label} className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${color}14` }}>
                  <Icon className="w-4 h-4" style={{ color }} />
                </div>
                <div>
                  <div className="text-[11px]" style={{ color: TEXT_MUTED }}>{label}</div>
                  <div className="text-sm font-semibold" style={{ color: TEXT }}>{value}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </DashboardPageLayout>
  )
}
