import { NextRequest, NextResponse } from "next/server";

const BACKEND = process.env.NEXT_PUBLIC_SERVER_BASE_URL ?? "https://api.retilo.com";

export async function POST(req: NextRequest) {
  try {
    const { pack, token } = await req.json();
    const authHeader = req.headers.get("authorization") || (token ? `Bearer ${token}` : "");

    const res = await fetch(`${BACKEND}/v1/credits/topup/order`, {
      method:  "POST",
      headers: { "Content-Type": "application/json", Authorization: authHeader },
      body:    JSON.stringify({ pack }),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err: any) {
    return NextResponse.json({ error: "topup order failed" }, { status: 500 });
  }
}
