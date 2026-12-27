'use client';
import {useEffect,useState} from 'react';
import {Card,Empty} from '@/components/ui';
import {api} from '@/lib/api';
export default function Page(){
 const [rows,setRows]=useState<any[]|null>(null);
 useEffect(()=>{api('/api/merchants').then(r=>setRows(r.ok
  ?(r.data.merchants||[]).filter((m:any)=>m.verification?.status==='pending_review'):[]));},[]);
 return(<>
  <header className="mainhead"><div><h2>Applications</h2>
   <p>Merchant verification applications awaiting review</p></div></header>
  <Card>{rows===null?<p className="muted">Loading applications…</p>
   :rows.length?<div className="tableWrap"><table className="tbl"><thead><tr>
     <th>Business</th><th>Email</th><th>Ghana Card</th><th>Submitted</th><th>Status</th></tr></thead>
    <tbody>{rows.map(m=>(<tr key={m.id}><td>{m.businessName}</td><td>{m.email}</td>
     <td>{m.verification.ghanaCardMasked}</td>
     <td>{new Date(m.verification.submittedAt).toLocaleString()}</td>
     <td>{m.verification.status.replace(/_/g,' ')}</td></tr>))}</tbody></table></div>
   :<Empty text="No applications awaiting review"/>}</Card></>);}
