'use client';
import {useState} from 'react';
import Link from 'next/link';
import {AuthShell,PasswordField} from '@/components/auth';
export default function Login(){
 const [email,setEmail]=useState('');const [password,setPassword]=useState('');
 const [msg,setMsg]=useState('');const [busy,setBusy]=useState(false);
 function signIn(e:React.FormEvent){e.preventDefault();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){setMsg('Enter a valid email address.');return;}
  if(password.length<6){setMsg('Password must be at least 6 characters.');return;}
  setBusy(true);setMsg('');
  localStorage.setItem('ip_merchant','1');
  setTimeout(()=>{location.href='/dashboard';},400);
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
     setMsg('Password reset arrives with merchant accounts — contact InstantPay support.');}}>
     Forgot password?</button>
   </div>
   <button className="btn authBtn" disabled={busy}>
    {busy?'Signing in…':'Sign in'}</button>
  </form>
 </AuthShell>);
}
