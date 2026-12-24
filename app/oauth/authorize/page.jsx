"use client"

import { useEffect, useState, Suspense, useRef } from "react"
import { useSearchParams } from "next/navigation"
import { Calendar, Star, BarChart2, Mic, Users } from "lucide-react"

const API_BASE = process.env.NEXT_PUBLIC_SERVER_BASE_URL ?? "https://api.retilo.io"
const MCP_URL  = process.env.NEXT_PUBLIC_MCP_SERVER_URL  ?? "https://mcp.retilo.io"

const PERMISSIONS = [
  { Icon: Calendar, label: "View and manage appointments" },
  { Icon: Star,     label: "Read and reply to Google reviews" },
  { Icon: BarChart2,label: "View business analytics" },
  { Icon: Mic,      label: "Read voice call logs" },
  { Icon: Users,    label: "View customer list" },
]

// ── AI Blob Warp Background ──────────────────────────────────────────────────
function BlobWarpBg() {
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 0, overflow: "hidden", pointerEvents: "none" }}>
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <defs>
          <filter id="blob-warp">
            <feTurbulence type="fractalNoise" baseFrequency="0.012 0.012" numOctaves="4" seed="2" result="noise">
              <animate attributeName="baseFrequency" values="0.010 0.010;0.016 0.013;0.010 0.010" dur="20s" repeatCount="indefinite" />
            </feTurbulence>
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="60" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      {/* Blobs */}
      <div style={{ filter: "url(#blob-warp)", position: "absolute", inset: 0 }}>
        <div style={{
          position: "absolute", width: 500, height: 500, borderRadius: "50%",
          background: "radial-gradient(circle, oklch(0.72 0.22 350 / 0.28) 0%, transparent 70%)",
          top: "-10%", left: "-5%",
          animation: "blob1 18s ease-in-out infinite",
        }} />
        <div style={{
          position: "absolute", width: 420, height: 420, borderRadius: "50%",
          background: "radial-gradient(circle, oklch(0.68 0.20 290 / 0.18) 0%, transparent 70%)",
          top: "40%", right: "-8%",
          animation: "blob2 22s ease-in-out infinite",
        }} />
        <div style={{
          position: "absolute", width: 350, height: 350, borderRadius: "50%",
          background: "radial-gradient(circle, oklch(0.75 0.18 200 / 0.14) 0%, transparent 70%)",
          bottom: "-5%", left: "30%",
          animation: "blob3 26s ease-in-out infinite",
        }} />
      </div>

      {/* Noise grain overlay */}
      <div style={{
        position: "absolute", inset: 0,
        backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.03'/%3E%3C/svg%3E\")",
        opacity: 0.4,
      }} />

      <style>{`
        @keyframes blob1 { 0%,100%{transform:translate(0,0) scale(1)} 33%{transform:translate(40px,-30px) scale(1.08)} 66%{transform:translate(-20px,40px) scale(0.95)} }
        @keyframes blob2 { 0%,100%{transform:translate(0,0) scale(1)} 33%{transform:translate(-50px,30px) scale(1.05)} 66%{transform:translate(30px,-40px) scale(0.97)} }
        @keyframes blob3 { 0%,100%{transform:translate(0,0) scale(1)} 33%{transform:translate(30px,50px) scale(1.06)} 66%{transform:translate(-40px,-20px) scale(0.98)} }
        @keyframes fadeUp { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
        @keyframes spin { to{transform:rotate(360deg)} }
      `}</style>
    </div>
  )
}

