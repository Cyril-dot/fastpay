// Deposit: One Wallet direct MoMo push. Server-side fee only; credit net once.
const {payinFee,gateway}=require('../lib/store');
const ow=require('../lib/onewallet');
const ledger=require('../lib/ledger');
const apikeys=require('../lib/apikeys');
const secrets=require('../lib/secrets');
const v=require('../lib/validate');
const auth=require('../lib/auth');const crypto=require('crypto');
const D=require('../lib/data');const M=require('../lib/merchants');const ops=require('../lib/ops');
const idem=new Map();const phoneHits=new Map();
const intentToken=id=>crypto.createHmac('sha256',auth.TOKEN_SECRET).update('intent:'+id).digest('base64url');
const intentOk=(id,t)=>{try{return crypto.timingSafeEqual(Buffer.from(intentToken(id)),Buffer.from(String(t||'')));}catch{return false;}}; // Idempotency-Key/reference -> response (in-memory)
// Credit a confirmed provider intent: merchant from link/invoice owner,
// phone/network from the recorded attempt (provider intent has neither),
// net once (ledger dedupes on reference), persist immediately.
function creditConfirmed(d,intentId,fallbackMerchantId){
  const reference=d.reference;
  const amount=(d.merchant_amount??d.amount)/100;
  if(!reference||!Number.isFinite(amount)||amount<=0)return null;
  const attempt=ops.attempts.find(a=>a.intentId===intentId||a.reference===reference);
  const merchantId=D.ownerOf(reference)||attempt?.merchantId||fallbackMerchantId||null;
  const credit=ledger.creditDeposit({reference,amount,merchantId,
    phone:d.phone||attempt?.phone,network:d.network||attempt?.network});
  ops.markAttempt({intentId,reference},'succeeded');
  const inv=D.invoices.find(i=>i.ref===reference||reference.startsWith(i.ref+'-'));
  if(inv)inv.status='paid';
  if(merchantId&&credit&&!credit.duplicate&&!credit.error)
    D.notify(merchantId,'Payment received','GH₵ '+credit.net+' net · '+reference);
  try{require('../lib/db').persist().catch(()=>{});}catch{}
  return credit;}
