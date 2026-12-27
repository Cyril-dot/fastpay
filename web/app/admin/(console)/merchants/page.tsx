'use client';
import {useEffect,useState} from 'react';
import {Card,Empty} from '@/components/ui';
import {api} from '@/lib/api';
export default function Merchants(){
 const [rows,setRows]=useState<[string,any][]>([]);
 useEffect(()=>{api('/api/settings').then(r=>r.ok&&
  setRows(Object.entries(r.data.merchantCommissions||{})));},[]);
 return(<Card title="Merchants">{rows.length?rows.map(([id,c])=>(
  <p className="muted" key={id}>{id} · deposit {c.depositPct??'default'}% ·
   withdrawal {c.withdrawalPct??'default'}%</p>))
  :<Empty text="No merchants with custom commission yet"/>}</Card>);
}
