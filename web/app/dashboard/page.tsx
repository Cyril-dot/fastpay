'use client';
import {useEffect,useState} from 'react';
import {Card,Empty,NetworkBadge} from '@/components/ui';
import {IncomeChart} from '@/components/income';
import {api} from '@/lib/api';
import Link from 'next/link';
const money=(n:any)=>'GH₵ '+Number(n||0).toFixed(2);
export default function Overview(){
 const [me,setMe]=useState<any>(null);
 const [b,setB]=useState<any>(null);const [tx,setTx]=useState<any[]>([]);
 const [pays,setPays]=useState<any[]>([]);const [keys,setKeys]=useState<any[]>([]);
 const [links,setLinks]=useState<any[]>([]);
 useEffect(()=>{
  api('/api/auth/me').then(r=>r.ok&&setMe(r.data.merchant));
  api('/api/balances').then(r=>r.ok&&setB(r.data));
  api('/api/transactions').then(r=>r.ok&&setTx(r.data.transactions||[]));
  api('/api/payouts').then(r=>r.ok&&setPays(Array.isArray(r.data)?r.data:r.data.payouts||[]));
  api('/api/keys').then(r=>r.ok&&setKeys(r.data.keys||[]));
  api('/api/payment-links').then(r=>r.ok&&setLinks(r.data.links||r.data.paymentLinks||[]));
 },[]);
 const setup=[
  ['Add payout MoMo account',!!me?.payoutPhone,'/dashboard/settings','Add account'],
  ['Verify your business',me?.verification?.status==='verified'||me?.status==='verified','/dashboard/verification','Verify'],
  ['Create an API key',keys.length>0,'/dashboard/developers','Create key'],
  ['Create a payment link',links.length>0,'/dashboard/payment-links','Create link'],
 ] as const;
 const done=setup.filter(x=>x[1]).length;
 const netTotal=(n:string)=>money(b?.byNetwork?.find((x:any)=>x.network===n)?.total);
 const stat=(l:string,v:string,s:string)=>(
  <div className="card stat statCard" key={l}><div className="k">{l}</div>
  <div className="v">{v}</div><div className="s">{s}</div></div>);
 return(<>
  <div className="dashWelcome">
   <div><h2>Welcome{me?.businessName?', '+me.businessName:''}</h2>
   <p className="muted">Collections, settlements and payouts at a glance.</p></div>
   <div className="dashActions">
    <Link className="btn" href="/dashboard/payment-links">Payment link</Link>
    <Link className="btn ghost" href="/dashboard/payouts">Payout</Link>
   </div>
  </div>
  <div className="grid">
   {stat('Live balance',money(b?.available),'Available, net of commission')}
   {stat('Test balance','GH₵ 0.00','Test keys move no money')}
   {stat('Collected (net)',money(b?.collected),b?.count?b.count+' payments':'No collections yet')}
   {stat('Volume (30 days)',money(b?.volume30),'Gross collected')}
  </div>
  <Card title={'Setup checklist — '+done+' of '+setup.length+' done'}>
   <div className="setupList">{setup.map(([label,ok,href,cta])=>(
    <div className="setupRow" key={label}>
     <span className={ok?'setupDot on':'setupDot'}>{ok?'✓':''}</span>
     <span className="setupLabel">{label}</span>
     {ok?<span className="pillLive">Done</span>
      :<Link className="btn ghost btnSm" href={href}>{cta}</Link>}
    </div>))}</div>
  </Card>
  <IncomeChart/>
  <div className="dashCols">
   <Card title="Live activity">{tx.length?tx.slice(0,8).map((t,i)=>(
     <div className="activityRow" key={i}><div><b>{t.reference}</b>
     <small>{t.phone||''} · {new Date(t.at).toLocaleString()}</small></div>
     <b>{money(t.net)}</b></div>))
    :<Empty text="No payments yet — collections will appear here as they happen"/>}
    <p><Link href="/dashboard/transactions">View payments</Link></p></Card>
   <Card title="Mobile money by network">
    {[['MTN','MTN'],['Telecel','TELECEL'],['AirtelTigo','AIRTELTIGO']].map(([n,k])=>(
     <div className="networkRow" key={n}><NetworkBadge net={n}/><b>{netTotal(k)}</b></div>))}
   </Card>
  </div>
  <div className="dashCols">
   <Card title="Settlements">{pays.length?pays.slice(0,5).map((p:any)=>(
     <div className="activityRow" key={p.id}><div><b>{p.id}</b><small>{p.status}</small></div>
     <b>{money(p.net)}</b></div>))
    :<Empty text="No settlements yet"/>}
    <p><Link href="/dashboard/balances">View all</Link></p></Card>
   <Card title="Latest payout">{pays.length
    ?<div className="activityRow"><div><b>{pays[0].id}</b><small>{pays[0].status}</small></div>
     <b>{money(pays[0].net)}</b></div>
    :<Empty text="No payouts yet"/>}
    <p><Link href="/dashboard/payouts">Request payout</Link></p></Card>
  </div>
 </>);}
