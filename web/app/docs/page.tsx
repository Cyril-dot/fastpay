'use client';
import {useState} from 'react';
import Link from 'next/link';
import {Logo} from '@/components/ui';

const SECTIONS:[string,string][]=[
 ['overview','Overview'],['authentication','Authentication'],['base-url','Base URL'],
 ['create-payment','Create a payment'],['otp','OTP (only when asked)'],['confirm','Confirm / status'],
 ['payment-links','Payment links'],['payouts','Payouts'],['api-keys','API keys'],
 ['webhooks','Webhooks'],['fees','Fees & commissions'],['errors','Errors'],
 ['idempotency','Idempotency'],['rate-limits','Rate limits'],['test-mode','Test mode'],
 ['go-live','Go-live checklist'],['rail','Payment rail']];

function Code({title,children}:{title?:string;children:string}){
 const [copied,setCopied]=useState(false);
 return(<div className="docCode">
  <div className="docCodeHead"><span>{title||'Example'}</span>
   <button type="button" onClick={()=>{navigator.clipboard?.writeText(children);
    setCopied(true);setTimeout(()=>setCopied(false),1600);}}>
    {copied?'Copied':'Copy'}</button></div>
  <pre>{children}</pre></div>);
}
const Sec=({id,title,children}:{id:string;title:string;children:React.ReactNode})=>(
 <section id={id} className="docSec"><h2>{title}</h2>{children}</section>);
const Table=({head,rows}:{head:string[];rows:string[][]})=>(
 <div className="tableWrap"><table className="docTable"><thead><tr>
  {head.map(h=><th key={h}>{h}</th>)}</tr></thead>
  <tbody>{rows.map((r,i)=><tr key={i}>{r.map((c,j)=><td key={j}>{c}</td>)}</tr>)}</tbody>
 </table></div>);

