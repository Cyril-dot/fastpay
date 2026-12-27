'use client';
import {useState} from 'react';
import {Card,Empty} from '@/components/ui';
export default function Page(){
 const [email,setEmail]=useState('');const [role,setRole]=useState('Viewer');
 const [rows,setRows]=useState<any[]>(()=>{try{return JSON.parse(localStorage.getItem('ip_team')||'[]');}catch{return[];}});
 function invite(){if(!email)return;const next=[{email,role,status:'Invited'},...rows];
  setRows(next);localStorage.setItem('ip_team',JSON.stringify(next));setEmail('');}
 return(<>
  <Card title="Team">
   <p className="muted">Invite people to view or manage this business. Admins can
    move money; viewers can only look.</p>
   <div className="setgrid">
    <label>Email<input className="inp" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="teammate@business.example"/></label>
    <label>Role<select className="inp" value={role} onChange={e=>setRole(e.target.value)}>
     <option>Viewer</option><option>Admin</option></select></label>
   </div>
   <button className="btn" style={{marginTop:16}} onClick={invite}>Invite teammate</button>
   <p className="muted" style={{marginTop:10}}>Saved on this device — invites send
    when merchant accounts go live.</p>
  </Card>
  <Card title="Members">{rows.length?
   <div className="tableWrap"><table className="tbl"><thead><tr><th>Email</th><th>Role</th><th>Status</th></tr></thead>
   <tbody>{rows.map((r,i)=>(<tr key={i}><td>{r.email}</td><td>{r.role}</td><td>{r.status}</td></tr>))}</tbody></table></div>
   :<Empty text="No teammates yet — it is just you"/>}</Card>
 </>);
}
