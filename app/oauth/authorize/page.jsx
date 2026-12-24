"use client"

import { useEffect, useState, Suspense, useRef } from "react"
import { useSearchParams } from "next/navigation"
import { Check, ChevronRight } from "lucide-react"

const API_BASE = process.env.NEXT_PUBLIC_SERVER_BASE_URL ?? "https://api.retilo.io"
const MCP_URL  = process.env.NEXT_PUBLIC_MCP_SERVER_URL  ?? "https://mcp.retilo.io"

const PERMISSIONS = [
  "View and manage appointments",
  "Read and reply to Google reviews",
  "View business analytics & insights",
  "Access voice call logs",
  "View customer list",
]

// ── Animated background ───────────────────────────────────────────────────────
function Background() {
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 0, overflow: "hidden", pointerEvents: "none" }}>
      {/* Base dark gradient */}
      <div style={{
        position: "absolute", inset: 0,
        background: "linear-gradient(135deg, #0a0a0f 0%, #0f0a1a 50%, #0a0f14 100%)",
      }} />

      {/* SVG warp filter */}
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <defs>
          <filter id="warp">
            <feTurbulence type="fractalNoise" baseFrequency="0.009 0.009" numOctaves="3" seed="8" result="noise">
              <animate attributeName="baseFrequency" values="0.007 0.007;0.013 0.011;0.007 0.007" dur="22s" repeatCount="indefinite" />
            </feTurbulence>
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="80" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      {/* Warped blobs */}
      <div style={{ filter: "url(#warp)", position: "absolute", inset: 0 }}>
        <div style={{
          position: "absolute", width: 600, height: 600, borderRadius: "50%",
          background: "radial-gradient(circle, oklch(0.55 0.28 300 / 0.18) 0%, transparent 65%)",
          top: "-15%", left: "-10%",
          animation: "b1 20s ease-in-out infinite",
        }} />
        <div style={{
          position: "absolute", width: 500, height: 500, borderRadius: "50%",
          background: "radial-gradient(circle, oklch(0.60 0.24 350 / 0.14) 0%, transparent 65%)",
          top: "50%", right: "-12%",
          animation: "b2 25s ease-in-out infinite",
        }} />
        <div style={{
          position: "absolute", width: 400, height: 400, borderRadius: "50%",
          background: "radial-gradient(circle, oklch(0.58 0.22 220 / 0.12) 0%, transparent 65%)",
          bottom: "-10%", left: "35%",
          animation: "b3 28s ease-in-out infinite",
        }} />
      </div>

      {/* Grid */}
      <div style={{
        position: "absolute", inset: 0,
        backgroundImage: "linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)",
        backgroundSize: "60px 60px",
        maskImage: "radial-gradient(ellipse at center, black 20%, transparent 80%)",
      }} />

      <style>{`
        @keyframes b1 { 0%,100%{transform:translate(0,0) scale(1)} 40%{transform:translate(60px,-40px) scale(1.1)} 70%{transform:translate(-30px,50px) scale(0.93)} }
        @keyframes b2 { 0%,100%{transform:translate(0,0) scale(1)} 35%{transform:translate(-70px,40px) scale(1.07)} 65%{transform:translate(40px,-50px) scale(0.95)} }
        @keyframes b3 { 0%,100%{transform:translate(0,0) scale(1)} 50%{transform:translate(50px,60px) scale(1.08)} }
        @keyframes fadeUp { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
        @keyframes spin { to{transform:rotate(360deg)} }
        @keyframes pulse { 0%,100%{opacity:0.4;transform:scale(0.95)} 50%{opacity:1;transform:scale(1.05)} }
        @keyframes flow { 0%{stroke-dashoffset:60} 100%{stroke-dashoffset:0} }
      `}</style>
    </div>
  )
}

