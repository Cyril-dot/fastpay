'use client';
import {mtnLogo,telecelLogo,airteltigoLogo} from './logos';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useEffect,useState} from 'react';
import {api} from '@/lib/api';
export const Logo=()=>(<Link href="/" className="brand"><img src="/logo.svg" alt=""/><span>Instant<em>Pay</em></span></Link>);
export const Card=({title,children}:{title?:string;children:React.ReactNode})=>(
 <section className="card">{title&&<h3>{title}</h3>}{children}</section>);
export const Empty=({text}:{text:string})=>(<div className="empty">{text}</div>);
export const Icon=({d,size=22}:{d:string;size?:number})=>(<svg width={size} height={size} viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d}/></svg>);

const ICONS:Record<string,string>={
 '/dashboard':'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
 '/admin':'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
 '/dashboard/transactions':'M7 4v13M4 14l3 3 3-3M17 20V7M14 10l3-3 3 3',
 '/dashboard/payouts':'M22 2 11 13M22 2l-7 20-4-9-9-4z',
 '/admin/payouts':'M22 2 11 13M22 2l-7 20-4-9-9-4z',
 '/dashboard/developers':'m8 8-4 4 4 4M16 8l4 4-4 4',
 '/admin/merchants':'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
 '/admin/settings':'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4',
 '/dashboard/settings':'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4',
};
const BELL='M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0';
const SEARCH='M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3';
const MORE='M4 7h16M4 12h16M4 17h16';