export default function Docs(){
 return(<div className="docWrap">
 <style>{`
  .docWrap{max-width:1180px;margin:0 auto;padding:24px 22px 72px}
  .docTop{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap}
  .docTop nav{display:flex;gap:18px;font-weight:600;font-size:.95rem}
  .docHero{padding:38px 0 10px;max-width:760px}
  .docHero h1{font-size:clamp(2rem,4.5vw,3rem);letter-spacing:-.03em;margin:14px 0 12px}
  .docPill{display:inline-block;background:#f4f3ff;color:#5b21b6;font-weight:800;
   font-size:.75rem;letter-spacing:.08em;padding:6px 12px;border-radius:999px}
  .docGrid{display:grid;grid-template-columns:230px minmax(0,1fr);gap:44px;margin-top:30px}
  .docSide{position:sticky;top:24px;align-self:start;display:flex;flex-direction:column;gap:2px}
  .docSide a{padding:8px 12px;border-radius:9px;font-weight:600;font-size:.93rem;color:#475467}
  .docSide a:hover{background:#f4f3ff;color:#5b21b6}
  .docSec{scroll-margin-top:24px;padding:26px 0;border-top:1px solid #eaecf0;min-width:0}
  .docSec h2{font-size:1.45rem;letter-spacing:-.02em;margin:0 0 12px}
  .docSec h3{margin:22px 0 8px;font-size:1.05rem}
  .docSec p,.docSec li{color:#475467;line-height:1.7}
  .docSec ul,.docSec ol{padding-left:20px}
  .docCode{margin:14px 0;border-radius:14px;overflow:hidden;border:1px solid #1e293b}
  .docCodeHead{display:flex;justify-content:space-between;align-items:center;
   background:#111c30;color:#c7d2fe;padding:9px 14px;font-size:.82rem;font-weight:700}
  .docCodeHead button{background:#5b21b6;color:#fff;border:0;border-radius:8px;
   padding:6px 14px;font:700 .82rem var(--font-jakarta),sans-serif;cursor:pointer;min-height:32px}
  .docCode pre{margin:0;border-radius:0;font-size:.86rem;white-space:pre;overflow-x:auto}
  .docTable th,.docTable td{text-align:left;padding:11px 12px;border-bottom:1px solid #eaecf0;
   vertical-align:top;line-height:1.5}
  .docTable th{font-size:.78rem;text-transform:uppercase;letter-spacing:.06em;color:#667085}
  .docNote{background:#f4f3ff;border:1px solid #ddd6fe;border-radius:12px;padding:16px 18px;margin:14px 0}
  .docNote p{margin:0}
  @media(max-width:820px){
   .docGrid{grid-template-columns:minmax(0,1fr);gap:8px}
   .docSide{position:static;flex-direction:row;flex-wrap:nowrap;gap:6px;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;-webkit-overflow-scrolling:touch;scroll-snap-type:x proximity;padding-bottom:4px;margin:0 -16px;padding-left:16px;padding-right:16px}
   .docSide::-webkit-scrollbar{display:none}
   .docSide a{background:#fff;border:1px solid #eaecf0;padding:8px 12px;flex:0 0 auto;white-space:nowrap;scroll-snap-align:start}
   .docWrap{padding:18px 16px 56px}
  }`}</style>
 <div className="docTop"><Logo/>
  <nav><Link href="/dashboard/developers">Developers</Link>
  <Link href="/login">Sign in</Link><Link href="/signup">Create account</Link></nav></div>
 <div className="docHero"><span className="docPill">DEVELOPER DOCUMENTATION</span>
  <h1>InstantPay API</h1>
  <p className="muted">Accept Mobile Money in Ghana — MTN MoMo, Telecel Cash and
  AirtelTigo Money — with a direct prompt on the customer phone. No checkout
  redirect, no card or bank rails. Commission is deducted immediately when
  money lands, so you are always credited net.</p></div>
 <div className="docGrid">
 <aside className="docSide">{SECTIONS.map(([id,label])=>(
  <a key={id} href={'#'+id}>{label}</a>))}</aside>
 <main>
 <Sec id="overview" title="Overview">
  <p>One integration covers collections and payouts:</p>
  <ol><li>Create a payment — the customer gets a MoMo prompt on their phone and approves with their PIN. Read <code>next_action</code> in the response — branch on its type, do not assume one shape.</li>
  <li>Confirm by webhook or status re-query. Never deliver on the create response alone.</li>
  <li>Your balance is credited net of commission, exactly once per reference.</li>
  <li>Request payouts to MoMo under the payout mode and limits set by the platform admin.</li></ol>
  <Table head={['Endpoint','Auth','Purpose']} rows={[
   ['POST /api/payments','ip_ key or public pay page','Create collection / submit OTP when asked'],
   ['GET /api/payments?intentId=…','ip_ key, admin, or intentToken','Confirm payment status'],
   ['POST /api/payouts','ip_ key or admin','Create payout'],
   ['GET /api/payouts','ip_ key or admin','List payouts'],
   ['GET /api/settings','Public (admin sees more)','Fees, payout mode, settlement'],
   ['POST /api/webhook','Signed delivery','Provider events in'],
  ]}/></Sec>

 <Sec id="authentication" title="Authentication">
  <p>Merchant keys are InstantPay keys — <code>ip_live_…</code> for real money,
  <code> ip_test_…</code> for test mode. Send the key as a bearer token on every
  server-side request:</p>
  <Code title="Header">{`Authorization: Bearer ip_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`}</Code>
  <ul><li>Keys are issued by the platform admin (Developers page / Admin Settings),
  shown once, and stored hashed — copy yours into your server environment immediately.</li>
  <li>A malformed or unknown key returns <code>401 invalid_credentials</code>.</li>
  <li>Mode is enforced: a test key cannot move live money and a live key cannot
  run against the test provider (<code>403 mode_mismatch</code>).</li>
  <li>Never put a key in browser or mobile-app code. The public pay page works
  without a key; everything that moves money out requires one.</li></ul></Sec>

 <Sec id="base-url" title="Base URL">
  <Code title="Production">{`https://fastpay-pi.vercel.app/api`}</Code>
  <p>All paths in this guide are relative to that base (for example
  <code> POST /api/payments</code>). Requests and responses are JSON.
  Amounts you send are in Ghana cedis (GH₵) as decimal numbers — send
  <code> 250</code> or <code>250.50</code>, never pesewas. Fees and net amounts
  in responses are also GH₵ decimals, calculated server-side only.</p></Sec>

 <Sec id="create-payment" title="Create a payment">
  <p><code>POST /api/payments</code> sends a direct MoMo prompt to the customer.
  The customer approves with their MoMo PIN on their own phone.</p>
  <Table head={['Parameter','Type','Required','Notes']} rows={[
   ['amount','number','Yes','GH₵, positive, max GH₵1,000,000, 2 decimal places'],
   ['phone','string','Yes','Ghana MoMo number, e.g. 0244123456'],
   ['network','string','No','MTN (default), Telecel or AirtelTigo'],
   ['reference','string','No','Your unique order reference; generated if omitted. Reusing it replays the first response — see Idempotency'],
  ]}/>
  <Code title="cURL">{`curl -X POST https://fastpay-pi.vercel.app/api/payments \\
  -H "Authorization: Bearer ip_live_..." \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: ORDER-1001" \\
  -d '{"amount":250,"phone":"0244123456","network":"MTN","reference":"ORDER-1001"}'`}</Code>
  <Code title="JavaScript (server-side)">{`const res = await fetch('https://fastpay-pi.vercel.app/api/payments', {
  method: 'POST',
  headers: {
    Authorization: 'Bearer ' + process.env.INSTANTPAY_KEY,
    'Content-Type': 'application/json',
    'Idempotency-Key': 'ORDER-1001',
  },
  body: JSON.stringify({amount: 250, phone: '0244123456',
    network: 'MTN', reference: 'ORDER-1001'}),
});
const payment = await res.json();`}</Code>
  <Code title="Response — prompt sent">{`{
  "status": "prompt_sent",
  "intentId": "pi_...",
  "intentToken": "...",
  "reference": "ORDER-1001",
  "amount": 250, "fee": 3.75, "net": 246.25,
  "commissionDeducted": "immediately on credit"
}`}</Code>
  <p><code>status</code> is <code>prompt_sent</code> when
  <code> next_action.type</code> is <code>await_prompt</code> — the customer
  approves the prompt with their MoMo PIN. It is <code>otp_required</code>
  only when <code>next_action.type</code> is <code>submit_otp</code> (see
  next section). Keep <code>intentId</code> and <code>intentToken</code> —
  the token authorises the OTP and status calls for this payment. If no provider key is configured
  yet you get an honest <code>503 provider_not_configured</code> and no prompt
  is sent; a prompt is never faked.</p></Sec>



 <Sec id="otp" title="OTP — only when next_action asks">
  <p>Branch on <code>next_action.type</code>. Do not assume one shape:</p>
  <Table head={['next_action.type','What happens','What you show']} rows={[
   ['await_prompt','Prompt already sent to the phone','“Approve the prompt on your phone”, total, countdown to expiresAt; ussdFallback is the manual dial code if the prompt does not arrive'],
   ['submit_otp','A one-time code was sent to the customer (first-time number or verification step)','A code box. Submit with the call below. Never ask for the MoMo PIN — only this code'],
  ]}/>
  <p>Only when <code>next_action.type</code> is <code>submit_otp</code>
  (our <code>status: "otp_required"</code>), submit the code to the same
  endpoint:</p>
  <Code title="Submit OTP">{`curl -X POST https://fastpay-pi.vercel.app/api/payments \
  -H "Authorization: Bearer ip_live_..." \
  -H "Content-Type: application/json" \
  -d '{"intentId":"pi_...","intentToken":"...","otp":"1234"}'`}</Code>
  <ul><li>Success returns a new <code>next_action</code> (usually
  <code> await_prompt</code>): the prompt now goes to the phone.</li>
  <li><code>402 otp_invalid</code>: wrong or expired code — let the customer
  re-enter; codes expire in minutes and attempts are limited.</li>
  <li>Forward the code once, from your server. Never log it.</li>
  <li>Without a key, admin session or the matching <code>intentToken</code>,
  this call returns <code>401</code>.</li></ul></Sec>

 <Sec id="confirm" title="Confirm / status">
  <p>Re-query the payment before delivering value. Webhooks are the primary
  signal; this endpoint is the check.</p>
  <Code title="Status">{`curl "https://fastpay-pi.vercel.app/api/payments?intentId=pi_...&intentToken=..." \\
  -H "Authorization: Bearer ip_live_..."`}</Code>
  <ul><li>Deliver only when the returned status is <code>succeeded</code>.</li>
  <li><code>processing</code> / unknown is not failure — wait and re-query,
  never charge the customer again for the same order.</li>
  <li>On success the merchant is credited net of commission exactly once,
  whether confirmation arrives by webhook or by this re-query.</li></ul></Sec>

 <Sec id="payment-links" title="Payment links">
  <p>Payment links are created in the dashboard (Dashboard → Payment Links):
  set an amount and description, share the link, and the customer pays on the
  hosted pay page with the same direct MoMo prompt flow (OTP box only when next_action asks). There is no
  separate payment-links API endpoint yet — use <code>POST /api/payments</code>
  for programmatic collections.</p></Sec>

 <Sec id="payouts" title="Payouts">
  <p><code>POST /api/payouts</code> pays out to a MoMo number. Payouts move
  money, so an <code>ip_</code> key (or admin session) is always required —
  unauthenticated calls return <code>401</code>.</p>
  <Table head={['Parameter','Type','Required','Notes']} rows={[
   ['amount','number','Yes','GH₵; must meet the minimum payout in GET /api/settings'],
   ['phone','string','Yes','Destination Ghana MoMo number'],
   ['network','string','No','MTN (default), Telecel or AirtelTigo'],
   ['speed','string','No','standard (default) or instant — instant only if the admin has enabled it'],
  ]}/>
  <Code title="Create payout">{`curl -X POST https://fastpay-pi.vercel.app/api/payouts \\
  -H "Authorization: Bearer ip_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{"amount":1000,"phone":"0244123456","network":"MTN","speed":"standard"}'`}</Code>
  <Code title="Response">{`{
  "id": "PO-...", "amount": 1000, "fee": 7, "net": 993,
  "phone": "0244123456", "network": "MTN",
  "speed": "standard", "status": "queued"
}`}</Code>
  <p>Status follows the admin payout mode: <code>pending_approval</code>
  (manual mode, or above the auto-approve limit), <code>queued</code>
  (scheduled settlement), or <code>processing</code> (instant). List payouts
  with <code>GET /api/payouts</code> using the same auth.</p></Sec>

 <Sec id="api-keys" title="API keys">
  <p>Keys are managed by the platform admin, not by API callers:
  <code> POST /api/keys</code> with <code>{'{"mode":"live"}'}</code> or
  <code> {'{"mode":"test"}'}</code> issues a key (shown once),
  <code> GET /api/keys</code> lists masked keys, and
  <code> DELETE /api/keys</code> revokes one. All three require an admin
  session — a merchant key cannot mint or revoke keys. If a key leaks, ask the
  admin to revoke it and issue a replacement, then rotate your environment.</p></Sec>

 <Sec id="webhooks" title="Webhooks">
  <p>Set your merchant webhook URL and signing secret with the platform admin
  (Admin Settings). On a successful collection InstantPay forwards the signed
  event to your URL:</p>
  <Code title="Event: payment_intent.succeeded">{`POST https://your-server.example/webhooks/instantpay
Content-Type: application/json
x-signature: <hex HMAC-SHA256 of the raw body>

{"type":"payment_intent.succeeded",
 "data":{"intent_id":"pi_...","reference":"ORDER-1001",
         "merchant_amount":25000,"amount":25375}}`}</Code>
  <p>Amounts inside webhook <code>data</code> are in pesewas (minor units):
  <code> merchant_amount</code> is what you are credited before InstantPay
  commission. Verify the signature over the <strong>raw</strong> body before
  trusting any field:</p>
  <Code title="Verify signature (Node.js)">{`const crypto = require('crypto');
function verify(rawBody, signature, secret) {
  const expected = crypto.createHmac('sha256', secret)
    .update(rawBody).digest('hex');
  const a = Buffer.from(signature || '');
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}`}</Code>
  <ul><li>Respond <code>200</code> quickly; do slow work after responding.</li>
  <li>Dedupe on the event id / reference — deliveries can repeat, and credit
  is applied exactly once per reference on our side; make fulfilment
  idempotent on yours too.</li>
  <li>Before delivering, re-query <code>GET /api/payments?intentId=…</code>
  and check the amount and reference match your order. InstantPay itself
  credits only from a re-queried provider state, never from the webhook body
  alone.</li>
  <li>Unsigned or badly signed deliveries to InstantPay are rejected with
  <code> 401</code>.</li></ul></Sec>

 <Sec id="fees" title="Fees & commissions">
  <p>All fees are calculated server-side; any fee or net values you send are
  ignored. Current platform values are always readable at
  <code> GET /api/settings</code>:</p>
  <Table head={['Setting','Default','Meaning']} rows={[
   ['payinCommissionPct','1.5%','Deposit commission, deducted immediately when money lands — you are credited net only'],
   ['payoutCommissionPct + payoutFlatFee','0.5% + GH₵2','Withdrawal commission per payout'],
   ['instantFeePct','0.5%','Extra fee only when instant payout is chosen and enabled'],
   ['minPayout','GH₵10','Minimum payout amount'],
   ['autoApproveLimit','GH₵5,000','Payouts above this wait for admin approval'],
   ['payoutMode / settlement','scheduled / T+1','How and when payouts are released'],
  ]}/>
  <p>Example: a GH₵250 collection at 1.5% credits GH₵246.25. The admin can set
  per-merchant commission overrides (deposit %, withdrawal %, withdrawal flat
  fee); a blank override means the platform default applies. Per-merchant
  rates are admin-visible only and are stripped from the public settings
  response.</p></Sec>

 <Sec id="errors" title="Errors">
  <p>Errors are JSON with a human-readable message; key errors also carry a
  machine <code>code</code>. Provider errors are passed through verbatim.</p>
  <Table head={['HTTP','Code / message','Meaning']} rows={[
   ['400','invalid amount / phone / network / reference','Validation failed — fix the field and retry'],
   ['400','below minimum payout','Amount under minPayout from GET /api/settings'],
   ['400','instant payout not enabled by admin','Use standard speed'],
   ['401','invalid_credentials','Key missing, malformed or unknown'],
   ['401','intent token required','OTP/status call needs key, admin, or intentToken'],
   ['401','admin login required','Keys/secrets/settings writes are admin-only'],
   ['402','otp_invalid','Wrong or expired OTP — customer re-enters a fresh code'],
   ['403','mode_mismatch','Test key on live provider or live key on test'],
   ['405','method not allowed','Wrong HTTP method for the endpoint'],
   ['429','rate limited / too many prompts','Slow down — see Rate limits'],
   ['502','provider re-query did not confirm success','Webhook held; provider will retry'],
   ['503','provider_not_configured','No provider key set yet — no prompt sent'],
  ]}/></Sec>

 <Sec id="idempotency" title="Idempotency">
  <p>Send a unique <code>reference</code> per order, or an
  <code> Idempotency-Key</code> header. Repeating a create with the same
  reference/key returns the original response with
  <code> "idempotentReplay": true</code> instead of sending a second prompt.
  Credit is also exactly-once per reference across webhook and status
  confirmation, so a duplicate delivery never double-credits.</p></Sec>

 <Sec id="rate-limits" title="Rate limits">
  <Table head={['Route','Limit']} rows={[
   ['POST /api/payments','30 / minute / IP, plus 5 prompts / minute / phone number'],
   ['POST /api/payouts','20 / minute / IP'],
   ['POST /api/admin/login','10 / minute / IP, lockout after 5 failures'],
   ['/api/keys, /api/secrets','30 / minute / IP'],
   ['POST /api/webhook','300 / minute / IP'],
   ['Everything else','120 / minute / IP'],
  ]}/>
  <p>Over-limit requests return <code>429</code> with
  <code> Retry-After: 60</code>. Back off and retry; do not hammer a customer
  number with prompts.</p></Sec>

 <Sec id="test-mode" title="Test mode">
  <p>Use an <code>ip_test_…</code> key against the test provider to build the
  full flow — create, next_action (prompt, or OTP only when asked), PIN approval, webhook, payout — without moving real
  money. Mode is enforced both ways, so a test key can never touch live funds.
  Keep test and live keys in separate environments and never ship a live key
  to a staging deploy.</p></Sec>

 <Sec id="go-live" title="Go-live checklist">
  <ol><li>Admin issues your <code>ip_live_…</code> key; store it server-side only.</li>
  <li>Provider key and webhook secret set in Admin Settings; merchant webhook URL registered.</li>
  <li>Webhook handler verifies <code>x-signature</code>, dedupes, and re-queries before delivering.</li>
  <li>Unique reference + Idempotency-Key on every create; unknown status never re-charges.</li>
  <li>Fees read from <code>GET /api/settings</code>, not hard-coded.</li>
  <li>Small real test: GH₵5 collection end to end (prompt → PIN → net credit once), then a small payout.</li>
  <li>Admin password changed from the default on the backend host.</li></ol></Sec>

 <Sec id="rail" title="Payment rail">
  <div className="docNote"><p>Collections and payouts run on a fully integrated
  underlying MoMo rail. It stays hidden: your customers see InstantPay, your
  integration uses InstantPay keys and endpoints only, and provider errors are
  surfaced verbatim when a prompt cannot be sent. Deposit commission is
  deducted immediately on credit — merchant gets net only.</p></div></Sec>
 </main></div></div>);
}
