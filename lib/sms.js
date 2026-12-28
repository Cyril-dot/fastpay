// Arkesel SMS (documented v2 API only):
// POST https://sms.arkesel.com/api/v2/sms/send
// Header: api-key: <key>. Body: {sender, message, recipients:[+233...]}
// sender <= 11 chars. Success: {status:'success',data:[{recipient,id}]}
// Error: {status:'error',message} + HTTP 401/402/403/422/500.
// Optional sandbox:true = not billed, not delivered (test sends only).
// No documented balance endpoint was found, so none is called.
const crypto=require('crypto');
const secrets=require('./secrets');
const {getSettings}=require('./store');
const v=require('./validate');
const log=[]; // newest first; persisted via lib/db.js snapshot
let fetchImpl=null; // test injection
const id=p=>p+crypto.randomBytes(8).toString('hex');
const DEFAULT_TEMPLATE='Payment successful. GH₵{amount} paid to {business}. Ref: {reference}. Thank you.';
const config=()=>{
  const s=getSettings().sms||{};
  return {enabled:s.enabled===true,
    sender:String(s.sender||'InstantPay').slice(0,11),
    template:String(s.template||DEFAULT_TEMPLATE).slice(0,480),
    keySet:!!secrets.get('arkeselApiKey')};};
const maskPhone=p=>{const d=String(p||'').replace(/\D/g,'');
  return d.length>=7?d.slice(0,4)+'•••'+d.slice(-3):'•••';};
const intlPhone=p=>{const n=v.phone(String(p||''));if(!n)return null;
  const d=n.replace(/\D/g,'');
  return '+'+(d.startsWith('233')?d:'233'+d.slice(1));};
function renderTemplate(template,vals){
  return String(template||DEFAULT_TEMPLATE).replace(
    /\{(amount|business|reference|phone|network|date)\}/g,
    (_,k)=>String(vals?.[k]??''));}
const fmtAmount=a=>'GH₵'+Number(a||0).toFixed(2);
const fmtDate=d=>new Date(d||Date.now()).toLocaleString('en-GB',
  {timeZone:'Africa/Accra',day:'2-digit',month:'short',year:'numeric',
   hour:'2-digit',minute:'2-digit',hour12:false});
async function arkeselSend({sender,message,recipient,sandbox}){
  const f=fetchImpl||global.fetch;
  const r=await f('https://sms.arkesel.com/api/v2/sms/send',{
    method:'POST',signal:AbortSignal.timeout(20000),
    headers:{'api-key':secrets.get('arkeselApiKey'),
      'Content-Type':'application/json'},
    body:JSON.stringify({sender,message,recipients:[recipient],
      ...(sandbox?{sandbox:true}:{})})});
  const data=await r.json().catch(()=>({}));
  const item=Array.isArray(data.data)?data.data[0]:null;
  const ok=r.ok&&data.status==='success'&&!!item?.id;
  return {ok,status:r.status,providerId:item?.id||null,
    code:ok?'success':(data.status||'http_'+r.status),
    message:data.message||(ok?'sent':'Arkesel refused ('+r.status+')')};}
// One SMS per payment reference, ever. Claim is synchronous (pending row)
// before any await, so confirm-poll + webhook racing cannot double-send.
// A failed row may retry on a later confirmation; a sent row never resends.
// Never throws: SMS failure must not block or roll back a credit.
async function sendPaymentSms({reference,amount,phone,network,business}){
  try{
    const cfg=config();
    if(!cfg.enabled)return {skipped:'disabled'};
    if(!cfg.keySet||!cfg.sender)return {skipped:'not_configured'};
    const recipient=intlPhone(phone);
    if(!reference||!recipient)return {skipped:'invalid'};
    let row=log.find(x=>x.reference===reference&&x.kind==='payment');
    if(row&&(row.status==='sent'||row.status==='pending'))
      return {duplicate:true,status:row.status};
    const message=renderTemplate(cfg.template,{
      amount:Number(amount||0).toFixed(2),business:business||'InstantPay',
      reference,phone:String(phone),network:network||'MoMo',date:fmtDate()});
    if(!row){row={id:id('sms_'),kind:'payment',reference,
      phone:maskPhone(phone),status:'pending',code:null,providerId:null,
      message,attempts:0,at:new Date().toISOString()};
      log.unshift(row);}
    row.status='pending';row.attempts++;row.message=message;
    row.at=new Date().toISOString();
    const r=await arkeselSend({sender:cfg.sender,message,recipient});
    row.status=r.ok?'sent':'failed';row.code=r.code;
    row.providerId=r.providerId;row.providerStatus=r.status;
    row.error=r.ok?null:String(r.message).slice(0,200);
    row.at=new Date().toISOString();
    console.log(JSON.stringify({tag:'[SMS]',reference,status:row.status,
      code:row.code,providerStatus:r.status}));
    try{require('./db').persist().catch(()=>{});}catch{}
    return {status:row.status,code:row.code};
  }catch(e){
    const row=log.find(x=>x.reference===reference&&x.kind==='payment');
    if(row){row.status='failed';row.code='unreachable';
      row.error=String(e&&e.message||e).slice(0,200);
      row.at=new Date().toISOString();}
    console.log(JSON.stringify({tag:'[SMS]',reference,status:'failed',
      code:'unreachable'}));
    return {status:'failed',code:'unreachable'};}}
