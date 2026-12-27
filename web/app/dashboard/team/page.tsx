'use client';
import {useEffect,useState} from 'react';
import {Card,Empty} from '@/components/ui';
import {api} from '@/lib/api';
export default function Page(){
 const [email,setEmail]=useState('');const [role,setRole]=useState('Viewer');
 const [rows,setRows]=useState<any[]>([]);const [msg,setMsg]=useState('');
 const load=()=>api('/api/team').then(r=>r.ok&&setRows(r.data.members||[]));
 useEffect(()=>{load();},[]);
 async function invite(){const r=await api('/api/team',{method:'POST',
   body:JSON.stringify({email,role})});
  if(r.ok){setEmail('');setMsg('Teammate invited.');load();}
  else setMsg(r.data.error||'Could not invite');}
 async function remove(id:string){
  await api('/api/team',{method:'DELETE',body:JSON.stringify({id})});load();}
 return(<>
  {msg&&<div className="toast">{msg}</div>}
  <Card title="Team">
   <p className="muted">Invite people to view or manage this business. Admins can
    move money; viewers can only look.</p>
   <div className="setgrid">
    <label>Email<input className="inp" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="teammate@business.example"/></label>
    <label>Role<select className="inp" value={role} onChange={e=>setRole(e.target.value)}>
     <option>Viewer</option><option>Admin</option></select></label>
   </div>
   <button className="btn" style={{marginTop:16}} onClick={invite}>Invite teammate</button>
  </Card>
  <Card title="Members">{rows.length?
   <div className="tableWrap"><table className="tbl"><thead><tr><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead>
   <tbody>{rows.map(r=>(<tr key={r.id}><td>{r.email}</td><td>{r.role}</td><td>{r.status}</td>
    <td><button className="btn danger btnSm" onClick={()=>remove(r.id)}>Remove</button></td></tr>))}</tbody></table></div>
   :<Empty text="No teammates yet — it is just you"/>}</Card>
 </>);}
