'use client';
import {useEffect,useState} from 'react';
import {Card,Empty} from '@/components/ui';
import {api} from '@/lib/api';
const money=(n:any)=>'GH₵ '+Number(n||0).toFixed(2);
export default function Page(){const[rows,setRows]=useState<any[]|null>(null);const[msg,setMsg]=useState('');const[busy,setBusy]=useState('');
const load=()=>api('/api/refunds').then(r=>setRows(r.ok?(r.data.refunds||r.data||[]):[]));useEffect(()=>{load()},[]);
async function decide(id:string,action:string){setBusy(id);const r=await api('/api/refunds/decision',{method:'POST',body:JSON.stringify({id,action})});setBusy('');setMsg(r.ok?'Refund '+action+'d.':(r.data.error||'Failed'));load();}
return(<><header className="mainhead"><div><h2>Refunds</h2><p>Matched to the original payment reference and paying phone.</p></div></header>
{msg&&<div className="toast ok">{msg}</div>}<Card>{rows===null?<p className="muted">Loading…</p>:rows.length?
<div className="tableWrap"><table className="tbl"><thead><tr><th>Reference</th><th>Phone</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead><tbody>
{rows.map(r=>(<tr key={r.id}><td>{r.reference}</td><td>{r.phone}</td><td>{money(r.amount)}</td><td>{r.status}{r.failureReason?' — '+r.failureReason:''}</td>
<td>{r.status==='pending'&&<span className="rowActions"><button className="btn btnXs" disabled={!!busy} onClick={()=>decide(r.id,'approve')}>Approve</button>
<button className="btn danger btnXs" disabled={!!busy} onClick={()=>decide(r.id,'reject')}>Reject</button></span>}</td></tr>))}
</tbody></table></div>:<Empty text="No refunds yet"/>}</Card></>);}
