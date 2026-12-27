'use client';
import {useEffect,useState} from 'react';
import {Card,Empty,NetworkBadge} from '@/components/ui';
import {api} from '@/lib/api';
const STATUS:Record<string,[string,string]>={
 pending:['pillWarn','Pending'],pending_approval:['pillWarn','Pending'],
 queued:['pillWarn','Pending'],processing:['pillInfo','Processing'],
 paid:['pillOk','Paid'],succeeded:['pillOk','Paid'],
 failed:['pillBad','Failed'],rejected:['pillBad','Rejected']};
const PENDING=['pending','pending_approval','queued'];
const money=(n:any)=>'GH₵ '+Number(n||0).toFixed(2);
const when=(d:any)=>d?new Date(d).toLocaleString():'—';
export default function AdminPayouts(){
 const [rows,setRows]=useState<any[]|null>(null);
 const [err,setErr]=useState('');const [busy,setBusy]=useState('');
 const load=()=>api('/api/payouts').then(r=>{
  if(r.ok&&Array.isArray(r.data))setRows(r.data);
  else{setRows([]);setErr(r.status===401
   ?'Sign in as admin to see the payout queue.'
   :'Could not load payouts — check the backend.');}
 });
 useEffect(()=>{load();},[]);
 async function decide(id:string,action:string){
  setBusy(id+action);setErr('');
  const r=await api('/api/payouts/decision',{method:'POST',body:JSON.stringify({id,action})});
  if(!r.ok)setErr(r.data.error||'Decision failed');
  setBusy('');load();}
 const pending=(rows||[]).filter(p=>PENDING.includes(p.status));
 const pendingTotal=pending.reduce((a,p)=>a+Number(p.net||0),0);
 return(<>
  <div className="pageHead"><h2>Payouts</h2></div>
  {err&&<div className="toast err">{err}</div>}
  <div className="grid statsGrid">
   <div className="card stat statCard"><div className="k">Pending</div>
    <div className="v">{rows?pending.length:'—'}</div></div>
   <div className="card stat statCard"><div className="k">Pending net</div>
    <div className="v">{rows?money(pendingTotal):'—'}</div></div>
  </div>
  <Card title="Payout queue">
   {rows===null?<p className="muted">Loading payouts…</p>
   :rows.length?<div className="payList">{rows.map((p:any)=>{
      const [cls,label]=STATUS[p.status]||['pillNeutral',p.status||'—'];
      const details:[string,any][]=[
       ['Merchant',p.business||'—'],['Email',p.email||'—'],
       ['Amount',money(p.amount)],['Fee',money(p.fee)],['Net to pay',money(p.net)],
       ['MoMo number',p.phone||'—'],['Name on number',p.payoutName||p.name||'—'],
       ['Network',p.network||'—'],['Requested',when(p.requestedAt||p.createdAt)],
       ['Balance after',p.balanceAfter!=null?money(p.balanceAfter):'—']];
      return(<div className="appCard payCard" key={p.id}>
       <div className="appTop">
        <span className="appAvatar">{String(p.business||p.payoutName||'P').charAt(0).toUpperCase()}</span>
        <span className="appWho"><strong>{p.business||p.id}</strong>
         <span>{p.id} · {when(p.requestedAt||p.createdAt)}</span></span>
        <span className={`statusPill ${cls}`}>{label}</span></div>
       <dl className="appMeta payMeta">{details.map(([k,val])=>(
        <div key={k}><dt>{k}</dt><dd>{k==='Network'&&p.network
         ?<span className="momoCell"><NetworkBadge net={p.network}/>{val}</span>:val}</dd></div>))}
       </dl>
       {PENDING.includes(p.status)&&<div className="appActions payActions">
        <button className="btn appBtn" disabled={!!busy}
         onClick={()=>decide(p.id,'approve')}>Confirm paid</button>
        <button className="btn danger appBtn" disabled={!!busy}
         onClick={()=>decide(p.id,'reject')}>Reject</button>
       </div>}
      </div>);})}</div>
   :<div className="emptyCta"><Empty text="No payouts yet"/></div>}
  </Card>
 </>);
}
