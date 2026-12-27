'use client';
import Link from 'next/link';
import {Logo,Card} from '@/components/ui';
export default function Signup(){
 return(<div className="auth"><Logo/><div style={{height:22}}/>
  <Card title="Create your account">
   <form onSubmit={e=>{e.preventDefault();
     localStorage.setItem('ip_merchant','1');location.href='/dashboard';}}>
    <label>Business name<input className="inp" required/></label>
    <label>Email<input className="inp" type="email" required/></label>
    <label>Phone<input className="inp" required placeholder="0244123456"/></label>
    <label>Password<input className="inp" type="password" required/></label>
    <button className="btn" style={{width:'100%'}}>Create account</button>
   </form>
   <p className="muted">Already have an account? <Link href="/login" style={{color:'#5b21b6',fontWeight:700}}>Sign in</Link></p>
  </Card></div>);
}
