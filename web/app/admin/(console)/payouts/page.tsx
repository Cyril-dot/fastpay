'use client';
import {useEffect,useState} from 'react';
import {Card,Empty,NetworkBadge} from '@/components/ui';
import {api} from '@/lib/api';
const STATUS:Record<string,[string,string]>={
 pending_approval:['pillWarn','Pending approval'],
 queued:['pillInfo','Queued'],
 processing:['pillInfo','Processing'],
 paid:['pillOk','Paid'],succeeded:['pillOk','Paid'],
 failed:['pillBad','Failed'],rejected:['pillBad','Rejected']};
const money=(n:any)=>'GH₵ '+Number(n||0).toFixed(2);
export default function AdminPayouts(){
 const [rows,setRows]=useState<any[]|null>(null);
 const [err,setErr]=useState('');
 const load=()=>api('/api/payouts').then(r=>{
  if(r.ok&&Array.isArray(r.data))setRows(r.data);
  else{setRows([]);setErr(r.status===401
   ?'Sign in as admin to see the payout queue.'
   :'Could not load payouts — check the backend.');}
 });
 useEffect(()=>{load();},[]);
 async function decide(id:string,action:string){
  const r=await api('/api/payouts/decision',{method:'POST',body:JSON.stringify({id,action})});
  if(!r.ok)setErr(r.data.error||'Decision failed');load();}
 const pending=(rows||[]).filter(p=>
  ['pending_approval','queued','processing'].includes(p.status));
 const pendingTotal=pending.reduce((a,p)=>a+Number(p.amount||0),0);
 return(<>
  <div className="pageHead"><h2>Payouts</h2>
   <p>Merchant payout queue. Amounts show gross, commission fee and the
    net that lands on the MoMo account.</p></div>
  {err&&<div className="toast err">{err}</div>}
  <div className="grid">
   <div className="card stat statCard"><div className="k">In queue</div>
    <div className="v">{rows?pending.length:'—'}</div>
    <div className="s">{pending.length?'Waiting to settle':'Queue clear'}</div></div>
   <div className="card stat statCard"><div className="k">Queue total</div>
    <div className="v">{rows?money(pendingTotal):'—'}</div>
    <div className="s">Gross, before commission</div></div>
  </div>
  <Card title="Payout queue">
   {rows===null?<p className="muted">Loading payouts…</p>
   :rows.length?(<>
    <table className="admTable"><thead><tr>
     <th>Payout</th><th>Amount</th><th>Fee</th><th>Net</th>
     <th>MoMo account</th><th>Status</th><th></th>
    </tr></thead><tbody>
     {rows.map((p:any)=>{
      const [cls,label]=STATUS[p.status]||['pillNeutral',p.status||'—'];
      return(<tr key={p.id}>
       <td className="cellMain"><b>{p.id}</b>
        {p.createdAt&&<><br/><small className="muted">
         {new Date(p.createdAt).toLocaleString()}</small></>}</td>
       <td data-label="Amount"><b>{money(p.amount)}</b></td>
       <td data-label="Fee">{money(p.fee)}</td>
       <td data-label="Net">{money(p.net)}</td>
       <td data-label="MoMo account"><span className="momoCell">{p.phone}
        {p.network&&<NetworkBadge net={p.network}/>}</span></td>
       <td data-label="Status"><span className={`statusPill ${cls}`}>{label}</span></td>
       <td data-label="Action"><span className="rowActions">
        {['pending_approval','queued'].includes(p.status)&&<>
         <button className="btn btnXs" onClick={()=>decide(p.id,'approve')}>Approve</button>
         <button className="btn danger btnXs" onClick={()=>decide(p.id,'reject')}>Reject</button>
        </>}
       </span></td>
      </tr>);})}
    </tbody></table>
    <p className="muted" style={{marginTop:14}}>Approve sends the payout to the
     selected gateway; reject stops it. Auto-approved payouts settle by the
     payout mode and limit in Settings.</p>
   </>)
   :(<div className="emptyCta">
     <Empty text="No payouts yet"/>
     <p>When merchants request payouts they land here with amount, fee,
      net and status.</p>
    </div>)}
  </Card>
 </>);
}
