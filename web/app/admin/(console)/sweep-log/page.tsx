'use client';
import {useEffect,useState} from 'react';
import {Card,Empty} from '@/components/ui';
import {api} from '@/lib/api';
const money=(n:any)=>'GH₵ '+Number(n||0).toFixed(2);
export default function Page(){const[rows,setRows]=useState<any[]|null>(null);const[msg,setMsg]=useState('');const[busy,setBusy]=useState(false);
const load=()=>api('/api/sweep-log').then(r=>setRows(r.ok?(r.data.sweeps||r.data.log||r.data||[]):[]));useEffect(()=>{load()},[]);
async function run(){setBusy(true);const r=await api('/api/sweep/run',{method:'POST',body:'{}'});setBusy(false);setMsg(r.ok?'Sweep complete.':(r.data.error||'Sweep failed'));load();}
return(<><header className="mainhead"><div><h2>Sweep log</h2><p>Settled balances swept to merchant payout MoMo.</p></div>
<button className="btn" disabled={busy} onClick={run}>{busy?'Running…':'Run sweep'}</button></header>
{msg&&<div className="toast ok">{msg}</div>}<Card>{rows===null?<p className="muted">Loading…</p>:rows.length?
<div className="tableWrap"><table className="tbl"><thead><tr><th>When</th><th>Merchant</th><th>Amount</th><th>Status</th></tr></thead><tbody>
{rows.map((r,i)=>(<tr key={r.id||i}><td>{r.at||r.createdAt?new Date(r.at||r.createdAt).toLocaleString():'—'}</td><td>{r.businessName||r.merchantId||'—'}</td><td>{money(r.amount)}</td><td>{r.status}{r.reason?' — '+r.reason:''}</td></tr>))}
</tbody></table></div>:<Empty text="No sweeps yet"/>}</Card></>);}
