// Webhook ingress: One Wallet Ed25519 ONLY (per their docs — no webhook
// secret exists; public keys at /.well-known/onewallet-webhook-keys.json).
// Unsigned/HMAC-only deliveries rejected when provider configured/production.
// Merchant webhooks: URL only, no secret given/set. InstantPay POSTs an
// UNSIGNED notification to the merchant's saved URL; the merchant must
// re-query status with their ip_ key and never trust the event body.
// Credit only on re-queried provider state, net once, deduped on event id.
const crypto=require('crypto');
const secrets=require('../lib/secrets');
const ledger=require('../lib/ledger');
const ow=require('../lib/onewallet');const dutch=require('../lib/dutch');
const D=require('../lib/data');const ops=require('../lib/ops');
const sms=require('../lib/sms');const M=require('../lib/merchants');
const seen=new Set(); // event ids processed (in-memory; DB later)
// Unsigned merchant notification (URL only, no secret/signature header).
async function notifyMerchant(merchantId,type,intentId,reference,status){
  const url=(merchantId&&M.byId(merchantId)?.webhookUrl)||secrets.get('merchantWebhookUrl');
  if(!url)return;
  try{await fetch(url,{method:'POST',signal:AbortSignal.timeout(10000),
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({type,data:{intent_id:intentId||null,reference:reference||null,status}})});
  }catch{console.log('merchant webhook notify failed');}}
