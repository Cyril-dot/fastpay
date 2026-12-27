'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {Card,Empty} from '@/components/ui';
import {api} from '@/lib/api';

type KeyRow={key:string;mode:string;createdAt:string;revoked:boolean};

export default function Developers(){
 const [mode,setMode]=useState<'live'|'test'>('test');
 const [keys,setKeys]=useState<KeyRow[]|null>(null);
 const [newKey,setNewKey]=useState('');
 const [msg,setMsg]=useState('');
 const [busy,setBusy]=useState(false);
 const [hookUrl,setHookUrl]=useState('');
 const [copied,setCopied]=useState('');

 useEffect(()=>{
  setHookUrl(localStorage.getItem('ip_webhook_url')||'');
  loadKeys();
 },[]);
 async function loadKeys(){
  const r=await api('/api/keys');
  if(r.ok)setKeys(r.data.keys||[]);
  else{setKeys([]);setMsg('Keys are issued by InstantPay admin — sign in as admin to create and list keys here.');}
 }
 async function createKey(){
  setBusy(true);setNewKey('');
  const r=await api('/api/keys',{method:'POST',body:JSON.stringify({mode})});
  setBusy(false);
  if(r.ok){setNewKey(r.data.key);setMsg('');loadKeys();}
  else setMsg(r.status===401
   ?'Admin login required to create keys. Sign in at Admin, then come back — your key will be created here.'
   :'Could not create key: '+(r.data.error||r.status));
 }
 async function copy(text:string,label:string){
  try{await navigator.clipboard.writeText(text);setCopied(label);
   setTimeout(()=>setCopied(''),2000);}catch{setMsg('Copy failed — select and copy manually.');}
 }
 function saveHook(){
  localStorage.setItem('ip_webhook_url',hookUrl.trim());
  setMsg(hookUrl.trim()?'Webhook URL saved on this device. Register it with InstantPay admin to receive live events.'
   :'Webhook URL cleared.');
 }

 const base='https://fastpay-flame-sigma.vercel.app';
 const curl=`curl -X POST ${base}/api/payments \\
  -H "Authorization: Bearer ip_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{"amount":250,"phone":"0244123456","network":"MTN","reference":"order-4471"}'`;
 const js=`const res = await fetch("${base}/api/payments", {
  method: "POST",
  headers: {
    Authorization: "Bearer " + process.env.INSTANTPAY_SECRET_KEY,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    amount: 250, phone: "0244123456",
    network: "MTN", reference: "order-4471",
  }),
});
const payment = await res.json();
// status: "prompt_sent" — customer approves on their phone
// status: "otp_required" — collect the code, then submit it (below)`;

 return(<>
  {msg&&<div className="toast">{msg}</div>}

  <Card title="API keys">
   <p className="muted">Create keys for your integration. Live keys move real money;
    test keys move none. A key is shown <strong>once</strong> — copy it into your
    server environment, never into browser code.</p>
   <div className="devRow">
    <div className="seg" role="tablist" aria-label="Key mode">
     <button className={mode==='test'?'segOn':''} onClick={()=>setMode('test')}>Test</button>
     <button className={mode==='live'?'segOn':''} onClick={()=>setMode('live')}>Live</button>
    </div>
    <button className="btn" disabled={busy} onClick={createKey}>
     {busy?'Creating…':`Create ${mode} key`}</button>
   </div>
   <p className="muted" style={{marginTop:10}}>
    {mode==='live'
     ?'Live mode: ip_live_… — real MoMo prompts, real money.'
     :'Test mode: ip_test_… — safe to build and test with.'}</p>
   {newKey&&<div className="keyOnce">
     <strong>Copy your new {mode} key now — it will not be shown again.</strong>
     <div className="devRow" style={{marginTop:10}}>
      <code className="keyText">{newKey}</code>
      <button className="btn ghost" onClick={()=>copy(newKey,'key')}>
       {copied==='key'?'Copied':'Copy key'}</button>
     </div>
    </div>}
   <h4 style={{margin:'22px 0 10px'}}>Your keys</h4>
   {keys===null?<p className="muted">Loading keys…</p>
    :keys.length===0?<Empty text="No keys issued yet. Create your first test key above."/>
    :<div className="tableWrap"><table className="tbl"><thead><tr>
       <th>Key</th><th>Mode</th><th>Created</th><th>Status</th><th></th></tr></thead>
      <tbody>{keys.map((k,i)=>(<tr key={i}>
       <td><code>{k.key}</code></td>
       <td><span className={k.mode==='live'?'pillLive':'pillTest'}>{k.mode}</span></td>
       <td>{new Date(k.createdAt).toLocaleDateString()}</td>
       <td>{k.revoked?'Revoked':'Active'}</td>
       <td><button className="btn ghost btnSm" disabled
         title="Revocation is handled by InstantPay admin">Revoke</button></td>
      </tr>))}</tbody></table></div>}
   <p className="muted" style={{marginTop:10}}>Lost or leaked a key? Create a new one,
    switch your server over, then ask InstantPay admin to revoke the old key —
    revocation is admin-handled, so a leaked key can be killed even if you are locked out.</p>
  </Card>

  <Card title="Webhooks">
   <p className="muted">InstantPay sends signed events to your server when a payment
    succeeds or fails and when a payout lands. Verify the signature, re-query the
    payment, then fulfil once.</p>
   <label>Your webhook URL
    <input className="inp" placeholder="https://yourshop.example/webhooks/instantpay"
     value={hookUrl} onChange={e=>setHookUrl(e.target.value)}/></label>
   <div className="devRow" style={{marginTop:14}}>
    <button className="btn" onClick={saveHook}>Save webhook URL</button>
    <button className="btn ghost" disabled
     title="Test events are sent by InstantPay admin">Send test event</button>
   </div>
   <p className="muted" style={{marginTop:12}}>Signing secret: <code>whsec_••••••••</code> —
    set by InstantPay admin in Admin Settings and shared with you securely.
    Test events are admin-sent for now; your endpoint must return 200 fast and
    dedupe on the event reference.</p>
   <pre>{`POST /webhooks/instantpay
{ "type": "payment_intent.succeeded",
  "data": { "reference": "order-4471",
            "amount": 25000, "currency": "GHS",
            "status": "succeeded" } }`}</pre>
  </Card>

  <Card title="Quickstart">
   <p className="muted">Base URL <code>{base}</code> · Auth
    <code> Authorization: Bearer ip_live_…</code> (server-side only) ·
    Amounts in Ghana cedis, MoMo only: MTN, Telecel, AirtelTigo.</p>
   <h4 style={{margin:'18px 0 8px'}}>1. Create a payment — direct MoMo push</h4>
   <pre>{curl}</pre>
   <button className="btn ghost btnSm" onClick={()=>copy(curl,'curl')}>
    {copied==='curl'?'Copied':'Copy curl'}</button>
   <h4 style={{margin:'22px 0 8px'}}>2. Same thing in JavaScript</h4>
   <pre>{js}</pre>
   <button className="btn ghost btnSm" onClick={()=>copy(js,'js')}>
    {copied==='js'?'Copied':'Copy JavaScript'}</button>
   <h4 style={{margin:'22px 0 8px'}}>3. If an OTP is asked for</h4>
   <pre>{`curl -X POST ${base}/api/payments \\
  -H "Authorization: Bearer ip_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{"intentId":"pi_...","otp":"1234"}'`}</pre>
   <p className="muted">Only when the create response says <code>otp_required</code>.
    The customer reads the code from their phone; never ask for their MoMo PIN.</p>
   <h4 style={{margin:'22px 0 8px'}}>4. Confirm before fulfilling</h4>
   <p className="muted">Wait for the signed webhook, or re-query the payment.
    Fulfil only on confirmed success, exactly once per reference. Deposit
    commission is deducted immediately when money enters — you are credited
    the net amount.</p>
   <h4 style={{margin:'22px 0 8px'}}>5. Payout to MoMo</h4>
   <pre>{`curl -X POST ${base}/api/payouts \\
  -H "Authorization: Bearer ip_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{"amount":1000,"phone":"0244123456","network":"MTN"}'`}</pre>
   <h4 style={{margin:'22px 0 8px'}}>Errors</h4>
   <p className="muted">Branch on the error code, show the message.
    <code> invalid_credentials</code> — key wrong or revoked.
    <code> provider_not_configured</code> — rail not live yet, no prompt sent.
    A payment still processing is not failed: wait for the webhook, never
    create a second payment for the same order.</p>
   <p style={{marginTop:16}}><Link className="btn" href="/docs">Full API docs</Link></p>
  </Card>

  <Card title="Go-live checklist">
   <ul className="checkList">
    <li>Create a test key and complete a payment end to end</li>
    <li>Handle the OTP step and the prompt waiting state</li>
    <li>Verify webhook signatures and dedupe on reference</li>
    <li>Fulfil only on confirmed success, once</li>
    <li>Keep the live key in your server environment only</li>
    <li>Small live payment, then a small payout, before launch</li>
   </ul>
  </Card>
 </>);
}
