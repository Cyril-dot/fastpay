'use client';
import {useState} from 'react';
import Link from 'next/link';
import {Logo} from '@/components/ui';

export function AuthShell({admin,title,sub,children,foot}:{
 admin?:boolean;title:string;sub:string;children:React.ReactNode;foot?:React.ReactNode}){
 return(<div className="authSplit">
  <aside className="authBrand">
   <Logo/>
   <div>
    {admin&&<span className="adminBadge">ADMIN CONSOLE</span>}
    <h2>{admin?'Run the platform.':'Accept payments. Settle same day.'}</h2>
    <p>{admin
      ?'Commissions, provider keys, merchants and payouts — platform staff only.'
      :'One integration for MTN, Telecel and AirtelTigo Mobile Money, with direct prompt, signed webhooks and net settlement.'}</p>
    <ul className="authPoints">
     <li>Direct MoMo push — no redirect</li>
     <li>Commission deducted immediately, net credited</li>
     <li>ip_live_ and ip_test_ API keys</li>
    </ul>
   </div>
   <p className="authFoot">InstantPay · Mobile Money for Ghana</p>
  </aside>
  <main className="authMain">
   <div className="authCard">
    <div className="authMobileLogo"><Logo/>
     {admin&&<span className="adminBadge">ADMIN</span>}</div>
    <h1>{title}</h1><p className="muted">{sub}</p>
    {children}
    {foot}
   </div>
  </main>
 </div>);
}

export function PasswordField({value,onChange,label='Password'}:{
 value:string;onChange:(v:string)=>void;label?:string}){
 const [show,setShow]=useState(false);
 return(<label>{label}
  <span className="pwWrap">
   <input className="inp" type={show?'text':'password'} value={value} required
    autoComplete="current-password" onChange={e=>onChange(e.target.value)}/>
   <button type="button" className="pwToggle" onClick={()=>setShow(!show)}
    aria-label={show?'Hide password':'Show password'}>{show?'Hide':'Show'}</button>
  </span></label>);
}
