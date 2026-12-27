'use client';
import {useEffect,useState} from 'react';
import {Card,Empty,NetworkBadge} from '@/components/ui';
import {api} from '@/lib/api';
const STATUS:Record<string,[string,string]>={
 pending:['pillWarn','Pending'],pending_approval:['pillWarn','Pending'],
 queued:['pillWarn','Pending'],processing:['pillInfo','Processing'],
 paid:['pillOk','Paid'],succeeded:['pillOk','Paid'],
 failed:['pillBad','Failed'],rejected:['pillBad','Rejected']};
const money=(n:any)=>'GH₵ '+Number(n||0).toFixed(2);
const when=(d:any)=>d?new Date(d).toLocaleString():'—';
export default function Payouts(){
 const [rows,setRows]=useState<any[]>([]);const [amount,setAmount]=useState('');
 const [phone,setPhone]=useState('');const [network,setNetwork]=useState('MTN');
 const [name,setName]=useState('');const [msg,setMsg]=useState('');
 const [err,setErr]=useState('');const [balance,setBalance]=useState<number|null>(null);
 const [busy,setBusy]=useState(false);
 const load=()=>{api('/api/payouts').then(r=>r.ok&&setRows(r.data));
  api('/api/balances').then(r=>r.ok&&setBalance(r.data.available));};
 useEffect(()=>{api('/api/auth/me').then(r=>{if(r.ok){
   setPhone(r.data.merchant.payoutPhone||'');
   setNetwork(r.data.merchant.network||'MTN');
   setName(r.data.merchant.payoutName||'');}});load();},[]);
 async function request(){
  setBusy(true);setMsg('');setErr('');
  const r=await api('/api/payouts',{method:'POST',
   body:JSON.stringify({amount:+amount,phone,network,name})});
  if(r.ok){setMsg('Payout pending · net '+money(r.data.net)+' · balance '+money(r.data.balanceAfter));setAmount('');}
  else setErr(r.data.error||'Payout failed');
  setBusy(false);load();
 }
 return(<><div className="pageHead"><h2>Payouts</h2></div>
 <Card title="Request payout">
  {msg&&<div className="toast">{msg}</div>}
  {err&&<div className="toast err">{err}</div>}
  <div className="payBalance"><span>Available balance</span>
   <b>{balance==null?'—':money(balance)}</b></div>
  <div className="setgrid">
   <label>Amount (GH₵)<input className="inp" type="number" min="0" step="0.01"
    value={amount} onChange={e=>setAmount(e.target.value)}/></label>
   <label>MoMo number<input className="inp" value={phone}
    onChange={e=>setPhone(e.target.value)} placeholder="0244123456"/></label>
   <label>Name on number<input className="inp" value={name}
    onChange={e=>setName(e.target.value)} placeholder="Full name"/></label>
   <label>Network<select className="inp" value={network} onChange={e=>setNetwork(e.target.value)}>
    <option>MTN</option><option>Telecel</option><option>AirtelTigo</option></select></label>
  </div>
  <button className="btn" disabled={busy||!amount} onClick={request}>Request payout</button></Card>
 <Card title="Payout history">
  {rows.length?<div className="payList">{rows.map((p:any)=>{
   const [cls,label]=STATUS[p.status]||['pillNeutral',p.status||'—'];
   const details:[string,any][]=[
    ['Amount',money(p.amount)],['Fee',money(p.fee)],['Net',money(p.net)],
    ['MoMo number',p.phone||'—'],['Name on number',p.payoutName||p.name||'—'],
    ['Network',p.network||'—'],['Requested',when(p.requestedAt||p.createdAt)],
    ['Balance after',p.balanceAfter!=null?money(p.balanceAfter):'—']];
   return(<div className="appCard payCard" key={p.id}>
    <div className="appTop">
     <span className="appAvatar">{String(p.payoutName||p.name||'P').charAt(0).toUpperCase()}</span>
     <span className="appWho"><strong>{money(p.net)} net</strong>
      <span>{p.id} · {when(p.requestedAt||p.createdAt)}</span></span>
     <span className={`statusPill ${cls}`}>{label}</span></div>
    <dl className="appMeta payMeta">{details.map(([k,val])=>(
     <div key={k}><dt>{k}</dt><dd>{k==='Network'&&p.network
      ?<span className="momoCell"><NetworkBadge net={p.network}/>{val}</span>:val}</dd></div>))}
    </dl></div>);})}</div>
  :<Empty text="No payouts yet"/>}</Card></>);
}
