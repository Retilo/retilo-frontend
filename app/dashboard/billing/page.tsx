"use client";

import { useEffect, useState } from "react";
import { Zap, ArrowUpRight, ArrowDownLeft, CreditCard, TrendingUp } from "lucide-react";
import { DashboardPageLayout } from "@/components/dashboard/page-layout";
import { TopupModal } from "@/components/credits/topup-modal";
import { useCredits } from "@/components/use-credits";
import { api } from "@/lib/api";

const PACKS = [
  { key: "starter_1999", label: "Starter",  price: "₹1,999", credits: 5000,  perCredit: "₹0.40" },
  { key: "growth_4999",  label: "Growth",   price: "₹4,999", credits: 15000, perCredit: "₹0.33", recommended: true },
  { key: "scale_9999",   label: "Scale",    price: "₹9,999", credits: 40000, perCredit: "₹0.25" },
];

const ACTION_LABELS: Record<string, string> = {
  plan_grant:       "Free credits granted",
  topup:            "Credit top-up",
  voice_call:       "Voice call",
  campaign_send:    "Campaign send",
  business_report:  "Business report",
  geo_seo_scan:     "GEO-SEO scan",
  gmb_review_reply: "GMB review reply",
  location_intel:   "Location intelligence",
  ai_query:         "AI query",
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

export default function BillingPage() {
  const { balance, plan, isLoading } = useCredits();
  const [history, setHistory]        = useState<any[]>([]);
  const [modalOpen, setModalOpen]    = useState(false);

  useEffect(() => {
    api.get("/v1/credits/history?limit=20")
      .then((r) => setHistory(r.data?.items ?? r.data ?? []))
      .catch(() => {});
  }, [modalOpen]); // re-fetch after topup modal closes

  const TEXT      = "oklch(0.14 0.008 270)";
  const TEXT_MUTED = "oklch(0.55 0.008 270)";
  const BORDER    = "oklch(0.91 0.008 350)";
  const CARD_BG   = "oklch(1 0 0)";

  return (
    <DashboardPageLayout
      title="Billing & Credits"
      subtitle="Manage your credit balance and top up"
      actions={
        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition-colors"
        >
          <Zap className="size-3.5" />
          Top up credits
        </button>
      }
    >
      <div className="px-8 py-6 max-w-4xl space-y-6">

        {/* Balance card */}
        <div
          className="rounded-2xl p-6"
          style={{ background: CARD_BG, border: `1px solid ${BORDER}` }}
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: TEXT_MUTED }}>
                Current balance
              </p>
              {isLoading ? (
                <div className="mt-2 h-10 w-32 animate-pulse rounded-lg bg-black/5" />
              ) : (
                <p className="mt-1 text-5xl font-black tracking-tight" style={{ color: TEXT }}>
                  {(balance ?? 0).toLocaleString()}
                </p>
              )}
              <p className="mt-1 text-sm" style={{ color: TEXT_MUTED }}>credits</p>
            </div>
            <div
              className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider"
              style={{ background: "oklch(0.52 0.18 280 / 12%)", color: "oklch(0.42 0.18 280)" }}
            >
              <TrendingUp className="size-3" />
              {plan ?? "free"} plan
            </div>
          </div>

          {typeof balance === "number" && balance < 100 && (
            <div
              className="mt-4 rounded-xl px-4 py-3 text-sm"
              style={{ background: "oklch(0.72 0.18 55 / 10%)", border: "1px solid oklch(0.72 0.18 55 / 30%)", color: "oklch(0.52 0.18 55)" }}
            >
              Low balance — top up to keep AI features running.
            </div>
          )}
        </div>

        {/* Top-up packs */}
        <div>
          <h2 className="text-sm font-bold mb-3" style={{ color: TEXT }}>Credit packs</h2>
          <div className="grid grid-cols-3 gap-3">
            {PACKS.map((pack) => (
              <div
                key={pack.key}
                className="relative rounded-2xl p-4"
                style={{
                  background: pack.recommended ? "oklch(0.52 0.18 280 / 6%)" : CARD_BG,
                  border: `1px solid ${pack.recommended ? "oklch(0.52 0.18 280 / 40%)" : BORDER}`,
                }}
              >
                {pack.recommended && (
                  <span
                    className="absolute -top-2.5 left-4 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white"
                    style={{ background: "oklch(0.52 0.18 280)" }}
                  >
                    Best value
                  </span>
                )}
                <p className="text-sm font-bold" style={{ color: TEXT }}>{pack.label}</p>
                <p className="text-2xl font-black mt-1" style={{ color: TEXT }}>{pack.price}</p>
                <p className="text-xs mt-1 mb-3" style={{ color: TEXT_MUTED }}>
                  {pack.credits.toLocaleString()} credits · {pack.perCredit}/credit
                </p>
                <button
                  onClick={() => setModalOpen(true)}
                  className="w-full rounded-xl py-2 text-xs font-semibold text-white transition-colors"
                  style={{ background: pack.recommended ? "oklch(0.52 0.18 280)" : "oklch(0.14 0.008 270)" }}
                >
                  Buy
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Credit costs reference */}
        <div
          className="rounded-2xl p-5"
          style={{ background: CARD_BG, border: `1px solid ${BORDER}` }}
        >
          <h2 className="text-sm font-bold mb-3" style={{ color: TEXT }}>Credit costs per action</h2>
          <div className="grid grid-cols-2 gap-x-8 gap-y-2">
            {[
              ["Voice call (outbound)", "50"],
              ["Campaign send (per contact)", "5"],
              ["Business report", "100"],
              ["GEO-SEO scan", "30"],
              ["GMB review reply", "10"],
              ["Location intelligence", "80"],
              ["AI query", "2"],
            ].map(([label, cost]) => (
              <div key={label} className="flex items-center justify-between py-1.5" style={{ borderBottom: `1px solid ${BORDER}` }}>
                <span className="text-xs" style={{ color: TEXT_MUTED }}>{label}</span>
                <span className="text-xs font-bold" style={{ color: TEXT }}>{cost} cr</span>
              </div>
            ))}
          </div>
        </div>

        {/* Transaction history */}
        <div>
          <h2 className="text-sm font-bold mb-3" style={{ color: TEXT }}>Transaction history</h2>
          {history.length === 0 ? (
            <div
              className="rounded-2xl px-6 py-10 text-center text-sm"
              style={{ background: CARD_BG, border: `1px solid ${BORDER}`, color: TEXT_MUTED }}
            >
              No transactions yet.
            </div>
          ) : (
            <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${BORDER}` }}>
              {history.map((tx: any, i: number) => {
                const isCredit = tx.delta > 0;
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between px-5 py-3.5"
                    style={{
                      background: i % 2 === 0 ? CARD_BG : "oklch(0.985 0.003 350)",
                      borderBottom: i < history.length - 1 ? `1px solid ${BORDER}` : "none",
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="flex size-8 items-center justify-center rounded-full"
                        style={{
                          background: isCredit
                            ? "oklch(0.52 0.18 160 / 10%)"
                            : "oklch(0.58 0.22 350 / 10%)",
                        }}
                      >
                        {isCredit
                          ? <ArrowUpRight className="size-4" style={{ color: "oklch(0.42 0.18 160)" }} />
                          : <ArrowDownLeft className="size-4" style={{ color: "oklch(0.52 0.22 350)" }} />
                        }
                      </div>
                      <div>
                        <p className="text-xs font-semibold" style={{ color: TEXT }}>
                          {ACTION_LABELS[tx.action] ?? tx.action}
                        </p>
                        <p className="text-[11px]" style={{ color: TEXT_MUTED }}>
                          {formatDate(tx.created_at)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p
                        className="text-sm font-bold"
                        style={{ color: isCredit ? "oklch(0.42 0.18 160)" : "oklch(0.52 0.22 350)" }}
                      >
                        {isCredit ? "+" : ""}{tx.delta.toLocaleString()}
                      </p>
                      <p className="text-[11px]" style={{ color: TEXT_MUTED }}>
                        bal: {tx.balance_after.toLocaleString()}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <TopupModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </DashboardPageLayout>
  );
}
