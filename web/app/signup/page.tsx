'use client';
import {useState} from 'react';
import Link from 'next/link';
import {AuthShell,PasswordField} from '@/components/auth';
import {api,setToken} from '@/lib/api';
export default function Signup(){
 const [f,setF]=useState({businessName:'',email:'',phone:'',ghanaCard:'',registration:'',password:''});
 const [msg,setMsg]=useState('');const [busy,setBusy]=useState(false);
 const set=(k:string)=>(e:any)=>setF({...f,[k]:e.target.value});
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setMsg('');
  const r=await api('/api/auth/signup',{method:'POST',body:JSON.stringify(f)});
  setBusy(false);
  if(r.ok&&r.data.token){setToken('ip_merchant_token',r.data.token,true);
   location.href='/pending';}
  else setMsg(r.data.error||'Could not create account — try again.');}
 return(<AuthShell title="Create your account" sub=""
  foot={<p className="muted" style={{textAlign:'center',marginTop:18}}>
   Already have an account? <Link href="/login" className="authLink">Sign in</Link></p>}>
  {msg&&<div className="toast err">{msg}</div>}
  <form onSubmit={submit}>
   <label>Business name<input className="inp" required value={f.businessName} onChange={set('businessName')} autoComplete="organization"/></label>
   <label>Email<input className="inp" type="email" required value={f.email} onChange={set('email')} autoComplete="email" placeholder="you@business.example"/></label>
   <label>Phone<input className="inp" required value={f.phone} onChange={set('phone')} autoComplete="tel" placeholder="0244123456"/></label>
   <label>Ghana Card number<input className="inp" required value={f.ghanaCard} onChange={set('ghanaCard')} placeholder="GHA-XXXXXXXXX-X" autoComplete="off"/></label>
   <label>Business registration<input className="inp" value={f.registration} onChange={set('registration')} placeholder="Optional"/></label>
   <PasswordField value={f.password} onChange={v=>setF({...f,password:v})} label="Password (8+ characters)"/>
   <button type="submit" className="btn authBtn" disabled={busy}>{busy?'Creating account…':'Create account'}</button>
  </form>
 </AuthShell>);
}
