'use client';
import {useState} from 'react';
import Link from 'next/link';
import {AuthShell,PasswordField} from '@/components/auth';
import {api} from '@/lib/api';
export default function Login(){
 const [email,setEmail]=useState('');const [password,setPassword]=useState('');
 const [msg,setMsg]=useState('');const [busy,setBusy]=useState(false);
 async function signIn(e:React.FormEvent){e.preventDefault();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){setMsg('Enter a valid email address.');return;}
  setBusy(true);setMsg('');
  const r=await api('/api/auth/login',{method:'POST',body:JSON.stringify({email,password})});
  setBusy(false);
  if(r.ok&&r.data.token){sessionStorage.setItem('ip_merchant_token',r.data.token);
   location.href='/dashboard';}
  else setMsg(r.data.error||'Sign in failed — try again.');
 }
 return(<AuthShell title="Welcome back" sub="Sign in to your InstantPay dashboard."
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
     <input type="checkbox" defaultChecked/> Remember me</label>
    <button type="button" className="authLink" onClick={e=>{e.preventDefault();
     setMsg('Contact InstantPay support to reset your password.');}}>
     Forgot password?</button>
   </div>
   <button className="btn authBtn" disabled={busy}>
    {busy?'Signing in…':'Sign in'}</button>
  </form>
 </AuthShell>);
}
