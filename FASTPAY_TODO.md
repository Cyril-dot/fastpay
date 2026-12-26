# InstantPay — Detailed Build TODO
Base: clone of Cyril-dot/cedilink (Next.js monorepo: apps/web + packages/api,db,identity,ingress,ledger,providers,queue,worker)
Brand: InstantPay · Purple #6D28D9 / Violet #8B5CF6 · Blue #2563EB / Sky #38BDF8 · White · Deep navy #0B0620
References studied: Paystack (modern payments hero, channels, dashboard), Flutterwave (products, payouts, payment links, balances nav), Payteller (Ghana MoMo-first, payment pages, API + signed webhooks, onboarding steps)

## 1. Brand
- [x] Custom solid logo: bolt-F mark in purple→blue gradient tile + InstantPay wordmark (SVG, favicon, dark/light)
- [x] Colour system, typography, buttons, pills, cards, tables, modals, toasts

## 2. Homepage (Paystack/Flutterwave/Payteller level)
- [x] Sticky nav: Products, Solutions, Developers, Pricing + Sign in / Create account
- [x] Hero: headline, sub, CTAs, live checkout demo card, stats strip
- [x] Trusted-by strip, payment channels (MTN MoMo, Telecel Cash, AirtelTigo, Visa, Mastercard, bank, USSD, QR)
- [x] Products grid: Checkout, Payment Links, Invoices, Payouts, Subscriptions, QR, POS, API
- [x] How it works (3 steps), dashboard preview section, developers/API code section
- [x] Pricing table, security/compliance, testimonials, FAQ accordion, CTA, full footer

## 3. Auth
- [x] Login, Create account (business type), Forgot password, OTP verify screens

## 4. Merchant Dashboard
- [x] Shell: sidebar (Home, Transactions, Payment Links, Invoices, Payouts, Customers, Balances, Settlements, Developers, Settings), topbar search, test/live toggle, notifications, profile
- [x] Home: available/pending balance, volume chart, success rate, channel split, recent transactions, quick actions, onboarding checklist
- [x] Transactions: search, status/channel filters, detail drawer, refund action, export
- [x] Payment Links: list, create-link modal, copy link, QR
- [x] Invoices: list, create, status (paid/pending/overdue)
- [x] Payouts: single MoMo/bank payout modal, beneficiaries, bulk, approval queue, history
- [x] Customers: list, detail, total spent
- [x] Balances & Settlements: currency wallets, settlement schedule/history
- [x] Developers: test/live API keys (reveal/copy/regenerate), webhooks, event logs, code samples
- [x] Settings: business profile, KYC/compliance status, team & roles, notifications, security/2FA, checkout branding

## 5. Hosted Checkout
- [x] Merchant header, amount, MoMo (network + phone → prompt → OTP → success), Card, Bank tabs, failure state, secured-by footer

## 6. Admin / Owner
- [x] Platform volume, merchants, applications/KYC queue, payouts approval, fees, gateway routing toggles, stuck transactions

## 7. Wiring & quality
- [x] Mock data layer + all interactions clickable (routing, filters, modals, toasts, chart)
- [x] Wire dashboard to real API: same-origin /api/v1 session calls (existing merchant dashboard pages already live-wired; /instantpay/ app attempts /api/v1/me/stats and falls back to demo when signed out)
- [ ] Verify live stats shape on deployed domain and map every KPI/table to real fields
- [x] Rename layout metadata/OG to InstantPay, purple/blue tokens in globals.css
- [ ] Rename remaining CediLink strings in docs/emails/components; domain + env (NEXT_PUBLIC_SITE_URL, INSTANTPAY_API_URL)
- [x] Mobile 360px/320px + desktop check, screenshots
- [ ] Push GitHub main; Chuks deploys on Vercel (never deploy direct)
