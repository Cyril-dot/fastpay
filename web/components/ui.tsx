'use client';
import {mtnLogo,telecelLogo,airteltigoLogo} from './logos';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useEffect,useState} from 'react';
import {api,clearToken,isApproved} from '@/lib/api';
export const Logo=()=>(<Link href="/" className="brand"><img src="/logo.svg" alt=""/><span>Instant<em>Pay</em></span></Link>);
export const Card=({title,children}:{title?:string;children?:React.ReactNode})=>(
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
 '/dashboard/payment-links':'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
 '/dashboard/balances':'M3 21h18M5 21v-8M10 21v-8M15 21v-8M20 21v-8M2 10l10-6 10 6z',
 '/dashboard/invoices':'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 13h6M9 17h6',
 '/dashboard/customers':'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
 '/dashboard/verification':'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4',
 '/dashboard/team':'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
 '/admin/applications':'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 15l2 2 4-4',
 '/admin/refunds':'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
 '/admin/stuck':'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
 '/admin/sweep-log':'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
 '/admin/withdraw':'M21 12V7H5a2 2 0 0 1 0-4h14v4M3 5v14a2 2 0 0 0 2 2h16v-5M18 12a2 2 0 0 0 0 4h4v-4z',
};
const SECTIONS:Record<string,[string,string[]][]>={
 merchant:[['Main',['/dashboard','/dashboard/transactions','/dashboard/payment-links','/dashboard/balances','/dashboard/payouts','/dashboard/developers','/dashboard/settings']],
  ['More',['/dashboard/invoices','/dashboard/customers','/dashboard/verification','/dashboard/team']]],
 admin:[['Console',['/admin','/admin/applications','/admin/merchants','/admin/payouts','/admin/refunds','/admin/stuck','/admin/sweep-log','/admin/withdraw','/admin/settings']]]};
const OUT='M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9';
const CHEV='m15 18-6-6 6-6';
const BELL='M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0';
const SEARCH='M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3';
const MORE='M4 7h16M4 12h16M4 17h16';

