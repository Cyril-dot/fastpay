'use client';
import {useCallback,useEffect,useState} from 'react';
import {Card,Logo} from '@/components/ui';
import {api,clearToken,getToken,isApproved} from '@/lib/api';

const LABEL:Record<string,string>={application_pending:'Application submitted',
 pending_review:'Pending review',rejected:'Rejected',verified:'Approved'};
const PILL:Record<string,string>={application_pending:'pillWarn',
 pending_review:'pillWarn',rejected:'pillBad',verified:'pillOk'};

export default function Pending(){
 const [me,setMe]=useState<any>(null);const [msg,setMsg]=useState('');
 const [busy,setBusy]=useState(false);
 const [f,setF]=useState({businessName:'',ghanaCard:'',registration:''});
 const load=useCallback(async()=>{
  if(!getToken('ip_merchant_token')){location.replace('/login');return;}
  const r=await api('/api/auth/me');
  if(r.status===401||r.status===403){clearToken('ip_merchant_token');
   location.replace('/login');return;}
  if(!r.ok){setMsg(r.data.error||'Could not load — retry.');return;}
  if(isApproved(r.data.merchant)){location.replace('/dashboard');return;}
  setMe(r.data.merchant);
  setF(s=>({...s,businessName:s.businessName||r.data.merchant.businessName||''}));
 },[]);
 useEffect(()=>{load();},[load]);
 // Approved while waiting -> dashboard (CediLink waiting page logic).
 useEffect(()=>{const t=setInterval(load,30000);return ()=>clearInterval(t);},[load]);
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setMsg('');
  const r=await api('/api/verification',{method:'POST',body:JSON.stringify(f)});
  setBusy(false);
  if(r.ok){setMsg('Submitted');load();}
  else setMsg(r.data.error||'Could not submit');}
 const signOut=()=>{clearToken('ip_merchant_token');location.href='/login';};
 if(!me)return(<div className="pendingWrap"><Logo/>
  {msg?<><div className="toast err">{msg}</div>
   <button className="btn ghost" onClick={load}>Retry</button></>
   :<p className="muted">Checking session…</p>}</div>);
 const v=me.verification||{};const status=v.status||'application_pending';
 const due=me.application?.review_due_at;
 const needDocs=status==='application_pending'||status==='rejected';
 const steps:[string,string][]=[
  ['Application submitted','done'],
  ['Documents',needDocs?'now':'done'],
  ['Admin review',status==='pending_review'?'now':''],
  ['Approved','']];
 return(<div className="pendingWrap">
  <div className="pendingTop"><Logo/>
   <button className="btn ghost btnSm" onClick={signOut}>Sign out</button></div>
  <div className="pageHead"><h2>Pending review</h2></div>
  {msg&&<div className="toast">{msg}</div>}
  <Card>
   <div className="pendingHead"><b>{me.businessName}</b>
    <span className={'statusPill '+(PILL[status]||'pillNeutral')}>
     {LABEL[status]||status.replace(/_/g,' ')}</span></div>
   <div className="pendingRows">
    <div><span>Email</span><b>{me.email}</b></div>
    <div><span>Phone</span><b>{me.phone}</b></div>
    <div><span>Submitted</span><b>{new Date(me.createdAt).toLocaleDateString('en-GB')}</b></div>
    <div><span>Decision due</span><b>{due?new Date(due).toLocaleDateString('en-GB'):'—'}</b></div>
    {v.ghanaCardMasked&&<div><span>Ghana Card</span><b>{v.ghanaCardMasked}</b></div>}
    {status==='rejected'&&v.reason&&<div><span>Reason</span><b>{v.reason}</b></div>}
   </div>
   <ol className="pendingSteps">
    {steps.map(([label,state],i)=>(<li key={label} className={state}>
     <span className="stepDot">{state==='done'?'✓':i+1}</span>{label}</li>))}
   </ol>
  </Card>
  {needDocs&&<Card title={status==='rejected'?'Resubmit documents':'Documents'}>
   <form onSubmit={submit}>
    <div className="setgrid">
     <label>Business name<input className="inp" required value={f.businessName}
      onChange={e=>setF({...f,businessName:e.target.value})}/></label>
     <label>Ghana Card number<input className="inp" required value={f.ghanaCard}
      onChange={e=>setF({...f,ghanaCard:e.target.value})} placeholder="GHA-XXXXXXXXX-X"/></label>
     <label>Business registration<input className="inp" value={f.registration}
      onChange={e=>setF({...f,registration:e.target.value})} placeholder="Optional"/></label>
    </div>
    <button className="btn" style={{marginTop:16}} disabled={busy}>
     {busy?'Submitting…':'Submit'}</button>
   </form>
  </Card>}
  {status==='pending_review'&&<button className="btn ghost" onClick={load}>Check status</button>}
 </div>);
}
