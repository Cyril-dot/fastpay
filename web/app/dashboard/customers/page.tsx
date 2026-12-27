'use client';
import {useEffect,useState} from 'react';
import {Card,Empty} from '@/components/ui';
import {api} from '@/lib/api';
export default function Page(){
 const [rows,setRows]=useState<any[]>([]);const [f,setF]=useState({name:'',phone:''});
 const [msg,setMsg]=useState('');
 const load=()=>api('/api/customers').then(r=>r.ok&&setRows(r.data.customers||[]));
 useEffect(()=>{load();},[]);
 async function add(){const r=await api('/api/customers',{method:'POST',body:JSON.stringify(f)});
  if(r.ok){setF({name:'',phone:''});setMsg('Customer saved.');load();}
  else setMsg(r.data.error||'Could not save customer');}
 async function remove(id:string){
  await api('/api/customers',{method:'DELETE',body:JSON.stringify({id})});load();}
 return(<>
  {msg&&<div className="toast">{msg}</div>}
  <Card title="Add customer">
   <div className="setgrid">
    <label>Name<input className="inp" value={f.name} onChange={e=>setF({...f,name:e.target.value})} placeholder="Customer name"/></label>
    <label>MoMo phone<input className="inp" value={f.phone} onChange={e=>setF({...f,phone:e.target.value})} placeholder="0244123456"/></label>
   </div>
   <button className="btn" style={{marginTop:16}} onClick={add}>Save customer</button>
  </Card>
  <Card title="Customers">
   <p className="muted">Saved customers plus everyone who has paid you.</p>
   {rows.length?<div className="tableWrap"><table className="tbl"><thead><tr>
     <th>Name</th><th>Phone</th><th>Payments</th><th>Total net</th><th></th></tr></thead>
    <tbody>{rows.map(c=>(<tr key={c.id}><td>{c.name||'—'}</td><td>{c.phone}</td>
     <td>{c.payments||0}</td><td>GH₵ {Number(c.total||0).toFixed(2)}</td>
     <td>{String(c.id).startsWith('cus_')&&!String(c.id).startsWith('cus_0')
       ?<button className="btn danger btnSm" onClick={()=>remove(c.id)}>Delete</button>:null}</td>
    </tr>))}</tbody></table></div>
   :<Empty text="No customers yet — add one above, or your first payer appears here"/>}
  </Card></>);}
