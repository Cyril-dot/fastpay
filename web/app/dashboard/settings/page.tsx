'use client';
import {useEffect,useState} from 'react';
import {Card} from '@/components/ui';
export default function Settings(){
 const [msg,setMsg]=useState('');
 const [f,setF]=useState({business:'',email:'',phone:'',network:'MTN',payoutPhone:'',
  payoutName:'',notifyEmail:true,notifySms:false,notifyPayout:true});
 useEffect(()=>{try{const s=localStorage.getItem('ip_settings');
  if(s)setF({...f,...JSON.parse(s)});}catch{}},[]);
 const set=(k:string)=>(e:any)=>setF({...f,[k]:e.target.type==='checkbox'?e.target.checked:e.target.value});
 function save(){localStorage.setItem('ip_settings',JSON.stringify(f));
  setMsg('Saved on this device — business profile syncs when merchant accounts go live.');}
 return(<>
  {msg&&<div className="toast">{msg}</div>}
  <Card title="Business profile">
   <div className="setgrid">
    <label>Business name<input className="inp" value={f.business} onChange={set('business')} placeholder="Your business"/></label>
    <label>Business email<input className="inp" type="email" value={f.email} onChange={set('email')} placeholder="you@business.example"/></label>
    <label>Business phone<input className="inp" value={f.phone} onChange={set('phone')} placeholder="0244123456"/></label>
   </div>
   <button className="btn" style={{marginTop:16}} onClick={save}>Save profile</button>
  </Card>
  <Card title="Payout MoMo account">
   <p className="muted">Withdrawals land here. Check the number carefully — payouts
    to a wrong number cannot be reversed.</p>
   <div className="setgrid">
    <label>Network<select className="inp" value={f.network} onChange={set('network')}>
     <option>MTN</option><option>Telecel</option><option>AirtelTigo</option></select></label>
    <label>MoMo number<input className="inp" value={f.payoutPhone} onChange={set('payoutPhone')} placeholder="0244123456"/></label>
    <label>Account name<input className="inp" value={f.payoutName} onChange={set('payoutName')} placeholder="Name on the MoMo account"/></label>
   </div>
   <button className="btn" style={{marginTop:16}} onClick={save}>Save payout account</button>
  </Card>
  <Card title="Notifications">
   <label className="checkRow"><input type="checkbox" checked={f.notifyEmail} onChange={set('notifyEmail')}/> Email me on every successful payment</label>
   <label className="checkRow"><input type="checkbox" checked={f.notifySms} onChange={set('notifySms')}/> SMS me on every successful payment</label>
   <label className="checkRow"><input type="checkbox" checked={f.notifyPayout} onChange={set('notifyPayout')}/> Notify me when a payout lands or fails</label>
   <button className="btn" style={{marginTop:16}} onClick={save}>Save notifications</button>
  </Card>
  <Card title="Security">
   <p className="muted">Password changes and two-factor authentication arrive with
    merchant accounts. Until then, keep your API keys server-side and never share
    your admin login.</p>
   <div className="setgrid">
    <label>Current password<input className="inp" type="password" disabled placeholder="Available with merchant accounts"/></label>
    <label>New password<input className="inp" type="password" disabled placeholder="Available with merchant accounts"/></label>
   </div>
   <button className="btn ghost" style={{marginTop:16}} disabled>Change password</button>
  </Card>
  <Card title="Danger zone">
   <p className="muted">Closing your InstantPay account stops all collections and
    payouts. This is handled by InstantPay admin so money in flight is settled first.</p>
   <button className="btn danger" disabled>Request account closure</button>
  </Card>
 </>);
}