export function Shell({title,sub,links,children,admin}:{title:string;sub?:string;
 links:[string,string][];children?:React.ReactNode;admin?:boolean}){
 const pathname=usePathname()||'';
 const [moreOpen,setMoreOpen]=useState(false);
 const [searchOpen,setSearchOpen]=useState(false);
 const [query,setQuery]=useState('');const [results,setResults]=useState<any[]>([]);
 const [notes,setNotes]=useState<any[]>([]);const [notesOpen,setNotesOpen]=useState(false);
 const [unread,setUnread]=useState(0);const [counts,setCounts]=useState<any>(null);
 const [collapsed,setCollapsed]=useState(false);
 const [me,setMe]=useState<any>(null);
 useEffect(()=>{setCollapsed(localStorage.getItem('ip_side')==='1');
  if(!admin)api('/api/auth/me').then(r=>r.ok&&setMe(r.data.merchant||r.data));},[admin]);
 const toggleSide=()=>setCollapsed(v=>{localStorage.setItem('ip_side',v?'0':'1');return !v;});
 useEffect(()=>{const load=()=>api('/api/notifications').then(r=>{
   if(r.ok){setNotes(r.data.notifications||[]);setUnread(r.data.unread||0);
    setCounts(r.data.counts||null);}});
  load();const t=setInterval(load,30000);return ()=>clearInterval(t);},[]);
 const badge=admin?(counts?.total??unread):unread;
 const navBadge=(href:string)=>!admin||!counts?0:
  href==='/admin/payouts'?counts.withdrawals
  :href==='/admin/applications'?counts.applications
  :href==='/admin/refunds'?counts.refunds:0;
 useEffect(()=>{if(query.trim().length<2){setResults([]);return;}
  const t=setTimeout(()=>{api('/api/search?q='+encodeURIComponent(query.trim()))
   .then(r=>r.ok&&setResults(r.data.results||[]));},250);
  return ()=>clearTimeout(t);},[query]);
 function openNotes(){setNotesOpen(v=>!v);}
 async function markRead(n:any){if(n.read)return;
  setNotes(ns=>ns.map(x=>x.id===n.id?{...x,read:true}:x));
  setUnread(u=>Math.max(0,u-1));
  await api('/api/notifications',{method:'POST',body:JSON.stringify({id:n.id})});}
 const kindLabel=(k:string)=>({withdrawal:'Withdrawal',application:'Application',
  refund:'Refund'} as any)[k]||'Update';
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
   {admin&&counts&&counts.total>0&&<div className="noteSummary">
     {counts.withdrawals>0&&<Link href="/admin/payouts" onClick={()=>setNotesOpen(false)}>
       {counts.withdrawals} withdrawal{counts.withdrawals===1?'':'s'} pending</Link>}
     {counts.applications>0&&<Link href="/admin/applications" onClick={()=>setNotesOpen(false)}>
       {counts.applications} application{counts.applications===1?'':'s'} pending</Link>}
     {counts.refunds>0&&<Link href="/admin/refunds" onClick={()=>setNotesOpen(false)}>
       {counts.refunds} refund{counts.refunds===1?'':'s'} pending</Link>}
    </div>}
   {notes.length?notes.slice(0,12).map(n=>{const inner=(<>
     <span className="noteTop"><span className={'noteKind noteKind-'+(n.kind||'update')}>
       {kindLabel(n.kind)}</span>{!n.read&&<span className="noteUnread"/>}</span>
     <b>{n.title}</b><p className="muted">{n.body}</p>
     <small className="muted">{new Date(n.at).toLocaleString()}</small></>);
    return n.href
     ?<Link key={n.id} href={n.href} className={'noteRow noteLink'+(n.read?'':' noteNew')}
       onClick={()=>{markRead(n);setNotesOpen(false);}}>{inner}</Link>
     :<div key={n.id} className={'noteRow'+(n.read?'':' noteNew')}
       onClick={()=>markRead(n)}>{inner}</div>;})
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
 const signOut=()=>{clearToken('fp_admin_token');clearToken('ip_merchant_token');};
 const approved=isApproved(me);
 const modeLabel=admin?'Admin':!me?'':approved?'Live mode'
  :me.status==='rejected'||me.verification?.status==='rejected'?'Rejected':'Pending';
 const modeShort=admin?'Admin':!me?'':approved?'Live'
  :me.status==='rejected'||me.verification?.status==='rejected'?'Rejected':'Pending';
 const modeCls='modePill'+(admin?' modeAdmin':approved?' modeLive':'');
 const initials=((admin?'InstantPay Admin':(me?.businessName||'InstantPay Merchant'))
  .split(/\s+/).slice(0,2).map((w:string)=>w[0]).join('')||'IP').toUpperCase();
 return(<div className={'shell'+(collapsed?' shellCollapsed':'')}>
  <aside className="side">
   <div className="sideTop"><Logo/>
    <button type="button" className="collapseBtn" onClick={toggleSide}
     aria-label={collapsed?'Expand sidebar':'Collapse sidebar'} aria-expanded={!collapsed}>
     <Icon d={CHEV} size={17}/></button></div>
   <nav className="sideNav" aria-label={admin?'Admin':'Merchant'}>
    {SECTIONS[admin?'admin':'merchant'].map(([sec,hrefs])=>(
     <div key={sec} className="sideSec"><p className="sideSecLabel">{sec}</p>
      {hrefs.map(h=>links.find(([x])=>x===h)).filter(Boolean).map((l:any)=>(
       <Link key={l[0]} href={l[0]} title={l[1]} aria-current={isActive(l[0])?'page':undefined}
        className={'sideLink'+(isActive(l[0])?' sideOn':'')}>
        <Icon d={ICONS[l[0]]||MORE} size={19}/><span>{l[1]}</span>
        {navBadge(l[0])>0&&<span className="navBadge">{navBadge(l[0])>9?'9+':navBadge(l[0])}</span>}</Link>))}
     </div>))}
   </nav>
   <div className="sideUser">
    <span className="avatar sideAvatar">{initials}</span>
    <span className="sideUserText"><b>{admin?'Admin':(me?.businessName||'Merchant account')}</b>
     <small>{admin?'':(me?.email||'')}</small></span>
    <Link href={signoutHref} className="signoutBtn" onClick={signOut}
     title="Sign out" aria-label="Sign out"><Icon d={OUT} size={18}/></Link>
   </div>
  </aside>

  <header className="mobileTop">
   <Logo/>
   <div className="mobileTopActions">
    {modeShort&&<span className={modeCls}>{modeShort}</span>}
    <button type="button" className="iconBtn" aria-label="Search"
     onClick={()=>setSearchOpen(v=>!v)}><Icon d={SEARCH} size={20}/></button>
    <button type="button" className="iconBtn" aria-label="Notifications" onClick={openNotes}>
     <Icon d={BELL} size={20}/>{badge>0&&<span className="noteDot">{badge>9?'9+':badge}</span>}</button>
    <Link href={admin?'/admin/settings':'/dashboard/settings'} className="avatar"
     aria-label="Profile">IP</Link>
   </div>
  </header>
  {searchOpen&&<div className="mobileSearch">{searchBox('')}</div>}
  {notesPanel}

  <main className="main">
   <div className="topTools">
    {searchBox('searchInp')}
    {!admin&&modeLabel&&<span className={modeCls}>{modeLabel}</span>}
    <button type="button" className="iconBtn bellBtn" aria-label="Notifications" onClick={openNotes}>
     <Icon d={BELL} size={20}/>{badge>0&&<span className="noteDot">{badge>9?'9+':badge}</span>}</button>
    <Link href={admin?'/admin/settings':'/dashboard/settings'} className="avatar" aria-label="Profile">IP</Link>
   </div>
   {children}</main>

  {moreOpen&&<div className="moreBackdrop" onClick={()=>setMoreOpen(false)}>
   <div className="moreSheet" onClick={e=>e.stopPropagation()}>
    <div className="moreGrip"/>
    {rest.map(([href,label])=>(
     <Link key={href} href={href} className={'moreLink'+(isActive(href)?' moreOn':'')}
      onClick={()=>setMoreOpen(false)}><Icon d={ICONS[href]||MORE} size={19}/><span>{label}</span></Link>))}
    <Link href={signoutHref} className="moreLink moreSignout" onClick={signOut}><Icon d={OUT} size={19}/><span>Sign out</span></Link>
   </div></div>}
  <nav className="bottomNav" aria-label="Primary">
   {bottom.map(([href,label])=>(
    <Link key={href} href={href} className={isActive(href)?'bottomOn':''}
     onClick={()=>setMoreOpen(false)}>
     <span className="bottomIcon"><Icon d={ICONS[href]||MORE} size={21}/>
     {navBadge(href)>0&&<span className="noteDot">{navBadge(href)>9?'9+':navBadge(href)}</span>}</span>
     <span>{label}</span></Link>))}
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
