'use client';
import {useState} from 'react';
import Link from 'next/link';
import {AuthShell,PasswordField} from '@/components/auth';
import {api,setToken,isApproved} from '@/lib/api';
export default function Login(){
 const [email,setEmail]=useState('');const [password,setPassword]=useState('');
 const [msg,setMsg]=useState('');const [busy,setBusy]=useState(false);const [remember,setRemember]=useState(true);
 async function signIn(e:React.FormEvent){e.preventDefault();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){setMsg('Enter a valid email address.');return;}
  setBusy(true);setMsg('');
  const r=await api('/api/auth/login',{method:'POST',body:JSON.stringify({email:email.trim().toLowerCase(),password})});
  setBusy(false);
  if(r.ok&&r.data.token){setToken('ip_merchant_token',r.data.token,remember);
   location.href=isApproved(r.data.merchant)?'/dashboard':'/pending';}
  else setMsg(r.data.error||'Sign in failed — try again.');
 }
 return(<AuthShell title="Welcome back" sub=""
  foot={<p className="muted" style={{textAlign:'center',marginTop:18}}>
   New here? <Link href="/signup" className="authLink">Create account</Link></p>}>
  {msg&&<div className="toast err">{msg}</div>}
  <form onSubmit={signIn} noValidate>
   <label>Email<input className="inp" type="email" value={email} required
    autoComplete="email" placeholder="you@business.example"
    onChange={e=>setEmail(e.target.value)}/></label>
   <PasswordField value={password} onChange={setPassword}/>
   <div className="authRow">
    <label className="checkRow" style={{padding:0}}>
     <input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/> Remember me</label>
    <Link href="/forgot-password" className="authLink">Forgot password?</Link>
   </div>
   <button type="submit" className="btn authBtn" disabled={busy}>
    {busy?'Signing in…':'Sign in'}</button>
  </form>
 </AuthShell>);
}
