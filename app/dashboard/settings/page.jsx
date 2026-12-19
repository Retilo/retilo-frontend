"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { User, Lock, Phone, LogOut, CheckCircle2, AlertCircle, Loader2, ChevronRight } from "lucide-react"
import { DashboardPageLayout } from "@/components/dashboard/page-layout"
import { api } from "@/lib/api"

// ── tiny helpers ──────────────────────────────────────────────────────────────
function Section({ title, children }) {
  return (
    <div style={{
      background: "#fff", border: "1px solid oklch(0.91 0.008 350)",
      borderRadius: 16, overflow: "hidden", marginBottom: 20,
    }}>
      <div style={{ padding: "14px 20px", borderBottom: "1px solid oklch(0.91 0.008 350)" }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: "oklch(0.55 0.008 270)", letterSpacing: "0.06em", textTransform: "uppercase" }}>
          {title}
        </span>
      </div>
      <div style={{ padding: 20 }}>{children}</div>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "oklch(0.45 0.008 270)", marginBottom: 6 }}>
        {label}
      </label>
      {children}
    </div>
  )
}

function Input({ value, onChange, type = "text", placeholder, disabled }) {
  return (
    <input
      type={type}
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      style={{
        width: "100%", padding: "10px 13px", borderRadius: 10,
        border: "1px solid oklch(0.88 0.008 350)",
        background: disabled ? "oklch(0.97 0.002 350)" : "#fff",
        color: "oklch(0.14 0.008 270)", fontSize: 14,
        outline: "none", boxSizing: "border-box",
        opacity: disabled ? 0.6 : 1,
      }}
    />
  )
}

function SaveBtn({ loading, onClick, label = "Save changes" }) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      style={{
        display: "inline-flex", alignItems: "center", gap: 7,
        padding: "9px 20px", borderRadius: 10, border: "none",
        background: "oklch(0.52 0.20 285)", color: "#fff",
        fontSize: 13, fontWeight: 700, cursor: loading ? "not-allowed" : "pointer",
        opacity: loading ? 0.6 : 1,
      }}
    >
      {loading && <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} />}
      {label}
    </button>
  )
}

