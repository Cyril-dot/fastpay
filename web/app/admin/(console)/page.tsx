'use client';
import {useEffect,useState} from 'react';
import {Card,Empty} from '@/components/ui';
import {api,Settings} from '@/lib/api';
import {IncomeChart} from '@/components/income';
export default function AdminHome(){
 const [s,setS]=useState<Settings|null>(null);
 // backend: checking | live | unreachable (network) | error (HTTP)
 const [backend,setBackend]=useState('checking');
 const [payouts,setPayouts]=useState<any[]>([]);
 useEffect(()=>{
  api('/api/settings').then(r=>{
   if(r.ok){setS(r.data);setBackend('live');}
   else setBackend(r.status===0?'unreachable':'error');});
  api('/api/payouts').then(r=>r.ok&&Array.isArray(r.data)&&setPayouts(r.data));
 },[]);
 const pending=payouts.filter(p=>
  ['pending_approval','queued','processing'].includes(p.status));
 const merchants=s?.merchantCommissions
  ?Object.keys(s.merchantCommissions).length:0;
 const stats:[string,string,string][]=[
  ['Volume (30 days)','GH₵ 0.00',''],
  ['Platform balance','GH₵ 0.00',''],
  ['Payouts pending',String(pending.length),
   pending.length?'':'Queue clear'],
  ['Merchants with custom commission',String(merchants),
   ''],
  ['Success rate','—',''],
  ['Deposit commission',s?s.payinCommissionPct+'%':'—',
   ''],
  ['Withdrawal commission',
   s?s.payoutCommissionPct+'% + GH₵'+s.payoutFlatFee:'—',
   ''],
  ['Settlement',s?`${s.settlement} · ${s.payoutMode}`:'—',
   s&&s.instantEnabled?'Instant offered':'Instant off']];
 const pill=(ok:boolean|null,label:string)=>(
  <span className={`statusPill ${ok===null?'pillNeutral':ok?'pillOk':'pillWarn'}`}>
   {label}</span>);
 const sysRow=(name:string,sub:string,node:React.ReactNode)=>(
  <div className="sysRow" key={name}>
   <span>{name}<small>{sub}</small></span>{node}</div>);
 return(<>
  <div className="pageHead"><h2>Overview</h2></div>
  <div className="grid statsGrid">{stats.map(([k,v,sub])=>(
   <div className="card stat statCard" key={k}><div className="k">{k}</div>
   <div className="v">{v}</div><div className="s">{sub}</div></div>))}</div>

  <IncomeChart title="Platform income (net)"/>

  <Card title="System status">
   <div className="sysRows">
    {sysRow('Backend','',
     pill(backend==='checking'?null:backend==='live',
      backend==='live'?'Live':backend==='checking'?'Checking…'
       :backend==='unreachable'?'Unreachable':'Error'))}
   </div>
  </Card>

  <Card title="Recent activity">
   <Empty text="No activity yet"/>
  </Card>
 </>);
}
