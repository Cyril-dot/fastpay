'use client';
import {useEffect,useState} from 'react';
import {Card,Empty} from '@/components/ui';
import {api,Settings} from '@/lib/api';
export default function AdminSettings(){
 const [s,setS]=useState<Settings|null>(null);
 const [loadErr,setLoadErr]=useState('');
 const [msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
 const [busy,setBusy]=useState('');
 const [merchant,setMerchant]=useState('');
 const [mc,setMc]=useState({depositPct:'',withdrawalPct:'',withdrawalFlatFee:''});
 const [secrets,setSecrets]=useState({providerApiKey:'',providerSecret:'',
  providerBaseUrl:'',webhookSecret:'',merchantWebhookUrl:''});
 const [secretStatus,setSecretStatus]=useState<any>(null);
 const [keys,setKeys]=useState<any[]>([]);const [newKey,setNewKey]=useState('');
 const [copied,setCopied]=useState(false);const [gwPct,setGwPct]=useState('');
 const loadKeys=()=>api('/api/keys').then(r=>r.ok&&setKeys(r.data.keys||[]));
 useEffect(()=>{
  api('/api/settings').then(r=>r.ok?setS(r.data)
   :setLoadErr('Could not load settings — check the backend, then sign in as admin.'));
  api('/api/secrets').then(r=>r.ok&&setSecretStatus(r.data));
  loadKeys();
 },[]);
 if(!s)return(<>
  <div className="pageHead"><h2>Settings</h2>
   <p>Payout mode, commissions, provider keys and API keys.</p></div>
  {loadErr?<div className="toast err">{loadErr}</div>
   :<Card><p className="muted">Loading settings…</p></Card>}</>);
 const num=(k:keyof Settings)=>(e:React.ChangeEvent<HTMLInputElement>)=>
  setS({...s,[k]:parseFloat(e.target.value)||0});
 const fail=(what:string)=>setMsg({ok:false,
  text:what+' failed — sign in as admin again.'});
 async function saveSettings(){
  setBusy('settings');setMsg(null);
  const r=await api('/api/settings',{method:'PUT',body:JSON.stringify(s)});
  setBusy('');
  if(r.ok){setS(r.data);setMsg({ok:true,text:'Settings saved to backend.'});}
  else fail('Save');
 }
 async function saveMerchant(){
  if(!merchant.trim()){setMsg({ok:false,text:'Enter a merchant ID first.'});return;}
  setBusy('merchant');setMsg(null);
  const all={...(s!.merchantCommissions||{})};
  const entry:any={};
  if(mc.depositPct)entry.depositPct=parseFloat(mc.depositPct);
  if(mc.withdrawalPct)entry.withdrawalPct=parseFloat(mc.withdrawalPct);
  if(mc.withdrawalFlatFee)entry.withdrawalFlatFee=parseFloat(mc.withdrawalFlatFee);
  all[merchant.trim()]=entry;
  const r=await api('/api/settings',{method:'PUT',
   body:JSON.stringify({merchantCommissions:all})});
  setBusy('');
  if(r.ok){setS(r.data);setMerchant('');
   setMc({depositPct:'',withdrawalPct:'',withdrawalFlatFee:''});
   setMsg({ok:true,text:'Merchant commission saved.'});}
  else fail('Save');
 }
 async function removeMerchant(id:string){
  setBusy('rm-'+id);setMsg(null);
  const all={...(s!.merchantCommissions||{})};delete all[id];
  const r=await api('/api/settings',{method:'PUT',
   body:JSON.stringify({merchantCommissions:all})});
  setBusy('');
  if(r.ok){setS(r.data);
   setMsg({ok:true,text:id+' back on platform default commission.'});}
  else fail('Remove');
 }
 async function saveSecrets(){
  setBusy('secrets');setMsg(null);
  const r=await api('/api/secrets',{method:'PUT',body:JSON.stringify(secrets)});
  setBusy('');
  if(r.ok){setSecretStatus(r.data);
   setSecrets({providerApiKey:'',providerSecret:'',providerBaseUrl:'',
    webhookSecret:'',merchantWebhookUrl:''});
   setMsg({ok:true,text:'Keys saved. Saved values are never shown again.'});}
  else fail('Save');
 }
 async function issue(mode:string){
  setBusy('key-'+mode);setMsg(null);setCopied(false);
  const r=await api('/api/keys',{method:'POST',body:JSON.stringify({mode})});
  setBusy('');
  if(r.ok){setNewKey(r.data.key);loadKeys();}
  else fail('Key issue');
 }
 async function revoke(k:any){
  const last4=String(k.key||'').slice(-4);
  setBusy('revoke-'+last4);setMsg(null);
  const r=await api('/api/keys',{method:'DELETE',
   body:JSON.stringify({last4,mode:k.mode})});
  setBusy('');
  if(r.ok){loadKeys();setMsg({ok:true,text:'Key revoked.'});}
  else fail('Revoke');
 }
 const gw=s.gateways?.onewallet||{enabled:true,commissionPct:null};
 async function saveGateway(patch:any){
  const next={...gw,...patch};setBusy('gateway');setMsg(null);
  const r=await api('/api/settings',{method:'PUT',body:JSON.stringify({
   selectedGateway:'onewallet',gateways:{onewallet:next}})});
  setBusy('');
  if(r.ok){setS(r.data);setMsg({ok:true,text:next.enabled
   ?'One Wallet ON — selected gateway, payments route here.'
   :'One Wallet OFF — payments return provider disabled, nothing substituted.'});}
  else fail('Gateway save');
 }
 async function testGateway(){
  setBusy('gwtest');setMsg(null);
  const r=await api('/api/gateways/test',{method:'POST',
   body:JSON.stringify({gateway:'onewallet'})});
  setBusy('');
  setMsg({ok:!!r.data.ok,text:r.data.message||'Test failed — sign in as admin again.'});
 }
 const sec=(k:keyof typeof secrets,label:string,type='password',ph='')=>(
  <label key={k}>{label}
   {secretStatus&&<span className={`statusPill ${secretStatus[k]==='set'
     ?'pillOk':'pillWarn'}`} style={{marginLeft:8}}>
     {secretStatus[k]==='set'?'Set':'Not set'}</span>}
   <input className="inp" type={type} placeholder={ph} autoComplete="off"
    value={secrets[k]} onChange={e=>setSecrets({...secrets,[k]:e.target.value})}/>
  </label>);
 const overrides=Object.entries(s.merchantCommissions||{});
 return(<>
  <div className="pageHead"><h2>Settings</h2>
   <p>Payout mode, commissions, provider keys and API keys.
    Changes apply on save — no redeploy.</p></div>
  {msg&&<div className={msg.ok?'toast ok':'toast err'} role="status">{msg.text}</div>}

  <Card title="Active gateway — applies to all merchants">
   <p className="secDesc">Admin picks the gateway every merchant payment
    routes through. Selected = active, never substituted. Keys and webhook
    secret are set here per gateway — merchants never see the gateway name
    or its keys.</p>
   <div className="toggleRow">
    <div><b>One Wallet</b>
     <small>{gw.enabled?'ON — selected, payments route here. Direct MoMo push, MTN / Telecel / AirtelTigo.'
      :'OFF — payments honestly return provider disabled.'}
      {secretStatus?.providerApiKey==='set'?' Key set.':' No key set yet.'}</small></div>
    <label className="switch" aria-label="One Wallet enabled">
     <input type="checkbox" checked={gw.enabled} disabled={busy==='gateway'}
      onChange={e=>saveGateway({enabled:e.target.checked})}/><i/></label>
   </div>
   <div className="setgrid" style={{marginTop:14}}>
    <label>Gateway commission override (%)<input className="inp" type="number" step="0.1" min="0"
     value={gwPct} placeholder={gw.commissionPct===null||gw.commissionPct===undefined
      ?'Platform default':String(gw.commissionPct)}
     onChange={e=>setGwPct(e.target.value)}/></label>
   </div>
   <div className="saveBar">
    <button className="btn ghost" disabled={busy==='gateway'}
     onClick={()=>saveGateway({commissionPct:gwPct===''?null:parseFloat(gwPct)})}>
     Save gateway commission</button>
    <button className="btn" disabled={busy==='gwtest'} onClick={testGateway}>
     {busy==='gwtest'?'Testing…':'Test connection'}</button>
   </div>
  </Card>

  <Card title="Gateway credentials & webhook secret">
   <p className="secDesc">One Wallet rail keys, set here in admin — never in
    env, never shown again after saving. Blank fields keep their saved value.</p>
   <div className="setgrid">
    {sec('providerApiKey','Provider API key')}
    {sec('providerSecret','Provider API secret')}
    {sec('providerBaseUrl','Provider base URL','text','https://www.onenwallet.com/v1')}
    {sec('webhookSecret','Webhook secret')}
    {sec('merchantWebhookUrl','Merchant webhook URL','text','https://merchant.example.com/webhook')}
   </div>
   <p className="secDesc">Webhook endpoint — register this URL with the
    gateway provider: <code>https://fastpay-ohhb.onrender.com/api/webhook</code></p>
   <div className="saveBar">
    <button className="btn" disabled={busy==='secrets'} onClick={saveSecrets}>
     {busy==='secrets'?'Saving…':'Save keys'}</button>
    <p className="muted">No provider key = payments honestly return
     provider not configured.</p>
   </div>
  </Card>

  <Card title="Payout & commission">
   <p className="secDesc">Platform defaults for every merchant.
    Deposit commission is deducted immediately when money enters —
    merchants are credited net only.</p>
   <div className="setgrid">
    <label>Payout mode<select className="inp" value={s.payoutMode}
     onChange={e=>setS({...s,payoutMode:e.target.value})}>
     <option value="manual">Manual</option>
     <option value="scheduled">Scheduled</option>
     <option value="instant">Instant</option></select></label>
    <label>Settlement<select className="inp" value={s.settlement}
     onChange={e=>setS({...s,settlement:e.target.value})}>
     <option>Same day</option><option>T+1</option><option>T+2</option>
     <option>Weekly</option></select></label>
    <label>Deposit commission (%)<input className="inp" type="number" step="0.1" min="0"
     value={s.payinCommissionPct} onChange={num('payinCommissionPct')}/></label>
    <label>Withdrawal commission (%)<input className="inp" type="number" step="0.1" min="0"
     value={s.payoutCommissionPct} onChange={num('payoutCommissionPct')}/></label>
    <label>Withdrawal flat fee (GH₵)<input className="inp" type="number" step="0.5" min="0"
     value={s.payoutFlatFee} onChange={num('payoutFlatFee')}/></label>
    <label>Instant extra fee (%)<input className="inp" type="number" step="0.1" min="0"
     value={s.instantFeePct} onChange={num('instantFeePct')}/></label>
    <label>Minimum payout (GH₵)<input className="inp" type="number" min="0"
     value={s.minPayout} onChange={num('minPayout')}/></label>
    <label>Auto-approve limit (GH₵)<input className="inp" type="number" min="0"
     value={s.autoApproveLimit} onChange={num('autoApproveLimit')}/></label>
   </div>
   <div className="toggleRow">
    <div><b>Offer instant payout</b>
     <small>Merchants can choose instant for the extra fee above.
      Never compulsory.</small></div>
    <label className="switch" aria-label="Offer instant payout">
     <input type="checkbox" checked={s.instantEnabled}
      onChange={e=>setS({...s,instantEnabled:e.target.checked})}/><i/></label>
   </div>
   <div className="saveBar">
    <button className="btn" disabled={busy==='settings'} onClick={saveSettings}>
     {busy==='settings'?'Saving…':'Save settings'}</button>
    <p className="muted">Applies to new payments and payouts.</p>
   </div>
  </Card>

  <Card title="Commission per merchant">
   <p className="secDesc">Override the platform rates for one merchant.
    Leave a field blank to keep the platform default for it.</p>
   <div className="setgrid">
    <label>Merchant ID<input className="inp" value={merchant}
     onChange={e=>setMerchant(e.target.value)} placeholder="merchant-id"/></label>
    <label>Deposit commission (%)<input className="inp" type="number" step="0.1" min="0"
     value={mc.depositPct} placeholder="Default"
     onChange={e=>setMc({...mc,depositPct:e.target.value})}/></label>
    <label>Withdrawal commission (%)<input className="inp" type="number" step="0.1" min="0"
     value={mc.withdrawalPct} placeholder="Default"
     onChange={e=>setMc({...mc,withdrawalPct:e.target.value})}/></label>
    <label>Withdrawal flat fee (GH₵)<input className="inp" type="number" step="0.5" min="0"
     value={mc.withdrawalFlatFee} placeholder="Default"
     onChange={e=>setMc({...mc,withdrawalFlatFee:e.target.value})}/></label>
   </div>
   <div className="saveBar">
    <button className="btn" disabled={busy==='merchant'} onClick={saveMerchant}>
     {busy==='merchant'?'Saving…':'Save merchant commission'}</button>
   </div>
   {overrides.length?(
    <table className="admTable" style={{marginTop:18}}><thead><tr>
     <th>Merchant</th><th>Deposit</th><th>Withdrawal</th><th>Flat fee</th><th></th>
    </tr></thead><tbody>
     {overrides.map(([id,c]:any)=>(
      <tr key={id}>
       <td className="cellMain"><b>{id}</b></td>
       <td data-label="Deposit">{c.depositPct===undefined?'Default':c.depositPct+'%'}</td>
       <td data-label="Withdrawal">{c.withdrawalPct===undefined?'Default':c.withdrawalPct+'%'}</td>
       <td data-label="Flat fee">{c.withdrawalFlatFee===undefined
        ?'Default':'GH₵ '+Number(c.withdrawalFlatFee).toFixed(2)}</td>
       <td data-label="Action"><span className="rowActions">
        <button className="btn danger btnXs" disabled={busy==='rm-'+id}
         onClick={()=>removeMerchant(id)}>
         {busy==='rm-'+id?'Removing…':'Remove'}</button>
       </span></td>
      </tr>))}
    </tbody></table>)
   :<Empty text="No merchant overrides yet — everyone is on platform default"/>}
  </Card>

  <Card title="InstantPay API keys">
   <p className="secDesc">Issue <code>ip_live_…</code> / <code>ip_test_…</code>
    merchant keys. A key is shown once and stored hashed — copy it into the
    merchant's server environment, never browser code.</p>
   <div className="devRow">
    <button className="btn" disabled={busy==='key-live'} onClick={()=>issue('live')}>
     {busy==='key-live'?'Issuing…':'Issue ip_live key'}</button>
    <button className="btn ghost" disabled={busy==='key-test'} onClick={()=>issue('test')}>
     {busy==='key-test'?'Issuing…':'Issue ip_test key'}</button>
   </div>
   {newKey&&(<div className="keyNew">
    <code>{newKey}</code>
    <button className="btn ghost" onClick={()=>{
     navigator.clipboard?.writeText(newKey);setCopied(true);}}>
     {copied?'Copied':'Copy key'}</button>
   </div>)}
   {keys.length?(
    <table className="admTable" style={{marginTop:18}}><thead><tr>
     <th>Key</th><th>Mode</th><th>Created</th><th>Status</th><th></th>
    </tr></thead><tbody>
     {keys.map((k:any,i:number)=>(
      <tr key={i}>
       <td className="cellMain mono">{k.key}</td>
       <td data-label="Mode"><span className={k.mode==='live'?'pillLive':'pillTest'}>
        {k.mode}</span></td>
       <td data-label="Created">{k.createdAt
        ?new Date(k.createdAt).toLocaleDateString():'—'}</td>
       <td data-label="Status"><span className={`statusPill ${k.revoked
        ?'pillBad':'pillOk'}`}>{k.revoked?'Revoked':'Active'}</span></td>
       <td data-label="Action"><span className="rowActions">
        {!k.revoked&&<button className="btn danger btnXs"
         disabled={busy==='revoke-'+String(k.key||'').slice(-4)}
         onClick={()=>revoke(k)}>Revoke</button>}
       </span></td>
      </tr>))}
    </tbody></table>)
   :<div style={{marginTop:16}}>
     <Empty text="No API keys issued yet"/></div>}
  </Card>
 </>);
}
