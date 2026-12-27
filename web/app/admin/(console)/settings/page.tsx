'use client';
import {useEffect,useState} from 'react';
import {Card} from '@/components/ui';
import {api,Settings} from '@/lib/api';
export default function AdminSettings(){
 const [s,setS]=useState<Settings|null>(null);
 const [msg,setMsg]=useState('');
 const [merchant,setMerchant]=useState('');
 const [mc,setMc]=useState({depositPct:'',withdrawalPct:'',withdrawalFlatFee:''});
 const [secrets,setSecrets]=useState({providerApiKey:'',providerSecret:'',
  providerBaseUrl:'',webhookSecret:'',merchantWebhookUrl:''});
 const [keys,setKeys]=useState<any[]>([]);const [newKey,setNewKey]=useState('');
 useEffect(()=>{api('/api/settings').then(r=>r.ok&&setS(r.data));
  api('/api/keys').then(r=>r.ok&&setKeys(r.data.keys));},[]);
 if(!s)return <Card><p className="muted">Loading settings…</p></Card>;
 const num=(k:keyof Settings)=>(e:React.ChangeEvent<HTMLInputElement>) =>
  setS({...s,[k]:parseFloat(e.target.value)||0});
 async function saveSettings(){
  const r=await api('/api/settings',{method:'PUT',body:JSON.stringify(s)});
  setMsg(r.ok?'Settings saved to backend':'Save rejected — sign in as admin again');
 }
 async function saveMerchant(){
  if(!merchant){setMsg('Enter merchant ID');return;}
  const all={...(s!.merchantCommissions||{})};
  all[merchant]={};
  if(mc.depositPct)all[merchant].depositPct=parseFloat(mc.depositPct);
  if(mc.withdrawalPct)all[merchant].withdrawalPct=parseFloat(mc.withdrawalPct);
  if(mc.withdrawalFlatFee)all[merchant].withdrawalFlatFee=parseFloat(mc.withdrawalFlatFee);
  const r=await api('/api/settings',{method:'PUT',
   body:JSON.stringify({merchantCommissions:all})});
  if(r.ok)setS(r.data);
  setMsg(r.ok?'Merchant commission saved for '+merchant:'Save failed');
 }
 async function saveSecrets(){
  const r=await api('/api/secrets',{method:'PUT',body:JSON.stringify(secrets)});
  setMsg(r.ok?'Keys saved — provider key: '+r.data.providerApiKey+
   ', webhook: '+r.data.webhookSecret:'Save failed — sign in as admin again');
 }
 async function issue(mode:string){
  const r=await api('/api/keys',{method:'POST',body:JSON.stringify({mode})});
  if(r.ok){setNewKey(r.data.key);
   api('/api/keys').then(x=>x.ok&&setKeys(x.data.keys));}
  else setMsg('Key issue failed — sign in as admin again');
 }
 const sec=(k:keyof typeof secrets,label:string,type='password',ph='')=>(
  <label>{label}<input className="inp" type={type} placeholder={ph}
   value={secrets[k]} onChange={e=>setSecrets({...secrets,[k]:e.target.value})}/></label>);
 return(<>
  {msg&&<div className="toast">{msg}</div>}
  <Card title="Payout & commission">
   <div className="setgrid">
    <label>Payout mode<select className="inp" value={s.payoutMode}
     onChange={e=>setS({...s,payoutMode:e.target.value})}>
     <option value="manual">Manual</option><option value="scheduled">Scheduled</option>
     <option value="instant">Instant</option></select></label>
    <label>Settlement<select className="inp" value={s.settlement}
     onChange={e=>setS({...s,settlement:e.target.value})}>
     <option>Same day</option><option>T+1</option><option>T+2</option><option>Weekly</option>
     </select></label>
    <label>Deposit commission (%)<input className="inp" type="number" step="0.1"
     value={s.payinCommissionPct} onChange={num('payinCommissionPct')}/></label>
    <label>Withdrawal commission (%)<input className="inp" type="number" step="0.1"
     value={s.payoutCommissionPct} onChange={num('payoutCommissionPct')}/></label>
    <label>Withdrawal flat fee (GH₵)<input className="inp" type="number" step="0.5"
     value={s.payoutFlatFee} onChange={num('payoutFlatFee')}/></label>
    <label>Instant extra fee (%)<input className="inp" type="number" step="0.1"
     value={s.instantFeePct} onChange={num('instantFeePct')}/></label>
    <label>Minimum payout (GH₵)<input className="inp" type="number"
     value={s.minPayout} onChange={num('minPayout')}/></label>
    <label>Auto-approve limit (GH₵)<input className="inp" type="number"
     value={s.autoApproveLimit} onChange={num('autoApproveLimit')}/></label>
    <label>Offer instant payout<input className="inp" type="checkbox"
     checked={s.instantEnabled}
     onChange={e=>setS({...s,instantEnabled:e.target.checked})}/></label>
   </div>
   <p className="muted">Deposit commission is deducted immediately when money enters.</p>
   <button className="btn" onClick={saveSettings}>Save settings</button>
  </Card>
  <Card title="Commission per merchant">
   <div className="setgrid">
    <label>Merchant ID<input className="inp" value={merchant}
     onChange={e=>setMerchant(e.target.value)} placeholder="merchant-id"/></label>
    <label>Deposit commission (%)<input className="inp" type="number" step="0.1"
     value={mc.depositPct} onChange={e=>setMc({...mc,depositPct:e.target.value})}/></label>
    <label>Withdrawal commission (%)<input className="inp" type="number" step="0.1"
     value={mc.withdrawalPct} onChange={e=>setMc({...mc,withdrawalPct:e.target.value})}/></label>
    <label>Withdrawal flat fee (GH₵)<input className="inp" type="number" step="0.5"
     value={mc.withdrawalFlatFee}
     onChange={e=>setMc({...mc,withdrawalFlatFee:e.target.value})}/></label>
   </div>
   <button className="btn" onClick={saveMerchant}>Save merchant commission</button>
  </Card>
  <Card title="Provider keys & webhook secret">
   <p className="muted">Set here in admin. Saved values are never shown again.</p>
   <div className="setgrid">
    {sec('providerApiKey','Provider API key')}
    {sec('providerSecret','Provider API secret')}
    {sec('providerBaseUrl','Provider base URL','text','https://www.onenwallet.com/v1')}
    {sec('webhookSecret','Webhook secret')}
    {sec('merchantWebhookUrl','Merchant webhook URL','text','https://merchant.example.com/webhook')}
   </div>
   <button className="btn" onClick={saveSecrets}>Save keys</button>
  </Card>
  <Card title="InstantPay API keys">
   <p className="muted">Issue <code>ip_live_…</code> / <code>ip_test_…</code> merchant keys.</p>
   <p style={{display:'flex',gap:12,flexWrap:'wrap'}}>
    <button className="btn" onClick={()=>issue('live')}>Issue ip_live key</button>
    <button className="btn ghost" onClick={()=>issue('test')}>Issue ip_test key</button></p>
   {newKey&&<pre>{newKey}</pre>}
   {keys.map((k:any,i:number)=>(<p className="muted" key={i}>{k.key} · {k.mode}</p>))}
  </Card>
 </>);
}
