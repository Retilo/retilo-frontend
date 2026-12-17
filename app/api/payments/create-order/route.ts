import { NextRequest, NextResponse } from "next/server";
import Razorpay from "razorpay";

export async function POST(req: NextRequest) {
  try {
    const { amount, currency = "INR", receipt, notes } = await req.json();

    if (!amount || amount < 100) {
      return NextResponse.json({ error: "amount must be ≥ 100 paise" }, { status: 400 });
    }

    const rzp = new Razorpay({
      key_id:     process.env.RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });

    const order = await rzp.orders.create({ amount, currency, receipt, notes });
    return NextResponse.json(
      { order_id: order.id, amount: order.amount, currency: order.currency },
      { status: 201 }
    );
  } catch (err: any) {
    console.error("create-order error", err);
    return NextResponse.json({ error: "failed to create order" }, { status: 500 });
  }
}
