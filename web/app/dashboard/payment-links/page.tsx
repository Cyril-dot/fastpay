'use client';
import {useEffect,useState} from 'react';
import {Card,Empty} from '@/components/ui';
import {api} from '@/lib/api';
type Link={amount:number;desc:string;ref:string;url:string;createdAt:string};
export default function Links(){
 const [amount,setAmount]=useState('');const [desc,setDesc]=useState('');
 const [links,setLinks]=useState<Link[]>([]);const [copied,setCopied]=useState('');
 const [msg,setMsg]=useState('');
 const load=()=>api('/api/payment-links').then(r=>r.ok&&setLinks(r.data.links||[]));
 useEffect(()=>{load();},[]);
 async function create(){
  const r=await api('/api/payment-links',{method:'POST',
   body:JSON.stringify({amount:+amount,desc})});
  if(r.ok){setMsg('Payment link created — share it, customer pays by MoMo prompt.');
   setAmount('');setDesc('');load();}
  else setMsg(r.data.error||'Could not create link');}
 function copy(url:string){navigator.clipboard?.writeText(location.origin+url);setCopied(url);}
 async function remove(ref:string){
  await api('/api/payment-links',{method:'DELETE',body:JSON.stringify({ref})});load();}
 return(<>
  <div className="pageHead"><h2>Payment links</h2>
   <p>Create a link, share it anywhere — customer pays by direct MoMo prompt.</p></div>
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
   {links.length?links.map(l=>(
    <div key={l.ref} style={{padding:'14px 0',borderBottom:'1px solid #eaecf0'}}>
     <b>GH₵ {Number(l.amount).toFixed(2)}</b>
     <span className="muted"> · {l.desc||'Payment'} · {l.ref}</span>
     <p className="muted" style={{wordBreak:'break-all',margin:'6px 0'}}>{l.url}</p>
     <div className="devRow">
      <button className="btn ghost btnSm" onClick={()=>copy(l.url)}>
       {copied===l.url?'Copied':'Copy link'}</button>
      <a className="btn ghost btnSm" href={l.url} target="_blank" rel="noreferrer">Open</a>
      <button className="btn danger btnSm" onClick={()=>remove(l.ref)}>Delete</button>
     </div>
    </div>))
   :<Empty text="No payment links yet — create your first above"/>}
  </Card>
 </>);
}