module.exports=async(req,res)=>{
  const bearer=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
  let keyRec=null;
  if(bearer){
    keyRec=apikeys.verify(bearer);
    if(!keyRec)return res.status(401).json({error:{code:'invalid_credentials',
      message:'InstantPay key must look like ip_live_... or ip_test_...'}});
    const pk=secrets.get('providerApiKey');
    if(pk.startsWith('ok_live_')&&keyRec.mode!=='live')
      return res.status(403).json({error:{code:'mode_mismatch',message:'Test key cannot use live provider'}});
    if(pk.startsWith('ok_test_')&&keyRec.mode!=='test')
      return res.status(403).json({error:{code:'mode_mismatch',message:'Live key cannot use test provider'}});
  }
  const b=req.body||{};
  const authed=!!keyRec||auth.isAdmin(req);
  if(req.method==='POST'&&b.otp&&b.intentId){
    if(!authed&&!intentOk(b.intentId,b.intentToken))
      return res.status(401).json({error:'intent token required'});
    if(!/^\d{4,8}$/.test(String(b.otp))||!v.reference(String(b.intentId).replace(/[^A-Za-z0-9_-]/g,'x')))
      return res.status(400).json({error:'invalid otp or intentId'});
    const r=await ow.authorizeOtp(b.intentId,String(b.otp));
    if(r.ok&&r.data.status==='succeeded')creditConfirmed(r.data,b.intentId,keyRec?.merchantId);
    return res.status(r.status).json(r.data);
  }
  if(req.method==='GET'&&(req.query?.intentId||b.intentId)){
    if(!authed&&!intentOk(req.query?.intentId||b.intentId,req.query?.intentToken||b.intentToken))
      return res.status(401).json({error:'intent token required'});
    const intentId=req.query?.intentId||b.intentId;
    const r=await ow.getPayment(intentId);
    let credit=null;
    if(r.ok&&r.data.status==='succeeded')
      credit=creditConfirmed(r.data,intentId,keyRec?.merchantId);
    else if(r.ok&&['failed','cancelled','expired'].includes(r.data.status))
      ops.markAttempt({intentId},r.data.status);
    return res.status(r.status).json(credit?{...r.data,
      credit:{net:credit.net??null,duplicate:!!credit.duplicate}}:r.data);
  }
  if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
  const amount=v.amount(b.amount),phone=v.phone(b.phone),network=v.network(b.network||'MTN');
  if(!amount)return res.status(400).json({error:'invalid amount'});
  if(!phone)return res.status(400).json({error:'invalid Ghana MoMo phone number'});
  if(!network)return res.status(400).json({error:'network must be MTN, Telecel or AirtelTigo'});
  const ref=b.reference?v.reference(b.reference):('IP-'+Date.now()+'-'+Math.random().toString(36).slice(2,8));
  if(!ref)return res.status(400).json({error:'invalid reference'});
  const linkOwner=!keyRec?D.ownerOf(ref):null;
  // A payment link is reusable, a provider reference is not: every link
  // payment gets its own attempt reference (fresh prompt, fresh credit).
  // Merchant API payments keep their reference + idempotency semantics.
  const payRef=linkOwner?ref+'-'+crypto.randomBytes(3).toString('hex').toUpperCase():ref;
  const idemKey=req.headers['idempotency-key']||payRef;
  if(idem.has(idemKey))return res.json({...idem.get(idemKey),idempotentReplay:true});
  const merchantId=keyRec?.merchantId||linkOwner||null;
  const owner=merchantId?M.byId(merchantId):null;
  const isTest=keyRec?.mode==='test';
  // Live money only after admin approval; test keys/links still work.
  if(owner&&!isTest&&!M.isApproved(owner))
    return res.status(403).json({status:'verification_required',merchantStatus:owner.status,
      error:'This business is not verified yet — live payments unlock after admin approval. Test mode works now.'});
  const now=Date.now(),ph=(phoneHits.get(phone)||[]).filter(t=>now-t<60000);
  if(ph.length>=5)return res.status(429).json({error:'too many prompts to this number — wait a minute'});
  ph.push(now);phoneHits.set(phone,ph);
  const fee=payinFee(amount,merchantId); // server-side only, client fee/net ignored
  if(!gateway().enabled)
    return res.status(503).json({status:'provider_disabled',
      error:'Payments are temporarily unavailable — no prompt sent',amount,fee,
      net:Math.round((amount-fee)*100)/100});
  if(!ow.configured())
    return res.status(503).json({status:'provider_not_configured',
      error:'Payments are not live yet — no prompt sent',
      amount,fee,net:Math.round((amount-fee)*100)/100,commissionDeducted:'immediately on credit'});
  const r=await ow.createPayment({amountMinor:Math.round(amount*100),
    network,phone,reference:payRef,description:'InstantPay deposit '+payRef});
  if(!r.ok)return res.status(r.status).json(r.data);
  const d=r.data;
  const out={status:d.next_action?.type==='submit_otp'?'otp_required':'prompt_sent',message:d.next_action?.type==='submit_otp'?'Enter the code sent to your phone.':'Approve the prompt on your phone.',
    intentId:d.id,intentToken:intentToken(d.id),reference:d.reference||payRef,linkReference:linkOwner?ref:undefined,nextAction:d.next_action,
    amount,fee,net:Math.round((amount-fee)*100)/100,
    customerPays:d.amount/100,merchantAmount:d.merchant_amount/100,
    feeChargedToCustomer:d.fee_charged_to_customer/100,
    commissionDeducted:'immediately on credit'};
  if(merchantId)D.paymentOwners.set(payRef,merchantId);
  ops.recordAttempt({intentId:d.id,reference:payRef,merchantId,amount,fee,phone,network,
    status:out.status==='otp_required'?'otp_required':'pending'});
  idem.set(idemKey,out);
  res.json(out);
};