// Admin sample/test send. Works while the toggle is off (that is its
// purpose); sandbox=true is not billed / not delivered per Arkesel docs.
// Sample payment data is admin-editable so the exact rendered message can
// be checked before a real payment. Result carries everything the admin
// result panel shows; a log row is always written once a send is attempted.
const NETWORKS={MTN:'MTN',TELECEL:'Telecel',AIRTELTIGO:'AirtelTigo'};
const cleanSample=(sample,phone)=>{
  const b=sample&&typeof sample==='object'?sample:{};
  const amount=Number(b.amount);
  const business=String(b.business||'Test Shop').replace(/[\u0000-\u001f\u007f]/g,'')
    .trim().slice(0,80)||'Test Shop';
  const reference=String(b.reference||'').replace(/[^A-Za-z0-9_-]/g,'')
    .slice(0,40)||('TEST-'+Date.now().toString(36).toUpperCase());
  const network=NETWORKS[String(b.network||'MTN').toUpperCase()]||'MTN';
  return {amount:Number.isFinite(amount)&&amount>0&&amount<=5000
      ?amount.toFixed(2):'50.00',
    business,reference,network,phone:String(phone),date:fmtDate()};};
async function sendTestSms({phone,sandbox,sample}){
  const cfg=config();
  const vals=cleanSample(sample,phone);
  const message=renderTemplate(cfg.template,vals);
  const base={sender:cfg.sender,recipient:maskPhone(phone),
    reference:vals.reference,message,sandbox:!!sandbox,
    chars:message.length,
    segments:Math.ceil(message.length/(/[^\x00-\x7F]/.test(message)?70:160))};
  if(!cfg.keySet)return {ok:false,code:'not_configured',...base,
    message:'Add the Arkesel API key first.',renderedMessage:message};
  if(!cfg.sender)return {ok:false,code:'no_sender',...base,
    message:'Set a sender name first.',renderedMessage:message};
  const recipient=intlPhone(phone);
  if(!recipient)return {ok:false,code:'invalid_phone',...base,
    message:'Enter a valid Ghana MoMo number.',renderedMessage:message};
  const row={id:id('sms_'),kind:'test',reference:vals.reference,
    phone:maskPhone(phone),status:'pending',code:null,providerId:null,
    message,attempts:1,sandbox:!!sandbox,at:new Date().toISOString()};
  log.unshift(row);
  try{
    const r=await arkeselSend({sender:cfg.sender,message,recipient,sandbox});
    row.status=r.ok?'sent':'failed';row.code=r.code;
    row.providerId=r.providerId;row.providerStatus=r.status;
    row.error=r.ok?null:String(r.message).slice(0,200);
    row.at=new Date().toISOString();
    try{require('./db').persist().catch(()=>{});}catch{}
    return {ok:r.ok,code:r.code,status:r.status,providerId:r.providerId,
      logId:row.id,at:row.at,...base,renderedMessage:message,
      message:r.ok?(sandbox?'Sandbox sample accepted — not billed, not delivered.'
        :'Sample SMS sent.'):'Arkesel: '+r.message+' ('+r.status+')'};
  }catch(e){
    row.status='failed';row.code='unreachable';
    row.error=String(e&&e.message||e).slice(0,200);
    row.at=new Date().toISOString();
    try{require('./db').persist().catch(()=>{});}catch{}
    return {ok:false,code:'unreachable',status:null,providerId:null,
      logId:row.id,at:row.at,...base,renderedMessage:message,
      message:'Could not reach Arkesel.'};}}
module.exports={log,config,renderTemplate,maskPhone,intlPhone,fmtAmount,
  sendPaymentSms,sendTestSms,DEFAULT_TEMPLATE,
  _setFetch(f){fetchImpl=f;},
  _restore(rows){log.length=0;if(Array.isArray(rows))log.push(...rows.slice(0,500));},
  _reset(){log.length=0;fetchImpl=null;}};
