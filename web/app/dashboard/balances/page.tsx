'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {Card,Empty} from '@/components/ui';
import {api,Settings} from '@/lib/api';
const money=(n:any)=>'GH₵ '+Number(n||0).toFixed(2);
export default function Page(){
 const [s,setS]=useState<Settings|null>(null);const [b,setB]=useState<any>(null);
 const [pays,setPays]=useState<any[]>([]);
 useEffect(()=>{api('/api/settings').then(r=>r.ok&&setS(r.data));
  api('/api/balances').then(r=>r.ok&&setB(r.data));
  api('/api/payouts').then(r=>r.ok&&setPays(r.data));},[]);
 const stats=[['Available balance',money(b?.available),''],
  ['Collected (net)',money(b?.collected),''],
  ['Settlement schedule',s?s.settlement:'—',''],
  ['Payout mode',s?s.payoutMode:'—',s&&s.instantEnabled?'Instant available':'Standard']];
 return(<><div className="pageHead"><h2>Settlements</h2></div>
  <div className="grid statsGrid">{stats.map(([k,v,sub])=>(
   <div className="card stat statCard" key={k}><div className="k">{k}</div>
   <div className="v">{v}</div><div className="s">{sub}</div></div>))}</div>
  <Card title="Settlements">
   {pays.length?pays.map((p:any)=>(<p className="muted" key={p.id}>
     {p.id} · net {money(p.net)} · {p.status} · {new Date(p.createdAt).toLocaleString()}</p>))
    :<Empty text="No settlements yet"/>}
   <p style={{marginTop:16}}><Link className="btn" href="/dashboard/payouts">Request payout</Link></p>
  </Card>
 </>);}