// ── Glass card ────────────────────────────────────────────────────────────────
function Card({ children, style }) {
  return (
    <div style={{
      borderRadius: 20,
      border: "1px solid rgba(255,255,255,0.08)",
      background: "linear-gradient(160deg, rgba(255,255,255,0.055) 0%, rgba(255,255,255,0.03) 100%)",
      boxShadow: "0 24px 80px rgba(0,0,0,0.6), 0 1px 0 rgba(255,255,255,0.08) inset",
      backdropFilter: "blur(32px) saturate(1.8)",
      animation: "fadeUp 0.5s cubic-bezier(0.16,1,0.3,1) both",
      ...style,
    }}>
      <div style={{ borderRadius: 19, border: "1px solid rgba(255,255,255,0.04)" }}>
        <div style={{ borderRadius: 18, border: "1px solid rgba(0,0,0,0.3)" }}>
          {children}
        </div>
      </div>
    </div>
  )
}

// ── Connection graphic ─────────────────────────────────────────────────────────
function ConnectionGraphic() {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 16, marginBottom: 28 }}>
      {/* Retilo logo */}
      <div style={{
        width: 52, height: 52, borderRadius: 14,
        background: "linear-gradient(135deg, rgba(255,255,255,0.1), rgba(255,255,255,0.04))",
        border: "1px solid rgba(255,255,255,0.12)",
        display: "flex", alignItems: "center", justifyContent: "center",
        boxShadow: "0 4px 20px rgba(0,0,0,0.4)",
      }}>
        <img src="/retilo-fox.svg" width={32} height={32} alt="Retilo" />
      </div>

      {/* Animated connector */}
      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <svg width="60" height="20" viewBox="0 0 60 20" fill="none">
          <line x1="0" y1="10" x2="60" y2="10" stroke="url(#lg)" strokeWidth="1.5" strokeDasharray="4 3" style={{ animation: "flow 1.2s linear infinite" }} />
          <defs>
            <linearGradient id="lg" x1="0" y1="0" x2="1" y2="0" gradientUnits="objectBoundingBox">
              <stop offset="0%" stopColor="oklch(0.58 0.24 350)" stopOpacity="0.2" />
              <stop offset="50%" stopColor="oklch(0.72 0.22 350)" stopOpacity="0.9" />
              <stop offset="100%" stopColor="oklch(0.70 0.20 60)" stopOpacity="0.2" />
            </linearGradient>
          </defs>
          <circle cx="52" cy="10" r="3" fill="oklch(0.70 0.20 60)" opacity="0.8" style={{ animation: "pulse 1.5s ease-in-out infinite" }} />
        </svg>
      </div>

      {/* Claude icon */}
      <div style={{
        width: 52, height: 52, borderRadius: 14,
        background: "linear-gradient(135deg, rgba(255,255,255,0.1), rgba(255,255,255,0.04))",
        border: "1px solid rgba(255,255,255,0.12)",
        display: "flex", alignItems: "center", justifyContent: "center",
        boxShadow: "0 4px 20px rgba(0,0,0,0.4)",
        overflow: "hidden",
      }}>
        <img src="/claude-icon.png" width={40} height={40} alt="Claude" style={{ objectFit: "cover" }} />
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
function OAuthAuthorizeInner() {
  const params = useSearchParams()

  const clientId      = params.get("client_id")
  const redirectUri   = params.get("redirect_uri")
  const codeChallenge = params.get("code_challenge")
  const state         = params.get("state") ?? ""

  const [phase, setPhase]       = useState("loading")
  const [merchant, setMerchant] = useState(null)
  const [token, setToken]       = useState(null)
  const [error, setError]       = useState("")
  const [busy, setBusy]         = useState(false)
  const [email, setEmail]       = useState("")
  const [password, setPassword] = useState("")

  const redirectUriRef   = useRef(redirectUri)
  const codeChallengeRef = useRef(codeChallenge)
  const stateRef         = useRef(state)
  useEffect(() => { redirectUriRef.current = redirectUri }, [redirectUri])
  useEffect(() => { stateRef.current = state }, [state])

  useEffect(() => {
    const validRedirect =
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(redirectUri ?? "") ||
      /^https:\/\/([a-z0-9-]+\.)*claude\.ai\//.test(redirectUri ?? "") ||
      /^https:\/\/([a-z0-9-]+\.)*anthropic\.com\//.test(redirectUri ?? "")

    if (!clientId || !validRedirect || !codeChallenge) { setPhase("invalid"); return }

    const saved         = localStorage.getItem("retilo_token")
    const savedMerchant = localStorage.getItem("retilo_merchant")

    if (saved && savedMerchant) {
      setToken(saved); setMerchant(JSON.parse(savedMerchant)); setPhase("authorize")
    } else if (saved && !savedMerchant) {
      setToken(saved)
      fetch(`${API_BASE}/v1/auth/me`, { headers: { Authorization: `Bearer ${saved}` } })
        .then(r => r.json())
        .then(d => {
          const m = d.data?.merchant || d.data || null
          if (m) { localStorage.setItem("retilo_merchant", JSON.stringify(m)); setMerchant(m); setPhase("authorize") }
          else setPhase("login")
        })
        .catch(() => setPhase("login"))
    } else {
      setPhase("login")
    }
  }, [clientId, redirectUri, codeChallenge])

  function handleGoogleAuth() {
    const returnTo = window.location.pathname + window.location.search
    window.location.href = `${API_BASE}/v1/auth/google?state=${encodeURIComponent(returnTo)}`
  }

  async function handleLogin(e) {
    e.preventDefault(); setBusy(true); setError("")
    try {
      const res = await fetch(`${API_BASE}/v1/auth/login`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || "Login failed")
      const t = data.data.token; const m = data.data.merchant
      localStorage.setItem("retilo_token", t)
      localStorage.setItem("retilo_merchant", JSON.stringify(m))
      setToken(t); setMerchant(m); setPhase("authorize")
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  async function handleAllow() {
    setBusy(true); setError("")
    const currentToken     = token || localStorage.getItem("retilo_token")
    const currentUri       = redirectUriRef.current
    const currentChallenge = codeChallengeRef.current
    const currentState     = stateRef.current
    try {
      const res = await fetch(`${MCP_URL}/create-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${currentToken}` },
        body: JSON.stringify({ client_id: clientId, redirect_uri: currentUri, code_challenge: currentChallenge, state: currentState }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Authorization failed")
      const dest = new URL(currentUri)
      dest.searchParams.set("code", data.code)
      if (currentState) dest.searchParams.set("state", data.state ?? currentState)
      setPhase("done")
      setTimeout(() => { window.location.assign(dest.href) }, 400)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  function handleDeny() {
    const dest = new URL(redirectUri)
    dest.searchParams.set("error", "access_denied")
    if (state) dest.searchParams.set("state", state)
    window.location.assign(dest.href)
  }

  const TEXT   = "rgba(255,255,255,0.90)"
  const MUTED  = "rgba(255,255,255,0.45)"
  const BORDER = "rgba(255,255,255,0.08)"
  const INPUT  = "rgba(255,255,255,0.05)"

  const wrap = (children) => (
    <div style={{
      minHeight: "100vh", display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      padding: "24px", position: "relative",
    }}>
      <Background />
      <div style={{ position: "relative", zIndex: 1, width: "100%", maxWidth: 400 }}>
        {children}
      </div>
    </div>
  )

  if (phase === "loading") return wrap(
    <div style={{ display: "flex", justifyContent: "center" }}>
      <div style={{ width: 28, height: 28, border: "2px solid rgba(255,255,255,0.12)", borderTopColor: "oklch(0.70 0.24 350)", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />
    </div>
  )

  if (phase === "invalid") return wrap(
    <Card style={{ padding: "40px 32px", textAlign: "center" }}>
      <div style={{ fontSize: 36, marginBottom: 12 }}>⚠️</div>
      <h2 style={{ fontSize: 18, fontWeight: 700, color: TEXT, marginBottom: 8 }}>Invalid request</h2>
      <p style={{ color: MUTED, fontSize: 14, lineHeight: 1.6 }}>Missing required parameters or unsupported client.</p>
    </Card>
  )

  if (phase === "done") return wrap(
    <Card style={{ padding: "52px 32px", textAlign: "center" }}>
      <div style={{
        width: 56, height: 56, borderRadius: "50%", margin: "0 auto 20px",
        background: "linear-gradient(135deg, oklch(0.55 0.22 145), oklch(0.48 0.18 160))",
        display: "flex", alignItems: "center", justifyContent: "center",
        boxShadow: "0 8px 32px oklch(0.55 0.22 145 / 0.4)",
      }}>
        <Check size={26} color="#fff" strokeWidth={2.5} />
      </div>
      <h2 style={{ fontSize: 22, fontWeight: 700, color: TEXT, marginBottom: 8 }}>Connected!</h2>
      <p style={{ color: MUTED, fontSize: 14 }}>Taking you back to Claude…</p>
    </Card>
  )

  if (phase === "login") return wrap(
    <Card>
      <div style={{ padding: "32px 28px 28px" }}>
        <ConnectionGraphic />

        <h2 style={{ fontSize: 20, fontWeight: 700, color: TEXT, marginBottom: 6, textAlign: "center" }}>
          Connect to Retilo
        </h2>
        <p style={{ color: MUTED, fontSize: 13, textAlign: "center", marginBottom: 28, lineHeight: 1.5 }}>
          Claude wants access to your Retilo restaurant account
        </p>

        {/* Google */}
        <button onClick={handleGoogleAuth} style={{
          width: "100%", padding: "12px 16px",
          background: "rgba(255,255,255,0.07)", border: `1px solid ${BORDER}`, borderRadius: 12,
          fontSize: 14, fontWeight: 600, color: TEXT,
          cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
          marginBottom: 20, transition: "background 0.15s",
        }}
          onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.11)"}
          onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,0.07)"}
        >
          <svg width="18" height="18" viewBox="0 0 48 48">
            <path fill="#4285F4" d="M44.5 20H24v8.5h11.8C34.7 33.9 29.8 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 5.1 29.6 3 24 3 12.4 3 3 12.4 3 24s9.4 21 21 21c10.5 0 20-7.6 20-21 0-1.4-.1-2.7-.5-4z"/>
            <path fill="#34A853" d="M6.3 14.7l7 5.1C15.1 15.9 19.2 13 24 13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 5.1 29.6 3 24 3 16.3 3 9.7 7.9 6.3 14.7z"/>
            <path fill="#FBBC05" d="M24 45c5.5 0 10.5-1.9 14.4-5l-6.6-5.5C29.8 36 27 37 24 37c-5.7 0-10.6-3.1-11.7-7.5l-7 5.4C8.9 41.3 15.9 45 24 45z"/>
            <path fill="#EA4335" d="M44.5 20H24v8.5h11.8c-.9 2.5-2.6 4.6-4.9 6l6.6 5.5C41.4 36.4 45 30.8 45 24c0-1.4-.1-2.7-.5-4z"/>
          </svg>
          Continue with Google
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
          <div style={{ flex: 1, height: 1, background: BORDER }} />
          <span style={{ fontSize: 11, color: MUTED, letterSpacing: "0.04em" }}>or</span>
          <div style={{ flex: 1, height: 1, background: BORDER }} />
        </div>

        <form onSubmit={handleLogin}>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: MUTED, display: "block", marginBottom: 6, letterSpacing: "0.04em", textTransform: "uppercase" }}>Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="you@example.com" style={{
              width: "100%", boxSizing: "border-box", padding: "11px 14px",
              background: INPUT, border: `1px solid ${BORDER}`,
              borderRadius: 10, fontSize: 14, color: TEXT, outline: "none",
            }} />
          </div>
          <div style={{ marginBottom: 20 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: MUTED, display: "block", marginBottom: 6, letterSpacing: "0.04em", textTransform: "uppercase" }}>Password</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="••••••••" style={{
              width: "100%", boxSizing: "border-box", padding: "11px 14px",
              background: INPUT, border: `1px solid ${BORDER}`,
              borderRadius: 10, fontSize: 14, color: TEXT, outline: "none",
            }} />
          </div>
          {error && <p style={{ color: "oklch(0.65 0.22 25)", fontSize: 13, marginBottom: 12 }}>{error}</p>}
          <button type="submit" disabled={busy} style={{
            width: "100%", padding: "13px",
            background: busy ? "rgba(255,255,255,0.12)" : "linear-gradient(135deg, oklch(0.60 0.26 350), oklch(0.52 0.28 10))",
            color: "#fff", border: "none", borderRadius: 12,
            fontSize: 15, fontWeight: 600, cursor: busy ? "not-allowed" : "pointer",
            boxShadow: busy ? "none" : "0 6px 24px oklch(0.58 0.26 350 / 0.4)",
            transition: "all 0.15s",
          }}>
            {busy ? "Logging in…" : "Log in"}
          </button>
        </form>
      </div>
    </Card>
  )

  if (phase === "authorize") return wrap(
    <Card>
      <div style={{ padding: "32px 28px 0" }}>
        <ConnectionGraphic />

        <h2 style={{ fontSize: 18, fontWeight: 700, color: TEXT, marginBottom: 4, textAlign: "center" }}>
          Allow Claude to access Retilo?
        </h2>
        <p style={{ color: MUTED, fontSize: 13, textAlign: "center", marginBottom: 24, lineHeight: 1.5 }}>
          Signed in as <span style={{ color: "rgba(255,255,255,0.75)", fontWeight: 600 }}>{merchant?.name || merchant?.email}</span>
        </p>

        {/* Permissions */}
        <div style={{
          borderRadius: 12, border: `1px solid ${BORDER}`,
          background: "rgba(255,255,255,0.03)", overflow: "hidden",
          marginBottom: 4,
        }}>
          <p style={{
            fontSize: 11, fontWeight: 600, color: MUTED,
            textTransform: "uppercase", letterSpacing: "0.07em",
            padding: "12px 14px 8px",
          }}>Claude will be able to</p>
          {PERMISSIONS.map((label, i) => (
            <div key={label} style={{
              display: "flex", alignItems: "center", gap: 10,
              padding: "10px 14px",
              borderTop: i === 0 ? "none" : `1px solid ${BORDER}`,
            }}>
              <div style={{
                width: 18, height: 18, borderRadius: "50%", flexShrink: 0,
                background: "oklch(0.55 0.22 145 / 0.2)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <Check size={10} color="oklch(0.65 0.22 145)" strokeWidth={3} />
              </div>
              <span style={{ fontSize: 13, color: "rgba(255,255,255,0.72)", lineHeight: 1.4 }}>{label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div style={{ padding: "20px 28px 28px" }}>
        {error && <p style={{ color: "oklch(0.65 0.22 25)", fontSize: 13, marginBottom: 12 }}>{error}</p>}

        <button onClick={handleAllow} disabled={busy} style={{
          width: "100%", padding: "14px",
          background: busy ? "rgba(255,255,255,0.1)" : "linear-gradient(135deg, oklch(0.60 0.26 350), oklch(0.52 0.28 10))",
          color: "#fff", border: "none", borderRadius: 12,
          fontSize: 15, fontWeight: 700, cursor: busy ? "not-allowed" : "pointer",
          boxShadow: busy ? "none" : "0 8px 28px oklch(0.58 0.26 350 / 0.45)",
          marginBottom: 10, transition: "all 0.2s",
          display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
        }}>
          {busy ? "Connecting…" : <><span>Allow access</span><ChevronRight size={16} /></>}
        </button>

        <button onClick={handleDeny} disabled={busy} style={{
          width: "100%", padding: "12px",
          background: "transparent", color: MUTED,
          border: `1px solid ${BORDER}`, borderRadius: 12,
          fontSize: 14, fontWeight: 500, cursor: "pointer",
          transition: "color 0.15s, border-color 0.15s",
        }}
          onMouseEnter={e => { e.currentTarget.style.color = TEXT; e.currentTarget.style.borderColor = "rgba(255,255,255,0.15)" }}
          onMouseLeave={e => { e.currentTarget.style.color = MUTED; e.currentTarget.style.borderColor = BORDER }}
        >
          Deny
        </button>

        <p style={{ fontSize: 11, color: "rgba(255,255,255,0.25)", textAlign: "center", marginTop: 16, lineHeight: 1.5 }}>
          Revoke anytime from Claude → Settings → Integrations
        </p>
      </div>
    </Card>
  )

  return null
}

export default function OAuthAuthorizePage() {
  return (
    <Suspense fallback={
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0a0f" }}>
        <div style={{ width: 28, height: 28, border: "2px solid rgba(255,255,255,0.1)", borderTopColor: "oklch(0.70 0.24 350)", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    }>
      <OAuthAuthorizeInner />
    </Suspense>
  )
}
