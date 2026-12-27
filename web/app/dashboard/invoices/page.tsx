'use client';
import {useState} from 'react';
import {Card,Empty} from '@/components/ui';
export default function Page(){
 const [rows,setRows]=useState<any[]>(()=>{try{return JSON.parse(localStorage.getItem('ip_invoices')||'[]');}catch{return[];}});
 const [f,setF]=useState({customer:'',amount:'',note:''});
 function create(){
  if(!f.customer||!f.amount)return;
  const inv={id:'INV-'+Date.now().toString().slice(-6),...f,status:'Unpaid'};
  const next=[inv,...rows];setRows(next);
  localStorage.setItem('ip_invoices',JSON.stringify(next));setF({customer:'',amount:'',note:''});
 }
 return(<>
  <Card title="Create invoice">
   <div className="setgrid">
    <label>Customer<input className="inp" value={f.customer} onChange={e=>setF({...f,customer:e.target.value})} placeholder="Customer name or phone"/></label>
    <label>Amount (GH₵)<input className="inp" type="number" value={f.amount} onChange={e=>setF({...f,amount:e.target.value})} placeholder="250"/></label>
    <label>Note<input className="inp" value={f.note} onChange={e=>setF({...f,note:e.target.value})} placeholder="What is this for?"/></label>
   </div>
   <button className="btn" style={{marginTop:16}} onClick={create}>Create invoice</button>
   <p className="muted" style={{marginTop:10}}>Saved on this device. Share the payment
    link with your customer; the invoice marks paid when the payment confirms.</p>
  </Card>
  <Card title="Invoices">{rows.length?
   <div className="tableWrap"><table className="tbl"><thead><tr><th>Invoice</th><th>Customer</th><th>Amount</th><th>Status</th><th>Pay link</th></tr></thead>
   <tbody>{rows.map(r=>(<tr key={r.id}><td>{r.id}</td><td>{r.customer}</td>
    <td>GH₵ {r.amount}</td><td>{r.status}</td>
    <td><a href={`/pay?amount=${r.amount}`}>Open</a></td></tr>))}</tbody></table></div>
   :<Empty text="No invoices yet"/>}</Card>
 </>);
}
