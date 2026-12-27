'use client';
import {useState} from 'react';
import {Card} from '@/components/ui';
export default function Settings(){
 const [msg,setMsg]=useState('');
 return(<Card title="Business settings">
  {msg&&<div className="toast">{msg}</div>}
  <label>Business name<input className="inp"/></label>
  <label>Payout MoMo number<input className="inp" placeholder="0244123456"/></label>
  <label>Webhook URL<input className="inp" placeholder="https://yourshop.example/webhook"/></label>
  <button className="btn" onClick={()=>setMsg('Saved on this device')}>Save</button>
 </Card>);
}
