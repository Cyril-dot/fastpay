'use client';
import {useEffect,useState} from 'react';
import {Card,Empty} from '@/components/ui';
import {api} from '@/lib/api';
type Link={amount:number;desc:string;ref:string;url:string;status?:string;
 live?:boolean;createdAt:string};
export default function Links(){
 const [amount,setAmount]=useState('');const [desc,setDesc]=useState('');
 const [links,setLinks]=useState<Link[]>([]);const [copied,setCopied]=useState('');
 const [msg,setMsg]=useState('');
 const [origin,setOrigin]=useState('https://fastpay-pi.vercel.app');
 const load=()=>api('/api/payment-links').then(r=>r.ok&&setLinks(r.data.links||[]));
 useEffect(()=>{setOrigin(window.location.origin);load();},[]);
 const full=(url:string)=>url.startsWith('http')?url:origin+url;
 async function create(){
  const r=await api('/api/payment-links',{method:'POST',
   body:JSON.stringify({amount:+amount,desc})});
  if(r.ok){setMsg('Payment link created');
   setAmount('');setDesc('');load();}
  else setMsg(r.data.error||'Could not create link');}
 async function copy(url:string){
  const text=full(url);
  try{await navigator.clipboard.writeText(text);}
  catch{const t=document.createElement('textarea');t.value=text;
   document.body.appendChild(t);t.select();document.execCommand('copy');t.remove();}
  setCopied(url);setTimeout(()=>setCopied(''),2000);}
 async function remove(ref:string){
  await api('/api/payment-links',{method:'DELETE',body:JSON.stringify({ref})});load();}
 return(<>
  <div className="pageHead"><h2>Payment links</h2></div>
  {msg&&<div className="toast" role="status">{msg}</div>}
  <Card title="Create payment link">
   <div className="setgrid">
    <label>Amount (GH₵)<input className="inp" type="number" min="1" inputMode="decimal"
     value={amount} onChange={e=>setAmount(e.target.value)} placeholder="250"/></label>
    <label>Description<input className="inp" value={desc}
     onChange={e=>setDesc(e.target.value)} placeholder="Order #4471"/></label>
   </div>
   <div className="saveBar"><button className="btn" onClick={create}>Create link</button></div>
  </Card>
  <Card title="Your links">
   {links.length?<div className="linkList">{links.map(l=>(
    <div key={l.ref} className="linkRow">
     <div className="linkTop">
      <strong className="linkAmount">GH₵ {Number(l.amount).toFixed(2)}</strong>
      <span className="linkDesc">{l.desc||'Payment'}</span>
      <span className={`statusPill ${l.live?'pillOk':'pillWarn'}`}>
       {l.live?'Live':'Test'}</span>
     </div>
     <div className="linkMeta">
      <code>{l.ref}</code>
      <span>{l.status||'active'}</span>
     </div>
     <div className="linkUrl"><code>{full(l.url)}</code></div>
     <div className="linkActions">
      <button className="btn ghost btnSm" onClick={()=>copy(l.url)}>
       {copied===l.url?'Copied':'Copy'}</button>
      <a className="btn ghost btnSm" href={full(l.url)}
       target="_blank" rel="noreferrer">Open</a>
      <button className="btn ghost btnSm linkDelete"
       onClick={()=>remove(l.ref)}>Delete</button>
     </div>
    </div>))}
   </div>:<Empty text="No payment links yet"/>}
  </Card>
 </>);
}
