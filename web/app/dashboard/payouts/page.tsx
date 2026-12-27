'use client';
import {useEffect,useState} from 'react';
import {Card,Empty} from '@/components/ui';
import {api} from '@/lib/api';
export default function Payouts(){
 const [rows,setRows]=useState<any[]>([]);const [amount,setAmount]=useState('');
 const [phone,setPhone]=useState('');const [network,setNetwork]=useState('MTN');const [msg,setMsg]=useState('');
 useEffect(()=>{api('/api/auth/me').then(r=>{if(r.ok){setPhone(r.data.merchant.payoutPhone||'');setNetwork(r.data.merchant.network||'MTN');}});},[]);
 const load=()=>api('/api/payouts').then(r=>r.ok&&setRows(r.data));
 useEffect(()=>{load();},[]);
 async function request(){
  const r=await api('/api/payouts',{method:'POST',
   body:JSON.stringify({amount:+amount,phone,network})});
  setMsg(r.ok?'Payout '+r.data.status:(r.data.error||'Payout failed'));load();
 }
 return(<><div className="pageHead"><h2>Payouts</h2></div><Card title="Request payout">
  {msg&&<div className="toast">{msg}</div>}
  <div className="setgrid">
   <label>Amount (GH₵)<input className="inp" type="number" value={amount}
    onChange={e=>setAmount(e.target.value)}/></label>
   <label>MoMo number<input className="inp" value={phone}
    onChange={e=>setPhone(e.target.value)} placeholder="0244123456"/></label>
   <label>Network<select className="inp" value={network} onChange={e=>setNetwork(e.target.value)}>
    <option>MTN</option><option>Telecel</option><option>AirtelTigo</option></select></label>
  </div>
  <button className="btn" onClick={request}>Request payout</button></Card>
 <Card title="Payout history">{rows.length?rows.map((p:any)=>(
  <p className="muted" key={p.id}>GH₵ {p.amount} · fee GH₵ {p.fee} ·
   net GH₵ {p.net} · {p.status}</p>)):<Empty text="No payouts yet"/>}</Card></>);
}
