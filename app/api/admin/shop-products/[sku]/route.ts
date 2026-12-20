import { NextRequest, NextResponse } from "next/server"

const API = process.env.API_BASE_URL || "https://api.retilo.io"
const ADMIN_TOKEN = process.env.ADMIN_SECRET_TOKEN || ""

async function assertSuperAdmin(req: NextRequest) {
  const auth = req.headers.get("authorization") || ""
  if (!auth.startsWith("Bearer ")) return false
  const meRes = await fetch(`${API}/v1/auth/me`, {
    headers: { authorization: auth },
  })
  if (!meRes.ok) return false
  const { data } = await meRes.json()
  return !!data?.isSuperAdmin
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ sku: string }> }
) {
  const { sku } = await params
  if (!(await assertSuperAdmin(req))) {
    return NextResponse.json({ code: 401, message: "Unauthorized" }, { status: 401 })
  }
  const body = await req.json()
  const res = await fetch(`${API}/v1/admin/shop/shop-products/${sku}`, {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
      "x-admin-token": ADMIN_TOKEN,
    },
    body: JSON.stringify(body),
  })
  const data = await res.json()
  return NextResponse.json(data, { status: res.status })
}
