"use client";

import { useState } from "react";
import Script from "next/script";

declare global {
  interface Window {
    Razorpay: any;
  }
}

type PaymentStatus = "idle" | "creating" | "processing" | "success" | "failed";

export default function TestPaymentPage() {
  const [status, setStatus]   = useState<PaymentStatus>("idle");
  const [result, setResult]   = useState<Record<string, string> | null>(null);
  const [error, setError]     = useState<string | null>(null);
  const [amount, setAmount]   = useState(100); // paise — ₹1

  const pay = async () => {
    setStatus("creating");
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/payments/create-order", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ amount, currency: "INR", receipt: `test_${Date.now()}` }),
      });
      const order = await res.json();
      if (!res.ok) throw new Error(order.error ?? "create-order failed");

      setStatus("processing");

      const options = {
        key:      process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount:   order.amount,
        currency: order.currency,
        name:     "Retilo",
        description: "Test transaction",
        order_id: order.order_id,
        handler: async (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => {
          const vRes = await fetch("/api/payments/verify", {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify(response),
          });
          const vData = await vRes.json();
          if (!vRes.ok) {
            setStatus("failed");
            setError(vData.error ?? "signature mismatch");
          } else {
            setStatus("success");
            setResult(response);
          }
        },
        modal: {
          ondismiss: () => {
            if (status === "processing") {
              setStatus("idle");
              setError("Payment cancelled by user");
            }
          },
        },
        prefill: { name: "Test User", email: "test@retilo.io", contact: "9000000000" },
        theme: { color: "#000000" },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (resp: { error: { description: string } }) => {
        setStatus("failed");
        setError(resp.error.description ?? "Payment failed");
      });
      rzp.open();
    } catch (err: any) {
      setStatus("failed");
      setError(err.message);
    }
  };

  return (
    <>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="beforeInteractive" />
      <main style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f9f9f9", fontFamily: "system-ui, sans-serif" }}>
        <div style={{ background: "#fff", borderRadius: 12, padding: 40, width: 360, boxShadow: "0 4px 24px rgba(0,0,0,0.08)" }}>
          <h1 style={{ margin: "0 0 4px", fontSize: 20, fontWeight: 700 }}>Razorpay Test</h1>
          <p style={{ margin: "0 0 24px", color: "#666", fontSize: 13 }}>
            Use test card <strong>4100 2800 0000 1007</strong> · CVV 123 · Expiry 12/26<br />
            or UPI <strong>success@razorpay</strong>
          </p>

          <label style={{ fontSize: 13, fontWeight: 600, display: "block", marginBottom: 6 }}>Amount (paise)</label>
          <input
            type="number"
            min={100}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            style={{ width: "100%", padding: "10px 12px", border: "1px solid #ddd", borderRadius: 8, fontSize: 15, boxSizing: "border-box", marginBottom: 16 }}
          />
          <p style={{ margin: "0 0 20px", color: "#888", fontSize: 12 }}>= ₹{(amount / 100).toFixed(2)}</p>

          <button
            onClick={pay}
            disabled={status === "creating" || status === "processing"}
            style={{
              width: "100%",
              padding: "12px 0",
              background: status === "success" ? "#16a34a" : "#000",
              color: "#fff",
              border: "none",
              borderRadius: 8,
              fontSize: 15,
              fontWeight: 600,
              cursor: status === "creating" || status === "processing" ? "not-allowed" : "pointer",
              opacity: status === "creating" || status === "processing" ? 0.7 : 1,
            }}
          >
            {status === "creating"   && "Creating order…"}
            {status === "processing" && "Waiting for payment…"}
            {status === "success"    && "✓ Payment verified!"}
            {status === "idle"       && "Pay with Razorpay"}
            {status === "failed"     && "Retry Payment"}
          </button>

          {error && (
            <div style={{ marginTop: 16, padding: "10px 14px", background: "#fef2f2", border: "1px solid #fca5a5", borderRadius: 8, color: "#dc2626", fontSize: 13 }}>
              {error}
            </div>
          )}

          {status === "success" && result && (
            <div style={{ marginTop: 16, padding: "10px 14px", background: "#f0fdf4", border: "1px solid #86efac", borderRadius: 8, fontSize: 12, wordBreak: "break-all" }}>
              <strong style={{ color: "#16a34a" }}>Signature verified ✓</strong>
              <div style={{ marginTop: 6, color: "#15803d" }}>
                <div>payment_id: {result.razorpay_payment_id}</div>
                <div>order_id: {result.razorpay_order_id}</div>
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
