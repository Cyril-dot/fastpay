'use client';
import {useEffect,useState} from 'react';
import {Card,Empty} from '@/components/ui';
import {api} from '@/lib/api';
const money=(n:any)=>'GH₵ '+Number(n||0).toFixed(2);
export default function Page(){const[rows,setRows]=useState<any[]|null>(null);const[msg,setMsg]=useState('');const[busy,setBusy]=useState(false);
const load=()=>api('/api/stuck').then(r=>setRows(r.ok?(r.data.stuck||r.data.payments||r.data||[]):[]));useEffect(()=>{load()},[]);
async function recheck(body:any){setBusy(true);const r=await api('/api/stuck/recheck',{method:'POST',body:JSON.stringify(body)});setBusy(false);setMsg(r.ok?'Rechecked with gateway.':(r.data.error||'Recheck failed'));load();}
return(<><header className="mainhead"><div><h2>Stuck payments</h2><p>Non-terminal for 15+ minutes or needing manual review.</p></div>
<button className="btn" disabled={busy} onClick={()=>recheck({all:true})}>Recheck all</button></header>
{msg&&<div className="toast ok">{msg}</div>}<Card>{rows===null?<p className="muted">Loading…</p>:rows.length?
<div className="tableWrap"><table className="tbl"><thead><tr><th>Reference</th><th>Amount</th><th>Status</th><th>Age</th><th>Action</th></tr></thead><tbody>
{rows.map(r=>(<tr key={r.id||r.reference}><td>{r.reference}</td><td>{money(r.amount)}</td><td>{r.status}</td><td>{r.ageMinutes!=null?r.ageMinutes+' min':'—'}</td>
<td><button className="btn btnXs" disabled={busy} onClick={()=>recheck({reference:r.reference})}>Recheck</button></td></tr>))}
</tbody></table></div>:<Empty text="No stuck payments"/>}</Card></>);}
