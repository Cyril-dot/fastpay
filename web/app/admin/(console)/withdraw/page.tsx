'use client';
import {useEffect,useState} from 'react';
import {Card,Empty} from '@/components/ui';
import {api} from '@/lib/api';
const money=(n:any)=>'GH₵ '+Number(n||0).toFixed(2);
export default function Page(){const[d,setD]=useState<any>(null);const[amt,setAmt]=useState('');const[phone,setPhone]=useState('');const[net,setNet]=useState('MTN');const[msg,setMsg]=useState('');const[busy,setBusy]=useState(false);
const load=()=>api('/api/withdraw').then(r=>{if(r.ok){setD(r.data);setPhone(r.data.adminPayoutPhone||'');setNet(r.data.adminPayoutNetwork||'MTN');}});useEffect(()=>{load()},[]);
async function saveMoMo(){const r=await api('/api/settings',{method:'PUT',body:JSON.stringify({adminPayoutPhone:phone,adminPayoutNetwork:net})});setMsg(r.ok?'Payout MoMo saved.':(r.data.error||'Save failed'));}
async function withdraw(){setBusy(true);const r=await api('/api/withdraw',{method:'POST',body:JSON.stringify({amount:Number(amt)})});setBusy(false);setMsg(r.ok?'Withdrawal '+(r.data.withdrawal?.status||'submitted')+'.':(r.data.error||'Withdrawal failed'));load();}
return(<><header className="mainhead"><div><h2>Withdraw</h2><p>Platform commission balance to your saved MoMo. Merchant money is never withdrawable.</p></div></header>
{msg&&<div className="toast ok">{msg}</div>}
<div className="grid"><div className="card stat statCard"><div className="k">Available</div><div className="v">{money(d?.available??d?.balance)}</div><div className="s">Max GH₵ 10,000 per withdrawal</div></div></div>
<Card title="Payout Mobile Money"><label>Network<select className="inp" value={net} onChange={e=>setNet(e.target.value)}><option>MTN</option><option>Telecel</option><option>AirtelTigo</option></select></label>
<label>Phone<input className="inp" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="0244123456"/></label>
<button className="btn" onClick={saveMoMo}>Save MoMo</button></Card>
<Card title="Withdraw"><label>Amount (GH₵)<input className="inp" type="number" min="1" value={amt} onChange={e=>setAmt(e.target.value)}/></label>
<button className="btn" disabled={busy||!amt} onClick={withdraw}>{busy?'Sending…':'Withdraw'}</button></Card></>);}
