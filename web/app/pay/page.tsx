'use client';
import {useState} from 'react';
import {Logo,Card,NetworkBadge} from '@/components/ui';
import {api} from '@/lib/api';
const NETS=[['MTN','mtn','MTN MoMo'],['Telecel','telecel','Telecel Cash'],['AirtelTigo','airteltigo','AirtelTigo']];
export default function Pay(){
 const [network,setNetwork]=useState('MTN');
 const [phone,setPhone]=useState('');const [amount,setAmount]=useState('');
 const [otp,setOtp]=useState('');const [intentId,setIntentId]=useState('');const [intentToken,setIntentToken]=useState('');
 const [msg,setMsg]=useState('');
 async function pay(){
  const r=await api('/api/payments',{method:'POST',
   body:JSON.stringify({amount:+amount,phone,network})});
  if(r.data.status==='otp_required'){setIntentId(r.data.intentId);setIntentToken(r.data.intentToken||'');
   setMsg('Enter the code sent to your phone.');}
  else if(r.ok)setMsg('Approve the prompt on your phone.');
  else setMsg(r.data.error?.message||r.data.error||'Payment failed');
 }
 async function submitOtp(){
  const r=await api('/api/payments',{method:'POST',
   body:JSON.stringify({otp,intentId,intentToken})});
  setMsg(r.ok?'Approve the prompt on your phone.':
   (r.data.error?.message||'Code rejected'));
 }
 return(<div className="auth"><Logo/><div style={{height:22}}/>
  <div className="payhero"><div>Amount to pay</div>
   <div className="amt">GH₵ {amount||'0.00'}</div>
   <div>Mobile Money · direct prompt</div></div>
  <Card>
   {msg&&<div className="toast">{msg}</div>}
   <label>Amount (GH₵)<input className="inp" type="number" min="1"
    value={amount} onChange={e=>setAmount(e.target.value)} placeholder="250"/></label>
   <div className="netpick">{NETS.map(([n,f,label])=>(
    <button key={n} className={network===n?'on':''} onClick={()=>setNetwork(n)}>
     <NetworkBadge net={n}/><div style={{height:8}}/>{label}</button>))}</div>
   <label>MoMo number<input className="inp" value={phone}
    onChange={e=>setPhone(e.target.value)} placeholder="0244123456"/></label>
   {!intentId
    ?<button className="btn" style={{width:'100%',padding:16}} onClick={pay}>Pay now</button>
    :<><label>One-time code<input className="inp" value={otp}
      onChange={e=>setOtp(e.target.value)} placeholder="1234"/></label>
     <button className="btn" style={{width:'100%',padding:16}} onClick={submitOtp}>Confirm code</button></>}
   <p className="muted" style={{textAlign:'center'}}>1. Enter number · 2. Approve prompt · 3. Done<br/>Secured by InstantPay</p>
  </Card></div>);
}
