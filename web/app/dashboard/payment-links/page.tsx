'use client';
import {useEffect,useState} from 'react';
import {Card,Empty} from '@/components/ui';
type Link={amount:string;desc:string;ref:string;url:string;created:string};
export default function Links(){
 const [amount,setAmount]=useState('');const [desc,setDesc]=useState('');
 const [links,setLinks]=useState<Link[]>([]);const [copied,setCopied]=useState('');
 const [msg,setMsg]=useState('');
 useEffect(()=>{try{setLinks(JSON.parse(localStorage.getItem('ip_links')||'[]'));}catch{}},[]);
 function create(){
  if(!amount||+amount<=0){setMsg('Enter an amount first.');return;}
  const ref='IP-'+Date.now().toString(36).toUpperCase()+'-'+Math.random().toString(36).slice(2,6).toUpperCase();
  const url=location.origin+'/pay?amount='+encodeURIComponent(amount)
   +'&ref='+encodeURIComponent(ref)
   +(desc.trim()?'&desc='+encodeURIComponent(desc.trim()):'');
  const next=[{amount,desc:desc.trim(),ref,url,created:new Date().toISOString()},...links];
  setLinks(next);localStorage.setItem('ip_links',JSON.stringify(next));
  setMsg('Payment link created — share it, customer pays by MoMo prompt.');
 }
 function copy(url:string){navigator.clipboard?.writeText(url);setCopied(url);}
 function remove(ref:string){const next=links.filter(l=>l.ref!==ref);
  setLinks(next);localStorage.setItem('ip_links',JSON.stringify(next));}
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
   <p className="muted" style={{marginTop:12}}>Links are saved on this device.</p>
  </Card>
 </>);
}
