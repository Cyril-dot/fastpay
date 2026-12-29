'use client';
import {useEffect,useState} from 'react';
import {Card,Empty,NetworkBadge} from '@/components/ui';
import {api} from '@/lib/api';
const STATUS:Record<string,[string,string]>={pending:['pillWarn','Pending'],
 approved:['pillInfo','Approved — pay customer'],sent:['pillOk','Refunded'],
 rejected:['pillBad','Rejected']};
const money=(n:any)=>'GH₵ '+Number(n||0).toFixed(2);
const when=(d:any)=>d?new Date(d).toLocaleString():'—';
export default function AdminRefunds(){
 const [rows,setRows]=useState<any[]|null>(null);
 const [msg,setMsg]=useState('');const [err,setErr]=useState('');
 const [busy,setBusy]=useState('');
 const load=()=>api('/api/refunds').then(r=>{
  if(r.ok)setRows(r.data.refunds||[]);
  else{setRows([]);setErr(r.status===401
   ?'Sign in as admin to see refund requests.':'Could not load refunds.');}});
 useEffect(()=>{load();},[]);
 async function decide(id:string,action:string){
  setBusy(id+action);setMsg('');setErr('');
  const r=await api('/api/refunds/decision',{method:'POST',
   body:JSON.stringify({id,action})});
  setBusy('');
  if(r.ok)setMsg(action==='approve'
   ?'Approved — merchant debited. Pay the customer, then confirm refund paid.'
   :action==='confirm_paid'?'Refund confirmed paid.':'Refund rejected.');
  else setErr(r.data.error||'Decision failed');
  load();}
 const list=rows||[];
 const pending=list.filter(r=>r.status==='pending');
 const approved=list.filter(r=>r.status==='approved');
 return(<>
  <div className="pageHead"><h2>Refunds</h2></div>
  {msg&&<div className="toast ok">{msg}</div>}
  {err&&<div className="toast err">{err}</div>}
  <div className="grid statsGrid">
   <div className="card stat statCard"><div className="k">Pending</div>
    <div className="v">{rows?pending.length:'—'}</div></div>
   <div className="card stat statCard"><div className="k">Pending amount</div>
    <div className="v">{rows?money(pending.reduce((a,r)=>a+Number(r.charged??r.amount??0),0)):'—'}</div></div>
   <div className="card stat statCard"><div className="k">To pay customer</div>
    <div className="v">{rows?approved.length:'—'}</div></div>
  </div>
  <Card title="Refund requests">
   {rows===null?<p className="muted">Loading refunds…</p>
   :rows.length?<div className="payList">{rows.map((r:any)=>{
     const [cls,label]=STATUS[r.status]||['pillNeutral',r.status||'—'];
     const details:[string,any][]=[
      ['Refund ID',r.id],['Payment reference',r.reference],
      ['Merchant',r.business||'—'],['Merchant email',r.merchantEmail||'—'],
      ['Refund amount',money(r.charged??r.amount)],
      ['Merchant debit',money(r.amount)],['Amount paid',money(r.paidAmount??r.charged??r.amount)],
      ['MoMo number',r.phone||'—'],['Network',r.network||'—'],
      ['Reason',r.reason||'—'],['Details',r.details||'—'],
      ['Contact email',r.email||'—'],['Source',r.source||'—'],
      ['Requested',when(r.createdAt)],['Decided',when(r.decidedAt)],
      ['Refunded',when(r.paidAt)]];
     return(<div className="appCard payCard" key={r.id}>
      <div className="appTop">
       <span className="appAvatar">{String(r.business||'R').charAt(0).toUpperCase()}</span>
       <span className="appWho"><strong>{r.business||r.reference}</strong>
        <span>{r.reference} · {money(r.charged??r.amount)}</span></span>
       <span className={`statusPill ${cls}`}>{label}</span></div>
      <dl className="appMeta payMeta">{details.map(([k,val])=>(
       <div key={k}><dt>{k}</dt><dd>{k==='Network'&&r.network
        ?<span className="momoCell"><NetworkBadge net={r.network}/>{val}</span>:val}</dd></div>))}
      </dl>
      {r.status==='pending'&&<div className="appActions payActions">
       <button className="btn appBtn" disabled={!!busy}
        onClick={()=>decide(r.id,'approve')}>
        {busy===r.id+'approve'?'Approving…':'Approve'}</button>
       <button className="btn danger appBtn" disabled={!!busy}
        onClick={()=>decide(r.id,'reject')}>Reject</button>
      </div>}
      {r.status==='approved'&&<div className="appActions payActions">
       <button className="btn appBtn" disabled={!!busy}
        onClick={()=>decide(r.id,'confirm_paid')}>
        {busy===r.id+'confirm_paid'?'Confirming…':'Confirm refund paid'}</button>
      </div>}
     </div>);})}</div>
   :<div className="emptyCta"><Empty text="No refunds yet"/></div>}
  </Card>
 </>);
}
