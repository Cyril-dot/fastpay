'use client';
import {useState,Suspense} from 'react';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {AuthShell,PasswordField} from '@/components/auth';
import {api} from '@/lib/api';
function ResetForm(){
 const token=useSearchParams().get('token')||'';
 const [password,setPassword]=useState('');const [confirm,setConfirm]=useState('');
 const [msg,setMsg]=useState('');const [err,setErr]=useState(false);
 const [busy,setBusy]=useState(false);const [done,setDone]=useState(false);
 async function submit(e:React.FormEvent){e.preventDefault();
  if(password.length<8){setErr(true);setMsg('Password must be at least 8 characters.');return;}
  if(password!==confirm){setErr(true);setMsg('Passwords do not match.');return;}
  setBusy(true);setMsg('');
  const r=await api('/api/auth/reset',{method:'POST',body:JSON.stringify({token,password})});
  setBusy(false);setErr(!r.ok);setDone(r.ok);
  setMsg(r.ok?'Password reset. Sign in with your new password.'
   :(r.data.error||'Could not reset password — request a new link.'));}
 return(<AuthShell title="Reset password" sub="Choose a new password for your merchant account."
  foot={<p className="muted" style={{textAlign:'center',marginTop:18}}>
   <Link href="/login" className="authLink">Back to sign in</Link></p>}>
  {msg&&<div className={err?'toast err':'toast ok'}>{msg}</div>}
  {!token&&<div className="toast err">This reset link is missing its token. <Link href="/forgot-password" className="authLink">Request a new link</Link></div>}
  {!done&&<form onSubmit={submit} noValidate>
   <PasswordField value={password} onChange={setPassword} label="New password (8+ characters)"/>
   <PasswordField value={confirm} onChange={setConfirm} label="Confirm new password"/>
   <button className="btn authBtn" disabled={busy||!token}>
    {busy?'Resetting…':'Reset password'}</button>
  </form>}
  {done&&<Link href="/login" className="btn authBtn" style={{display:'block',textAlign:'center'}}>Sign in</Link>}
 </AuthShell>);}
export default function Reset(){
 return(<Suspense fallback={<p className="muted" style={{padding:40}}>Loading…</p>}>
  <ResetForm/></Suspense>);}
