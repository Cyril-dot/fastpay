'use client';
import {useEffect,useState} from 'react';
import {Card} from '@/components/ui';
import {api} from '@/lib/api';
export default function Settings(){
 const [msg,setMsg]=useState('');const [err,setErr]=useState(false);
 const [f,setF]=useState({businessName:'',email:'',phone:'',network:'MTN',payoutPhone:'',
  payoutName:'',notifyEmail:true,notifySms:false,notifyPayout:true});
 const [pw,setPw]=useState({currentPassword:'',newPassword:''});
 const [closePw,setClosePw]=useState('');const [app,setApp]=useState<any>(null);const [mStatus,setMStatus]=useState('');const [loading,setLoading]=useState(true);const [saving,setSaving]=useState(false);
 const apply=(m:any)=>{const n=m.notifications||{};setApp(m.application||null);setMStatus(m.status||'');
  setF({businessName:m.businessName||'',email:m.email||'',phone:m.phone||'',
   network:m.network||'MTN',payoutPhone:m.payoutPhone||m.phone||'',
   payoutName:m.payoutName||m.businessName||'',
   notifyEmail:n.email!==false,notifySms:!!n.sms,notifyPayout:n.payout!==false});};
 async function load(){setLoading(true);
  const r=await api('/api/auth/me');setLoading(false);
  if(r.ok&&r.data.merchant){apply(r.data.merchant);setErr(false);setMsg('');}
  else{setErr(true);setMsg(r.data.error||'Could not load your account — check connection and retry.');}}
 useEffect(()=>{load();},[]);
 const set=(k:string)=>(e:any)=>{const v=e.target.type==='checkbox'?e.target.checked:e.target.value;setF(prev=>({...prev,[k]:v}));};
 async function save(){if(loading||saving)return;setSaving(true);setMsg('');
  const r=await api('/api/auth/profile',{method:'PUT',body:JSON.stringify({
   businessName:f.businessName.trim(),phone:f.phone.trim(),network:f.network,
   payoutPhone:f.payoutPhone.trim(),payoutName:f.payoutName.trim(),
   notifications:{email:f.notifyEmail,sms:f.notifySms,payout:f.notifyPayout}})});
  setSaving(false);
  if(r.ok&&r.data.merchant)apply(r.data.merchant); // resync from server truth
  setErr(!r.ok);setMsg(r.ok?'Saved to your InstantPay account.':(r.data.error||'Save failed'));}
 async function changePw(){const r=await api('/api/auth/password',{method:'POST',body:JSON.stringify(pw)});
  setErr(!r.ok);setMsg(r.ok?'Password changed.':(r.data.error||'Could not change password'));
  if(r.ok)setPw({currentPassword:'',newPassword:''});}
 async function close(){const r=await api('/api/auth/close',{method:'POST',
   body:JSON.stringify({password:closePw})});
  setErr(!r.ok);setMsg(r.ok?'Closure requested — admin will settle money in flight first.'
   :(r.data.error||'Could not request closure'));}
 return(<><div className="pageHead"><h2>Account</h2></div>
  {loading&&<div className="toast">Loading your account…</div>}
  {msg&&<div className={err?'toast err':'toast'}>{msg} {err&&<button className="btn ghost btnSm" onClick={load}>Retry</button>}</div>}
  <Card title="Business & verification">
   <p className="muted" style={{margin:0}}>{mStatus==='active'?'Verified':'Verification in progress'}
    {app?` · Application ${app.status.replace(/_/g,' ')}`:''}
    {app?.review_due_at?` · decision due ${new Date(app.review_due_at).toLocaleDateString('en-GB')}`:''}</p>
  </Card>
  <Card title="Business profile">
   <div className="setgrid">
    <label>Business name<input className="inp" value={f.businessName} onChange={set('businessName')}/></label>
    <label>Business email<input className="inp" type="email" value={f.email} disabled/></label>
    <label>Business phone<input className="inp" value={f.phone} onChange={set('phone')} placeholder="0244123456"/></label>
   </div>
   <button className="btn" style={{marginTop:16}} onClick={save} disabled={loading||saving}>{saving?'Saving…':'Save profile'}</button>
  </Card>
  <Card title="Payout MoMo account">
   <div className="setgrid">
    <label>Network<select className="inp" value={f.network} onChange={set('network')}>
     <option>MTN</option><option>Telecel</option><option>AirtelTigo</option></select></label>
    <label>MoMo number<input className="inp" value={f.payoutPhone} onChange={set('payoutPhone')} placeholder="0244123456"/></label>
    <label>Account name<input className="inp" value={f.payoutName} onChange={set('payoutName')} placeholder="Name on the MoMo account"/></label>
   </div>
   <button className="btn" style={{marginTop:16}} onClick={save} disabled={loading||saving}>{saving?'Saving…':'Save payout account'}</button>
  </Card>
  <Card title="Notifications">
   <label className="checkRow"><input type="checkbox" checked={f.notifyEmail} onChange={set('notifyEmail')}/> Email me on every successful payment</label>
   <label className="checkRow"><input type="checkbox" checked={f.notifySms} onChange={set('notifySms')}/> SMS me on every successful payment</label>
   <label className="checkRow"><input type="checkbox" checked={f.notifyPayout} onChange={set('notifyPayout')}/> Notify me when a payout lands or fails</label>
   <button className="btn" style={{marginTop:16}} onClick={save} disabled={loading||saving}>{saving?'Saving…':'Save notifications'}</button>
  </Card>
  <Card title="Security">
   <div className="setgrid">
    <label>Current password<input className="inp" type="password" value={pw.currentPassword}
     onChange={e=>setPw({...pw,currentPassword:e.target.value})} autoComplete="current-password"/></label>
    <label>New password<input className="inp" type="password" value={pw.newPassword}
     onChange={e=>setPw({...pw,newPassword:e.target.value})} autoComplete="new-password"/></label>
   </div>
   <button className="btn" style={{marginTop:16}} onClick={changePw}>Change password</button>
  </Card>
  <Card title="Danger zone">
   <label>Password<input className="inp" type="password" value={closePw}
    onChange={e=>setClosePw(e.target.value)} autoComplete="current-password"/></label>
   <button className="btn danger" style={{marginTop:16}} onClick={close}>Request account closure</button>
  </Card>
 </>);
}
