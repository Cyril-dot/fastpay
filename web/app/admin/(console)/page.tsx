'use client';
import {useEffect,useState} from 'react';
import {Card} from '@/components/ui';
import {api,Settings} from '@/lib/api';
export default function AdminHome(){
 const [s,setS]=useState<Settings|null>(null);
 useEffect(()=>{api('/api/settings').then(r=>r.ok&&setS(r.data));},[]);
 const stats=[['Deposit commission',s?s.payinCommissionPct+'%':'—'],
  ['Withdrawal commission',s?s.payoutCommissionPct+'% + GH₵'+s.payoutFlatFee:'—'],
  ['Payout mode',s?s.payoutMode:'—'],['Settlement',s?s.settlement:'—']];
 return(<div className="grid">{stats.map(([k,v])=>(
  <div className="card stat statCard" key={k}><div className="k">{k}</div>
  <div className="v" style={{fontSize:'1.4rem'}}>{v}</div></div>))}</div>);
}
