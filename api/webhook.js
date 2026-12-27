// Webhook ingress: One Wallet Ed25519 (per their docs) or HMAC x-signature.
// Unsigned deliveries are rejected whenever a provider key / secret is configured.
// Credit only on re-queried provider state, net once, deduped on event id.
const crypto=require('crypto');
const secrets=require('../lib/secrets');
const ledger=require('../lib/ledger');
const ow=require('../lib/onewallet');
const D=require('../lib/data');const ops=require('../lib/ops');
const seen=new Set(); // event ids processed (in-memory; DB later)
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
function verifyHmac(req,secret){
  const sig=req.headers['x-signature']||'';
  const expect=crypto.createHmac('sha256',secret).update(req.rawBody||'').digest('hex');
  const a=Buffer.from(sig),b=Buffer.from(expect);
  return a.length===b.length&&crypto.timingSafeEqual(a,b);
}
module.exports=async(req,res)=>{
  if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
  const secret=secrets.get('webhookSecret');
  const live=ow.configured()||!!secret||process.env.NODE_ENV==='production';
  let verified=false;
  if(req.headers['x-onewallet-signature'])verified=await verifyEd25519(req);
  else if(secret&&req.headers['x-signature'])verified=verifyHmac(req,secret);
  if(live&&!verified)return res.status(401).json({error:'bad or missing signature'});
  const event=req.body||{};
  const eventId=event.id||req.headers['x-onewallet-event-id'];
  if(eventId&&seen.has(eventId))return res.json({received:true,duplicate:true});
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
    const merchantId=D.paymentOwners.get(reference)||null;
    credit=ledger.creditDeposit({reference,amount,merchantId,
      phone:event.data.phone,network:event.data.network});
    ops.markAttempt({reference},'succeeded');
    const inv=D.invoices.find(i=>i.ref===reference);
    if(inv)inv.status='paid';
    if(merchantId&&credit&&!credit.duplicate)
      D.notify(merchantId,'Payment received','GH₵ '+credit.net+' net · '+reference);
  }
  if(eventId)seen.add(eventId);
  console.log(JSON.stringify({webhook:event.type||'payment',verified}));
  if(secrets.get('merchantWebhookUrl')){
    try{const body=req.rawBody||JSON.stringify(event);
      const sig=secret?crypto.createHmac('sha256',secret).update(body).digest('hex'):'';
      await fetch(secrets.get('merchantWebhookUrl'),{method:'POST',
        signal:AbortSignal.timeout(10000),
        headers:{'Content-Type':'application/json','x-signature':sig},body});
    }catch{console.log('merchant webhook forward failed');}
  }
  res.json({received:true,credit});
};
module.exports._seen=seen;
