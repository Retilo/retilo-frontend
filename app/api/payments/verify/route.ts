import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json({ error: "missing required fields" }, { status: 400 });
    }

    const body     = `${razorpay_order_id}|${razorpay_payment_id}`;
    const expected = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!)
      .update(body)
      .digest("hex");

    if (expected !== razorpay_signature) {
      return NextResponse.json({ error: "signature mismatch — payment not verified" }, { status: 400 });
    }

    return NextResponse.json({ success: true, payment_id: razorpay_payment_id, order_id: razorpay_order_id });
  } catch (err: any) {
    console.error("verify error", err);
    return NextResponse.json({ error: "verification failed" }, { status: 500 });
  }
}
