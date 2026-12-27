'use client';
import {useEffect,useState} from 'react';
import {Card,Empty} from '@/components/ui';
import {api} from '@/lib/api';
export default function AdminPayouts(){
 const [rows,setRows]=useState<any[]>([]);
 useEffect(()=>{api('/api/payouts').then(r=>r.ok&&setRows(r.data));},[]);
 return(<Card title="Payout queue">{rows.length?rows.map((p:any)=>(
  <p className="muted" key={p.id}>GH₵ {p.amount} · {p.phone} · {p.status}</p>))
  :<Empty text="No payouts yet"/>}</Card>);
}
