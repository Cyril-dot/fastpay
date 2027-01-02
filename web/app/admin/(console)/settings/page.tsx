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
  providerBaseUrl:'',merchantWebhookUrl:'',dutchApiKey:'',
  dutchBusinessId:'',dutchWebhookSecret:''});
 const [secretStatus,setSecretStatus]=useState<any>(null);
 const [keys,setKeys]=useState<any[]>([]);const [newKey,setNewKey]=useState('');
 const [copied,setCopied]=useState(false);const [gwPct,setGwPct]=useState<Record<string,string>>({});
 const [tab,setTab]=useState('gateways');
 const [sms,setSms]=useState<any>(null);
 const [smsKey,setSmsKey]=useState('');const [testPhone,setTestPhone]=useState('');
 const [sandbox,setSandbox]=useState(true);
 const [sample,setSample]=useState({amount:'50.00',business:'Test Shop',
  reference:'IP-ABC123',network:'MTN'});
 const [testResult,setTestResult]=useState<any>(null);
 const loadKeys=()=>api('/api/keys').then(r=>r.ok&&setKeys(r.data.keys||[]));
 useEffect(()=>{
  api('/api/settings').then(r=>r.ok?setS(r.data)
   :setLoadErr('Could not load settings — check the backend, then sign in as admin.'));
  api('/api/secrets').then(r=>r.ok&&setSecretStatus(r.data));
  loadKeys();
  api('/api/sms').then(r=>r.ok&&setSms(r.data));
 },[]);
 if(!s)return(<>
  <div className="pageHead"><h2>Settings</h2></div>
  {loadErr?<div className="toast err">{loadErr}</div>
   :<Card><p className="muted">Loading settings…</p></Card>}</>);
 const num=(k:keyof Settings)=>(e:React.ChangeEvent<HTMLInputElement>)=>
  setS({...s,[k]:parseFloat(e.target.value)||0});
 const fail=(what:string)=>setMsg({ok:false,
  text:what+' failed — sign in as admin again.'});
 async function saveSettings(){
  setBusy('settings');setMsg(null);
  // Only payout fields — sending whole stale settings overwrote a freshly
  // saved gateway commission back to the old value.
  const r=await api('/api/settings',{method:'PUT',body:JSON.stringify({
   payoutMode:s!.payoutMode,settlement:s!.settlement,
   instantEnabled:s!.instantEnabled,instantFeePct:s!.instantFeePct,
   payinCommissionPct:s!.payinCommissionPct,
   payoutCommissionPct:s!.payoutCommissionPct,
   payoutFlatFee:s!.payoutFlatFee,minPayout:s!.minPayout,
   autoApproveLimit:s!.autoApproveLimit})});
  setBusy('');
  if(r.ok){setS(r.data);setMsg({ok:true,text:'Settings saved to backend.'});}
  else fail('Save');
 }
 async function saveMerchant(){
  if(!merchant.trim()){setMsg({ok:false,text:'Enter a merchant ID first.'});return;}
  setBusy('merchant');setMsg(null);
  const entry:any={};
  if(mc.depositPct)entry.depositPct=parseFloat(mc.depositPct);
  if(mc.withdrawalPct)entry.withdrawalPct=parseFloat(mc.withdrawalPct);
  if(mc.withdrawalFlatFee)entry.withdrawalFlatFee=parseFloat(mc.withdrawalFlatFee);
  const r=await api('/api/settings',{method:'PUT',
   body:JSON.stringify({merchantCommissions:{[merchant.trim()]:entry}})});
  setBusy('');
  if(r.ok){setS(r.data);setMerchant('');
   setMc({depositPct:'',withdrawalPct:'',withdrawalFlatFee:''});
   setMsg({ok:true,text:'Merchant commission saved.'});}
  else fail('Save');
 }
 async function removeMerchant(id:string){
  setBusy('rm-'+id);setMsg(null);
  const r=await api('/api/settings',{method:'PUT',
   body:JSON.stringify({merchantCommissions:{[id]:null}})});
  setBusy('');
  if(r.ok){setS(r.data);
   setMsg({ok:true,text:id+' back on platform default commission.'});}
  else fail('Remove');
 }
 async function saveGatewayCard(id:string,name:string){
  // One Save per card: typed commission + keys together. Bottom Save used
  // to save keys only, silently dropping a typed commission.
  if(gwPct[id]!==undefined&&gwPct[id]!==String(gwOf(id).commissionPct??'')){
   await saveGateway(id,name,
    {commissionPct:gwPct[id]===''?null:parseFloat(gwPct[id])});}
  await saveSecrets();
 }
 async function saveSecrets(){
  setBusy('secrets');setMsg(null);
  const r=await api('/api/secrets',{method:'PUT',body:JSON.stringify(secrets)});
  setBusy('');
  if(r.ok){setSecretStatus(r.data);
   setSecrets({providerApiKey:'',providerSecret:'',providerBaseUrl:'',
    merchantWebhookUrl:'',dutchApiKey:'',dutchBusinessId:'',
    dutchWebhookSecret:''});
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
 const gwOf=(id:string)=>s.gateways?.[id]||
  {enabled:id==='onewallet',commissionPct:null};
 async function saveGateway(id:string,name:string,patch:any){
  const next={...gwOf(id),...patch};setBusy('gateway-'+id);setMsg(null);
  const r=await api('/api/settings',{method:'PUT',body:JSON.stringify({
   ...(patch.enabled?{selectedGateway:id}:{}),gateways:{[id]:next}})});
  setBusy('');
  if(r.ok){setS(r.data);
   setGwPct(prev=>{const n={...prev};delete n[id];return n;});
   const savedPct=r.data.gateways?.[id]?.commissionPct;
   setMsg({ok:true,text:patch.commissionPct!==undefined
    ?name+' commission '+(savedPct==null?'platform default':savedPct+'%')
      +' saved — applies to new merchant credits.'
    :next.enabled?name+' active':name+' OFF — nothing substituted.'});}
  else fail('Gateway save');
 }
 async function testGateway(id:string){
  setBusy('gwtest-'+id);setMsg(null);
  const r=await api('/api/gateways/test',{method:'POST',
   body:JSON.stringify({gateway:id})});
  setBusy('');
  setMsg({ok:!!r.data.ok,text:r.data.message||'Test failed — sign in as admin again.'});
 }
 const copyWebhook=()=>{navigator.clipboard?.writeText(
  'https://fastpay-ohhb.onrender.com/api/webhook');
  setMsg({ok:true,text:'Webhook URL copied.'});};
 const sec=(k:keyof typeof secrets,label:string,type='password',ph='')=>(
  <label key={k}>{label}
   {secretStatus&&<span className={`statusPill ${secretStatus[k]==='set'
     ?'pillOk':'pillWarn'}`} style={{marginLeft:8}}>
     {secretStatus[k]==='set'?'Set':'Not set'}</span>}
   <input className="inp" type={type} placeholder={ph} autoComplete="off"
    value={secrets[k]} onChange={e=>setSecrets({...secrets,[k]:e.target.value})}/>
  </label>);
 const overrides=Object.entries(s.merchantCommissions||{});
 async function saveSms(patch:any={},quiet=false){
  const next={...sms,...patch};setSms(next);if(!quiet)setBusy('sms');
  if(!quiet)setMsg(null);
  const r=await api('/api/sms',{method:'PUT',body:JSON.stringify({
   enabled:next.enabled,sender:next.sender,template:next.template,
   ...(smsKey.trim()?{arkeselApiKey:smsKey.trim()}:{})})});
  if(!quiet)setBusy('');
  if(r.ok){setSms((prev:any)=>({...next,...r.data,log:prev?.log}));setSmsKey('');
   if(!quiet)setMsg({ok:true,text:'SMS saved.'});return true;}
  setMsg({ok:false,text:r.data.error||'SMS save failed.'});return false;
 }
 async function testSms(){
  if(!testPhone.trim()){setMsg({ok:false,text:'Enter a test number.'});return;}
  setBusy('smstest');setMsg(null);setTestResult(null);
  // Save current sender/message/key first: preview sent is exact.
  if(!(await saveSms({},true))){setBusy('');return;}
  const r=await api('/api/sms/test',{method:'POST',
   body:JSON.stringify({phone:testPhone.trim(),sandbox,sample})});
  setBusy('');
  setTestResult(r.data);
  const x=await api('/api/sms');if(x.ok)setSms(x.data);
 }
 const smsDate=new Date().toLocaleString('en-GB',{timeZone:'Africa/Accra',
  day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',
  hour12:false});
 const smsPreview=sms?String(sms.template||'')
  .replace(/\{amount\}/g,(parseFloat(sample.amount)||0).toFixed(2))
  .replace(/\{business\}/g,sample.business||'Test Shop')
  .replace(/\{reference\}/g,sample.reference||'IP-ABC123')
  .replace(/\{phone\}/g,testPhone.trim()||'0241234567')
  .replace(/\{network\}/g,sample.network)
  .replace(/\{date\}/g,smsDate):'';
 const smsUnicode=/[^\x00-\x7F]/.test(smsPreview);
 const smsSeg=smsPreview?Math.ceil(smsPreview.length/(smsUnicode?70:160)):0;
 return(<>
  <div className="pageHead"><h2>Settings</h2></div>
  {msg&&<div className={msg.ok?'toast ok':'toast err'} role="status">{msg.text}</div>}
  <div className="seg setTabs" role="tablist" aria-label="Settings">
   {[['gateways','Gateways'],['sms','SMS'],['smslog','SMS log'],
    ['payout','Payout & commission'],
    ['merchant','Merchant commission'],['keys','API keys']].map(([id,label])=>(
    <button key={id} role="tab" aria-selected={tab===id}
     className={tab===id?'on':''} onClick={()=>{setTab(id);setMsg(null);}}>
     {label}</button>))}
  </div>

  {tab==='gateways'&&(<>
  {([['onewallet','One Wallet','https://www.onenwallet.com/v1','Ed25519 · automatic'],
     ['dutchapi','DutchAPI','https://production.dutchapi.co/v1','HMAC-SHA256 · signing secret']] as const).map(([id,name,base,signing])=>{
   const gw=gwOf(id);const active=s.selectedGateway===id&&gw.enabled;
   const keySet=id==='onewallet'?secretStatus?.providerApiKey==='set'
    :secretStatus?.dutchApiKey==='set'&&secretStatus?.dutchBusinessId==='set';
   return(<Card key={id} title={name}>
   <div className="toggleRow">
    <div><b>{name}</b>
     <span className={`statusPill ${active?'pillOk':'pillWarn'}`} style={{marginLeft:8}}>{active?'Active':'Standby'}</span>
     <small>{gw.enabled?'ON':'OFF'} · {keySet?'Key set':'No key'}</small></div>
    <label className="switch" aria-label={name+' active'}>
     <input type="checkbox" checked={active} disabled={busy==='gateway-'+id}
      onChange={e=>saveGateway(id,name,{enabled:e.target.checked})}/><i/></label>
   </div>
   <div className="setgrid" style={{marginTop:14}}>
    <label>Commission override (%)<input className="inp" type="number" step="0.1" min="0"
     value={gwPct[id]??(gw.commissionPct==null?'':String(gw.commissionPct))}
     placeholder={'Platform default '+s.payinCommissionPct+'%'}
     onChange={e=>setGwPct({...gwPct,[id]:e.target.value})}/>
     <small className="muted">% of provider credit · merchant override wins · blank = platform default</small></label>
   </div>
   <div className="saveBar">
    <button className="btn ghost" disabled={busy==='gateway-'+id}
     onClick={()=>saveGateway(id,name,{commissionPct:!gwPct[id]?null:parseFloat(gwPct[id])})}>Save commission</button>
    <button className="btn" disabled={busy==='gwtest-'+id} onClick={()=>testGateway(id)}>
     {busy==='gwtest-'+id?'Testing…':'Test'}</button>
   </div>
   <div className="setgrid" style={{marginTop:14}}>
    {id==='onewallet'?sec('providerApiKey','Secret key'):(<>
     {sec('dutchApiKey','API key')}
     {sec('dutchBusinessId','Business ID','text')}
     {sec('dutchWebhookSecret','Webhook signing secret')}
    </>)}
   </div>
   <div className="sysRows" style={{marginTop:14}}>
    <div className="sysRow"><span>Base URL</span><code className="mono">{base}</code></div>
    <div className="sysRow webhookUrlRow"><span>Webhook URL</span>
     <code className="mono">https://fastpay-ohhb.onrender.com/api/webhook</code>
     <button className="btn ghost btnXs" onClick={copyWebhook}>Copy</button></div>
    <div className="sysRow"><span>Webhook signing</span><span>{signing}</span></div>
   </div>
   <div className="saveBar">
    <button className="btn" disabled={busy==='secrets'}
     onClick={()=>saveGatewayCard(id,name)}>
     {busy==='secrets'?'Saving…':'Save'}</button>
   </div>
  </Card>);})}
  </>)}


  {tab==='sms'&&(!sms?<Card><p className="muted">Loading SMS…</p></Card>:(<>
  <Card title="Arkesel SMS">
   <div className="toggleRow">
    <div><b>Payment SMS</b>
     <small>{sms.enabled?'ON':'OFF'} · {sms.keySet?'Key set':'No key'}</small></div>
    <label className="switch" aria-label="Payment SMS enabled">
     <input type="checkbox" checked={!!sms.enabled} disabled={busy==='sms'}
      onChange={e=>saveSms({enabled:e.target.checked})}/><i/></label>
   </div>
   <div className="setgrid" style={{marginTop:14}}>
    <label>Arkesel API key
     <span className={`statusPill ${sms.keySet?'pillOk':'pillWarn'}`}
      style={{marginLeft:8}}>{sms.keySet?'Set':'Not set'}</span>
     <input className="inp" type="password" autoComplete="off"
      placeholder={sms.keySet?'••••••••':'Paste key'} value={smsKey}
      onChange={e=>setSmsKey(e.target.value)}/></label>
    <label>Sender name <small className="muted">{String(sms.sender||'').length}/11</small>
     <input className="inp" maxLength={11} value={sms.sender||''}
      onChange={e=>setSms({...sms,sender:e.target.value})}/></label>
   </div>
   <label style={{display:'block',marginTop:6}}>Message
    <textarea className="inp smsTpl" rows={3} maxLength={480}
     value={sms.template||''}
     onChange={e=>setSms({...sms,template:e.target.value})}/></label>
   <div className="smsChips">
    {['amount','business','reference','phone','network','date'].map(k=>(
     <button key={k} type="button" className="smsChip"
      onClick={()=>setSms({...sms,template:(sms.template||'')+' {'+k+'}'})}>
      {'{'+k+'}'}</button>))}
   </div>
   <div className="smsPreview">
    <span>{sms.sender||'InstantPay'}</span>
    <p>{smsPreview}</p>
    <small>{smsPreview.length} chars · {smsSeg} SMS</small>
   </div>
   <div className="saveBar">
    <button className="btn" disabled={busy==='sms'} onClick={()=>saveSms()}>
     {busy==='sms'?'Saving…':'Save'}</button>
   </div>
  </Card>
  <section className="card smsTestCard">
   <div className="smsTestHead">
    <div><h3>Test SMS</h3><small>Sample payment</small></div>
    <span className={`statusPill ${sandbox?'pillWarn':'pillOk'}`}>
     {sandbox?'Sandbox':'Live'}</span>
   </div>
   <div className="smsTestGrid">
    <div className="smsTestForm">
     <label>Number<input className="inp" inputMode="tel" placeholder="0241234567"
      value={testPhone} onChange={e=>setTestPhone(e.target.value)}/></label>
     <div className="smsSampleGrid">
      <label>Amount (GH₵)<input className="inp" inputMode="decimal" type="number"
       min="0" step="0.01" value={sample.amount}
       onChange={e=>setSample({...sample,amount:e.target.value})}/></label>
      <label>Network<select className="inp" value={sample.network}
       onChange={e=>setSample({...sample,network:e.target.value})}>
       <option>MTN</option><option>Telecel</option>
       <option>AirtelTigo</option></select></label>
      <label>Business<input className="inp" maxLength={80} value={sample.business}
       onChange={e=>setSample({...sample,business:e.target.value})}/></label>
      <label>Reference<input className="inp mono" maxLength={40}
       value={sample.reference}
       onChange={e=>setSample({...sample,reference:e.target.value})}/></label>
     </div>
     <div className="seg smsModeSeg" role="tablist" aria-label="Test mode">
      <button type="button" role="tab" aria-selected={sandbox}
       className={sandbox?'on':''} onClick={()=>setSandbox(true)}>Sandbox</button>
      <button type="button" role="tab" aria-selected={!sandbox}
       className={!sandbox?'on':''} onClick={()=>setSandbox(false)}>Live</button>
     </div>
     <small className="smsModeNote">{sandbox
      ?'Not billed · not delivered':'Real SMS · billed'}</small>
     <button className="btn smsSendBtn" disabled={busy==='smstest'}
      onClick={testSms}>
      {busy==='smstest'?'Sending…':'Send sample SMS'}</button>
    </div>
    <div className="smsPhone" aria-label="Sample SMS preview">
     <div className="smsPhoneBar"><i data-initial={(sms.sender||'I').slice(0,1).toUpperCase()}/>
      <div><b>{sms.sender||'InstantPay'}</b>
       <small>{testPhone.trim()||'0241234567'}</small></div>
      <span className={`statusPill ${sandbox?'pillWarn':'pillOk'}`}>
       {sandbox?'Sandbox':'Live'}</span></div>
     <div className="smsBubble">{smsPreview}</div>
     <div className="smsPhoneMeta">
      <span>{smsPreview.length} chars · {smsSeg} SMS</span>
      <span>{smsDate}</span></div>
    </div>
   </div>
   {testResult&&(
   <div className={`smsResult ${testResult.ok?'ok':'err'}`} role="status">
    <div className="smsResultHead">
     <span className="smsResultIcon">{testResult.ok?'✓':'!'}</span>
     <div><b>{testResult.ok
       ?(testResult.sandbox?'Sandbox sample accepted':'Sample SMS sent')
       :'Sample SMS failed'}</b>
      <small>{testResult.message}</small></div>
     <button type="button" className="btn ghost btnXs"
      onClick={()=>setTab('smslog')}>SMS log</button>
    </div>
    <div className="smsResultGrid">
     <div><span>Status</span><b>{testResult.ok?'Sent':'Failed'}</b></div>
     <div><span>Provider code</span><b className="mono">
      {testResult.code||'—'}{testResult.status?' · '+testResult.status:''}</b></div>
     <div><span>Provider ID</span><b className="mono">
      {testResult.providerId||'—'}</b></div>
     <div><span>Recipient</span><b>{testResult.recipient||testPhone}</b></div>
     <div><span>Reference</span><b className="mono">
      {testResult.reference||sample.reference}</b></div>
     <div><span>Time</span><b>{testResult.at
      ?new Date(testResult.at).toLocaleString('en-GB',{day:'2-digit',
        month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit'})
      :'—'}</b></div>
    </div>
    {testResult.sandbox&&<small className="smsSandboxNote">
     Sandbox — not billed, not delivered to the phone.</small>}
   </div>)}
  </section>
  </>))}

  {tab==='smslog'&&(
  <Card title="SMS log">
   {sms?.log?.length?(
    <table className="admTable"><thead><tr>
     <th>Reference</th><th>Number</th><th>Status</th><th>Code</th><th>Date</th>
    </tr></thead><tbody>
     {sms.log.map((x:any)=>(
      <tr key={x.id}>
       <td className="cellMain mono">{x.reference}{x.kind==='test'?' · test':''}</td>
       <td data-label="Number">{x.phone}</td>
       <td data-label="Status"><span className={`statusPill ${x.status==='sent'
        ?'pillOk':x.status==='failed'?'pillBad':'pillWarn'}`}>{x.status}</span></td>
       <td data-label="Code">{x.code||'—'}{x.providerStatus?' · '+x.providerStatus:''}</td>
       <td data-label="Date">{new Date(x.at).toLocaleString('en-GB',
        {day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</td>
      </tr>))}
    </tbody></table>)
   :<Empty text="No SMS yet"/>}
  </Card>)}

  {tab==='payout'&&(
  <Card title="Payout & commission">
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
    <div><b>Offer instant payout</b></div>
    <label className="switch" aria-label="Offer instant payout">
     <input type="checkbox" checked={s.instantEnabled}
      onChange={e=>setS({...s,instantEnabled:e.target.checked})}/><i/></label>
   </div>
   <div className="saveBar">
    <button className="btn" disabled={busy==='settings'} onClick={saveSettings}>
     {busy==='settings'?'Saving…':'Save'}</button>
   </div>
  </Card>)}

  {tab==='merchant'&&(
  <Card title="Merchant commission">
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
     {busy==='merchant'?'Saving…':'Save'}</button>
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
   :<Empty text="No overrides"/>}
  </Card>)}

  {tab==='keys'&&(
  <Card title="API keys">
   <div className="devRow">
    <button className="btn" disabled={busy==='key-live'} onClick={()=>issue('live')}>
     {busy==='key-live'?'Issuing…':'Issue live key'}</button>
    <button className="btn ghost" disabled={busy==='key-test'} onClick={()=>issue('test')}>
     {busy==='key-test'?'Issuing…':'Issue test key'}</button>
   </div>
   {newKey&&(<div className="keyNew">
    <code>{newKey}</code>
    <button className="btn ghost" onClick={()=>{
     navigator.clipboard?.writeText(newKey);setCopied(true);}}>
     {copied?'Copied':'Copy'}</button>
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
     <Empty text="No keys"/></div>}
  </Card>)}
 </>);
}
