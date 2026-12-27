'use client';
import {useEffect,useState} from 'react';
import {Card,Empty} from '@/components/ui';
import {api} from '@/lib/api';
export default function Page(){
 const [rows,setRows]=useState<any[]|null>(null);
 const [msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
 const [busy,setBusy]=useState('');
 const load=()=>api('/api/merchants').then(r=>setRows(r.ok
  ?(r.data.merchants||[]).filter((m:any)=>
   ['application_pending','pending_review'].includes(m.verification?.status)):[]));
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
  <header className="mainhead"><div><h2>Applications</h2>
   <p>Every signup creates an application. Merchant submits Ghana Card and
    business details, then admin approves to unlock live payment links.</p></div></header>
  {msg&&<div className={msg.ok?'toast ok':'toast err'} role="status">{msg.text}</div>}
  <Card>{rows===null?<p className="muted">Loading applications…</p>
   :rows.length?<div className="tableWrap"><table className="tbl"><thead><tr>
     <th>Business</th><th>Email</th><th>Ghana Card</th><th>Submitted</th><th>Status</th><th>Action</th></tr></thead>
    <tbody>{rows.map(m=>(<tr key={m.id}><td>{m.businessName}</td><td>{m.email}</td>
     <td>{m.verification.ghanaCardMasked||'Awaiting documents'}</td>
     <td>{m.verification.submittedAt?new Date(m.verification.submittedAt).toLocaleString():'—'}</td>
     <td>{m.verification.status.replace(/_/g,' ')}</td>
     <td><span className="rowActions">
      <button className="btn btnXs" disabled={!!busy||m.verification.status!=='pending_review'}
       title={m.verification.status!=='pending_review'?'Merchant must submit documents first':''}
       onClick={()=>decide(m,'approve')}>{busy===m.id+'approve'?'Approving…':'Approve'}</button>
      <button className="btn danger btnXs" disabled={!!busy}
       onClick={()=>decide(m,'reject')}>{busy===m.id+'reject'?'Rejecting…':'Reject'}</button>
     </span></td></tr>))}</tbody></table></div>
   :<Empty text="No applications awaiting review"/>}</Card></>);
}
