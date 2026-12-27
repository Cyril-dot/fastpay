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
  <div className="stripStat" key={l}><div className="k">{l}</div>
  <div className="v">{v}</div>{s&&<div className="s">{s}</div>}</div>);
 return(<div className="dashPage">
  <section className="balanceBand">
   <div className="bandTop">
    <div className="bandWho"><span className="bandLabel">Merchant</span>
     <h2>{me?.businessName||'Overview'}</h2><span className="bandRule"/></div>
    <span className="pillLive">{me?.status==='verified'||me?.verification?.status==='verified'?'Live':'Test'}</span>
   </div>
   <div className="bandRow">
    <div><span className="bandLabel">Available balance</span>
     <b className="bandAmount">{money(b?.available)}</b></div>
    <div className="dashActions">
     <Link className="btn" href="/dashboard/balances">Move &amp; send money</Link>
     <Link className="btn ghost" href="/dashboard/transactions">View payments</Link>
    </div>
   </div>
  </section>
  <div className="stripStats">
   {stat('Collections · 30 days',money(b?.volume30),'')}
   {stat('Collected (net)',money(b?.collected),b?.count?b.count+' payments':'')}
   {stat('Test balance','GH₵ 0.00','')}
  </div>
  {done<setup.length&&<Card title={'Setup — '+done+'/'+setup.length}>
   <div className="setupList">{setup.map(([label,ok,href,cta])=>(
    <div className="setupRow" key={label}>
     <span className={ok?'setupDot on':'setupDot'}>{ok?'✓':''}</span>
     <span className="setupLabel">{label}</span>
     {ok?<span className="pillLive">Done</span>
      :<Link className="btn ghost btnSm" href={href}>{cta}</Link>}
    </div>))}</div>
  </Card>}
  <div className="mainZone">
   <div className="zoneMain">
    <section>
     <div className="zoneHead"><h3>Live activity</h3>
      <Link href="/dashboard/transactions">All payments</Link></div>
     {tx.length?tx.slice(0,8).map((t,i)=>(
      <div className="activityRow" key={i}><div><b>{t.reference}</b>
      <small>{t.phone||''} · {new Date(t.at).toLocaleString()}</small></div>
      <b>{money(t.net)}</b></div>))
     :<Empty text="No payments yet"/>}
    </section>
    <IncomeChart/>
   </div>
   <div className="zoneSide">
    <section>
     <div className="zoneHead"><h3>Mobile money by network</h3></div>
     {[['MTN','MTN'],['Telecel','TELECEL'],['AirtelTigo','AIRTELTIGO']].map(([n,k])=>(
      <div className="networkRow" key={n}><NetworkBadge net={n}/><span className="netName">{n}</span><b>{netTotal(k)}</b></div>))}
    </section>
    <section>
     <div className="zoneHead"><h3>Settlements</h3>
      <Link href="/dashboard/balances">View all</Link></div>
     {pays.length?<>
      <span className="bandLabel">Latest payout</span>
      <div className="activityRow"><div><b>{pays[0].id}</b><small>{pays[0].status}</small></div>
       <b>{money(pays[0].net)}</b></div>
      <p><Link href="/dashboard/payouts">Request payout</Link></p></>
     :<><Empty text="No payouts yet"/>
      <p><Link href="/dashboard/payouts">Request payout</Link></p></>}
    </section>
   </div>
  </div>
 </div>);}
