'use client';
import {useState} from 'react';
import Link from 'next/link';
import {AuthShell,PasswordField} from '@/components/auth';
import {api} from '@/lib/api';
export default function AdminLogin(){
 const [email,setEmail]=useState('');const [password,setPassword]=useState('');
 const [msg,setMsg]=useState('');const [busy,setBusy]=useState(false);
 async function signIn(e:React.FormEvent){e.preventDefault();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){setMsg('Enter a valid email address.');return;}
  if(!password){setMsg('Enter your password.');return;}
  setBusy(true);setMsg('');
  const r=await api('/api/admin/login',{method:'POST',
   body:JSON.stringify({email,password})});
  setBusy(false);
  if(r.ok&&r.data.token){sessionStorage.setItem('fp_admin_token',r.data.token);
   location.href='/admin';}
  else setMsg(r.data.error||'Email or password is incorrect');
 }
 return(<AuthShell admin title="Admin sign in"
  sub="Separate from merchant accounts. Platform staff only."
  foot={<p className="muted" style={{textAlign:'center',marginTop:18}}>
   Merchant? <Link href="/login" className="authLink">Merchant sign in</Link></p>}>
  {msg&&<div className="toast err">{msg}</div>}
  <form onSubmit={signIn} noValidate>
   <label>Admin email<input className="inp" type="email" value={email} required
    autoComplete="email" placeholder="admin@yourcompany.example"
    onChange={e=>setEmail(e.target.value)}/></label>
   <PasswordField value={password} onChange={setPassword}/>
   <div className="authRow"><span/>
    <button type="button" className="authLink" onClick={e=>{e.preventDefault();
     setMsg('Admin password is set on the backend — change ADMIN_PASSWORD on Render.');}}>
     Forgot password?</button>
   </div>
   <button className="btn authBtn" disabled={busy}>
    {busy?'Signing in…':'Sign in to admin console'}</button>
  </form>
 </AuthShell>);
}
