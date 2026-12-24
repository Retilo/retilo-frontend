"use client"

import { useEffect, useState, Suspense } from "react"
import { useSearchParams, useRouter } from "next/navigation"

const PINK        = "oklch(0.58 0.24 350)"
const CARD_BG     = "oklch(1 0 0)"
const CARD_BORDER = "oklch(0.91 0.008 350)"
const TEXT        = "oklch(0.14 0.008 270)"
const TEXT_MUTED  = "oklch(0.55 0.008 270)"
const INPUT_BG    = "oklch(0.97 0.004 350)"
const INPUT_BORDER= "oklch(0.90 0.008 350)"
const GREEN       = "oklch(0.50 0.18 145)"

const API_BASE = process.env.NEXT_PUBLIC_SERVER_BASE_URL ?? "https://api.retilo.io"
const MCP_URL  = process.env.NEXT_PUBLIC_MCP_SERVER_URL  ?? "https://mcp.retilo.io"

const CLIENT_DISPLAY_NAME = () => "Claude"

const PERMISSIONS = [
  { icon: "📅", label: "View and manage appointments" },
  { icon: "⭐", label: "Read and reply to Google reviews" },
  { icon: "📊", label: "View business analytics" },
  { icon: "🎙️", label: "Read voice call logs" },
  { icon: "👥", label: "View customer list" },
]

