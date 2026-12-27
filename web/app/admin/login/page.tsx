'use client';
import {useState} from 'react';
import {Logo,Card} from '@/components/ui';
import {api} from '@/lib/api';
export default function AdminLogin(){
 const [email,setEmail]=useState('admin@instantpay.gh');
 const [password,setPassword]=useState('');const [msg,setMsg]=useState('');
 async function signIn(e:React.FormEvent){e.preventDefault();
  const r=await api('/api/admin/login',{method:'POST',
   body:JSON.stringify({email,password})});
  if(r.ok&&r.data.token){sessionStorage.setItem('fp_admin_token',r.data.token);
   location.href='/admin';}
  else setMsg(r.data.error||'Email or password is incorrect');
 }
 return(<div className="auth"><Logo/><div style={{height:22}}/>
  <Card title="Admin console">
   <p className="muted">Separate from merchant accounts. Platform staff only.</p>
   {msg&&<div className="toast">{msg}</div>}
   <form onSubmit={signIn}>
    <label>Email<input className="inp" type="email" value={email}
     onChange={e=>setEmail(e.target.value)} required/></label>
    <label>Password<input className="inp" type="password" value={password}
     onChange={e=>setPassword(e.target.value)} required/></label>
    <button className="btn" style={{width:'100%'}}>Sign in</button>
   </form></Card></div>);
}
