'use client';
import {useEffect,useState} from 'react';
import {Card,Empty} from '@/components/ui';
import {api} from '@/lib/api';
export default function Page(){
 const [rows,setRows]=useState<any[]|null>(null);
 useEffect(()=>{api('/api/transactions').then(r=>setRows(r.ok?r.data.transactions:[]));},[]);
 return(<><div className="pageHead"><h2>Payments</h2></div><Card>
  {rows===null?<p className="muted">Loading payments…</p>
  :rows.length?<div className="tableWrap"><table className="tbl admTable"><thead><tr>
    <th>Reference</th><th>Customer paid</th><th>Provider fee</th>
    <th>Provider credit</th><th>InstantPay commission</th><th>Net</th>
    <th>Phone</th><th>When</th></tr></thead>
   <tbody>{rows.map((t,i)=>(<tr key={i}><td data-label="Reference">{t.reference}</td>
    <td data-label="Paid">GH₵ {Number(t.customerPaid??t.gross).toFixed(2)}</td>
    <td data-label="Dutch fee">{t.providerFee==null?'—':'GH₵ '+Number(t.providerFee).toFixed(2)}</td>
    <td data-label="Credit">GH₵ {Number(t.providerCredit??t.gross).toFixed(2)}</td>
    <td data-label="Commission">GH₵ {Number(t.fee).toFixed(2)}{t.commissionPct!=null?' ('+t.commissionPct+'%)':''}</td>
    <td data-label="Net"><b>GH₵ {Number(t.net).toFixed(2)}</b></td><td data-label="Phone">{t.phone||'—'}</td>
    <td data-label="When">{new Date(t.at).toLocaleString()}</td></tr>))}</tbody></table></div>
  :<Empty text="No payments yet"/>}
 </Card></>);}
