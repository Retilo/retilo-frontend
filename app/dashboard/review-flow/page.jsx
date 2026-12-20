"use client"

// Review Flow dashboard
// API: GET  /v1/review-flow/analytics
//      GET  /v1/review-flow/settings
//      PATCH /v1/review-flow/settings
//      GET  /v1/gmb/locations  (to check place_id status)
//      GET  /v1/nfc-orders/products
//      POST /v1/nfc-orders
//      GET  /v1/nfc-orders

import { useEffect, useState, useCallback, useRef } from "react"
import dynamic from "next/dynamic"
import {
  QrCode, Copy, Check, Download, Sparkles, Star,
  TrendingUp, Users, MousePointerClick, MessageSquare,
  Settings2, Plus, X, RefreshCw, AlertCircle, ExternalLink,
  ShoppingCart, Package, Truck, ChevronDown, ChevronUp, Nfc,
} from "lucide-react"
import { DashboardPageLayout } from "@/components/dashboard/page-layout"
import { api } from "@/lib/api"

// QR code renders only client-side
const QRCodeSVG = dynamic(() => import("qrcode.react").then(m => m.QRCodeSVG), { ssr: false })

// ── Design tokens (consistent with rest of dashboard) ─────────────
const PINK       = "oklch(0.58 0.24 350)"
const CARD_BG    = "oklch(1 0 0)"
const CARD_BORDER = "oklch(0.91 0.008 350)"
const TEXT       = "oklch(0.14 0.008 270)"
const TEXT_MUTED = "oklch(0.55 0.008 270)"
const TEXT_FAINT = "oklch(0.65 0.008 270)"
const INPUT_BG   = "oklch(0.97 0.004 350)"
const INPUT_BORDER = "oklch(0.90 0.008 350)"
const GREEN      = "oklch(0.50 0.18 145)"
const AMBER      = "oklch(0.55 0.18 75)"

const REVIEW_BASE = "https://book.retilo.io"

