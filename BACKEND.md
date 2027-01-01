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

## Live API (Render service, ingress+API one service)
- GET  /api/settings            platform settings (payout mode, commissions)
- PUT  /api/settings            admin only, header x-admin-token
- POST /api/payments            {amount, phone, network} -> MoMo prompt, fee + net
- POST /api/payouts             {amount, phone, network, name} MANUAL: deducts
                                balance immediately, status pending, no gateway dispatch
- GET  /api/payouts             payout list
- POST /api/webhook             One Wallet Ed25519 / DutchAPI HMAC callback

## Env vars
Render backend (key lines only): ADMIN_EMAIL, ADMIN_PASSWORD,
ADMIN_TOKEN_SECRET, CORS_ORIGIN=https://fastpay-pi.vercel.app,
DATABASE_URL, DIRECT_DATABASE_URL. Provider secret key is
admin-settings-set, not env. One Wallet webhook: register
https://fastpay-ohhb.onrender.com/api/webhook — Ed25519, no secret. Vercel frontend: BACKEND_URL=<Render URL>.

## Security (27 Dec 2026 hardening)
- Admin token HMAC-signed, 12h expiry; login lockout 5 fails/15min; set ADMIN_PASSWORD (default warns loudly).
- ip_live_/ip_test_ keys SHA-256 hashed at rest, shown once, mode-enforced vs provider key, revocable (DELETE /api/keys).
- Payouts require admin token or ip_ key. Payments validated (amount/phone/network/reference), idempotent by reference/Idempotency-Key, server-side fees only.
- Webhook: One Wallet Ed25519 verified only (kid lookup, 300s replay window; no webhook secret exists); unsigned/HMAC-only rejected when provider configured/production; dedupe on event id; credit from re-queried provider merchant_amount, net once. Merchant webhooks: merchant submits webhook URL only (Developers) — no webhook secret is given or set. InstantPay POSTs an unsigned notification {type,data:{intent_id,reference,status}} to that URL; merchant must never trust the body and must re-query GET /api/payments?intentId= with their ip_ key, fulfil only on succeeded, once per reference.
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
  approve=confirm paid manually (paid, no dispatch, idempotent);
  reject=rejected + deduction refunded to merchant balance (idempotent)
- Passwords scrypt-hashed; Ghana Card stored masked+hashed only; API keys SHA-256 hashed.
- Persistence: see below. Frontend BACKEND_URL must point at this service.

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

## Application flow + admin ops (27 Dec 2026)
- Signup creates merchant `status:pending`, `verification.status:application_pending`
  (application submitted). Merchant submits Ghana Card/business via
  POST /api/verification -> `pending_review`. Admin GET /api/applications
  (alias /api/admin/applications, ?status= filter) lists pending merchants
  + verification; POST /api/merchants/decision (alias /api/applications/decision)
  {id,action:approve|reject,reason?} admin-only. Approve needs pending_review
  -> `active`+`verified`; reject -> `rejected`, resubmitting documents reopens
  to pending/pending_review. GET /api/auth/me carries status+verification.
- Test creation kept while pending (test keys, payment links `live:false`);
  live keys 403 and live pay-page/API payments 403 `verification_required`
  until approved. Links report `live:true` after approval.
- Gateways: GET /api/gateways (admin) per-gateway selected/enabled/commission
  + apiKey set|missing (never values) + webhookSigning:'ed25519';
  PUT /api/settings gateways{onewallet:{enabled,commissionPct}} + selectedGateway
  (unknown gateway 400, never substituted); PUT /api/secrets {gateway:'onewallet',...};
  POST /api/gateways/test connection check. Disabled gateway blocks payment
  prompts and payout dispatch honestly (503 provider_disabled).
- Refunds: public page /refunds. POST /api/refunds/request
  {reference,phone,amount,reason,details?,email?} created only when
  reference + paying phone match a credited deposit; amount = gross asked
  (<= amount paid, cumulative), merchant debit = proportional net;
  duplicate open refund 409 alreadyRequested. POST /api/refunds/status
  {id,phone} public status (same 404 for unknown ID / wrong phone).
  Both rate-limited 10/min. GET /api/refunds admin (?status=, full details
  + merchant business) / merchant own; POST /api/refunds admin create.
  POST /api/refunds/decision {id,action} admin — approve debits merchant
  net once (pending->approved), admin pays payer manually to the MoMo
  number on the card, confirm_paid marks sent (idempotent, no second
  debit); reject pending only. Rows persist in the DB snapshot.
- Stuck: payment attempts recorded on prompt; GET /api/stuck (admin) =
  non-terminal 15+ min or manual_review, with age + lastCreditedAt;
  POST /api/stuck/recheck {id|reference|intentId|all:true} re-queries gateway,
  credits succeeded once (ledger dedupe), 503 honest if gateway unconfigured.
- Settlements: GET /api/settlements merchant own / admin all (?merchantId=) —
  per-day buckets, availableAt per admin schedule (Same day/T+1/T+2/Weekly,
  Accra=GMT), summary settled/pending/reserved/refunded/available.
- Sweep: POST /api/sweep/run (admin) pays each approved merchant's settled
  available to saved payout MoMo (min payout, manual mode/over-limit ->
  pending_approval, else queued + gateway dispatch, parked queued on failure),
  retries queued/parked dispatch, logs run; GET /api/sweep-log + totals.
- Admin withdraw: GET /api/withdraw (alias /api/admin/withdraw) platform
  commission balance (fees earned - committed withdrawals; merchant money
  never withdrawable) + gateway state + saved MoMo; POST {amount,phone?,network?}
  no commission, max GH₵10,000, Idempotency-Key replay-safe, dispatches via
  gateway payout or parks approved for sweep retry. Saved MoMo via
  PUT /api/settings {adminPayoutPhone,adminPayoutNetwork} (admin-only, never public).
- Refunds/sweeps/attempts persist in the DB snapshot (payment_links.ops).
- SMS (Arkesel, documented v2 only): POST https://sms.arkesel.com/api/v2/sms/send,
  api-key header, body {sender (<=11 chars), message, recipients:[+233...]},
  sandbox:true = not billed/not delivered (admin test only). Success
  {status:'success',data:[{recipient,id}]}; errors 401/402/403/422/500.
  No documented balance endpoint found — none called. Admin only:
  GET/PUT /api/sms {enabled,sender,template,arkeselApiKey?} (key never
  returned, set/missing only, DB-persisted; ARKESEL_API_KEY env fallback),
  POST /api/sms/test {phone,sandbox}, GET /api/sms/log (masked numbers).
  Template placeholders {amount} {business} {reference} {phone} {network}
  {date}. Sent to payer once per payment reference on confirmed credit
  (confirm poll, webhook, stuck recheck; claim-before-send dedupe, failed
  retries on later confirmation, failure never blocks credit). Log persists
  in DB snapshot (payment_links.smsLog). Merchant/public never see key/config.
