<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

---

# Retilo Product Rules

## Credit System — mandatory for every new feature

**Every AI-powered or usage-intensive feature MUST be gated by credits.**

- AI actions (generate review, AI reply, AI draft, rank scan, GEO scan, voice minutes, etc.) deduct credits on use.
- Check credits BEFORE the action. Reject with 402 if insufficient.
- The backend credits module lives at `src/modules/credits/`. Use it — do not build a parallel system.
- Display current credit balance in the UI wherever a credit-consuming action exists.
- Show credit cost per action in the UI tooltip or button label (e.g. "Generate — 2 credits").
- Merchants can top up credits via `/dashboard/billing`.

**Backend rule**: every new service method that calls an external AI API (DeepSeek, Claude, OpenAI, Google Maps, etc.) must accept `merchantId` and call `creditsService.deduct(merchantId, amount, reason)` before the external call.

## Feature-Based Pricing Tiers

Retilo pricing is feature-stack based. Merchants pay for a tier that unlocks a bundle of features:

| Tier | Features included |
|---|---|
| **Starter** | Review Flow (QR + AI reviews), GMB Reviews list, Booking Page |
| **Growth** | Starter + Voice Agent, Campaigns, Rank Tracking, Posts |
| **Pro** | Growth + Swiggy Dineout, Location Intelligence, Demand Signals, AI Visibility |
| **Scale** | Pro + Workflows, Multi-location, White-label, Priority support |

**Rules for new features**:
- Decide the tier at build time and add it to the table above.
- Gate the feature in the UI: show a locked state with upgrade CTA if merchant's tier doesn't include it.
- Gate the feature in the API: return 403 with `{ code: 403, tier_required: "growth" }` if tier insufficient.
- Never ship a feature without assigning it a tier.

## Dashboard design tokens

All dashboard pages use these OKLCH color constants — do not introduce new color systems:
```js
const PINK        = "oklch(0.58 0.24 350)"   // primary brand
const CARD_BG     = "oklch(1 0 0)"
const CARD_BORDER = "oklch(0.91 0.008 350)"
const TEXT        = "oklch(0.14 0.008 270)"
const TEXT_MUTED  = "oklch(0.55 0.008 270)"
const TEXT_FAINT  = "oklch(0.65 0.008 270)"
const INPUT_BG    = "oklch(0.97 0.004 350)"
const INPUT_BORDER= "oklch(0.90 0.008 350)"
const GREEN       = "oklch(0.50 0.18 145)"
const AMBER       = "oklch(0.55 0.18 75)"
```
