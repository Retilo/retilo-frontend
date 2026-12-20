"use client"

import { useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"

export default function MagicLoginPage() {
  const router       = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    const token = searchParams.get("t")
    if (token) {
      localStorage.setItem("retilo_token", token)
      router.replace("/dashboard")
    } else {
      router.replace("/auth")
    }
  }, [router, searchParams])

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0f0f0f" }}>
      <p style={{ color: "#9ca3af", fontFamily: "sans-serif", fontSize: 14 }}>Logging you in…</p>
    </div>
  )
}
