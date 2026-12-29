'use client';
import {Suspense,useEffect,useRef,useState} from 'react';
import {useSearchParams} from 'next/navigation';
import Link from 'next/link';
import {Logo,Card,NetworkBadge} from '@/components/ui';
import {api} from '@/lib/api';
const NETS=[['MTN','MTN MoMo'],['Telecel','Telecel Cash'],['AirtelTigo','AirtelTigo Money']];
const label=(n:string)=>NETS.find(x=>x[0]===n)?.[1]||n;
const mask=(p:string)=>p.length>=7?p.slice(0,4)+'•••'+p.slice(-3):p;
type Stage='form'|'verifying'|'success'|'failed'|'timeout';
function PayInner(){
 const q=useSearchParams();
 const linkAmount=q.get('amount')||'';const ref=q.get('ref')||'';const desc=q.get('desc')||'';
 const locked=!!linkAmount&&+linkAmount>0;
 const [network,setNetwork]=useState('MTN');
 const [phone,setPhone]=useState('');const [amount,setAmount]=useState(linkAmount);
 const [msg,setMsg]=useState('');const [busy,setBusy]=useState(false);
 const [stage,setStage]=useState<Stage>('form');
 const [code,setCode]=useState('');const [intent,setIntent]=useState<any>(null);
 const [needOtp,setNeedOtp]=useState(false);const [payRef,setPayRef]=useState(ref);
 const polls=useRef(0);const timer=useRef<any>(null);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 function schedule(it:any){
  clearTimeout(timer.current);
  timer.current=setTimeout(()=>poll(it),3000);
 }
 async function poll(it:any){
  if(!it?.intentId)return;
  polls.current++;
  const r=await api('/api/payments?intentId='+encodeURIComponent(it.intentId)
   +'&intentToken='+encodeURIComponent(it.intentToken||''));
  const st=r.data?.status;
  if(r.ok&&st==='succeeded'){setStage('success');setNeedOtp(false);return;}
  if(r.ok&&['failed','cancelled','expired'].includes(st)){
   setStage('failed');setNeedOtp(false);
   setMsg(r.data.failure_reason||'Payment failed — no money was taken.');return;}
  if(r.ok&&r.data?.next_action?.type==='submit_otp')setNeedOtp(true);
  if(polls.current>=40){setStage('timeout');return;}
  schedule(it);
 }
 function beginVerify(data:any,otp:boolean){
  setIntent(data);setPayRef(data.reference||ref);setNeedOtp(otp);
  setStage('verifying');polls.current=0;schedule(data);
 }
 async function pay(){
  if(busy)return;setBusy(true);setMsg('');
  const r=await api('/api/payments',{method:'POST',
   body:JSON.stringify({amount:+amount,phone,network,
    ...(ref?{reference:ref}:{}),...(desc?{description:desc}:{})})});
  setBusy(false);
  if(r.ok&&r.data.status==='checkout_required'&&r.data.checkoutUrl){
   // Provider wants checkout completion (embedded/modal/redirect) — no
   // phone prompt exists yet, so go there instead of waiting for one.
   try{const u=new URL(r.data.checkoutUrl);
    if(u.protocol==='https:'){window.location.href=u.toString();return;}}catch{}
   setMsg('Payment provider sent an invalid checkout link — try again.');return;}
  if(r.ok)beginVerify(r.data,r.data.nextAction?.type==='submit_otp');
  else{const e=r.data.error||{};
   setMsg((e.message||e||'Payment failed — try again.')
    +(e.code?' ('+e.code+')':'')
    +(e.retry_after_seconds?' Wait '+e.retry_after_seconds+'s.':''));}
 }
 async function submitCode(){
  if(busy||!intent)return;setBusy(true);setMsg('');
  const r=await api('/api/payments',{method:'POST',
   body:JSON.stringify({otp:code,intentId:intent.intentId,intentToken:intent.intentToken})});
  setBusy(false);
  if(r.ok&&r.data.status==='succeeded'){setStage('success');setNeedOtp(false);}
  else if(r.ok){setNeedOtp(r.data.next_action?.type==='submit_otp');setCode('');
   polls.current=0;schedule(intent);}
  else setMsg(r.data.error?.message||r.data.error||'Code rejected — check and try again.');
 }
 function checkAgain(){setStage('verifying');polls.current=0;poll(intent);}
 function retry(){clearTimeout(timer.current);setStage('form');setIntent(null);
  setNeedOtp(false);setCode('');setMsg('');}
 const rows=<div className="payRows">
  <div><span>Amount</span><strong>GH₵ {Number(amount||0).toFixed(2)}</strong></div>
  <div><span>Network</span><strong className="payNet"><NetworkBadge net={network}/><span>{label(network)}</span></strong></div>
  <div><span>Number</span><strong>{mask(phone)}</strong></div>
  {payRef&&<div><span>Reference</span><strong className="payRef">{payRef}</strong></div>}
 </div>;
 return(<div className="auth"><Logo/><div style={{height:22}}/>
  <div className="payhero"><div>Amount to pay</div>
   <div className="amt">GH₵ {amount?Number(amount).toFixed(2):'0.00'}</div>
   <div>{desc||'Mobile Money · direct prompt'}</div></div>
  <Card>
   {stage==='form'&&<>
    {msg&&<div className="toast err" role="alert">{msg}</div>}
    <label>Amount (GH₵)<input className="inp" type="number" min="1" inputMode="decimal"
     value={amount} readOnly={locked} disabled={locked}
     onChange={e=>setAmount(e.target.value)} placeholder="250"/></label>
    <div className="netpick">{NETS.map(([n,l])=>(
     <button key={n} type="button" className={network===n?'on':''} onClick={()=>setNetwork(n)}>
      <NetworkBadge net={n}/><div style={{height:8}}/>{l}</button>))}</div>
    <label>MoMo number<input className="inp" value={phone} inputMode="tel"
     onChange={e=>setPhone(e.target.value)} placeholder="0244123456"/></label>
    <button className="btn" style={{width:'100%',padding:16}} disabled={busy} onClick={pay}>
     {busy?'Sending prompt…':'Pay now'}</button>
   </>}
   {(stage==='verifying'||stage==='timeout')&&<div className="payState">
    {stage==='verifying'
     ?<><div className="paySpinner" aria-label="Checking payment"/>
       <h2>Verifying payment</h2>
       <p>{needOtp?'Enter the code sent to your phone.'
         :'Approve the prompt on your phone.'}</p>
       <p className="payChecking">Checking payment status…</p>
       {intent?.ussdFallback&&<p className="payChecking">No prompt? Dial {intent.ussdFallback}</p>}</>
     :<><div className="payIcon wait">!</div>
       <h2>Still confirming</h2>
       <p>Do not pay again. Check the status again.</p></>}
    {rows}
    {msg&&<div className="toast err" role="alert">{msg}</div>}
    {needOtp&&stage==='verifying'&&<>
     <label>Code sent to your phone<input className="inp" inputMode="numeric" value={code}
      onChange={e=>setCode(e.target.value)} placeholder="1234"/></label>
     <button className="btn" style={{width:'100%',padding:16}} disabled={busy||!code}
      onClick={submitCode}>{busy?'Confirming…':'Confirm code'}</button>
    </>}
    {stage==='timeout'&&<button className="btn" style={{width:'100%',padding:16}}
     onClick={checkAgain}>Check again</button>}
   </div>}
   {stage==='success'&&<div className="payState">
    <div className="payIcon ok">✓</div>
    <h2>Payment successful</h2>
    <p>Paid</p>
    {rows}
    <p className="payChecking"><Link href="/refunds">Need a refund?</Link></p>
   </div>}
   {stage==='failed'&&<div className="payState">
    <div className="payIcon bad">✕</div>
    <h2>Payment failed</h2>
    <p>{msg||'No money was taken.'}</p>
    {rows}
    <button className="btn" style={{width:'100%',padding:16}} onClick={retry}>
     Try again</button>
   </div>}
  </Card></div>);
}
export default function Pay(){
 return(<Suspense fallback={<div className="auth"><Logo/></div>}><PayInner/></Suspense>);
}
