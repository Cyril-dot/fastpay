'use client';
import {useState} from 'react';
import {Card,Empty} from '@/components/ui';
export default function Links(){
 const [amount,setAmount]=useState('');const [link,setLink]=useState('');
 return(<><Card title="Create payment link">
  <label>Amount (GH₵)<input className="inp" type="number" value={amount}
   onChange={e=>setAmount(e.target.value)} placeholder="250"/></label>
  <button className="btn" onClick={()=>setLink(
   location.origin+'/pay?amount='+amount)}>Create link</button>
  {link&&<p className="muted" style={{wordBreak:'break-all'}}>{link}</p>}
 </Card>
 <Card title="Your links">{link?<p className="muted">{link}</p>
  :<Empty text="No payment links yet"/>}</Card></>);
}
