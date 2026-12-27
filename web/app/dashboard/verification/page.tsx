'use client';
import {useEffect,useState} from 'react';
import {Card} from '@/components/ui';
import {api} from '@/lib/api';
export default function Page(){
 const [msg,setMsg]=useState('');const [status,setStatus]=useState('application_pending');
 const [f,setF]=useState({businessName:'',ghanaCard:'',registration:''});
 useEffect(()=>{api('/api/verification').then(r=>{
  if(r.ok)setStatus(r.data.verification?.status||'application_pending');});},[]);
 async function submit(){const r=await api('/api/verification',{method:'POST',body:JSON.stringify(f)});
  if(r.ok){setStatus(r.data.verification.status);
   setMsg('Submitted — InstantPay admin will review your documents.');}
  else setMsg(r.data.error||'Could not submit');}
 return(<>
  {msg&&<div className="toast">{msg}</div>}
  <Card title="Verification (KYC)">
   <p className="muted">Live collections unlock after business verification.
    InstantPay admin reviews your Ghana Card and business details, then activates
    your live keys. Your full Ghana Card number is never stored — only a masked
    copy and a hash.</p>
   <div className="setgrid">
    <label>Business name<input className="inp" value={f.businessName}
     onChange={e=>setF({...f,businessName:e.target.value})} placeholder="Registered business name"/></label>
    <label>Ghana Card number<input className="inp" value={f.ghanaCard}
     onChange={e=>setF({...f,ghanaCard:e.target.value})} placeholder="GHA-XXXXXXXXX-X"/></label>
    <label>Business registration<input className="inp" value={f.registration}
     onChange={e=>setF({...f,registration:e.target.value})} placeholder="Registration number (if registered)"/></label>
   </div>
   <button className="btn" style={{marginTop:16}} onClick={submit}>Submit for verification</button>
   <p className="muted" style={{marginTop:12}}>Status: <strong>{status.replace(/_/g,' ')}</strong>.
    {status==='verified'?' Live payment links and live keys are unlocked.'
     :status==='pending_review'?' Admin review in progress — test mode works meanwhile.'
     :status==='rejected'?' Submit updated documents to apply again.'
     :' Your application was created at signup. Submit documents above — live payment links unlock after admin approval, test mode works now.'}</p>
  </Card>
 </>);}
