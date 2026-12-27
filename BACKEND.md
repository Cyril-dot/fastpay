# InstantPay backend contract

## Admin-controlled platform settings
Stored in `platform_settings` (single row, admin/owner only). Nothing is compulsory:
instant payout is an option the admin enables, never forced on merchants.

| Setting | Type | Default | Meaning |
|---|---|---|---|
| payout_mode | manual \| scheduled \| instant | scheduled | How payouts are released |
| settlement_schedule | same_day \| t_plus_1 \| t_plus_2 \| weekly | t_plus_1 | When collected funds become payable |
| instant_payout_enabled | boolean | false | Offer instant payout as a merchant option |
| instant_payout_fee_pct | decimal | 0.5 | Extra % charged only if merchant picks instant |
| payin_commission_pct | decimal | 1.5 | % charged on every successful collection |
| payout_commission_pct | decimal | 0.5 | % charged on every payout |
| payout_flat_fee | decimal (GHS) | 2.00 | Flat fee added per payout |
| min_payout | decimal (GHS) | 10 | Minimum payout amount |
| auto_approve_limit | decimal (GHS) | 5000 | Payouts at/below this auto-approve; above needs admin |

Per-merchant overrides live in `merchant_settings` (same fields, nullable — null = platform default).

## Fee maths (server-side, always)
- payin_fee = round(amount * payin_commission_pct / 100, 2)
- payout_fee = round(amount * payout_commission_pct / 100, 2) + payout_flat_fee
- instant_fee = round(amount * instant_payout_fee_pct / 100, 2), only when merchant chooses instant
- Merchant net = amount - fee. Fees post to the double-entry ledger as platform revenue.

## API
- GET  /v1/admin/settings            (admin)  -> platform settings
- PUT  /v1/admin/settings            (admin)  -> update, audit-logged
- PUT  /v1/admin/merchants/:id/settings (admin) -> per-merchant override
- POST /v1/payouts {amount, destination, speed: "standard"|"instant"}
  - speed=instant rejected unless instant_payout_enabled
  - payout_mode=manual -> status pending_approval; scheduled -> queued for settlement run;
    instant -> sent immediately. Amount > auto_approve_limit -> pending_approval.
- POST /v1/admin/payouts/:id/approve | /reject (admin)

## Rules
- Settings changes apply to new transactions only, never retroactively.
- Every settings change writes an audit log row (who, old, new, when).
- Merchant dashboard shows the fees that apply to them before they confirm a payout.

## Live API (in this repo, Vercel functions)
- GET  /api/settings            platform settings (payout mode, commissions)
- PUT  /api/settings            admin only, header x-admin-key = ADMIN_KEY
- POST /api/payments            {amount, phone, network} -> MoMo prompt, fee + net
- POST /api/payouts             {amount, phone, network, speed} -> respects admin
                                payout mode, instant toggle, min payout, auto-approve
- GET  /api/payouts             payout list
- POST /api/webhook             provider callback, HMAC x-signature = WEBHOOK_SECRET

## Env vars to set on Vercel (keys only)
ADMIN_KEY
WEBHOOK_SECRET
PROVIDER_API_KEY
PROVIDER_SECRET
DATABASE_URL

## Railway API service
Deploy this repo on Railway as a service: it runs `node server.js` (railway.json),
health check `/health`. Set env vars on Railway:
ADMIN_KEY, WEBHOOK_SECRET, PROVIDER_API_KEY, PROVIDER_SECRET, DATABASE_URL,
CORS_ORIGIN=https://instantpay-flame-sigma.vercel.app
Frontend points at the Railway domain for /api/* once live.

## Security (27 Dec 2026 hardening)
- Admin token HMAC-signed, 12h expiry; login lockout 5 fails/15min; set ADMIN_PASSWORD (default warns loudly).
- ip_live_/ip_test_ keys SHA-256 hashed at rest, shown once, mode-enforced vs provider key, revocable (DELETE /api/keys).
- Payouts require admin token or ip_ key. Payments validated (amount/phone/network/reference), idempotent by reference/Idempotency-Key, server-side fees only.
- Webhook: One Wallet Ed25519 verified (kid lookup, 300s replay window) or HMAC x-signature over raw body; unsigned rejected when provider/secret configured; dedupe on event id; credit from re-queried provider merchant_amount, net once.
- Ingress per-route rate limits, strict CORS to CORS_ORIGIN, HSTS/nosniff/frame-deny/CSP, 256KB body cap, generic 500s, no env in /health, SSRF-guarded secret URLs.
- Tests: `npm test` (tests/security.test.js).

## Merchant accounts (live)
- POST /api/auth/signup {businessName,email,phone,password} -> 201 {merchant,token,expiresAt}; duplicate email 409
- POST /api/auth/login {email,password} -> {merchant,token}; lockout 5 fails/15min
- GET /api/auth/me, PUT /api/auth/profile (business, payout MoMo, webhookUrl, notifications)
- POST /api/auth/password, POST /api/auth/close — header x-merchant-token
- Merchant-scoped: /api/payment-links, /api/invoices, /api/customers, /api/team,
  /api/verification, /api/transactions, /api/balances, /api/notifications,
  /api/search?q=, /api/webhooks/test, own /api/keys (create/list/revoke), own /api/payouts
- Admin: GET /api/merchants, POST /api/payouts/decision {id,action:approve|reject}
- Passwords scrypt-hashed; Ghana Card stored masked+hashed only; API keys SHA-256 hashed.
- Store is in-memory (DB-shaped rows with merchantId) until DATABASE_URL wiring —
  accounts/data reset on backend restart. Frontend BACKEND_URL must point at this service.

## Persistence + password reset
- Set `DATABASE_URL` (pooled, runtime) + `DIRECT_DATABASE_URL` (direct, DDL/migrations) on Render — tables auto-create on startup, no manual SQL: auto-creates `merchants`,
  `settings`, `api_keys`, `payment_links` tables and persists accounts,
  settings/secrets, keys, links/invoices/customers/team/notifications and
  ledger across restarts (2s write-through). Without it: in-memory fallback
  with loud warning — accounts are LOST on restart/redeploy.
- `POST /api/auth/forgot` (no enumeration, rate-limited) creates a hashed,
  1-hour, single-use reset token; no email service yet, so the reset link is
  delivered via admin notification. `POST /api/auth/reset` consumes it.
- Login errors distinguish no-account vs wrong-password; email is
  trim/lowercase-normalised at signup and login.
