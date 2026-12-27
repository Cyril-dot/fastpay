'use client';
import {useEffect,useState} from 'react';
import {Empty} from '@/components/ui';
import {api} from '@/lib/api';
const fmt=(d:string)=>new Date(d).toLocaleString('en-GB',
 {day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
const fmtDay=(d:string)=>new Date(d).toLocaleDateString('en-GB',
 {day:'numeric',month:'short',year:'numeric'});
export default function Page(){
 const [rows,setRows]=useState<any[]|null>(null);
 const [msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
 const [busy,setBusy]=useState('');
 const [open,setOpen]=useState<Record<string,boolean>>({});
 const load=()=>api('/api/applications').then(r=>setRows(r.ok
  ?(r.data.applications||[]):[]));
 useEffect(()=>{load();},[]);
 async function decide(m:any,action:string){
  setBusy(m.id+action);setMsg(null);
  const r=await api('/api/merchants/decision',{method:'POST',
   body:JSON.stringify({id:m.id,action})});
  setBusy('');
  if(r.ok){setMsg({ok:true,text:m.businessName+(action==='approve'
   ?' approved — verified, payment links live.':' rejected.')});load();}
  else setMsg({ok:false,text:r.data.error||'Decision failed — sign in as admin again.'});}
 return(<>
  <header className="mainhead appHead"><div><h2>Applications</h2></div>
   {rows&&rows.length>0&&<span className="pill pillWarn">{rows.length} pending</span>}</header>
  {msg&&<div className={msg.ok?'toast ok':'toast err'} role="status">{msg.text}</div>}
  {rows===null?<section className="card"><p className="muted">Loading applications…</p></section>
   :rows.length?<div className="appList">{rows.map(m=>{const expanded=!!open[m.id];
    const toggle=()=>setOpen(o=>({...o,[m.id]:!o[m.id]}));
    const submitted=(m.submittedAt||m.verification?.submittedAt)
     ?fmt(m.submittedAt||m.verification.submittedAt):'—';
    return(
    <article className="appCard" key={m.id}>
     <div className="appTop appToggle" onClick={toggle} role="button" tabIndex={0}
      aria-expanded={expanded} aria-label={(expanded?'Hide':'Show')+' details for '+m.businessName}
      onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle();}}}>
      <span className="appAvatar" aria-hidden="true">{(m.businessName||'?').trim().charAt(0).toUpperCase()}</span>
      <div className="appWho"><strong>{m.businessName}</strong><span>{m.email}</span>
       <span className="appSubmitted">Submitted {submitted}</span></div>
      <span className="statusPill pillWarn">{m.verification.status.replace(/_/g,' ')}</span>
      <span className={'appChevron'+(expanded?' open':'')} aria-hidden="true">›</span>
     </div>
     {expanded&&<dl className="appMeta">
      <div><dt>Business</dt><dd>{m.businessName||'—'}</dd></div>
      <div><dt>Email</dt><dd>{m.email||'—'}</dd></div>
      <div><dt>Phone</dt><dd>{m.phone||'—'}</dd></div>
      <div><dt>Ghana Card</dt><dd>{m.ghanaCardMasked||m.verification?.ghanaCardMasked||'Awaiting documents'}</dd></div>
      <div><dt>Business registration</dt><dd>{m.registration||m.verification?.registration||'—'}</dd></div>
      <div><dt>Payout network</dt><dd>{m.payoutNetwork||m.network||'Not set'}</dd></div>
      <div><dt>Payout MoMo number</dt><dd>{m.payoutPhone||'Not set'}</dd></div>
      <div><dt>Payout name</dt><dd>{m.payoutName||'Not set'}</dd></div>
      <div><dt>Submitted</dt><dd>{submitted}</dd></div>
      <div><dt>Decision due</dt><dd>{(m.reviewDueAt||m.application?.review_due_at)?fmtDay(m.reviewDueAt||m.application.review_due_at):'—'}</dd></div>
      <div><dt>Status</dt><dd>{(m.verificationStatus||m.verification?.status||m.status||'—').replace(/_/g,' ')}</dd></div>
     </dl>}
     <button type="button" className="appDetailsBtn" aria-expanded={expanded} onClick={toggle}>
      {expanded?'Hide details':'Details'}</button>
     <div className="appActions">
      <button className="btn appBtn" disabled={!!busy||m.verification.status!=='pending_review'}
       title={m.verification.status!=='pending_review'?'Merchant must submit documents first':''}
       onClick={()=>decide(m,'approve')}>{busy===m.id+'approve'?'Approving…':'Approve'}</button>
      <button className="btn danger appBtn" disabled={!!busy}
       onClick={()=>decide(m,'reject')}>{busy===m.id+'reject'?'Rejecting…':'Reject'}</button>
     </div>
    </article>);})}</div>
   :<section className="card"><Empty text="No applications awaiting review"/></section>}</>);
}