// ── Texture Card ─────────────────────────────────────────────────────────────
function Card({ children, style }) {
  return (
    <div style={{
      borderRadius: 24, border: "1px solid rgba(255,255,255,0.7)",
      background: "linear-gradient(160deg, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.88) 100%)",
      boxShadow: "0 8px 48px rgba(0,0,0,0.10), 0 1px 0 rgba(255,255,255,0.8) inset",
      backdropFilter: "blur(20px)",
      animation: "fadeUp 0.4s ease both",
      ...style,
    }}>
      <div style={{ borderRadius: 23, border: "1px solid rgba(0,0,0,0.06)" }}>
        <div style={{ borderRadius: 22, border: "1px solid rgba(255,255,255,0.6)" }}>
          <div style={{ borderRadius: 21, border: "1px solid rgba(0,0,0,0.04)" }}>
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────
function OAuthAuthorizeInner() {
  const params = useSearchParams()

  const clientId      = params.get("client_id")
  const redirectUri   = params.get("redirect_uri")
  const codeChallenge = params.get("code_challenge")
  const state         = params.get("state") ?? ""

  const [phase, setPhase] = useState("loading")
  const [merchant, setMerchant] = useState(null)
  const [token, setToken] = useState(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")

  const redirectUriRef = useRef(redirectUri)
  const codeChallengeRef = useRef(codeChallenge)
  const stateRef = useRef(state)
  useEffect(() => { redirectUriRef.current = redirectUri }, [redirectUri])
  useEffect(() => { stateRef.current = state }, [state])

  // ── Validate & session check ────────────────────────────────────────────────
  useEffect(() => {
    const clientName = clientId ? "Claude" : null
    const validRedirect = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(redirectUri ?? "")
      || /^https:\/\/([a-z0-9-]+\.)*claude\.ai\//.test(redirectUri ?? "")
      || /^https:\/\/([a-z0-9-]+\.)*anthropic\.com\//.test(redirectUri ?? "")

    if (!clientName || !validRedirect || !codeChallenge) { setPhase("invalid"); return }

    const saved = localStorage.getItem("retilo_token")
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

  // ── Handlers ────────────────────────────────────────────────────────────────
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
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  function handleGoogleAuth() {
    const returnTo = window.location.pathname + window.location.search
    window.location.href = `${API_BASE}/v1/auth/google?state=${encodeURIComponent(returnTo)}`
  }

  async function handleAllow() {
    setBusy(true); setError("")
    const currentToken   = token || localStorage.getItem("retilo_token")
    const currentUri     = redirectUriRef.current
    const currentChallenge = codeChallengeRef.current
    const currentState   = stateRef.current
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
      // Small delay so "done" renders, then navigate
      setTimeout(() => { window.location.assign(dest.href) }, 300)
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  function handleDeny() {
    const dest = new URL(redirectUri)
    dest.searchParams.set("error", "access_denied")
    if (state) dest.searchParams.set("state", state)
    window.location.assign(dest.href)
  }

  // ── Render helpers ───────────────────────────────────────────────────────────
  const wrap = (children) => (
    <div style={{
      minHeight: "100vh", display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      background: "oklch(0.97 0.004 350)", padding: "24px", position: "relative",
    }}>
      <BlobWarpBg />
      <div style={{ position: "relative", zIndex: 1, width: "100%", maxWidth: 420 }}>
        {children}
      </div>
    </div>
  )

  if (phase === "loading") return wrap(
    <Card style={{ padding: "48px 40px", textAlign: "center" }}>
      <div style={{ width: 24, height: 24, border: "2px solid oklch(0.58 0.24 350)", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto 16px" }} />
      <p style={{ color: "oklch(0.55 0.008 270)", fontSize: 14 }}>Loading…</p>
    </Card>
  )

  if (phase === "invalid") return wrap(
    <Card style={{ padding: "40px" }}>
      <div style={{ fontSize: 32, marginBottom: 12 }}>⚠️</div>
      <h2 style={{ fontSize: 18, fontWeight: 700, color: "oklch(0.14 0.008 270)", marginBottom: 8 }}>Invalid request</h2>
      <p style={{ color: "oklch(0.55 0.008 270)", fontSize: 14, lineHeight: 1.6 }}>
        This link is missing required parameters or uses an unsupported client.
      </p>
    </Card>
  )

  if (phase === "done") return wrap(
    <Card style={{ padding: "48px 40px", textAlign: "center" }}>
      <div style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
      <h2 style={{ fontSize: 20, fontWeight: 700, color: "oklch(0.14 0.008 270)", marginBottom: 8 }}>Connected!</h2>
      <p style={{ color: "oklch(0.55 0.008 270)", fontSize: 14 }}>Redirecting you back to Claude…</p>
    </Card>
  )

  if (phase === "login") return wrap(
    <Card>
      <div style={{ padding: "32px 32px 0" }}>
        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 28 }}>
          <img src="/retilo-fox.svg" width={36} height={36} alt="Retilo" style={{ flexShrink: 0 }} />
          <span style={{ fontWeight: 700, fontSize: 18, color: "oklch(0.14 0.008 270)" }}>Retilo</span>
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: "oklch(0.14 0.008 270)", marginBottom: 4 }}>Log in to continue</h2>
        <p style={{ color: "oklch(0.55 0.008 270)", fontSize: 14, marginBottom: 24 }}>
          Claude wants to connect to your Retilo account.
        </p>
      </div>

      <div style={{ padding: "0 32px 32px" }}>
        {/* Google button */}
        <button onClick={handleGoogleAuth} style={{
          width: "100%", padding: "11px 16px",
          background: "#fff", border: "1px solid oklch(0.91 0.008 350)", borderRadius: 10,
          fontSize: 14, fontWeight: 600, color: "oklch(0.14 0.008 270)",
          cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
          boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
          transition: "box-shadow 0.15s",
          marginBottom: 20,
        }}>
          <svg width="18" height="18" viewBox="0 0 48 48">
            <path fill="#4285F4" d="M44.5 20H24v8.5h11.8C34.7 33.9 29.8 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 5.1 29.6 3 24 3 12.4 3 3 12.4 3 24s9.4 21 21 21c10.5 0 20-7.6 20-21 0-1.4-.1-2.7-.5-4z"/>
            <path fill="#34A853" d="M6.3 14.7l7 5.1C15.1 15.9 19.2 13 24 13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 5.1 29.6 3 24 3 16.3 3 9.7 7.9 6.3 14.7z"/>
            <path fill="#FBBC05" d="M24 45c5.5 0 10.5-1.9 14.4-5l-6.6-5.5C29.8 36 27 37 24 37c-5.7 0-10.6-3.1-11.7-7.5l-7 5.4C8.9 41.3 15.9 45 24 45z"/>
            <path fill="#EA4335" d="M44.5 20H24v8.5h11.8c-.9 2.5-2.6 4.6-4.9 6l6.6 5.5C41.4 36.4 45 30.8 45 24c0-1.4-.1-2.7-.5-4z"/>
          </svg>
          Continue with Google
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
          <div style={{ flex: 1, height: 1, background: "oklch(0.91 0.008 350)" }} />
          <span style={{ fontSize: 12, color: "oklch(0.65 0.008 270)" }}>or</span>
          <div style={{ flex: 1, height: 1, background: "oklch(0.91 0.008 350)" }} />
        </div>

        <form onSubmit={handleLogin}>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.14 0.008 270)", display: "block", marginBottom: 6 }}>Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="you@example.com" style={{
              width: "100%", boxSizing: "border-box", padding: "10px 12px",
              background: "oklch(0.97 0.004 350)", border: "1px solid oklch(0.90 0.008 350)",
              borderRadius: 8, fontSize: 14, color: "oklch(0.14 0.008 270)", outline: "none",
            }} />
          </div>
          <div style={{ marginBottom: 20 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.14 0.008 270)", display: "block", marginBottom: 6 }}>Password</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="••••••••" style={{
              width: "100%", boxSizing: "border-box", padding: "10px 12px",
              background: "oklch(0.97 0.004 350)", border: "1px solid oklch(0.90 0.008 350)",
              borderRadius: 8, fontSize: 14, color: "oklch(0.14 0.008 270)", outline: "none",
            }} />
          </div>
          {error && <p style={{ color: "oklch(0.5 0.2 25)", fontSize: 13, marginBottom: 12 }}>{error}</p>}
          <button type="submit" disabled={busy} style={{
            width: "100%", padding: "12px", background: busy ? "oklch(0.55 0.008 270)" : "oklch(0.58 0.24 350)",
            color: "#fff", border: "none", borderRadius: 10, fontSize: 15, fontWeight: 600,
            cursor: busy ? "not-allowed" : "pointer", transition: "background 0.15s",
          }}>
            {busy ? "Logging in…" : "Log in"}
          </button>
        </form>
      </div>
    </Card>
  )

  if (phase === "authorize") return wrap(
    <Card>
      <div style={{ padding: "32px 32px 0" }}>
        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 28 }}>
          <img src="/retilo-fox.svg" width={36} height={36} alt="Retilo" style={{ flexShrink: 0 }} />
          <span style={{ fontWeight: 700, fontSize: 18, color: "oklch(0.14 0.008 270)" }}>Retilo</span>
        </div>

        {/* Claude badge */}
        <div style={{
          display: "flex", alignItems: "center", gap: 12, marginBottom: 24,
          padding: "12px 16px",
          background: "oklch(0.97 0.004 350)",
          border: "1px solid oklch(0.91 0.008 350)",
          borderRadius: 12,
        }}>
          <div style={{
            width: 40, height: 40, borderRadius: 10, flexShrink: 0,
            background: "linear-gradient(135deg, #c084fc 0%, #818cf8 100%)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 20,
          }}>🤖</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, color: "oklch(0.14 0.008 270)" }}>Claude</div>
            <div style={{ fontSize: 12, color: "oklch(0.55 0.008 270)" }}>wants to access your Retilo account</div>
          </div>
        </div>

        {/* Signed in as */}
        <p style={{ fontSize: 13, color: "oklch(0.55 0.008 270)", marginBottom: 16 }}>
          Signed in as <strong style={{ color: "oklch(0.14 0.008 270)" }}>{merchant?.name || merchant?.email}</strong>
        </p>

        {/* Permissions */}
        <div style={{ marginBottom: 8 }}>
          <p style={{ fontSize: 12, fontWeight: 600, color: "oklch(0.65 0.008 270)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>
            This will allow Claude to
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {PERMISSIONS.map(({ Icon, label }) => (
              <div key={label} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", background: "oklch(0.985 0.003 350)", borderRadius: 8 }}>
                <Icon size={15} style={{ flexShrink: 0, color: "oklch(0.58 0.24 350)" }} />
                <span style={{ fontSize: 13, color: "oklch(0.40 0.008 270)" }}>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{
        margin: "20px 32px 0",
        height: 1,
        background: "linear-gradient(90deg, transparent, oklch(0.91 0.008 350), transparent)",
      }} />

      {/* Actions */}
      <div style={{ padding: "20px 32px 28px" }}>
        {error && <p style={{ color: "oklch(0.5 0.2 25)", fontSize: 13, marginBottom: 12 }}>{error}</p>}
        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={handleDeny} disabled={busy} style={{
            flex: 1, padding: "12px", background: "transparent",
            color: "oklch(0.55 0.008 270)", border: "1px solid oklch(0.91 0.008 350)", borderRadius: 10,
            fontSize: 15, fontWeight: 600, cursor: "pointer",
          }}>
            Deny
          </button>
          <button onClick={handleAllow} disabled={busy} style={{
            flex: 2, padding: "12px",
            background: busy ? "oklch(0.55 0.008 270)" : "oklch(0.58 0.24 350)",
            color: "#fff", border: "none", borderRadius: 10,
            fontSize: 15, fontWeight: 600, cursor: busy ? "not-allowed" : "pointer",
            boxShadow: busy ? "none" : "0 4px 16px oklch(0.58 0.24 350 / 0.35)",
            transition: "all 0.15s",
          }}>
            {busy ? "Connecting…" : "Allow access"}
          </button>
        </div>
        <p style={{ fontSize: 11, color: "oklch(0.65 0.008 270)", textAlign: "center", marginTop: 14, lineHeight: 1.5 }}>
          You can revoke access anytime from Settings → Integrations
        </p>
      </div>
    </Card>
  )

  return null
}

export default function OAuthAuthorizePage() {
  return (
    <Suspense fallback={
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "oklch(0.97 0.004 350)" }}>
        <div style={{ width: 24, height: 24, border: "2px solid oklch(0.58 0.24 350)", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
      </div>
    }>
      <OAuthAuthorizeInner />
    </Suspense>
  )
}
