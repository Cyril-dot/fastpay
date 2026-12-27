'use client';
import {useEffect,useState} from 'react';
import {Card,Empty} from '@/components/ui';
import {api} from '@/lib/api';
export default function Page(){
 const [rows,setRows]=useState<any[]>([]);
 const [f,setF]=useState({customer:'',amount:'',note:''});const [msg,setMsg]=useState('');
 const load=()=>api('/api/invoices').then(r=>r.ok&&setRows(r.data.invoices||[]));
 useEffect(()=>{load();},[]);
 async function create(){const r=await api('/api/invoices',{method:'POST',
   body:JSON.stringify({customer:f.customer,amount:+f.amount,note:f.note})});
  if(r.ok){setF({customer:'',amount:'',note:''});setMsg('Invoice created — share its pay link.');load();}
  else setMsg(r.data.error||'Could not create invoice');}
 async function remove(id:string){
  await api('/api/invoices',{method:'DELETE',body:JSON.stringify({id})});load();}
 return(<>
  {msg&&<div className="toast">{msg}</div>}
  <Card title="Create invoice">
   <div className="setgrid">
    <label>Customer<input className="inp" value={f.customer} onChange={e=>setF({...f,customer:e.target.value})} placeholder="Customer name or phone"/></label>
    <label>Amount (GH₵)<input className="inp" type="number" value={f.amount} onChange={e=>setF({...f,amount:e.target.value})} placeholder="250"/></label>
    <label>Note<input className="inp" value={f.note} onChange={e=>setF({...f,note:e.target.value})} placeholder="What is this for?"/></label>
   </div>
   <button className="btn" style={{marginTop:16}} onClick={create}>Create invoice</button>
   <p className="muted" style={{marginTop:10}}>Share the pay link with your customer;
    the invoice marks paid automatically when the payment confirms.</p>
  </Card>
  <Card title="Invoices">{rows.length?
   <div className="tableWrap"><table className="tbl"><thead><tr><th>Invoice</th><th>Customer</th><th>Amount</th><th>Status</th><th>Pay link</th><th></th></tr></thead>
   <tbody>{rows.map(r=>(<tr key={r.id}><td>{r.ref}</td><td>{r.customer}</td>
    <td>GH₵ {Number(r.amount).toFixed(2)}</td><td>{r.status}</td>
    <td><a href={r.url}>Open</a></td>
    <td><button className="btn danger btnSm" onClick={()=>remove(r.id)}>Delete</button></td></tr>))}</tbody></table></div>
   :<Empty text="No invoices yet"/>}</Card>
 </>);}
