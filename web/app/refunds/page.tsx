'use client';
import {useState} from 'react';
import Link from 'next/link';
import {Logo,Icon} from '@/components/ui';
import {api} from '@/lib/api';
const REASONS=['Service not received','Duplicate payment','Wrong amount',
 'Cancelled order','Wrong number','Other'];
const STATUS:Record<string,[string,string]>={pending:['pillWarn','Pending review'],
 approved:['pillInfo','Approved'],sent:['pillOk','Refunded'],
 rejected:['pillBad','Rejected']};
const money=(n:any)=>'GH₵ '+Number(n||0).toFixed(2);
const when=(d:any)=>d?new Date(d).toLocaleString():'—';
export default function Refunds(){
 const [tab,setTab]=useState<'request'|'status'>('request');
 const [f,setF]=useState({reference:'',phone:'',amount:'',reason:REASONS[0],
  details:'',email:''});
 const [check,setCheck]=useState({id:'',phone:''});
 const [busy,setBusy]=useState(false);const [err,setErr]=useState('');
 const [done,setDone]=useState<any>(null);const [found,setFound]=useState<any>(null);
 const [copied,setCopied]=useState(false);
 const set=(k:string)=>(e:any)=>setF(v=>({...v,[k]:e.target.value}));
 async function submit(e:any){e.preventDefault();if(busy)return;
  setBusy(true);setErr('');setDone(null);
  const r=await api('/api/refunds/request',{method:'POST',body:JSON.stringify({
   reference:f.reference.trim(),phone:f.phone.trim(),amount:Number(f.amount),
   reason:f.reason,details:f.details.trim(),email:f.email.trim()})});
  setBusy(false);
  if(r.ok||r.data.alreadyRequested){setDone({...r.data.refund,
    already:!!r.data.alreadyRequested});setCheck({id:r.data.refund.id,phone:f.phone});}
  else setErr(r.data.error||'Could not submit — try again.');}
 async function status(e:any){e.preventDefault();if(busy)return;
  setBusy(true);setErr('');setFound(null);
  const r=await api('/api/refunds/status',{method:'POST',
   body:JSON.stringify({id:check.id.trim(),phone:check.phone.trim()})});
  setBusy(false);
  if(r.ok)setFound(r.data.refund);
  else setErr(r.data.error||'Could not check — try again.');}
 const timeline=(r:any)=>{
  const steps=r.status==='rejected'
   ?[['Requested',true],['Rejected',true]]
   :[['Requested',true],['Approved',['approved','sent'].includes(r.status)],
     ['Refunded',r.status==='sent']];
  return(<div className="rfTimeline">{steps.map(([label,on]:any,i:number)=>(
   <div key={label} className={'rfStep'+(on?' on':'')}>
    <span>{on?'✓':i+1}</span><small>{label}</small></div>))}</div>);};
 const result=(r:any,already?:boolean)=>{const [cls,label]=STATUS[r.status]||['pillNeutral',r.status];
  return(<div className="rfResult">
   <div className={'payIcon '+(r.status==='rejected'?'bad':'ok')}>
    {r.status==='rejected'?'✕':'✓'}</div>
   <h2>{already?'Refund already open':r.status==='pending'?'Refund requested':label}</h2>
   <span className={`statusPill ${cls}`}>{label}</span>
   {timeline(r)}
   <div className="payRows">
    <div><span>Refund ID</span><strong className="payRef">{r.id}</strong></div>
    <div><span>Payment reference</span><strong className="payRef">{r.reference}</strong></div>
    <div><span>Amount</span><strong>{money(r.amount)}</strong></div>
    <div><span>Requested</span><strong>{when(r.createdAt)}</strong></div>
    {r.paidAt&&<div><span>Refunded</span><strong>{when(r.paidAt)}</strong></div>}
   </div>
   <div className="rfActions">
    <button type="button" className="btn ghost" onClick={async()=>{
      try{await navigator.clipboard.writeText(r.id);setCopied(true);}catch{}}}>
     {copied?'Copied':'Copy refund ID'}</button>
    <button type="button" className="btn" onClick={()=>{setTab('status');setErr('');}}>
     Check status</button>
   </div>
  </div>);};
 return(<div className="rfPage">
  <header className="siteHeader"><div className="wrap headerIn">
   <Logo/>
   <nav className="navCenter"><Link href="/#products">Products</Link>
    <Link href="/docs">Developers</Link><Link href="/refunds">Refunds</Link></nav>
   <div className="headerActions"><Link className="signin" href="/login">Sign in</Link>
    <Link className="btn btnSm" href="/signup">Create account</Link></div>
  </div></header>
  <main className="wrap rfMain">
   <section className="rfHero">
    <span className="pill">REFUNDS</span>
    <h1>Request a refund.</h1>
    <div className="rfSteps">
     {[['1','Payment details'],['2','Review'],['3','Money back']].map(([n,t])=>(
      <div key={n}><span>{n}</span><b>{t}</b></div>))}
    </div>
    <div className="rfNets"><span>MTN MoMo</span><span>Telecel Cash</span>
     <span>AirtelTigo Money</span></div>
   </section>
   <section className="card rfCard">
    <div className="seg rfTabs" role="tablist" aria-label="Refunds">
     <button type="button" role="tab" aria-selected={tab==='request'}
      className={tab==='request'?'on':''}
      onClick={()=>{setTab('request');setErr('');}}>Request refund</button>
     <button type="button" role="tab" aria-selected={tab==='status'}
      className={tab==='status'?'on':''}
      onClick={()=>{setTab('status');setErr('');}}>Check status</button>
    </div>
    {err&&<div className="toast err" role="alert">{err}</div>}
    {tab==='request'?(done?result(done,done.already):(
     <form onSubmit={submit} className="rfForm">
      <label>Payment reference
       <input className="inp" required value={f.reference} onChange={set('reference')}
        placeholder="IP-XXXXXXXXXX" autoComplete="off"/></label>
      <div className="rfGrid">
       <label>Phone used to pay
        <input className="inp" required value={f.phone} onChange={set('phone')}
         inputMode="tel" placeholder="0244123456" autoComplete="tel"/></label>
       <label>Amount paid (GH₵)
        <input className="inp" required value={f.amount} onChange={set('amount')}
         type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="50.00"/></label>
      </div>
      <label>Reason
       <select className="inp" value={f.reason} onChange={set('reason')}>
        {REASONS.map(r=><option key={r}>{r}</option>)}</select></label>
      <label>Details <span className="rfOpt">Optional</span>
       <textarea className="inp rfDetails" value={f.details} onChange={set('details')}
        rows={3} maxLength={1000} placeholder="What happened?"/></label>
      <label>Contact email <span className="rfOpt">Optional</span>
       <input className="inp" value={f.email} onChange={set('email')}
        type="email" placeholder="you@example.com" autoComplete="email"/></label>
      <button className="btn rfSubmit" type="submit" disabled={busy}>
       {busy?'Submitting…':'Submit refund request'}</button>
      <p className="rfSecure"><Icon d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4" size={16}/>
       Reference + paying number verified</p>
     </form>))
    :(found?result(found):(
     <form onSubmit={status} className="rfForm">
      <label>Refund ID
       <input className="inp" required value={check.id} autoComplete="off"
        onChange={e=>setCheck(v=>({...v,id:e.target.value}))}
        placeholder="rfd_…"/></label>
      <label>Phone used to pay
       <input className="inp" required value={check.phone} inputMode="tel"
        onChange={e=>setCheck(v=>({...v,phone:e.target.value}))}
        placeholder="0244123456" autoComplete="tel"/></label>
      <button className="btn rfSubmit" type="submit" disabled={busy}>
       {busy?'Checking…':'Check status'}</button>
     </form>))}
    {tab==='status'&&found&&<button type="button" className="rfAgain"
     onClick={()=>setFound(null)}>Check another refund</button>}
   </section>
  </main>
  <footer><div className="wrap">
   <div className="footBase"><span>InstantPay</span>
    <Link href="/refunds">Refunds</Link><span>Accra, Ghana</span></div>
  </div></footer>
 </div>);
}
