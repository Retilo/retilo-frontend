import { NextRequest, NextResponse } from "next/server";

const BACKEND = process.env.NEXT_PUBLIC_SERVER_BASE_URL ?? "https://api.retilo.com";

export async function POST(req: NextRequest) {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, credits_to_add, token } = await req.json();
    const authHeader = req.headers.get("authorization") || (token ? `Bearer ${token}` : "");

    const res = await fetch(`${BACKEND}/v1/credits/topup/verify`, {
      method:  "POST",
      headers: { "Content-Type": "application/json", Authorization: authHeader },
      body:    JSON.stringify({ razorpay_order_id, razorpay_payment_id, razorpay_signature, credits_to_add }),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err: any) {
    return NextResponse.json({ error: "topup verify failed" }, { status: 500 });
  }
}