// ── Stat card ──────────────────────────────────────────────────────
function StatCard({ label, value, sub, icon: Icon, color }) {
  return (
    <div className="rounded-2xl p-5 flex flex-col gap-3" style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}` }}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide" style={{ color: TEXT_FAINT }}>{label}</span>
        <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: `${color}15` }}>
          <Icon className="w-3.5 h-3.5" style={{ color }} />
        </div>
      </div>
      <div>
        <p className="text-3xl font-bold tracking-tight" style={{ color: TEXT }}>{value ?? "—"}</p>
        {sub && <p className="text-xs mt-0.5" style={{ color: TEXT_MUTED }}>{sub}</p>}
      </div>
    </div>
  )
}

// ── Funnel bar ─────────────────────────────────────────────────────
function FunnelBar({ label, value, max, color }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs w-20 flex-shrink-0" style={{ color: TEXT_MUTED }}>{label}</span>
      <div className="flex-1 h-2 rounded-full" style={{ background: INPUT_BG }}>
        <div
          className="h-2 rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
      <span className="text-xs font-semibold w-8 text-right" style={{ color: TEXT }}>{value}</span>
    </div>
  )
}

// ── Highlight chip editor ──────────────────────────────────────────
function HighlightsEditor({ highlights, onChange }) {
  const [input, setInput] = useState("")

  const add = () => {
    const v = input.trim()
    if (v && !highlights.includes(v)) onChange([...highlights, v])
    setInput("")
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {highlights.map((h) => (
          <span
            key={h}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium"
            style={{ background: `${PINK}12`, color: PINK, border: `1px solid ${PINK}30` }}
          >
            {h}
            <button onClick={() => onChange(highlights.filter(x => x !== h))} className="hover:opacity-70">
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === "Enter" && add()}
          placeholder="Add highlight…"
          className="flex-1 px-3 py-2 rounded-xl text-sm outline-none"
          style={{ background: INPUT_BG, border: `1px solid ${INPUT_BORDER}`, color: TEXT }}
        />
        <button
          onClick={add}
          disabled={!input.trim()}
          className="px-3 py-2 rounded-xl text-sm font-medium flex items-center gap-1 disabled:opacity-40 transition-all"
          style={{ background: `${PINK}15`, color: PINK }}
        >
          <Plus className="w-3.5 h-3.5" />
          Add
        </button>
      </div>
    </div>
  )
}

// ── Status badge ───────────────────────────────────────────────────
const STATUS_STYLES = {
  pending:   { bg: `${AMBER}15`,  color: AMBER,  label: "Pending" },
  confirmed: { bg: "#6366f115",   color: "#6366f1", label: "Confirmed" },
  printing:  { bg: `${PINK}15`,   color: PINK,   label: "Printing" },
  shipped:   { bg: "#0ea5e915",   color: "#0ea5e9", label: "Shipped" },
  delivered: { bg: `${GREEN}15`,  color: GREEN,  label: "Delivered" },
}

function StatusBadge({ status }) {
  const s = STATUS_STYLES[status] || STATUS_STYLES.pending
  return (
    <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold" style={{ background: s.bg, color: s.color }}>
      {s.label}
    </span>
  )
}

// ── Order modal ─────────────────────────────────────────────────────
function OrderModal({ products, slug, onClose, onPlaced }) {
  const [productKey, setProductKey] = useState(products[0]?.key || "")
  const [qty, setQty]               = useState(1)
  const [form, setForm]             = useState({ name: "", phone: "", address: "", city: "", pincode: "" })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError]           = useState("")

  const selected = products.find(p => p.key === productKey)
  const total    = selected ? selected.unitPrice * qty : 0
  const f = (paise) => `₹${(paise / 100).toFixed(0)}`

  const handleSubmit = async () => {
    if (!form.name || !form.phone || !form.address || !form.city || !form.pincode) {
      setError("All delivery fields are required"); return
    }
    setSubmitting(true); setError("")
    try {
      await api.post("/v1/nfc-orders", {
        slug,
        productType: productKey,
        quantity: qty,
        deliveryName: form.name,
        deliveryPhone: form.phone,
        deliveryAddress: form.address,
        deliveryCity: form.city,
        deliveryPincode: form.pincode,
      })
      onPlaced()
    } catch (e) {
      setError(e.response?.data?.message || "Failed to place order")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.4)", backdropFilter: "blur(4px)" }}>
      <div className="w-full max-w-md rounded-3xl p-6 flex flex-col gap-5 max-h-[90vh] overflow-y-auto" style={{ background: CARD_BG }}>
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold" style={{ color: TEXT }}>Order NFC Card / Standee</h3>
          <button onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center hover:opacity-70" style={{ background: INPUT_BG }}>
            <X className="w-4 h-4" style={{ color: TEXT_MUTED }} />
          </button>
        </div>

        {/* Product picker */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-semibold" style={{ color: TEXT_MUTED }}>Choose product</label>
          {products.map(p => (
            <button
              key={p.key}
              onClick={() => setProductKey(p.key)}
              className="flex items-center gap-3 p-3.5 rounded-xl text-left transition-all border"
              style={{
                border: productKey === p.key ? `1.5px solid ${PINK}` : `1px solid ${CARD_BORDER}`,
                background: productKey === p.key ? `${PINK}08` : CARD_BG,
              }}
            >
              <Nfc className="w-5 h-5 flex-shrink-0" style={{ color: productKey === p.key ? PINK : TEXT_FAINT }} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold" style={{ color: TEXT }}>{p.label}</p>
                <p className="text-xs" style={{ color: TEXT_MUTED }}>{p.description}</p>
              </div>
              <span className="text-sm font-bold flex-shrink-0" style={{ color: productKey === p.key ? PINK : TEXT }}>{p.unitPriceFormatted}</span>
            </button>
          ))}
        </div>

        {/* Quantity */}
        <div>
          <label className="text-xs font-semibold mb-2 block" style={{ color: TEXT_MUTED }}>Quantity</label>
          <div className="flex items-center gap-3">
            <button onClick={() => setQty(q => Math.max(1, q - 1))} className="w-8 h-8 rounded-lg flex items-center justify-center hover:opacity-70" style={{ background: INPUT_BG }}>
              <ChevronDown className="w-4 h-4" style={{ color: TEXT_MUTED }} />
            </button>
            <span className="text-lg font-bold w-8 text-center" style={{ color: TEXT }}>{qty}</span>
            <button onClick={() => setQty(q => Math.min(50, q + 1))} className="w-8 h-8 rounded-lg flex items-center justify-center hover:opacity-70" style={{ background: INPUT_BG }}>
              <ChevronUp className="w-4 h-4" style={{ color: TEXT_MUTED }} />
            </button>
            <span className="ml-auto text-sm font-bold" style={{ color: PINK }}>Total: {f(total)}</span>
          </div>
        </div>

        {/* Delivery */}
        <div className="flex flex-col gap-3">
          <label className="text-xs font-semibold" style={{ color: TEXT_MUTED }}>Delivery details</label>
          {[
            { key: "name",    placeholder: "Contact name",        type: "text" },
            { key: "phone",   placeholder: "Phone number",        type: "tel"  },
            { key: "address", placeholder: "Full address",        type: "text" },
            { key: "city",    placeholder: "City",                type: "text" },
            { key: "pincode", placeholder: "PIN code",            type: "text" },
          ].map(f => (
            <input
              key={f.key}
              type={f.type}
              placeholder={f.placeholder}
              value={form[f.key]}
              onChange={e => setForm(prev => ({ ...prev, [f.key]: e.target.value }))}
              className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
              style={{ background: INPUT_BG, border: `1px solid ${INPUT_BORDER}`, color: TEXT }}
            />
          ))}
        </div>

        {error && <p className="text-xs" style={{ color: "oklch(0.52 0.22 25)" }}>{error}</p>}

        <button
          onClick={handleSubmit}
          disabled={submitting}
          className="w-full py-3.5 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 transition-all hover:opacity-80 disabled:opacity-50"
          style={{ background: PINK, color: "white" }}
        >
          <Package className="w-4 h-4" />
          {submitting ? "Placing order…" : `Place order — ${f(total)}`}
        </button>
        <p className="text-center text-xs" style={{ color: TEXT_FAINT }}>
          Payment on delivery · Pre-programmed to your review URL · Ships in 3-5 days
        </p>
      </div>
    </div>
  )
}

// ── Main page ──────────────────────────────────────────────────────
export default function ReviewFlowPage() {
  const [brands, setBrands]       = useState([])   // all locations
  const [activeSlug, setActiveSlug] = useState(null) // selected location slug
  const [placeId, setPlaceId]     = useState(null)
  const [analytics, setAnalytics] = useState(null)
  const [settings, setSettings]   = useState(null)
  const [loading, setLoading]     = useState(true)
  const [saving, setSaving]       = useState(false)
  const [saved, setSaved]         = useState(false)
  const [copied, setCopied]       = useState(false)
  const [products, setProducts]   = useState([])
  const [orders, setOrders]       = useState([])
  const [isSuperAdmin, setIsSuperAdmin] = useState(false)
  const [allOrders, setAllOrders]       = useState([])
  const [showOrderModal, setShowOrderModal] = useState(false)
  const [orderSuccess, setOrderSuccess]     = useState(false)
  const qrRef = useRef(null)

  // keep single slug alias for backward compat with rest of page
  const slug = activeSlug
  const reviewUrl = slug ? `${REVIEW_BASE}/${slug}/review` : null

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [meRes, brandRes, analyticsRes, settingsRes, locRes, productsRes, ordersRes] = await Promise.allSettled([
        api.get("/v1/auth/me"),
        api.get("/v1/brand-config"),
        api.get("/v1/review-flow/analytics"),
        api.get("/v1/review-flow/settings"),
        api.get("/v1/gmb/locations"),
        api.get("/v1/nfc-orders/products"),
        api.get("/v1/nfc-orders"),
      ])

      const me = meRes.status === "fulfilled" ? (meRes.value.data?.data || meRes.value.data) : null
      if (me?.isSuperAdmin) {
        setIsSuperAdmin(true)
        // Load all orders for ops view
        const adminToken = process.env.NEXT_PUBLIC_ADMIN_SECRET_TOKEN
        if (adminToken) {
          api.get("/v1/admin/nfc-orders", { headers: { "x-admin-token": adminToken } })
            .then(r => setAllOrders(r.data?.data || [])).catch(() => {})
        }
      }

      if (brandRes.status === "fulfilled") {
        const allBrands = brandRes.value.data?.brands || []
        if (allBrands.length > 0) {
          setBrands(allBrands)
          const primary = allBrands.find(b => !b.locationId) || allBrands[0]
          setActiveSlug(primary.slug)
        } else {
          // No brand config yet — auto-provision from GMB locations (idempotent)
          api.post("/v1/review-flow/setup").then(r => {
            const setups = r.data?.data?.setups || []
            if (setups.length > 0) {
              const syntheticBrands = setups.map(s => ({ slug: s.slug, displayName: s.locationTitle }))
              setBrands(syntheticBrands)
              setActiveSlug(setups[0].slug)
            }
          }).catch(() => {})
        }
      }
      if (analyticsRes.status === "fulfilled") setAnalytics(analyticsRes.value.data?.data)
      if (settingsRes.status === "fulfilled") setSettings(settingsRes.value.data?.data || settingsRes.value.data)
      if (productsRes.status === "fulfilled") setProducts(productsRes.value.data?.data || [])
      if (ordersRes.status === "fulfilled") setOrders(ordersRes.value.data?.data || [])
      if (locRes.status === "fulfilled") {
        const locs = locRes.value.data?.data || []
        const withPlace = locs.find(l => l.place_id)
        setPlaceId(withPlace?.place_id || null)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const handleSaveSettings = async () => {
    if (!settings) return
    setSaving(true)
    try {
      await api.patch("/v1/review-flow/settings", {
        highlights: settings.highlights,
        seoKeywords: settings.seoKeywords,
        negativeFeedbackEmail: settings.negativeFeedbackEmail,
        reviewUrlOverride: settings.reviewUrlOverride,
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } finally {
      setSaving(false)
    }
  }

  const handleCopyLink = () => {
    if (!reviewUrl) return
    navigator.clipboard?.writeText(reviewUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleDownloadQR = () => {
    const svg = qrRef.current?.querySelector("svg")
    if (!svg) return
    const data = new XMLSerializer().serializeToString(svg)
    const blob = new Blob([data], { type: "image/svg+xml" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${slug || "retilo"}-review-qr.svg`
    a.click()
    URL.revokeObjectURL(url)
  }

  const scan  = analytics?.scan  ?? 0
  const gen   = analytics?.generate ?? 0
  const copy  = analytics?.copy   ?? 0
  const neg   = analytics?.negative_feedback ?? 0
  const conv  = analytics?.conversionRate ?? 0

  return (
    <DashboardPageLayout
      title="Review Flow"
      subtitle="QR-powered Google review collection"
      actions={
        <button
          onClick={load}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all hover:opacity-75"
          style={{ background: INPUT_BG, border: `1px solid ${INPUT_BORDER}`, color: TEXT_MUTED }}
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      }
    >
      <div className="p-8 flex flex-col gap-8 max-w-5xl">

        {/* GMB status banner */}
        {!placeId && !loading && (
          <div
            className="flex items-center gap-3 px-4 py-3 rounded-2xl text-sm"
            style={{ background: `${AMBER}12`, border: `1px solid ${AMBER}30`, color: AMBER }}
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>
              No Google Place ID found. <strong>Connect your Google Business Profile</strong> so the QR code can link directly to your review page.
            </span>
            <a href="/dashboard/locations" className="ml-auto text-xs font-semibold underline underline-offset-2 flex-shrink-0">
              Connect →
            </a>
          </div>
        )}

        {/* Location picker — only shown when merchant has multiple outlets */}
        {brands.length > 1 && (
          <div className="flex flex-col gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: TEXT_FAINT }}>Select outlet</p>
            <div className="flex flex-wrap gap-2">
              {brands.map(b => (
                <button
                  key={b.slug}
                  onClick={() => setActiveSlug(b.slug)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold transition-all"
                  style={{
                    background: activeSlug === b.slug ? PINK : "transparent",
                    color: activeSlug === b.slug ? "white" : TEXT_MUTED,
                    border: `1.5px solid ${activeSlug === b.slug ? PINK : CARD_BORDER}`,
                  }}
                >
                  {b.displayName || b.slug}
                </button>
              ))}
            </div>
            <p className="text-xs" style={{ color: TEXT_FAINT }}>
              Each outlet has its own QR code. Download and print separately.
            </p>
          </div>
        )}

        {/* Top: QR + Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

          {/* QR card */}
          <div className="rounded-2xl p-6 flex flex-col gap-5" style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}` }}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold" style={{ color: TEXT }}>Review QR Code</h2>
                <p className="text-xs mt-0.5" style={{ color: TEXT_MUTED }}>Print on standee, receipt, or table card</p>
              </div>
              <QrCode className="w-5 h-5" style={{ color: TEXT_FAINT }} />
            </div>

            {/* QR */}
            <div
              ref={qrRef}
              className="flex items-center justify-center rounded-2xl p-6"
              style={{ background: INPUT_BG, border: `1px solid ${INPUT_BORDER}` }}
            >
              {reviewUrl ? (
                <QRCodeSVG
                  value={reviewUrl}
                  size={160}
                  fgColor={TEXT}
                  bgColor="transparent"
                  level="M"
                />
              ) : (
                <div className="w-40 h-40 rounded-xl animate-pulse" style={{ background: CARD_BORDER }} />
              )}
            </div>

            {/* URL row */}
            <div
              className="flex items-center gap-2 rounded-xl px-3 py-2.5"
              style={{ background: INPUT_BG, border: `1px solid ${INPUT_BORDER}` }}
            >
              <span className="text-xs flex-1 truncate font-mono" style={{ color: TEXT_MUTED }}>
                {reviewUrl || "Connect your brand first"}
              </span>
              {reviewUrl && (
                <>
                  <button onClick={handleCopyLink} className="transition-all hover:opacity-70">
                    {copied
                      ? <Check className="w-3.5 h-3.5" style={{ color: GREEN }} />
                      : <Copy className="w-3.5 h-3.5" style={{ color: TEXT_FAINT }} />
                    }
                  </button>
                  <a href={reviewUrl} target="_blank" rel="noopener noreferrer" className="transition-all hover:opacity-70">
                    <ExternalLink className="w-3.5 h-3.5" style={{ color: TEXT_FAINT }} />
                  </a>
                </>
              )}
            </div>

            <button
              onClick={handleDownloadQR}
              disabled={!reviewUrl}
              className="w-full py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-all hover:opacity-80 disabled:opacity-40"
              style={{ background: `${PINK}12`, color: PINK, border: `1px solid ${PINK}30` }}
            >
              <Download className="w-4 h-4" />
              Download QR (SVG)
            </button>
          </div>

          {/* 30-day stats */}
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-4">
              <StatCard label="Scans" value={scan}  icon={QrCode}            color={PINK}  sub="Last 30 days" />
              <StatCard label="Reviews started" value={gen}   icon={Sparkles}        color="#6366f1" sub="AI drafts generated" />
              <StatCard label="Copied & posted" value={copy}  icon={MousePointerClick} color={GREEN}  sub="Clipboard copies" />
              <StatCard label="Conversion" value={`${conv}%`} icon={TrendingUp}      color={AMBER}  sub="Scan → posted" />
            </div>
          </div>
        </div>

        {/* Funnel */}
        <div className="rounded-2xl p-6" style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}` }}>
          <h2 className="text-sm font-bold mb-5" style={{ color: TEXT }}>30-day funnel</h2>
          <div className="flex flex-col gap-3.5">
            <FunnelBar label="Scanned QR"    value={scan} max={scan} color={PINK} />
            <FunnelBar label="AI drafted"    value={gen}  max={scan} color="#6366f1" />
            <FunnelBar label="Review copied" value={copy} max={scan} color={GREEN} />
            <FunnelBar label="Neg. feedback" value={neg}  max={scan} color={AMBER} />
          </div>
        </div>

        {/* Settings */}
        {settings && (
          <div className="rounded-2xl p-6 flex flex-col gap-6" style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}` }}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold" style={{ color: TEXT }}>Review Flow Settings</h2>
                <p className="text-xs mt-0.5" style={{ color: TEXT_MUTED }}>Customise what customers see</p>
              </div>
              <Settings2 className="w-4 h-4" style={{ color: TEXT_FAINT }} />
            </div>

            {/* Google review URL */}
            <div>
              <label className="text-xs font-semibold mb-1 block" style={{ color: TEXT_MUTED }}>
                Google "Ask for Reviews" URL
              </label>
              <p className="text-[11px] mb-2" style={{ color: TEXT_FAINT }}>
                From Google Business Profile → Ask for reviews → copy the link. Customers who tap the QR are sent here after the AI draft.
              </p>
              <input
                value={settings.reviewUrlOverride || ""}
                onChange={e => setSettings(s => ({ ...s, reviewUrlOverride: e.target.value }))}
                placeholder="https://g.page/r/…/review  or  https://search.google.com/local/writereview?placeid=…"
                className="w-full px-3 py-2.5 rounded-xl text-sm outline-none font-mono"
                style={{ background: INPUT_BG, border: `1px solid ${INPUT_BORDER}`, color: TEXT }}
              />
            </div>

            {/* Highlights */}
            <div>
              <label className="text-xs font-semibold mb-2 block" style={{ color: TEXT_MUTED }}>
                Highlight chips (what customers tap)
              </label>
              <HighlightsEditor
                highlights={settings.highlights || []}
                onChange={v => setSettings(s => ({ ...s, highlights: v }))}
              />
            </div>

            {/* SEO keywords */}
            <div>
              <label className="text-xs font-semibold mb-2 block" style={{ color: TEXT_MUTED }}>
                SEO keywords (injected into AI reviews)
              </label>
              <input
                value={settings.seoKeywords || ""}
                onChange={e => setSettings(s => ({ ...s, seoKeywords: e.target.value }))}
                placeholder="biryani, best restaurant in Hyderabad, family dining…"
                className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                style={{ background: INPUT_BG, border: `1px solid ${INPUT_BORDER}`, color: TEXT }}
              />
              <p className="text-xs mt-1.5" style={{ color: TEXT_FAINT }}>Comma-separated. These get woven into AI-generated review options.</p>
            </div>

            {/* Negative feedback email */}
            <div>
              <label className="text-xs font-semibold mb-2 block" style={{ color: TEXT_MUTED }}>
                Negative feedback email (1-3 star guests)
              </label>
              <input
                value={settings.negativeFeedbackEmail || ""}
                onChange={e => setSettings(s => ({ ...s, negativeFeedbackEmail: e.target.value }))}
                placeholder="owner@restaurant.com"
                type="email"
                className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                style={{ background: INPUT_BG, border: `1px solid ${INPUT_BORDER}`, color: TEXT }}
              />
              <p className="text-xs mt-1.5" style={{ color: TEXT_FAINT }}>Unhappy guests go here — never to Google.</p>
            </div>

            <button
              onClick={handleSaveSettings}
              disabled={saving}
              className="self-end px-5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 transition-all hover:opacity-80 disabled:opacity-50"
              style={{ background: saved ? `${GREEN}15` : PINK, color: saved ? GREEN : "white" }}
            >
              {saved ? <><Check className="w-4 h-4" /> Saved</> : saving ? "Saving…" : "Save settings"}
            </button>
          </div>
        )}

        {/* How it works */}
        <div className="rounded-2xl p-6" style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}` }}>
          <h2 className="text-sm font-bold mb-5" style={{ color: TEXT }}>How it works</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { n: "1", icon: QrCode,            label: "Customer scans QR",    sub: "No app download" },
              { n: "2", icon: Star,              label: "Taps star rating",      sub: "1-5 stars" },
              { n: "3", icon: Sparkles,          label: "AI crafts 3 drafts",    sub: "In their language" },
              { n: "4", icon: MousePointerClick, label: "1-tap to Google",       sub: "Clipboard copy" },
            ].map(s => (
              <div key={s.n} className="flex flex-col gap-2 text-center">
                <div
                  className="w-10 h-10 rounded-2xl flex items-center justify-center mx-auto"
                  style={{ background: `${PINK}12` }}
                >
                  <s.icon className="w-5 h-5" style={{ color: PINK }} />
                </div>
                <p className="text-xs font-semibold leading-tight" style={{ color: TEXT }}>{s.label}</p>
                <p className="text-[11px]" style={{ color: TEXT_FAINT }}>{s.sub}</p>
              </div>
            ))}
          </div>
        </div>

        {/* NFC card order CTA */}
        <div
          className="rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5"
          style={{ background: `${PINK}08`, border: `1px solid ${PINK}25` }}
        >
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: `${PINK}15` }}>
            <Nfc className="w-6 h-6" style={{ color: PINK }} />
          </div>
          <div className="flex-1">
            <h2 className="text-sm font-bold" style={{ color: TEXT }}>Get physical NFC cards + QR standees</h2>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: TEXT_MUTED }}>
              Pre-programmed to your review URL. Place on tables, counters, or receipts. Customer taps → instant review flow. Ships in 3-5 days.
            </p>
          </div>
          <button
            onClick={() => { setOrderSuccess(false); setShowOrderModal(true) }}
            className="flex-shrink-0 px-5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 transition-all hover:opacity-80"
            style={{ background: PINK, color: "white" }}
          >
            <ShoppingCart className="w-4 h-4" />
            Order now
          </button>
        </div>

        {/* Order success banner */}
        {orderSuccess && (
          <div className="flex items-center gap-3 px-4 py-3 rounded-2xl" style={{ background: `${GREEN}12`, border: `1px solid ${GREEN}30` }}>
            <Check className="w-4 h-4 flex-shrink-0" style={{ color: GREEN }} />
            <p className="text-sm" style={{ color: GREEN }}>
              <strong>Order placed!</strong> You'll receive a confirmation email. Expect delivery in 3-5 days.
            </p>
          </div>
        )}

        {/* Past orders */}
        {orders.length > 0 && (
          <div className="rounded-2xl p-6" style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}` }}>
            <h2 className="text-sm font-bold mb-4" style={{ color: TEXT }}>Your orders</h2>
            <div className="flex flex-col gap-3">
              {orders.map(order => (
                <div
                  key={order.id}
                  className="flex items-center gap-4 p-3.5 rounded-xl"
                  style={{ background: INPUT_BG, border: `1px solid ${INPUT_BORDER}` }}
                >
                  <Package className="w-4 h-4 flex-shrink-0" style={{ color: TEXT_FAINT }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate" style={{ color: TEXT }}>
                      {order.product_type?.replace(/_/g, " ")} × {order.quantity}
                    </p>
                    <p className="text-xs" style={{ color: TEXT_FAINT }}>
                      {order.delivery_city} · {new Date(order.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    {order.tracking_id && (
                      <span className="text-xs font-mono" style={{ color: TEXT_FAINT }}>{order.tracking_id}</span>
                    )}
                    <StatusBadge status={order.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>

      {/* ── Superadmin: all NFC orders ops panel ── */}
      {isSuperAdmin && (
        <div className="rounded-2xl overflow-hidden" style={{ border: `2px dashed ${PINK}40` }}>
          <div className="px-6 py-4 flex items-center justify-between" style={{ background: `${PINK}08` }}>
            <div>
              <h2 className="text-sm font-bold" style={{ color: PINK }}>Ops · All NFC Orders</h2>
              <p className="text-xs mt-0.5" style={{ color: TEXT_FAINT }}>Superadmin only — not visible to merchants</p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold" style={{ background: `${PINK}20`, color: PINK }}>ADMIN</span>
          </div>

          {allOrders.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm" style={{ color: TEXT_FAINT }}>No orders yet</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr style={{ borderBottom: `1px solid ${CARD_BORDER}` }}>
                    {["Merchant", "Product", "Qty", "Total", "City", "Phone", "Status", "Placed"].map(h => (
                      <th key={h} className="px-4 py-3 text-left font-semibold" style={{ color: TEXT_MUTED }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {allOrders.map(o => (
                    <tr key={o.id} style={{ borderBottom: `1px solid ${CARD_BORDER}` }}>
                      <td className="px-4 py-3" style={{ color: TEXT }}>
                        <div className="font-medium">{o.merchant_name || o.slug}</div>
                        <div style={{ color: TEXT_FAINT }}>{o.delivery_name}</div>
                      </td>
                      <td className="px-4 py-3" style={{ color: TEXT_MUTED }}>{o.product_type?.replace(/_/g, " ")}</td>
                      <td className="px-4 py-3 font-semibold" style={{ color: TEXT }}>{o.quantity}</td>
                      <td className="px-4 py-3 font-bold" style={{ color: PINK }}>₹{(o.total_paise / 100).toFixed(0)}</td>
                      <td className="px-4 py-3" style={{ color: TEXT_MUTED }}>{o.delivery_city} {o.delivery_pincode}</td>
                      <td className="px-4 py-3 font-mono" style={{ color: TEXT_MUTED }}>{o.delivery_phone}</td>
                      <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                      <td className="px-4 py-3" style={{ color: TEXT_FAINT }}>
                        {new Date(o.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Order modal */}
      {showOrderModal && (
        <OrderModal
          products={products}
          slug={slug || ""}
          onClose={() => setShowOrderModal(false)}
          onPlaced={() => {
            setShowOrderModal(false)
            setOrderSuccess(true)
            load()
          }}
        />
      )}
    </DashboardPageLayout>
  )
}
