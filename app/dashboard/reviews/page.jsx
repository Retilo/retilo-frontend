"use client"

// Reviews page — list GMB reviews, filter, AI reply, post
// API: GET /v1/gmb/reviews, POST /v1/gmb/reviews/:id/reply, POST /v1/gmb/reviews/:id/ai-reply

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { Star, Sparkles, Send, RefreshCw, ChevronDown, Bot, FileText, MessageSquare } from "lucide-react"
import { DashboardPageLayout } from "@/components/dashboard/page-layout"
import { ModuleHelper } from "@/components/module-helper"
import { api } from "@/lib/api"

const PINK = "oklch(0.58 0.24 350)"
const CARD_BG = "oklch(1 0 0)"
const CARD_BORDER = "oklch(0.91 0.008 350)"
const TEXT = "oklch(0.14 0.008 270)"
const TEXT_MUTED = "oklch(0.55 0.008 270)"
const TEXT_FAINT = "oklch(0.65 0.008 270)"
const INPUT_BG = "oklch(0.96 0.005 350)"
const INPUT_BORDER = "oklch(0.90 0.008 350)"

// ── Review card ────────────────────────────────────────────────
function ReviewCard({ review, onAiReply, onPostReply }) {
  // The reply/ai-reply endpoints resolve by the Google review_id, not the numeric PK.
  const reviewId = review.review_id ?? review.reviewId ?? review.id
  const existingReply = review.review_reply ?? review.reply?.comment ?? null
  const [expanded, setExpanded] = useState(false)
  const [draft, setDraft] = useState(existingReply ?? "")
  const [generating, setGenerating] = useState(false)
  const [posting, setPosting] = useState(false)
  const [posted, setPosted] = useState(!!existingReply)

  const handleAiDraft = async () => {
    setGenerating(true)
    try {
      const res = await onAiReply(reviewId)
      setDraft(res.replyText)
      setExpanded(true)
    } finally {
      setGenerating(false)
    }
  }

  const handlePost = async () => {
    if (!draft.trim()) return
    setPosting(true)
    try {
      await onPostReply(reviewId, draft)
      setPosted(true)
    } finally {
      setPosting(false)
    }
  }

  const starColor = review.rating >= 4 ? "#F59E0B" : review.rating <= 2 ? "#EF4444" : "#F97316"

  return (
    <div
      className="rounded-2xl overflow-hidden transition-all hover:shadow-sm"
      style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}` }}
    >
      {/* Review header */}
      <div className="flex items-start gap-4 p-5">
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
          style={{ background: `${PINK}15` }}
        >
          <span className="text-sm font-bold" style={{ color: PINK }}>
            {(review.reviewer ?? review.reviewerDisplayName ?? "?")[0].toUpperCase()}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-medium" style={{ color: TEXT }}>
              {review.reviewer ?? review.reviewerDisplayName ?? "Anonymous"}
            </span>
            <div className="flex">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  className="w-3 h-3"
                  style={{
                    fill: i < review.rating ? starColor : "transparent",
                    color: i < review.rating ? starColor : "oklch(0.80 0.005 270)",
                  }}
                />
              ))}
            </div>
            {review.review_time && (
              <span className="text-[10px] ml-auto" style={{ color: TEXT_FAINT }}>
                {new Date(review.review_time).toLocaleDateString()}
              </span>
            )}
          </div>
          <p className="text-sm leading-relaxed line-clamp-3" style={{ color: TEXT_MUTED }}>
            {review.review ?? review.comment ?? "No comment."}
          </p>
        </div>

        <div
          className="px-2.5 py-1 rounded-full text-[10px] font-semibold flex-shrink-0"
          style={posted
            ? { background: "oklch(0.60 0.20 160 / 12%)", color: "oklch(0.42 0.18 160)" }
            : { background: `${PINK}12`, color: PINK }
          }
        >
          {posted ? "Replied" : "Pending"}
        </div>
      </div>

      {/* Existing reply */}
      {existingReply && !expanded && (
        <div
          className="mx-5 mb-4 rounded-xl p-3 text-xs"
          style={{ background: "oklch(0.60 0.20 160 / 8%)", border: "1px solid oklch(0.60 0.20 160 / 20%)", color: TEXT_MUTED }}
        >
          <span className="font-medium" style={{ color: "oklch(0.42 0.18 160)" }}>Your reply: </span>
          {existingReply}
        </div>
      )}

      {/* Reply composer */}
      {!posted && (
        <div className="px-5 pb-5 space-y-2">
          {expanded && (
            <textarea
              rows={3}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Write your reply…"
              className="w-full rounded-xl text-sm px-3 py-2.5 outline-none resize-none transition-colors"
              style={{
                background: INPUT_BG,
                border: `1px solid ${INPUT_BORDER}`,
                color: TEXT,
              }}
              onFocus={e => e.target.style.borderColor = PINK}
              onBlur={e => e.target.style.borderColor = INPUT_BORDER}
            />
          )}
          <div className="flex items-center gap-2">
            <button
              onClick={handleAiDraft}
              disabled={generating}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all disabled:opacity-60"
              style={{
                background: `${PINK}12`,
                border: `1px solid ${PINK}30`,
                color: PINK,
              }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {generating ? "Generating…" : "AI Draft"}
            </button>
            {expanded && (
              <button
                onClick={handlePost}
                disabled={posting || !draft.trim()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white text-xs font-medium transition-all disabled:opacity-60 ml-auto hover:opacity-90"
                style={{ background: PINK }}
              >
                <Send className="w-3.5 h-3.5" />
                {posting ? "Posting…" : "Post Reply"}
              </button>
            )}
            {!expanded && (
              <button
                onClick={() => setExpanded(true)}
                className="text-xs ml-auto transition-colors hover:opacity-75"
                style={{ color: TEXT_MUTED }}
              >
                Write reply
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Autopilot tab ──────────────────────────────────────────────
function AutopilotTab() {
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
      {[...Array(4)].map((_, i) => (
        <div key={i} className="h-24 rounded-2xl animate-pulse" style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}` }} />
      ))}
    </div>
  )

  const GREEN = "oklch(0.50 0.18 145)"
  const PURPLE = "oklch(0.50 0.22 290)"

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        {[
          { label: "AI replies this month", value: data?.stats?.repliesThisMonth ?? 0, icon: MessageSquare, color: GREEN },
          { label: "AI posts this month",   value: data?.stats?.postsThisMonth   ?? 0, icon: FileText,      color: PURPLE },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="rounded-2xl p-5 flex items-center gap-4" style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}` }}>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${color}18` }}>
              <Icon className="w-5 h-5" style={{ color }} />
            </div>
            <div>
              <div className="text-2xl font-bold" style={{ color: TEXT }}>{value}</div>
              <div className="text-xs mt-0.5" style={{ color: TEXT_MUTED }}>{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent AI replies */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <MessageSquare className="w-4 h-4" style={{ color: GREEN }} />
          <span className="text-sm font-semibold" style={{ color: TEXT }}>Recent auto-replies</span>
          <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: `${GREEN}15`, color: GREEN }}>
            {data?.recentReplies?.length ?? 0}
          </span>
        </div>
        {!data?.recentReplies?.length ? (
          <div className="text-center py-10 rounded-2xl" style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}`, color: TEXT_FAINT }}>
            <Bot className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No auto-replies yet — enable AI replies on your location settings</p>
          </div>
        ) : (
          <div className="space-y-3">
            {data.recentReplies.map((r, i) => (
              <div key={i} className="rounded-2xl p-4 space-y-3" style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}` }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium" style={{ color: TEXT }}>{r.reviewer || "Anonymous"}</span>
                    <div className="flex gap-0.5">
                      {[1,2,3,4,5].map(s => (
                        <Star key={s} className="w-3 h-3" fill={s <= r.rating ? "#F59E0B" : "none"} stroke={s <= r.rating ? "#F59E0B" : "#D1D5DB"} />
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full" style={{ background: GREEN }} />
                    <span className="text-[10px] font-medium" style={{ color: GREEN }}>Auto-replied</span>
                    <span className="text-[10px]" style={{ color: TEXT_FAINT }}>
                      {r.replied_at ? new Date(r.replied_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : ""}
                    </span>
                  </div>
                </div>
                {r.review && (
                  <p className="text-xs leading-relaxed italic" style={{ color: TEXT_MUTED }}>"{r.review}"</p>
                )}
                {r.reply_text && (
                  <div className="rounded-xl p-3" style={{ background: `${GREEN}08`, border: `1px solid ${GREEN}25` }}>
                    <div className="text-[10px] font-semibold uppercase tracking-wide mb-1" style={{ color: GREEN }}>AI Reply</div>
                    <p className="text-xs leading-relaxed" style={{ color: TEXT }}>{r.reply_text}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent AI posts */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <FileText className="w-4 h-4" style={{ color: PURPLE }} />
          <span className="text-sm font-semibold" style={{ color: TEXT }}>Recent auto-posts</span>
          <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: `${PURPLE}15`, color: PURPLE }}>
            {data?.recentPosts?.length ?? 0}
          </span>
        </div>
        {!data?.recentPosts?.length ? (
          <div className="text-center py-10 rounded-2xl" style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}`, color: TEXT_FAINT }}>
            <FileText className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No auto-posts yet — the agent posts weekly to your GMB</p>
          </div>
        ) : (
          <div className="space-y-3">
            {data.recentPosts.map((p, i) => (
              <div key={i} className="rounded-2xl p-4 space-y-2" style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}` }}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium" style={{ color: TEXT_MUTED }}>{p.location_title || "Your location"}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] px-2 py-0.5 rounded-full" style={{
                      background: p.state === "LIVE" ? `${GREEN}15` : "oklch(0.94 0.005 350)",
                      color: p.state === "LIVE" ? GREEN : TEXT_FAINT,
                    }}>
                      {p.state || "posted"}
                    </span>
                    <span className="text-[10px]" style={{ color: TEXT_FAINT }}>
                      {p.created_at ? new Date(p.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : ""}
                    </span>
                  </div>
                </div>
                <p className="text-sm leading-relaxed" style={{ color: TEXT }}>{p.summary}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default function ReviewsPage() {
  const router = useRouter()
  const [activeTab, setActiveTab]   = useState("reviews")
  const [reviews, setReviews]       = useState([])
  const [locations, setLocations]   = useState([])
  const [selectedLocation, setSelectedLocation] = useState("all")
  const [filterReplied, setFilterReplied]       = useState("all")
  const [loading, setLoading]       = useState(true)
  const [syncing, setSyncing]       = useState(false)

  useEffect(() => {
    if (!localStorage.getItem("retilo_token")) { router.replace("/auth"); return }
    api.get("/v1/gmb/locations")
      .then(res => setLocations(res.data.data ?? []))
      .catch(() => {})
  }, [router])

  const loadReviews = useCallback(async () => {
    setLoading(true)
    try {
      const params = {}
      if (selectedLocation !== "all") params.locationId = selectedLocation
      else if (locations.length > 0) params.locationIds = locations.map(l => l.google_location_id).join(",")
      if (filterReplied !== "all") params.replied = filterReplied === "replied"
      const res = await api.get("/v1/gmb/reviews", { params })
      setReviews(res.data.data ?? [])
    } catch {
      setReviews([])
    } finally {
      setLoading(false)
    }
  }, [selectedLocation, filterReplied, locations])

  useEffect(() => { if (locations.length > 0 || selectedLocation !== "all") loadReviews() }, [loadReviews])

  const handleSyncAll = async () => {
    setSyncing(true)
    try {
      await api.post("/v1/gmb/reviews/sync/all")
      await loadReviews()
    } finally {
      setSyncing(false)
    }
  }

  const handleAiReply = async (reviewId) => {
    const res = await api.post(`/v1/gmb/reviews/${reviewId}/ai-reply`, { send: false })
    return res.data.data
  }

  const handlePostReply = async (reviewId, replyText) => {
    await api.post(`/v1/gmb/reviews/${reviewId}/reply`, { replyText })
  }

  const unrepliedCount = reviews.filter(r => !r.review_reply && !r.reply).length

  return (
    <DashboardPageLayout
      title="Reviews"
      subtitle={`${reviews.length} reviews · ${unrepliedCount} need attention`}
      actions={
        <button
          onClick={handleSyncAll}
          disabled={syncing}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-all disabled:opacity-60"
          style={{
            border: `1px solid ${CARD_BORDER}`,
            background: CARD_BG,
            color: TEXT_MUTED,
          }}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
          Sync reviews
        </button>
      }
    >
      <div className="max-w-3xl mx-auto px-8 py-6 space-y-5">

        {/* Tab switcher */}
        <div className="flex gap-1 p-1 rounded-xl w-fit" style={{ background: "oklch(0.94 0.005 350)" }}>
          {[
            { key: "reviews",   label: "All Reviews", icon: Star },
            { key: "autopilot", label: "Autopilot",   icon: Bot  },
          ].map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all"
              style={activeTab === key
                ? { background: CARD_BG, color: TEXT, boxShadow: "0 1px 4px rgba(0,0,0,0.08)" }
                : { color: TEXT_MUTED }
              }
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {activeTab === "autopilot" ? <AutopilotTab /> : (<>

        <ModuleHelper
          moduleKey="reviews-v1"
          title="AI-powered review management"
          description="Retilo auto-drafts replies for every new review using your brand voice. Click 'AI reply' on any review to generate a response — edit if needed, then post directly to Google."
          rimVariant="default"
        />

        {/* Filters */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <select
              value={selectedLocation}
              onChange={e => setSelectedLocation(e.target.value)}
              className="appearance-none pl-3 pr-8 py-1.5 rounded-lg text-xs outline-none cursor-pointer"
              style={{ background: INPUT_BG, border: `1px solid ${INPUT_BORDER}`, color: TEXT_MUTED }}
            >
              <option value="all">All locations</option>
              {locations.map(l => <option key={l.id} value={l.google_location_id}>{l.title}</option>)}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 pointer-events-none" style={{ color: TEXT_FAINT }} />
          </div>

          {["all", "unreplied", "replied"].map(f => (
            <button
              key={f}
              onClick={() => setFilterReplied(f)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
              style={filterReplied === f
                ? { background: `${PINK}12`, color: PINK, border: `1px solid ${PINK}35` }
                : { color: TEXT_MUTED, border: "1px solid transparent" }
              }
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>

        {/* Reviews list */}
        {loading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-32 rounded-2xl animate-pulse" style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}` }} />
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <div className="text-center py-16" style={{ color: TEXT_FAINT }}>
            <Star className="w-8 h-8 mx-auto mb-3 opacity-30" />
            <p className="text-sm">No reviews found. Try syncing from Google.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {reviews.map((r) => (
              <ReviewCard
                key={r.id ?? r.reviewId}
                review={r}
                onAiReply={handleAiReply}
                onPostReply={handlePostReply}
              />
            ))}
          </div>
        )}
        </>)}
      </div>
    </DashboardPageLayout>
  )
}