function OAuthAuthorizeInner() {
  const params = useSearchParams()
  const router = useRouter()

  const clientId     = params.get("client_id")
  const redirectUri  = params.get("redirect_uri")
  const codeChallenge = params.get("code_challenge")
  const state        = params.get("state") ?? ""

  const [phase, setPhase] = useState("loading") // loading | invalid | login | authorize | done | denied
  const [merchant, setMerchant] = useState(null)
  const [token, setToken] = useState(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  // Login form state
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")

  // ── Validate params ──────────────────────────────────────────────────────────
  useEffect(() => {
    const clientName = clientId ? "Claude" : null
    const validRedirect = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(redirectUri ?? "")
      || /^https:\/\/([a-z0-9-]+\.)*claude\.ai\//.test(redirectUri ?? "")
      || /^https:\/\/([a-z0-9-]+\.)*anthropic\.com\//.test(redirectUri ?? "")

    if (!clientName || !validRedirect || !codeChallenge) {
      setPhase("invalid")
      return
    }

    // Check existing session
    const saved = localStorage.getItem("retilo_token")
    const savedMerchant = localStorage.getItem("retilo_merchant")
    if (saved && savedMerchant) {
      setToken(saved)
      setMerchant(JSON.parse(savedMerchant))
      setPhase("authorize")
    } else if (saved && !savedMerchant) {
      // Token present (e.g. from Google auth callback) but no merchant — fetch it
      setToken(saved)
      fetch(`${API_BASE}/v1/auth/me`, { headers: { Authorization: `Bearer ${saved}` } })
        .then(r => r.json())
        .then(d => {
          const m = d.data?.merchant || d.data || null
          if (m) {
            localStorage.setItem("retilo_merchant", JSON.stringify(m))
            setMerchant(m)
            setPhase("authorize")
          } else {
            setPhase("login")
          }
        })
        .catch(() => setPhase("login"))
    } else {
      setPhase("login")
    }
  }, [clientId, redirectUri, codeChallenge])

  // ── Google auth handler ───────────────────────────────────────────────────────
  function handleGoogleAuth() {
    // Pass the current OAuth page URL as state so the callback redirects back here
    const returnTo = window.location.pathname + window.location.search
    window.location.href = `${API_BASE}/v1/auth/google?state=${encodeURIComponent(returnTo)}`
  }

  // ── Login handler ─────────────────────────────────────────────────────────────
  async function handleLogin(e) {
    e.preventDefault()
    setBusy(true)
    setError("")
    try {
      const res = await fetch(`${API_BASE}/v1/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || "Login failed")
      const t = data.data.token
      const m = data.data.merchant
      localStorage.setItem("retilo_token", t)
      localStorage.setItem("retilo_merchant", JSON.stringify(m))
      setToken(t)
      setMerchant(m)
      setPhase("authorize")
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  // ── Allow handler — POST to MCP server /create-code ───────────────────────────
  async function handleAllow() {
    setBusy(true)
    setError("")
    try {
      const res = await fetch(`${MCP_URL}/create-code`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          client_id: clientId,
          redirect_uri: redirectUri,
          code_challenge: codeChallenge,
          state,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Authorization failed")

      // Redirect back to Claude Desktop
      const dest = new URL(redirectUri)
      dest.searchParams.set("code", data.code)
      if (state) dest.searchParams.set("state", data.state ?? state)
      window.location.href = dest.href
      setPhase("done")
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  // ── Deny handler ──────────────────────────────────────────────────────────────
  function handleDeny() {
    const dest = new URL(redirectUri)
    dest.searchParams.set("error", "access_denied")
    if (state) dest.searchParams.set("state", state)
    window.location.href = dest.href
    setPhase("denied")
  }

  // ── Render ────────────────────────────────────────────────────────────────────
  const wrap = (children) => (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "oklch(0.985 0.003 350)",
      padding: "24px",
    }}>
      <div style={{
        background: CARD_BG,
        border: `1px solid ${CARD_BORDER}`,
        borderRadius: "16px",
        padding: "40px",
        width: "100%",
        maxWidth: "420px",
        boxShadow: "0 4px 24px oklch(0.58 0.24 350 / 0.08)",
      }}>
        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "32px" }}>
          <div style={{ width: 36, height: 36, background: PINK, borderRadius: "10px" }} />
          <span style={{ fontWeight: 700, fontSize: 18, color: TEXT }}>Retilo</span>
        </div>
        {children}
      </div>
    </div>
  )

  if (phase === "loading") return wrap(
    <p style={{ color: TEXT_MUTED, textAlign: "center" }}>Loading…</p>
  )

  if (phase === "invalid") return wrap(
    <>
      <h2 style={{ fontSize: 20, fontWeight: 700, color: TEXT, marginBottom: 8 }}>Invalid request</h2>
      <p style={{ color: TEXT_MUTED, fontSize: 14 }}>
        This authorization link is missing required parameters or uses an unsupported client.
      </p>
    </>
  )

  if (phase === "done") return wrap(
    <>
      <div style={{ fontSize: 48, textAlign: "center", marginBottom: 16 }}>✅</div>
      <h2 style={{ fontSize: 20, fontWeight: 700, color: TEXT, textAlign: "center", marginBottom: 8 }}>Connected!</h2>
      <p style={{ color: TEXT_MUTED, fontSize: 14, textAlign: "center" }}>
        Claude Desktop now has access to your Retilo account. You can close this window.
      </p>
    </>
  )

  if (phase === "login") return wrap(
    <>
      <h2 style={{ fontSize: 20, fontWeight: 700, color: TEXT, marginBottom: 4 }}>Log in to continue</h2>
      <p style={{ color: TEXT_MUTED, fontSize: 14, marginBottom: 24 }}>
        {CLIENT_DISPLAY_NAME()} wants to connect to your Retilo account.
      </p>
      <form onSubmit={handleLogin}>
        <div style={{ marginBottom: 12 }}>
          <label style={{ fontSize: 13, fontWeight: 600, color: TEXT, display: "block", marginBottom: 6 }}>Email</label>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            style={{
              width: "100%", boxSizing: "border-box", padding: "10px 12px",
              background: INPUT_BG, border: `1px solid ${INPUT_BORDER}`,
              borderRadius: 8, fontSize: 14, color: TEXT, outline: "none",
            }}
          />
        </div>
        <div style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 13, fontWeight: 600, color: TEXT, display: "block", marginBottom: 6 }}>Password</label>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            style={{
              width: "100%", boxSizing: "border-box", padding: "10px 12px",
              background: INPUT_BG, border: `1px solid ${INPUT_BORDER}`,
              borderRadius: 8, fontSize: 14, color: TEXT, outline: "none",
            }}
          />
        </div>
        {error && <p style={{ color: "oklch(0.5 0.2 25)", fontSize: 13, marginBottom: 12 }}>{error}</p>}
        <button
          type="submit"
          disabled={busy}
          style={{
            width: "100%", padding: "12px", background: busy ? TEXT_MUTED : PINK,
            color: "#fff", border: "none", borderRadius: 8,
            fontSize: 15, fontWeight: 600, cursor: busy ? "not-allowed" : "pointer",
          }}
        >
          {busy ? "Logging in…" : "Log in"}
        </button>
      </form>

      <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "20px 0 16px" }}>
        <div style={{ flex: 1, height: 1, background: CARD_BORDER }} />
        <span style={{ fontSize: 12, color: TEXT_MUTED }}>or</span>
        <div style={{ flex: 1, height: 1, background: CARD_BORDER }} />
      </div>

      <button
        onClick={handleGoogleAuth}
        style={{
          width: "100%", padding: "11px 16px", background: "#fff",
          border: `1px solid ${CARD_BORDER}`, borderRadius: 8,
          fontSize: 14, fontWeight: 600, color: TEXT,
          cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
        }}
      >
        <svg width="18" height="18" viewBox="0 0 48 48">
          <path fill="#4285F4" d="M44.5 20H24v8.5h11.8C34.7 33.9 29.8 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 5.1 29.6 3 24 3 12.4 3 3 12.4 3 24s9.4 21 21 21c10.5 0 20-7.6 20-21 0-1.4-.1-2.7-.5-4z"/>
          <path fill="#34A853" d="M6.3 14.7l7 5.1C15.1 15.9 19.2 13 24 13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 5.1 29.6 3 24 3 16.3 3 9.7 7.9 6.3 14.7z"/>
          <path fill="#FBBC05" d="M24 45c5.5 0 10.5-1.9 14.4-5l-6.6-5.5C29.8 36 27 37 24 37c-5.7 0-10.6-3.1-11.7-7.5l-7 5.4C8.9 41.3 15.9 45 24 45z"/>
          <path fill="#EA4335" d="M44.5 20H24v8.5h11.8c-.9 2.5-2.6 4.6-4.9 6l6.6 5.5C41.4 36.4 45 30.8 45 24c0-1.4-.1-2.7-.5-4z"/>
        </svg>
        Continue with Google
      </button>
    </>
  )

  if (phase === "authorize") return wrap(
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24,
        padding: "14px 16px", background: INPUT_BG, borderRadius: 10 }}>
        <div style={{ fontSize: 28 }}>🤖</div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15, color: TEXT }}>{CLIENT_DISPLAY_NAME()}</div>
          <div style={{ fontSize: 12, color: TEXT_MUTED }}>wants to access your Retilo account</div>
        </div>
      </div>

      <div style={{ marginBottom: 8, fontSize: 13, fontWeight: 600, color: TEXT_MUTED }}>
        Signed in as <span style={{ color: TEXT }}>{merchant?.name || merchant?.email}</span>
      </div>

      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: TEXT, marginBottom: 10 }}>This will allow Claude to:</div>
        {PERMISSIONS.map((p) => (
          <div key={p.label} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
            <span style={{ fontSize: 16 }}>{p.icon}</span>
            <span style={{ fontSize: 13, color: TEXT_MUTED }}>{p.label}</span>
          </div>
        ))}
      </div>

      {error && <p style={{ color: "oklch(0.5 0.2 25)", fontSize: 13, marginBottom: 12 }}>{error}</p>}

      <div style={{ display: "flex", gap: 10 }}>
        <button
          onClick={handleDeny}
          disabled={busy}
          style={{
            flex: 1, padding: "12px", background: "transparent",
            color: TEXT_MUTED, border: `1px solid ${CARD_BORDER}`, borderRadius: 8,
            fontSize: 15, fontWeight: 600, cursor: "pointer",
          }}
        >
          Deny
        </button>
        <button
          onClick={handleAllow}
          disabled={busy}
          style={{
            flex: 2, padding: "12px", background: busy ? TEXT_MUTED : PINK,
            color: "#fff", border: "none", borderRadius: 8,
            fontSize: 15, fontWeight: 600, cursor: busy ? "not-allowed" : "pointer",
          }}
        >
          {busy ? "Connecting…" : "Allow access"}
        </button>
      </div>

      <p style={{ fontSize: 11, color: TEXT_MUTED, textAlign: "center", marginTop: 16 }}>
        You can revoke access anytime from Settings → Integrations
      </p>
    </>
  )

  return null
}

export default function OAuthAuthorizePage() {
  return (
    <Suspense fallback={
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "oklch(0.985 0.003 350)" }}>
        <p style={{ color: TEXT_MUTED }}>Loading…</p>
      </div>
    }>
      <OAuthAuthorizeInner />
    </Suspense>
  )
}
