import {Logo,Card} from '@/components/ui';
export default function Docs(){
 return(<div className="wrap" style={{paddingTop:28,paddingBottom:60}}>
  <Logo/><h1 style={{letterSpacing:'-.03em',fontSize:'2.4rem'}}>InstantPay API</h1>
  <p className="muted">Mobile Money collections and payouts for Ghana — MTN, Telecel,
  AirtelTigo. Direct MoMo push, OTP step, signed webhooks, admin-controlled
  payout mode and commissions.</p>
  <Card title="Authentication">
   <p className="muted">Merchant keys are InstantPay keys: <code>ip_live_…</code> /
   <code> ip_test_…</code>, sent as <code>Authorization: Bearer ip_…</code>.</p></Card>
  <Card title="POST /api/payments">
   <p className="muted">Collect by direct MoMo push. Customer approves the prompt.</p>
   <pre>{`curl -X POST /api/payments \\
  -H "Authorization: Bearer ip_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{"amount":250,"phone":"0244123456","network":"MTN","reference":"ORDER-1"}'

{ "status": "prompt_sent", "intentId": "pi_...",
  "amount": 250, "fee": 3.75, "net": 246.25 }`}</pre>
   <p className="muted">If <code>status</code> is <code>otp_required</code>, submit the
   code: <code>{`{"otp":"1234","intentId":"pi_..."}`}</code> to the same endpoint.</p></Card>
  <Card title="POST /api/payouts">
   <pre>{`curl -X POST /api/payouts \\
  -H "Content-Type: application/json" \\
  -d '{"amount":1000,"phone":"0244123456","network":"MTN"}'`}</pre></Card>
  <Card title="GET /api/settings">
   <p className="muted">Payout mode, settlement, deposit and withdrawal commission.</p></Card>
  <Card title="One Wallet rail — fully integrated">
   <p className="muted">Collections and payouts run on the One Wallet API v1.
   Confirm by webhook or re-query. Deposit commission deducted immediately
   on credit — merchant gets net only.</p></Card>
  <Card title="Integration in 3 steps">
   <p className="muted">1. Create a payment<br/>2. Customer approves the MoMo prompt
   <br/>3. Confirm via webhook, then deliver</p></Card>
 </div>);
}
