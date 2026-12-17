"use client";

import { useState } from "react";
import Script from "next/script";
import { X, Zap, CheckCircle2 } from "lucide-react";
import { useCredits } from "@/components/use-credits";

declare global {
  interface Window { Razorpay: any; }
}

const PACKS = [
  { key: "starter_1999" as const, label: "Starter",  price: "₹1,999", credits: 5000,  recommended: false },
  { key: "growth_4999"  as const, label: "Growth",   price: "₹4,999", credits: 15000, recommended: true  },
  { key: "scale_9999"   as const, label: "Scale",    price: "₹9,999", credits: 40000, recommended: false },
];

type Pack = typeof PACKS[number]["key"];

interface Props {
  open: boolean;
  onClose: () => void;
}

export function TopupModal({ open, onClose }: Props) {
  const { mutate } = useCredits();
  const [loading, setLoading] = useState<Pack | null>(null);
  const [success, setSuccess] = useState<{ credits: number; balance: number } | null>(null);
  const [error, setError]     = useState<string | null>(null);

  const handleBuy = async (pack: Pack, credits: number) => {
    setLoading(pack);
    setError(null);

    try {
      const authToken = typeof window !== "undefined"
        ? (localStorage.getItem("token") || sessionStorage.getItem("token") || "")
        : "";

      const orderRes = await fetch("/api/payments/topup-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pack, token: authToken }),
      });
      const order = await orderRes.json();
      if (!orderRes.ok) throw new Error(order.error ?? "Failed to create order");

      const rzpOptions = {
        key:         process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount:      order.amount,
        currency:    order.currency,
        name:        "Retilo",
        description: `${order.credits_to_add.toLocaleString()} credits`,
        order_id:    order.order_id,
        handler: async (resp: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => {
          const verifyRes = await fetch("/api/payments/topup-verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...resp,
              credits_to_add: order.credits_to_add,
              token: authToken,
            }),
          });
          const verifyData = await verifyRes.json();
          if (!verifyRes.ok) {
            setError(verifyData.error ?? "Verification failed");
          } else {
            setSuccess({ credits: order.credits_to_add, balance: verifyData.balance });
            mutate();
          }
          setLoading(null);
        },
        modal: {
          ondismiss: () => setLoading(null),
        },
        theme: { color: "#7c3aed" },
      };

      const rzp = new window.Razorpay(rzpOptions);
      rzp.on("payment.failed", (r: any) => {
        setError(r.error?.description ?? "Payment failed");
        setLoading(null);
      });
      rzp.open();
    } catch (err: any) {
      setError(err.message);
      setLoading(null);
    }
  };

  if (!open) return null;

  return (
    <>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#120d24] shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/8 px-6 py-4">
            <div className="flex items-center gap-2">
              <Zap className="size-4 text-violet-400" />
              <span className="text-sm font-semibold text-white">Top up credits</span>
            </div>
            <button
              onClick={onClose}
              className="rounded-lg p-1 text-white/40 hover:bg-white/8 hover:text-white/80 transition-colors"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="px-6 py-5 space-y-3">
            {success ? (
              <div className="flex flex-col items-center gap-3 py-6 text-center">
                <CheckCircle2 className="size-10 text-emerald-400" />
                <p className="text-base font-semibold text-white">
                  +{success.credits.toLocaleString()} credits added
                </p>
                <p className="text-sm text-white/50">
                  New balance: {success.balance.toLocaleString()} credits
                </p>
                <button
                  onClick={onClose}
                  className="mt-2 rounded-xl bg-violet-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 transition-colors"
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                {PACKS.map((pack) => (
                  <div
                    key={pack.key}
                    className={`relative flex items-center justify-between rounded-xl border px-4 py-3.5 transition-colors ${
                      pack.recommended
                        ? "border-violet-500/50 bg-violet-500/10"
                        : "border-white/8 bg-white/[0.03] hover:bg-white/[0.06]"
                    }`}
                  >
                    {pack.recommended && (
                      <span className="absolute -top-2.5 left-4 rounded-full bg-violet-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                        Recommended
                      </span>
                    )}
                    <div>
                      <p className="text-sm font-semibold text-white">{pack.label}</p>
                      <p className="text-xs text-white/50 mt-0.5">{pack.credits.toLocaleString()} credits</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-white">{pack.price}</span>
                      <button
                        onClick={() => handleBuy(pack.key, pack.credits)}
                        disabled={loading !== null}
                        className="rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {loading === pack.key ? "…" : "Buy"}
                      </button>
                    </div>
                  </div>
                ))}

                {error && (
                  <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                    {error}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
