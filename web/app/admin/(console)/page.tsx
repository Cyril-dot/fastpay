'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {Card,Empty} from '@/components/ui';
import {api,Settings} from '@/lib/api';
import {IncomeChart} from '@/components/income';
const money=(n:any)=>'GH₵'+Number(n||0).toFixed(2);
export default function AdminHome(){
 const [s,setS]=useState<Settings|null>(null);
 const [st,setSt]=useState<any>(null);
 // backend: checking | live | unreachable (network) | error (HTTP)
 const [backend,setBackend]=useState('checking');
 useEffect(()=>{
  api('/api/settings').then(r=>{
   if(r.ok){setS(r.data);setBackend('live');}
   else setBackend(r.status===0?'unreachable':'error');});
  api('/api/admin/stats').then(r=>{if(r.ok)setSt(r.data);});
 },[]);
 const pending=st?.pendingPayouts??0;
 const merchants=s?.merchantCommissions
  ?Object.keys(s.merchantCommissions).length:0;
 const stats:[string,string,string][]=[
  ['Volume 30d',money(st?.volume30),st?st.payments+(st.payments===1?' payment':' payments'):''],
  ['Balance',money(st?.balance),
   st?'fee '+money(st.platform?.available):''],
  ['Payouts',String(pending),pending?'pending':'clear'],
  ['Custom rates',String(merchants),'merchants'],
  ['Success',st?.successRate==null?'—':st.successRate+'%',
   st?.terminal?st.succeeded+'/'+st.terminal:''],
  ['Deposit fee',s?s.payinCommissionPct+'%':'—',''],
  ['Withdrawal fee',
   s?s.payoutCommissionPct+'%+GH₵'+s.payoutFlatFee:'—',''],
  ['Settlement',s?s.settlement:'—',
   s?`${s.payoutMode}${s.instantEnabled?' · instant':''}`:'']];
 const pill=(ok:boolean|null,label:string)=>(
  <span className={`statusPill ${ok===null?'pillNeutral':ok?'pillOk':'pillWarn'}`}>
   {label}</span>);
 const sysRow=(name:string,sub:string,node:React.ReactNode)=>(
  <div className="sysRow" key={name}>
   <span>{name}<small>{sub}</small></span>{node}</div>);
 const recent:any[]=st?.recent||[];
 return(<>
  <div className="pageHead"><h2>Overview</h2></div>
  {pending>0&&<div className="withdrawAlert" role="alert">
   <span className="withdrawAlertIcon" aria-hidden="true">!</span>
   <div className="withdrawAlertText">
    <b>{pending} withdrawal{pending===1?'':'s'} awaiting approval</b>
    <small>{money(st?.pendingWithdrawalNet)} net to pay · approve before any money is sent</small>
   </div>
   <Link href="/admin/payouts" className="btn withdrawAlertBtn">Review</Link>
  </div>}
  <div className="grid statsGrid">{stats.map(([k,v,sub])=>(
   <div className="card stat statCard" key={k}><div className="k">{k}</div>
   <div className="v">{v}</div><div className="s">{sub}</div></div>))}</div>

  <IncomeChart title="Platform income (net)" entries={st?.transactions||[]}/>

  <Card title="System status">
   <div className="sysRows">
    {sysRow('Backend','',
     pill(backend==='checking'?null:backend==='live',
      backend==='live'?'Live':backend==='checking'?'Checking…'
       :backend==='unreachable'?'Unreachable':'Error'))}
   </div>
  </Card>

  <Card title="Recent activity">
   {recent.length?recent.map((t,i)=>(
    <div className="activityRow" key={t.reference+i}><div>
     <b>{t.kind==='payout'?'Payout · ':t.kind==='refund'?'Refund · ':''}{t.reference}</b>
     <small>{[t.merchant,t.network,t.status,
      t.at?new Date(t.at).toLocaleString():''].filter(Boolean).join(' · ')}</small></div>
     <div style={{textAlign:'right'}}><b>{t.net<0?'−':'+'}{money(Math.abs(t.net))}</b>
     {t.kind==='deposit'&&<small>paid {money(t.customerPaid??t.gross)}
      {t.providerFee!=null?' · provider fee '+money(t.providerFee):''}
      {' · credit '+money(t.providerCredit??t.gross)}
      {' · InstantPay commission '+money(t.fee)}
      {t.commissionPct!=null?' ('+t.commissionPct+'%)':''}</small>}</div>
    </div>))
   :<Empty text="No activity yet"/>}
  </Card>
 </>);
}
