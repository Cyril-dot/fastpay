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
  api('/api/auth/me').then(r=>r.ok&&setHookUrl(r.data.merchant.webhookUrl||''));
  loadKeys();
 },[]);
 async function loadKeys(){
  const r=await api('/api/keys');
  if(r.ok)setKeys(r.data.keys||[]);
  else{setKeys([]);setMsg('Could not load keys — sign in again.');}
 }
 async function createKey(){
  setBusy(true);setNewKey('');
  const r=await api('/api/keys',{method:'POST',body:JSON.stringify({mode})});
  setBusy(false);
  if(r.ok){setNewKey(r.data.key);setMsg('');loadKeys();}
  else setMsg(r.status===401?'Sign in again to create keys.'
   :r.status>=500?'Backend unreachable right now — check connection and try again.':'Could not create key: '+(r.data.error||r.status));
 }
 async function copy(text:string,label:string){
  try{await navigator.clipboard.writeText(text);setCopied(label);
   setTimeout(()=>setCopied(''),2000);}catch{setMsg('Copy failed — select and copy manually.');}
 }
 async function saveHook(){
  const r=await api('/api/auth/profile',{method:'PUT',
   body:JSON.stringify({webhookUrl:hookUrl.trim()})});
  setMsg(r.ok?(hookUrl.trim()?'Webhook URL saved to your account.':'Webhook URL cleared.')
   :(r.data.error||'Could not save webhook URL'));
 }
 async function revoke(k:KeyRow){
  const last4=k.key.slice(-4);
  const r=await api('/api/keys',{method:'DELETE',body:JSON.stringify({last4,mode:k.mode})});
  setMsg(r.ok?'Key revoked.':(r.data.error||'Could not revoke key'));loadKeys();}
 async function testHook(){
  const r=await api('/api/webhooks/test',{method:'POST',body:'{}'});
  setMsg(r.ok?'Test event sent — your endpoint returned '+r.data.status+'.'
   :(r.data.error||'Test event failed'));}

 const base=typeof window!=='undefined'?window.location.origin:'https://fastpay-pi.vercel.app';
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
// customer approves the prompt on their phone`;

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
       <td>{!k.revoked&&<button className="btn danger btnSm"
         onClick={()=>revoke(k)}>Revoke</button>}</td>
      </tr>))}</tbody></table></div>}
   <p className="muted" style={{marginTop:10}}>Lost or leaked a key? Create a new one,
    switch your server over, then revoke the old key here immediately.</p>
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
    <button className="btn ghost" onClick={testHook}>Send test event</button>
   </div>
   <p className="muted" style={{marginTop:12}}>Events are signed with
    <code> x-signature</code> (HMAC). Your endpoint must return 200 fast and
    dedupe on the event reference. Send a test event above to check your URL.</p>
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
   <h4 style={{margin:'22px 0 8px'}}>3. Confirm before fulfilling</h4>
   <p className="muted">Wait for the signed webhook, or re-query the payment.
    Fulfil only on confirmed success, exactly once per reference. Deposit
    commission is deducted immediately when money enters — you are credited
    the net amount.</p>
   <h4 style={{margin:'22px 0 8px'}}>4. Payout to MoMo</h4>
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
    <li>Handle the prompt waiting state</li>
    <li>Verify webhook signatures and dedupe on reference</li>
    <li>Fulfil only on confirmed success, once</li>
    <li>Keep the live key in your server environment only</li>
    <li>Small live payment, then a small payout, before launch</li>
   </ul>
  </Card>
 </>);
}
