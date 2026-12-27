'use client';
import {useEffect,useState} from 'react';
import {Card,Empty} from '@/components/ui';
import {api} from '@/lib/api';
export default function Page(){
 const [rows,setRows]=useState<any[]|null>(null);
 useEffect(()=>{api('/api/transactions').then(r=>setRows(r.ok?r.data.transactions:[]));},[]);
 return <Card title="Payments">
  {rows===null?<p className="muted">Loading payments…</p>
  :rows.length?<div className="tableWrap"><table className="tbl"><thead><tr>
    <th>Reference</th><th>Gross</th><th>Fee</th><th>Net</th><th>Phone</th><th>When</th></tr></thead>
   <tbody>{rows.map((t,i)=>(<tr key={i}><td>{t.reference}</td>
    <td>GH₵ {Number(t.gross).toFixed(2)}</td><td>GH₵ {Number(t.fee).toFixed(2)}</td>
    <td><b>GH₵ {Number(t.net).toFixed(2)}</b></td><td>{t.phone||'—'}</td>
    <td>{new Date(t.at).toLocaleString()}</td></tr>))}</tbody></table></div>
  :<Empty text="No payments yet — collections appear here as they confirm"/>}
 </Card>;}
