'use client';
import {useState} from 'react';
import Link from 'next/link';
import {AuthShell} from '@/components/auth';
import {api} from '@/lib/api';
export default function Forgot(){
 const [email,setEmail]=useState('');const [msg,setMsg]=useState('');
 const [err,setErr]=useState(false);const [busy,setBusy]=useState(false);
 async function submit(e:React.FormEvent){e.preventDefault();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){setErr(true);setMsg('Enter a valid email address.');return;}
  setBusy(true);setMsg('');
  const r=await api('/api/auth/forgot',{method:'POST',body:JSON.stringify({email:email.trim().toLowerCase()})});
  setBusy(false);setErr(!r.ok);
  setMsg(r.ok?'If an account exists for that email, reset instructions have been sent. The link expires in 1 hour.'
   :(r.data.error||'Could not request a reset — try again.'));}
 return(<AuthShell title="Forgot password" sub="Enter your merchant account email and we will send reset instructions."
  foot={<p className="muted" style={{textAlign:'center',marginTop:18}}>
   Remembered it? <Link href="/login" className="authLink">Sign in</Link></p>}>
  {msg&&<div className={err?'toast err':'toast ok'}>{msg}</div>}
  <form onSubmit={submit} noValidate>
   <label>Email<input className="inp" type="email" value={email} required
    autoComplete="email" placeholder="you@business.example"
    onChange={e=>setEmail(e.target.value)}/></label>
   <button className="btn authBtn" disabled={busy}>
    {busy?'Sending…':'Send reset instructions'}</button>
  </form>
  <p className="muted" style={{marginTop:16}}>Admin console password is separate — it is set on the backend (ADMIN_PASSWORD).</p>
 </AuthShell>);}
