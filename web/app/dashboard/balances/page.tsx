'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {Card,Empty} from '@/components/ui';
import {api,Settings} from '@/lib/api';
export default function Page(){
 const [s,setS]=useState<Settings|null>(null);
 useEffect(()=>{api('/api/settings').then(r=>r.ok&&setS(r.data));},[]);
 const stats=[['Available balance','GH₵ 0.00','Ready to withdraw'],
  ['Pending settlement','GH₵ 0.00','Nothing pending'],
  ['Settlement schedule',s?s.settlement:'—','Set by InstantPay admin'],
  ['Payout mode',s?s.payoutMode:'—',s&&s.instantEnabled?'Instant available':'Standard']];
 return(<>
  <div className="grid">{stats.map(([k,v,sub])=>(
   <div className="card stat statCard" key={k}><div className="k">{k}</div>
   <div className="v">{v}</div><div className="s">{sub}</div></div>))}</div>
  <Card title="Settlements"><p className="muted">Collections settle into your payout
   balance, net of deposit commission deducted immediately. Settlement history
   appears here once money moves.</p>
   <Empty text="No settlements yet"/>
   <p style={{marginTop:16}}><Link className="btn" href="/dashboard/payouts">Request payout</Link></p>
  </Card>
 </>);
}