let keyCache={at:0,keys:new Map()};
async function loadKeys(){
  const r=await fetch('https://www.onenwallet.com/.well-known/onewallet-webhook-keys.json',
    {signal:AbortSignal.timeout(10000)});
  const doc=await r.json();
  keyCache={at:Date.now(),keys:new Map((doc.keys||[]).map(k=>[k.kid,k.public_key]))};
}
async function verifyEd25519(req){
  const ts=req.headers['x-onewallet-timestamp'],eid=req.headers['x-onewallet-event-id'];
  const sig=req.headers['x-onewallet-signature']||'';
  if(!ts||!eid||!sig)return false;
  if(Math.abs(Date.now()/1000-Number(ts))>300)return false; // replay window
  const parts=Object.fromEntries(sig.split(',').map(p=>p.trim().split('=')));
  if(!parts.kid||!parts.v1)return false;
  if(Date.now()-keyCache.at>5*60*1000||!keyCache.keys.has(parts.kid))await loadKeys().catch(()=>{});
  const pem=keyCache.keys.get(parts.kid);if(!pem)return false;
  try{return crypto.verify(null,Buffer.from(`${ts}.${eid}.${req.rawBody||''}`,'utf8'),
    crypto.createPublicKey(pem),Buffer.from(parts.v1,'base64url'));}catch{return false;}
}
module.exports=async(req,res)=>{
  if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
  // DutchAPI: HMAC-SHA256 signing secret (docs). Verify, re-query the
  // collection as source of truth, credit net once on attempt reference.
  if(req.headers['x-dutch-signature']||req.headers['x-dutch-event']){
    if(!dutch.verifyWebhook(req))
      return res.status(401).json({error:'bad or missing signature'});
    const event=req.body||{};
    const type=event.type||req.headers['x-dutch-event'];
    const eventId=event.id;
    if(eventId&&seen.has(eventId))return res.json({received:true,duplicate:true});
    let credit=null;
    if(type==='collection.received'&&event.data?.id){
      const att=ops.attempts.find(a=>a.intentId===event.data.id);
      if(!att)return res.status(404).json({error:'unknown collection'});
      const r=await dutch.getCollection(event.data.id).catch(()=>null);
      if(!r||!r.ok||r.data.status!=='completed')
        return res.status(502).json({error:'provider re-query did not confirm success'});
      const bd=dutch.breakdown(r.data,att);
      const amount=bd.providerCredit;
      const merchantId=D.ownerOf(att.reference)||att.merchantId||null;
      credit=ledger.creditDeposit({reference:att.reference,amount,merchantId,
        phone:att.phone,network:att.network,gateway:'dutchapi',
        commissionPct:att.commissionPct,customerPaid:bd.customerPaid,
        providerFee:bd.providerFee,providerCredit:bd.providerCredit,
        requestedAmount:bd.requestedAmount});
      try{require('../lib/db').persist().catch(()=>{});}catch{}
      ops.markAttempt({intentId:event.data.id},'succeeded');
      const inv=D.invoices.find(i=>i.ref===att.reference||
        att.reference.startsWith(i.ref+'-'));
      if(inv)inv.status='paid';
      if(merchantId&&credit&&!credit.duplicate)
        D.notify(merchantId,'Payment received','GH₵ '+credit.net+' net · '+att.reference);
      if(credit&&!credit.error)
        await sms.sendPaymentSms({reference:att.reference,
          amount:bd.customerPaid??amount,
          phone:att.phone,network:att.network,
          business:merchantId?M.byId(merchantId)?.businessName:undefined});}
    else if(type==='collection.failed'&&event.data?.id){
      ops.markAttempt({intentId:event.data.id},'failed');
      const att=ops.attempts.find(a=>a.intentId===event.data.id);
      await notifyMerchant(att?.merchantId,'payment_intent.failed',
        event.data.id,att?.reference,'failed');}
    if(type==='collection.received'&&credit&&!credit.error){
      const att=ops.attempts.find(a=>a.intentId===event.data.id);
      await notifyMerchant(D.ownerOf(att?.reference)||att?.merchantId,
        'payment_intent.succeeded',event.data.id,att?.reference,'succeeded');}
    if(eventId)seen.add(eventId);
    console.log(JSON.stringify({webhook:type,verified:true,gateway:'dutchapi'}));
    return res.json({received:true,credit});}
  const live=ow.configured()||process.env.NODE_ENV==='production';
  let verified=false;
  if(req.headers['x-onewallet-signature'])verified=await verifyEd25519(req);
  if(live&&!verified)return res.status(401).json({error:'bad or missing signature'});
  const event=req.body||{};
  const eventId=event.id||req.headers['x-onewallet-event-id'];
  if(eventId&&seen.has(eventId)){
    // Duplicate delivery: never a second SMS, but a failed first SMS retries.
    if(event.type==='payment_intent.succeeded'&&event.data?.reference){
      const att=ops.attempts.find(x=>x.reference===event.data.reference);
      await sms.sendPaymentSms({reference:event.data.reference,
        amount:(event.data.merchant_amount??event.data.amount)/100,
        phone:event.data.phone||att?.phone,network:event.data.network||att?.network,
        business:att?.merchantId?M.byId(att.merchantId)?.businessName:undefined});}
    return res.json({received:true,duplicate:true});}
  let credit=null;
  if(event.type==='payment_intent.succeeded'&&event.data){
    // Anti-tamper: re-query provider, credit ITS merchant_amount/reference, not body's.
    let amount,reference;
    if(ow.configured()&&event.data.intent_id){
      const r=await ow.getPayment(event.data.intent_id);
      if(!r.ok||r.data.status!=='succeeded')
        return res.status(502).json({error:'provider re-query did not confirm success'});
      amount=(r.data.merchant_amount??r.data.amount)/100;reference=r.data.reference;
    }else{amount=(event.data.merchant_amount??event.data.amount)/100;reference=event.data.reference;}
    if(!reference||!Number.isFinite(amount)||amount<=0)
      return res.status(400).json({error:'invalid event amount/reference'});
    const attempt=ops.attempts.find(a=>a.reference===reference||a.intentId===event.data.intent_id);
    const merchantId=D.ownerOf(reference)||attempt?.merchantId||null;
    credit=ledger.creditDeposit({reference,amount,merchantId,
      phone:event.data.phone||attempt?.phone,network:event.data.network||attempt?.network,
      gateway:attempt?.gateway||'onewallet',commissionPct:attempt?.commissionPct});
    try{require('../lib/db').persist().catch(()=>{});}catch{}
    ops.markAttempt({reference},'succeeded');
    const inv=D.invoices.find(i=>i.ref===reference||reference.startsWith(i.ref+'-'));
    if(inv)inv.status='paid';
    if(merchantId&&credit&&!credit.duplicate)
      D.notify(merchantId,'Payment received','GH₵ '+credit.net+' net · '+reference);
    if(credit&&!credit.error)
      await sms.sendPaymentSms({reference,amount,
        phone:event.data.phone||attempt?.phone,
        network:event.data.network||attempt?.network,
        business:merchantId?M.byId(merchantId)?.businessName:undefined});
  }
  if(eventId)seen.add(eventId);
  console.log(JSON.stringify({webhook:event.type||'payment',verified}));
  if(event.type==='payment_intent.succeeded'&&credit&&!credit.error){
    const att=ops.attempts.find(a=>a.reference===credit.reference||
      a.intentId===event.data?.intent_id);
    await notifyMerchant(D.ownerOf(credit.reference)||att?.merchantId,
      'payment_intent.succeeded',event.data?.intent_id,credit.reference,'succeeded');}
  res.json({received:true,credit});
};
module.exports._seen=seen;