export function Shell({title,sub,links,children,admin}:{title:string;sub?:string;
 links:[string,string][];children:React.ReactNode;admin?:boolean}){
 const pathname=usePathname()||'';
 const [moreOpen,setMoreOpen]=useState(false);
 const [searchOpen,setSearchOpen]=useState(false);
 const [query,setQuery]=useState('');const [results,setResults]=useState<any[]>([]);
 const [notes,setNotes]=useState<any[]>([]);const [notesOpen,setNotesOpen]=useState(false);
 const [unread,setUnread]=useState(0);
 useEffect(()=>{api('/api/notifications').then(r=>{
   if(r.ok){setNotes(r.data.notifications||[]);setUnread(r.data.unread||0);}});},[]);
 useEffect(()=>{if(query.trim().length<2){setResults([]);return;}
  const t=setTimeout(()=>{api('/api/search?q='+encodeURIComponent(query.trim()))
   .then(r=>r.ok&&setResults(r.data.results||[]));},250);
  return ()=>clearTimeout(t);},[query]);
 async function openNotes(){setNotesOpen(v=>!v);
  if(!notesOpen){await api('/api/notifications',{method:'POST',body:'{}'});
   setUnread(0);setNotes(ns=>ns.map(n=>({...n,read:true})));}}
 const searchBox=(cls:string)=>(<div className="searchWrap">
   <span className="searchIcon"><Icon d={SEARCH} size={17}/></span>
   <input className={'inp searchField '+cls} placeholder="Search payments, customers, references"
    aria-label="Search" value={query} onChange={e=>setQuery(e.target.value)}/>
   {query.trim().length>=2&&<div className="searchResults" role="listbox">
    {results.length?results.map((r,i)=>(<Link key={i} href={r.href}
      onClick={()=>{setQuery('');setResults([]);setSearchOpen(false);}}>
     <span className="searchType">{r.type}</span><span>{r.label}</span></Link>))
     :<div className="searchEmpty">No matches for “{query.trim()}”</div>}
   </div>}</div>);
 const notesPanel=notesOpen&&(<div className="notesPanel" role="dialog" aria-label="Notifications">
   <div className="notesHead"><h4>Notifications</h4>
   <button type="button" className="iconBtn" aria-label="Close notifications"
    onClick={()=>setNotesOpen(false)}>✕</button></div>
   {notes.length?notes.slice(0,12).map(n=>(<div key={n.id} className="noteRow">
     <b>{n.title}</b><p className="muted">{n.body}</p>
     <small className="muted">{new Date(n.at).toLocaleString()}</small></div>))
    :<p className="muted">No notifications yet.</p>}
  </div>);
 const isActive=(href:string)=>pathname===href||
  (href!=='/dashboard'&&href!=='/admin'&&pathname.startsWith(href+'/'));
 const bottomHrefs=admin
  ?['/admin','/admin/merchants','/admin/payouts','/admin/settings']
  :['/dashboard','/dashboard/transactions','/dashboard/payouts','/dashboard/developers'];
 const bottom=bottomHrefs.map(h=>links.find(([href])=>href===h)).filter(Boolean) as [string,string][];
 const rest=links.filter(([href])=>!bottomHrefs.includes(href));
 const signoutHref=admin?'/admin/login':'/login';
 const signOut=()=>{sessionStorage.removeItem('fp_admin_token');sessionStorage.removeItem('ip_merchant_token');};
 return(<div className="shell">
  <aside className="side"><div className="sideTop"><Logo/></div>
   {admin&&<div className="badge">ADMIN CONSOLE</div>}
   <nav>{links.map(([href,label])=>(
    <Link key={href} href={href} className={isActive(href)?'sideOn':''}>{label}</Link>))}</nav>
   <Link href={signoutHref} className="signout" onClick={signOut}>Sign out</Link>
  </aside>

  <header className="mobileTop">
   <Logo/>
   <div className="mobileTopActions">
    <span className={admin?'modePill modeAdmin':'modePill'}>{admin?'Admin':'Test'}</span>
    <button type="button" className="iconBtn" aria-label="Search"
     onClick={()=>setSearchOpen(v=>!v)}><Icon d={SEARCH} size={20}/></button>
    <button type="button" className="iconBtn" aria-label="Notifications" onClick={openNotes}>
     <Icon d={BELL} size={20}/>{unread>0&&<span className="noteDot">{unread>9?'9+':unread}</span>}</button>
    <Link href={admin?'/admin/settings':'/dashboard/settings'} className="avatar"
     aria-label="Profile">IP</Link>
   </div>
  </header>
  {searchOpen&&<div className="mobileSearch">{searchBox('')}</div>}
  {notesPanel}

  <main className="main">
   <div className="topTools">
    {searchBox('searchInp')}
    <span className={admin?'modePill modeAdmin':'modePill'}>{admin?'Admin console':'Test mode'}</span>
    <button type="button" className="iconBtn bellBtn" aria-label="Notifications" onClick={openNotes}>
     <Icon d={BELL} size={20}/>{unread>0&&<span className="noteDot">{unread>9?'9+':unread}</span>}</button>
    <Link href={admin?'/admin/settings':'/dashboard/settings'} className="avatar" aria-label="Profile">IP</Link>
   </div>
   <header className="mainhead"><div><h1>{title}</h1>
   {sub&&<p>{sub}</p>}</div></header>{children}</main>

  {moreOpen&&<div className="moreBackdrop" onClick={()=>setMoreOpen(false)}>
   <div className="moreSheet" onClick={e=>e.stopPropagation()}>
    <div className="moreGrip"/>
    {rest.map(([href,label])=>(
     <Link key={href} href={href} className={isActive(href)?'moreOn':''}
      onClick={()=>setMoreOpen(false)}>{label}</Link>))}
    <Link href={signoutHref} className="moreSignout" onClick={signOut}>Sign out</Link>
   </div></div>}
  <nav className="bottomNav" aria-label="Primary">
   {bottom.map(([href,label])=>(
    <Link key={href} href={href} className={isActive(href)?'bottomOn':''}
     onClick={()=>setMoreOpen(false)}>
     <Icon d={ICONS[href]||MORE} size={21}/><span>{label}</span></Link>))}
   <button type="button" className={moreOpen?'bottomOn':''}
    onClick={()=>setMoreOpen(v=>!v)} aria-expanded={moreOpen}>
    <Icon d={MORE} size={21}/><span>More</span></button>
  </nav>
 </div>);
}
export const dashLinks:[string,string][]=[['/dashboard','Overview'],
 ['/dashboard/transactions','Payments'],['/dashboard/payment-links','Payment Links'],
 ['/dashboard/balances','Settlements'],['/dashboard/payouts','Payouts'],
 ['/dashboard/developers','Developers'],['/dashboard/settings','Account'],
 ['/dashboard/invoices','Invoices'],['/dashboard/customers','Customers'],
 ['/dashboard/verification','Verification'],['/dashboard/team','Team']];
export const adminLinks:[string,string][]=[['/admin','Overview'],
 ['/admin/applications','Applications'],['/admin/merchants','Merchants'],
 ['/admin/payouts','Payouts'],['/admin/refunds','Refunds'],
 ['/admin/stuck','Stuck payments'],['/admin/sweep-log','Sweep log'],
 ['/admin/withdraw','Withdraw'],['/admin/settings','Settings']];
export const NetworkBadge=({net}:{net:string})=>{
 const map:Record<string,[string,string]>={MTN:[mtnLogo,'MTN MoMo'],Telecel:[telecelLogo,'Telecel Cash'],
  AirtelTigo:[airteltigoLogo,'AirtelTigo Money']};
 const [src,label]=map[net]||[mtnLogo,net];
 return <span className="badgeNetLogo"><img src={src} alt={label}/></span>;
};
