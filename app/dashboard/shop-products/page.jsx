"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import {
  Camera, Nfc, QrCode, Package2, Pencil, Check, X,
  Eye, EyeOff, RefreshCw, ArrowUpDown,
} from "lucide-react"

const API = process.env.NEXT_PUBLIC_API_URL || "https://api.retilo.io"

function fmt(paise) {
  return `₹${(paise / 100).toFixed(0)}`
}

const ICON_MAP = {
  camera: <Camera className="w-5 h-5" />,
  nfc:    <Nfc    className="w-5 h-5" />,
  qr:     <QrCode className="w-5 h-5" />,
  bundle: <Package2 className="w-5 h-5" />,
}

const CATEGORY_COLOR = {
  physical: "bg-violet-100 text-violet-700",
  service:  "bg-amber-100  text-amber-700",
}

function ProductRow({ product: p, onSave }) {
  const [editing, setEditing] = useState(false)
  const [form, setForm]       = useState({
    name:                p.name,
    tagline:             p.tagline,
    pricePaise:          p.price_paise,
    originalPricePaise:  p.original_price_paise ?? "",
    badge:               p.badge ?? "",
    isActive:            p.is_active,
    sortOrder:           p.sort_order,
  })
  const [saving, setSaving] = useState(false)
  const [err, setErr]       = useState("")

  const set = (k) => (e) =>
    setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }))

  const save = async () => {
    setSaving(true); setErr("")
    try {
      const res = await fetch(`${API}/v1/admin/shop/shop-products/${p.sku}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-admin-token": process.env.NEXT_PUBLIC_ADMIN_TOKEN || "",
        },
        body: JSON.stringify({
          name:                form.name,
          tagline:             form.tagline,
          pricePaise:          parseInt(form.pricePaise) || null,
          originalPricePaise:  form.originalPricePaise !== "" ? parseInt(form.originalPricePaise) : null,
          badge:               form.badge || null,
          isActive:            form.isActive,
          sortOrder:           parseInt(form.sortOrder) || null,
        }),
      })
      if (!res.ok) throw new Error((await res.json()).message || "Failed")
      const updated = (await res.json()).data
      onSave(updated)
      setEditing(false)
    } catch (e) {
      setErr(e.message)
    } finally {
      setSaving(false)
    }
  }

  const cancel = () => {
    setForm({
      name: p.name, tagline: p.tagline,
      pricePaise: p.price_paise, originalPricePaise: p.original_price_paise ?? "",
      badge: p.badge ?? "", isActive: p.is_active, sortOrder: p.sort_order,
    })
    setEditing(false); setErr("")
  }

  return (
    <div className={`rounded-2xl border p-5 flex flex-col gap-4 transition-all ${
      !p.is_active ? "opacity-50 border-dashed" : "border-gray-100 bg-white"
    }`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
            p.category === "service" ? "bg-amber-100 text-amber-600" : "bg-violet-100 text-violet-600"
          }`}>
            {ICON_MAP[p.icon] ?? ICON_MAP.nfc}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-gray-900">{p.name}</span>
              <span className="text-[10px] font-mono bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">{p.sku}</span>
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${CATEGORY_COLOR[p.category]}`}>
                {p.category}
              </span>
              {p.badge && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-700">
                  {p.badge}
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-0.5">{p.tagline}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-base font-black text-gray-900">{fmt(p.price_paise)}</span>
          {p.original_price_paise && (
            <span className="text-xs text-gray-400 line-through">{fmt(p.original_price_paise)}</span>
          )}
          {!editing && (
            <button onClick={() => setEditing(true)}
              className="ml-2 w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors">
              <Pencil className="w-3.5 h-3.5 text-gray-500" />
            </button>
          )}
        </div>
      </div>

      {/* Inline edit form */}
      {editing && (
        <div className="flex flex-col gap-3 pt-3 border-t border-gray-100">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-gray-500">Name</span>
              <input value={form.name} onChange={set("name")}
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm outline-none focus:border-violet-400" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-gray-500">Tagline</span>
              <input value={form.tagline} onChange={set("tagline")}
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm outline-none focus:border-violet-400" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-gray-500">Price (paise) *</span>
              <input type="number" value={form.pricePaise} onChange={set("pricePaise")}
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm outline-none focus:border-violet-400"
                placeholder="e.g. 29900 = ₹299" />
              <span className="text-[11px] text-gray-400">= {form.pricePaise ? fmt(form.pricePaise) : "—"}</span>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-gray-500">Original price (paise, blank = none)</span>
              <input type="number" value={form.originalPricePaise} onChange={set("originalPricePaise")}
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm outline-none focus:border-violet-400"
                placeholder="blank = no strikethrough" />
              <span className="text-[11px] text-gray-400">
                {form.originalPricePaise ? fmt(form.originalPricePaise) : "—"}
              </span>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-gray-500">Badge (blank = none)</span>
              <input value={form.badge} onChange={set("badge")}
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm outline-none focus:border-violet-400"
                placeholder="e.g. Best value" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-gray-500">Sort order</span>
              <input type="number" value={form.sortOrder} onChange={set("sortOrder")}
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm outline-none focus:border-violet-400" />
            </label>
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.isActive} onChange={set("isActive")}
              className="w-4 h-4 accent-violet-600" />
            <span className="text-sm text-gray-700">Active (visible in shop)</span>
          </label>

          {err && <p className="text-sm text-red-500">{err}</p>}

          <div className="flex gap-2">
            <button onClick={save} disabled={saving}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-semibold hover:bg-violet-700 disabled:opacity-50 transition-colors">
              <Check className="w-4 h-4" />
              {saving ? "Saving…" : "Save changes"}
            </button>
            <button onClick={cancel}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-100 text-gray-700 text-sm font-semibold hover:bg-gray-200 transition-colors">
              <X className="w-4 h-4" />
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Includes list */}
      {!editing && (
        <div className="flex flex-wrap gap-1.5">
          {(p.includes || []).map((item) => (
            <span key={item} className="text-xs bg-gray-50 text-gray-500 px-2.5 py-1 rounded-full border border-gray-100">
              {item}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export default function ShopProductsPage() {
  const router                = useRouter()
  const [products, setProducts] = useState([])
  const [loading, setLoading]  = useState(true)
  const [error, setError]      = useState("")
  const [filter, setFilter]    = useState("all") // all | physical | service

  const load = useCallback(async () => {
    setLoading(true); setError("")
    try {
      // Check superadmin
      const meRes = await fetch(`${API}/v1/auth/me`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("retilo_token")}` },
      })
      if (!meRes.ok) { router.push("/dashboard"); return }
      const me = (await meRes.json()).data
      if (!me.isSuperAdmin) { router.push("/dashboard"); return }

      const res = await fetch(`${API}/v1/admin/shop/shop-products`, {
        headers: { "x-admin-token": process.env.NEXT_PUBLIC_ADMIN_TOKEN || "" },
      })
      if (!res.ok) throw new Error("Could not load products")
      setProducts((await res.json()).data)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => { load() }, [load])

  const updateProduct = (updated) => {
    setProducts((ps) => ps.map((p) => (p.sku === updated.sku ? updated : p)))
  }

  const filtered = products.filter((p) => filter === "all" || p.category === filter)

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Package2 className="w-5 h-5 text-violet-600" />
            <h1 className="text-xl font-black text-gray-900">Shop Products & Pricing</h1>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-pink-100 text-pink-600 border border-pink-200">
              ADMIN
            </span>
          </div>
          <p className="text-sm text-gray-500">Edit pricing, badges, and visibility for all shop products.</p>
        </div>
        <button onClick={load} className="w-9 h-9 rounded-xl bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors">
          <RefreshCw className={`w-4 h-4 text-gray-500 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-6">
        {["all", "physical", "service"].map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors capitalize ${
              filter === f
                ? "bg-violet-600 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}>
            {f === "all" ? `All (${products.length})` : `${f} (${products.filter(p => p.category === f).length})`}
          </button>
        ))}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {[
          { label: "Total products", value: products.length, color: "violet" },
          { label: "Active",         value: products.filter(p => p.is_active).length,  color: "green" },
          { label: "Hidden",         value: products.filter(p => !p.is_active).length, color: "gray" },
        ].map(({ label, value, color }) => (
          <div key={label} className="rounded-2xl border border-gray-100 bg-white p-4">
            <p className="text-xs text-gray-500 mb-1">{label}</p>
            <p className={`text-2xl font-black text-${color}-600`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Products */}
      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-100 p-4 text-sm text-red-600 mb-6">{error}</div>
      )}

      {loading ? (
        <div className="text-center py-16 text-gray-400 text-sm">Loading products…</div>
      ) : (
        <div className="flex flex-col gap-4">
          {filtered.map((p) => (
            <ProductRow key={p.sku} product={p} onSave={updateProduct} />
          ))}
          {filtered.length === 0 && (
            <div className="text-center py-12 text-gray-400 text-sm">No products in this category.</div>
          )}
        </div>
      )}

      <p className="text-xs text-gray-400 text-center mt-8">
        Changes reflect on retilo.io/shop within 5 minutes (Next.js revalidates every 300s).
      </p>
    </div>
  )
}
