'use client';
import {useState} from 'react';
import Link from 'next/link';
import {Logo,Card} from '@/components/ui';
export default function Login(){
 const [msg,setMsg]=useState('');
 return(<div className="auth"><Logo/><div style={{height:22}}/>
  <Card title="Welcome back">
   {msg&&<div className="toast">{msg}</div>}
   <form onSubmit={e=>{e.preventDefault();
     localStorage.setItem('ip_merchant','1');location.href='/dashboard';}}>
    <label>Email<input className="inp" type="email" required/></label>
    <label>Password<input className="inp" type="password" required/></label>
    <button className="btn" style={{width:'100%'}}>Sign in</button>
   </form>
   <p className="muted">New here? <Link href="/signup" style={{color:'#5b21b6',fontWeight:700}}>Create account</Link></p>
  </Card></div>);
}
