'use client';
import {useState} from 'react';
import {Card} from '@/components/ui';
export default function Page(){
 const [msg,setMsg]=useState('');
 return(<>
  {msg&&<div className="toast">{msg}</div>}
  <Card title="Verification (KYC)">
   <p className="muted">Live collections unlock after business verification.
    InstantPay admin reviews your Ghana Card and business details, then activates
    your live keys.</p>
   <div className="setgrid">
    <label>Business name<input className="inp" placeholder="Registered business name"/></label>
    <label>Ghana Card number<input className="inp" placeholder="GHA-XXXXXXXXX-X"/></label>
    <label>Business registration<input className="inp" placeholder="Registration number (if registered)"/></label>
   </div>
   <button className="btn" style={{marginTop:16}}
    onClick={()=>setMsg('Verification submission opens with merchant accounts — InstantPay admin will confirm your documents.')}>
    Submit for verification</button>
   <p className="muted" style={{marginTop:12}}>Status: <strong>Not submitted</strong>.
    Test mode works without verification.</p>
  </Card>
 </>);
}