function Toast({ type, msg, onDone }) {
  useEffect(() => { const t = setTimeout(onDone, 3500); return () => clearTimeout(t) }, [onDone])
  const isErr = type === "error"
  return (
    <div style={{
      position: "fixed", bottom: 24, right: 24, zIndex: 999,
      background: isErr ? "oklch(0.60 0.22 25)" : "oklch(0.60 0.18 150)",
      color: "#fff", padding: "12px 18px", borderRadius: 12,
      fontSize: 13, fontWeight: 600, display: "flex", alignItems: "center", gap: 8,
      boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
    }}>
      {isErr ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
      {msg}
    </div>
  )
}

// ── main page ─────────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const router = useRouter()
  const [profile, setProfile]       = useState({ name: "", email: "", businessPhone: "", handle: "" })
  const [loadingProfile, setLP]     = useState(false)
  const [pw, setPw]                 = useState({ current: "", next: "", confirm: "" })
  const [loadingPw, setLPw]         = useState(false)
  const [toast, setToast]           = useState(null) // { type, msg }

  const notify = (type, msg) => setToast({ type, msg })

  // Load profile on mount
  useEffect(() => {
    api.get("/v1/auth/me").then(res => {
      const m = res.data?.data || {}
      setProfile({
        name:          m.name          || "",
        email:         m.email         || "",
        businessPhone: m.businessPhone || "",
        handle:        m.handle        || "",
      })
      // Refresh localStorage so sidebar shows latest name
      const stored = JSON.parse(localStorage.getItem("retilo_merchant") || "{}")
      localStorage.setItem("retilo_merchant", JSON.stringify({ ...stored, name: m.name, email: m.email }))
    }).catch(() => {})
  }, [])

  async function saveProfile() {
    setLP(true)
    try {
      await api.patch("/v1/auth/me", { name: profile.name, businessPhone: profile.businessPhone })
      // Update localStorage so sidebar name refreshes
      const stored = JSON.parse(localStorage.getItem("retilo_merchant") || "{}")
      localStorage.setItem("retilo_merchant", JSON.stringify({ ...stored, name: profile.name }))
      notify("success", "Profile saved")
    } catch (e) {
      notify("error", e.response?.data?.message || "Failed to save")
    } finally { setLP(false) }
  }

  async function savePassword() {
    if (!pw.current || !pw.next) return notify("error", "Fill in both password fields")
    if (pw.next !== pw.confirm) return notify("error", "New passwords don't match")
    if (pw.next.length < 8) return notify("error", "Password must be at least 8 characters")
    setLPw(true)
    try {
      await api.patch("/v1/auth/me/password", { currentPassword: pw.current, newPassword: pw.next })
      setPw({ current: "", next: "", confirm: "" })
      notify("success", "Password updated")
    } catch (e) {
      notify("error", e.response?.data?.message || "Failed to update password")
    } finally { setLPw(false) }
  }

  function signOut() {
    localStorage.removeItem("retilo_token")
    localStorage.removeItem("retilo_merchant")
    router.replace("/auth")
  }

  return (
    <DashboardPageLayout title="Settings" subtitle="Manage your account and preferences">
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>

      <div style={{ maxWidth: 560, margin: "0 auto", padding: "24px 20px" }}>

        {/* ── Profile ───────────────────────────────────────────────── */}
        <Section title="Profile">
          <Field label="Full name / Business name">
            <Input value={profile.name} onChange={v => setProfile(p => ({ ...p, name: v }))} placeholder="Antera Kitchen & Bar" />
          </Field>
          <Field label="Email address">
            <Input value={profile.email} onChange={() => {}} disabled placeholder="you@example.com" />
            <p style={{ fontSize: 11, color: "oklch(0.65 0.006 270)", marginTop: 5 }}>
              Email can't be changed here. Contact support if needed.
            </p>
          </Field>
          <Field label="Business phone">
            <Input value={profile.businessPhone} onChange={v => setProfile(p => ({ ...p, businessPhone: v }))} placeholder="+91 98765 43210" />
          </Field>
          <Field label="Handle (booking slug)">
            <Input value={profile.handle} onChange={() => {}} disabled placeholder="antera" />
            <p style={{ fontSize: 11, color: "oklch(0.65 0.006 270)", marginTop: 5 }}>
              Change your handle from the Voice → Settings page.
            </p>
          </Field>
          <SaveBtn loading={loadingProfile} onClick={saveProfile} />
        </Section>

        {/* ── Password ──────────────────────────────────────────────── */}
        <Section title="Password">
          <Field label="Current password">
            <Input type="password" value={pw.current} onChange={v => setPw(p => ({ ...p, current: v }))} placeholder="••••••••" />
          </Field>
          <Field label="New password">
            <Input type="password" value={pw.next} onChange={v => setPw(p => ({ ...p, next: v }))} placeholder="Min. 8 characters" />
          </Field>
          <Field label="Confirm new password">
            <Input type="password" value={pw.confirm} onChange={v => setPw(p => ({ ...p, confirm: v }))} placeholder="Repeat new password" />
          </Field>
          <SaveBtn loading={loadingPw} onClick={savePassword} label="Update password" />
        </Section>

        {/* ── Danger zone ───────────────────────────────────────────── */}
        <Section title="Account">
          <button
            onClick={signOut}
            style={{
              width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
              padding: "12px 14px", borderRadius: 10, border: "1px solid oklch(0.88 0.008 350)",
              background: "#fff", cursor: "pointer", color: "oklch(0.14 0.008 270)",
              fontSize: 14, fontWeight: 600,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <LogOut size={16} style={{ color: "oklch(0.60 0.22 25)" }} />
              Sign out
            </div>
            <ChevronRight size={15} style={{ color: "oklch(0.72 0.006 270)" }} />
          </button>
        </Section>
      </div>

      {toast && <Toast type={toast.type} msg={toast.msg} onDone={() => setToast(null)} />}
    </DashboardPageLayout>
  )
}
