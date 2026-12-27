'use client';
import {useEffect,useState} from 'react';
import {Card,Empty,NetworkBadge} from '@/components/ui';
import {IncomeChart} from '@/components/income';
import {api} from '@/lib/api';
import Link from 'next/link';
const money=(n:any)=>'GH₵ '+Number(n||0).toFixed(2);
export default function Overview(){
 const [b,setB]=useState<any>(null);const [tx,setTx]=useState<any[]>([]);
 const [pays,setPays]=useState<any[]>([]);
 useEffect(()=>{api('/api/balances').then(r=>r.ok&&setB(r.data));
  api('/api/transactions').then(r=>r.ok&&setTx(r.data.transactions||[]));
  api('/api/payouts').then(r=>r.ok&&setPays(r.data));},[]);
 const stats=[['Available balance',money(b?.available),'Net of commission'],
  ['Collected (net)',money(b?.collected),b?.count?b.count+' payments':'No collections yet'],
  ['Volume (30 days)',money(b?.volume30),'Gross collected'],
  ['Payments',String(b?.count??0),b?.count?'Confirmed collections':'No activity yet']];
 const netTotal=(n:string)=>money(b?.byNetwork?.find((x:any)=>x.network===n)?.total);
 return(<>
  <div className="grid">{stats.map(([k,v,s])=>(
   <div className="card stat statCard" key={k}><div className="k">{k}</div>
   <div className="v">{v}</div><div className="s">{s}</div></div>))}</div>
  <IncomeChart/>
  <Card title="Live activity">{tx.length?tx.slice(0,8).map((t,i)=>(
    <p className="muted" key={i}>{t.reference} · net {money(t.net)} · {t.phone||''} · {new Date(t.at).toLocaleString()}</p>))
   :<Empty text="No payments yet — collections will appear here as they happen"/>}</Card>
  <Card title="Mobile money by network">
   {[['MTN','MTN'],['Telecel','TELECEL'],['AirtelTigo','AIRTELTIGO']].map(([n,k])=>(
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'10px 0'}} key={n}><NetworkBadge net={n}/><span>{netTotal(k)}</span></div>))}
  </Card>
  <Card title="Settlements">{pays.length?pays.slice(0,5).map((p:any)=>(
    <p className="muted" key={p.id}>{p.id} · net {money(p.net)} · {p.status}</p>))
   :<Empty text="No settlements yet"/>}
   <p><Link href="/dashboard/balances">View all</Link></p></Card>
  <Card title="Latest payout">{pays.length
   ?<p className="muted">{pays[0].id} · net {money(pays[0].net)} · {pays[0].status}</p>
   :<Empty text="No payouts yet"/>}</Card>
 </>);}
