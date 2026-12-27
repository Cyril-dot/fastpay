'use client';
import {Suspense,useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {Logo,Card,NetworkBadge} from '@/components/ui';
import {api} from '@/lib/api';
const NETS=[['MTN','MTN MoMo'],['Telecel','Telecel Cash'],['AirtelTigo','AirtelTigo Money']];
function PayInner(){
 const q=useSearchParams();
 const linkAmount=q.get('amount')||'';const ref=q.get('ref')||'';const desc=q.get('desc')||'';
 const locked=!!linkAmount&&+linkAmount>0;
 const [network,setNetwork]=useState('MTN');
 const [phone,setPhone]=useState('');const [amount,setAmount]=useState(linkAmount);
 const [msg,setMsg]=useState('');const [busy,setBusy]=useState(false);const [sent,setSent]=useState(false);
 const [code,setCode]=useState('');const [intent,setIntent]=useState<any>(null);
 async function pay(){
  if(busy||sent)return;setBusy(true);setMsg('');
  const r=await api('/api/payments',{method:'POST',
   body:JSON.stringify({amount:+amount,phone,network,
    ...(ref?{reference:ref}:{}),...(desc?{description:desc}:{})})});
  setBusy(false);
  if(r.ok&&r.data.nextAction?.type==='submit_otp'){setIntent(r.data);
   setMsg('Enter the code sent to your phone.');}
  else if(r.ok){setSent(true);setMsg('Approve the prompt on your phone.');}
  else setMsg(r.data.error?.message||r.data.error||'Payment failed — try again.');
 }
 async function submitCode(){
  if(busy)return;setBusy(true);
  const r=await api('/api/payments',{method:'POST',
   body:JSON.stringify({otp:code,intentId:intent.intentId,intentToken:intent.intentToken})});
  setBusy(false);
  if(r.ok){setIntent(null);setSent(true);setMsg('Approve the prompt on your phone.');}
  else setMsg(r.data.error?.message||'Code rejected — check and try again.');
 }
 return(<div className="auth"><Logo/><div style={{height:22}}/>
  <div className="payhero"><div>Amount to pay</div>
   <div className="amt">GH₵ {amount?Number(amount).toFixed(2):'0.00'}</div>
   <div>{desc||'Mobile Money · direct prompt'}</div></div>
  <Card>
   {msg&&<div className={sent?'toast ok':'toast'} role="status">{msg}</div>}
   {intent?<>
    <label>Code sent to your phone<input className="inp" inputMode="numeric" value={code}
     onChange={e=>setCode(e.target.value)} placeholder="1234"/></label>
    <button className="btn" style={{width:'100%',padding:16}} disabled={busy} onClick={submitCode}>
     {busy?'Confirming…':'Confirm code'}</button>
   </>:<>
   <label>Amount (GH₵)<input className="inp" type="number" min="1" inputMode="decimal"
    value={amount} readOnly={locked} disabled={locked}
    onChange={e=>setAmount(e.target.value)} placeholder="250"/></label>
   {locked&&<p className="muted" style={{marginTop:-6}}>Amount set by payment link.</p>}
   <div className="netpick">{NETS.map(([n,label])=>(
    <button key={n} type="button" className={network===n?'on':''} onClick={()=>setNetwork(n)}>
     <NetworkBadge net={n}/><div style={{height:8}}/>{label}</button>))}</div>
   <label>MoMo number<input className="inp" value={phone} inputMode="tel"
    onChange={e=>setPhone(e.target.value)} placeholder="0244123456"/></label>
   <button className="btn" style={{width:'100%',padding:16}} disabled={busy||sent} onClick={pay}>
    {busy?'Sending prompt…':sent?'Prompt sent':'Pay now'}</button>
   </>}
   <p className="muted" style={{textAlign:'center'}}>1. Enter number · 2. Approve prompt · 3. Done<br/>Secured by InstantPay</p>
  </Card></div>);
}
export default function Pay(){
 return(<Suspense fallback={<div className="auth"><Logo/></div>}><PayInner/></Suspense>);
}
