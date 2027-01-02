// Deposit: One Wallet direct MoMo push. Server-side fee only; credit net once.
const {payinFee,payinPct,gateway,getSettings}=require('../lib/store');
const ow=require('../lib/onewallet');const dutch=require('../lib/dutch');
const ledger=require('../lib/ledger');
const apikeys=require('../lib/apikeys');
const secrets=require('../lib/secrets');
const v=require('../lib/validate');
const auth=require('../lib/auth');const crypto=require('crypto');
const D=require('../lib/data');const M=require('../lib/merchants');const ops=require('../lib/ops');
const sms=require('../lib/sms');
const idem=new Map();const phoneHits=new Map();
const provErr=(r,ref)=>{const pe=r.data&&r.data.error;
  const code=(pe&&pe.code)||(typeof pe==='string'?pe:null)||r.data?.code||'provider_error';
  const message=(pe&&pe.message)||r.data?.message||('Payment provider refused ('+r.status+') — no prompt sent.');
  const retry=(pe&&pe.retry_after_seconds)??r.data?.retry_after_seconds;
  console.log(JSON.stringify({tag:'[PAY]',event:'provider_error',reference:ref,
    providerStatus:r.status,code,message:String(message).slice(0,200)}));
  return {status:'provider_error',providerStatus:r.status,
    error:{code,message,...(retry?{retry_after_seconds:retry}:{})}};};
// DutchAPI status -> InstantPay status. completed only credits.
const dutchStatus=d=>d?.code_required?'otp_required'
  :d?.status==='completed'?'succeeded'
  :['failed','cancelled','expired'].includes(d?.status)?d.status:'processing';
// Wallet credit + provider fee breakdown (lib/dutch breakdown):
// Ghana fee is added on top, so credit is expected_credit/you_receive
// or the requested amount — never amount-fee (double deduction).
const dutchBreak=(d,attempt)=>dutch.breakdown(d,attempt);
const intentToken=id=>crypto.createHmac('sha256',auth.TOKEN_SECRET).update('intent:'+id).digest('base64url');
const intentOk=(id,t)=>{try{return crypto.timingSafeEqual(Buffer.from(intentToken(id)),Buffer.from(String(t||'')));}catch{return false;}}; // Idempotency-Key/reference -> response (in-memory)
// Credit a confirmed provider intent: merchant from link/invoice owner,
// phone/network from the recorded attempt (provider intent has neither),
// net once (ledger dedupes on reference), persist immediately.
async function creditConfirmed(d,intentId,fallbackMerchantId){
  const attempt0=ops.attempts.find(a=>a.intentId===intentId);
  const reference=d.reference||attempt0?.reference;
  // DutchAPI amount = expected wallet credit (fee on top); One Wallet minor units.
  const amount=d._creditAmount??((d.merchant_amount??d.amount)/100);
  if(!reference||!Number.isFinite(amount)||amount<=0)return null;
  const attempt=ops.attempts.find(a=>a.intentId===intentId||a.reference===reference);
  const merchantId=D.ownerOf(reference)||attempt?.merchantId||fallbackMerchantId||null;
  const bd=d._breakdown||{};
  const credit=ledger.creditDeposit({reference,amount,merchantId,
    phone:d.phone||attempt?.phone,network:d.network||attempt?.network,
    gateway:attempt?.gateway,commissionPct:attempt?.commissionPct,
    customerPaid:bd.customerPaid??attempt?.customerPaid??null,
    providerFee:bd.providerFee??attempt?.providerFee??null,
    providerCredit:bd.providerCredit??amount,
    requestedAmount:bd.requestedAmount??attempt?.amount??null});
  ops.markAttempt({intentId,reference},'succeeded');
  const inv=D.invoices.find(i=>i.ref===reference||reference.startsWith(i.ref+'-'));
  if(inv)inv.status='paid';
  if(merchantId&&credit&&!credit.duplicate&&!credit.error)
    D.notify(merchantId,'Payment received','GH₵ '+credit.net+' net · '+reference);
  // SMS once per reference (dedupe inside lib/sms; failure never blocks credit).
  // Called even on duplicate credit so a failed first SMS can retry safely.
  if(credit&&!credit.error)
    await sms.sendPaymentSms({reference,amount:bd.customerPaid??amount,phone:d.phone||attempt?.phone,
      network:d.network||attempt?.network,
      business:merchantId?M.byId(merchantId)?.businessName:undefined});
  try{require('../lib/db').persist().catch(()=>{});}catch{}
  return credit;}
module.exports=async(req,res)=>{
  const bearer=apikeys.fromReq(req);
  let keyRec=null;
  if(bearer){
    const chk=apikeys.verifyReason(bearer);keyRec=chk.rec||null;
    if(!keyRec){ // exact reason, key type only in log — never the key/phone
      console.log(JSON.stringify({tag:'[PAY]',event:'auth_failed',code:chk.reason,
        keyType:chk.keyType,method:req.method}));
      return res.status(401).json({error:{code:chk.reason,message:chk.reason==='malformed_key'
        ?'Wrong key type — use your InstantPay ip_live_... key from Dashboard > Developers. Gateway/provider keys do not work here.'
        :'InstantPay key not recognised or revoked — create a new ip_live_... key in Dashboard > Developers and update your site.'}});}
    const pk=getSettings().selectedGateway==='onewallet'?secrets.get('providerApiKey'):'';
    if(pk.startsWith('ok_live_')&&keyRec.mode!=='live')
      return res.status(403).json({error:{code:'mode_mismatch',message:'Test key cannot use live provider'}});
    if(pk.startsWith('ok_test_')&&keyRec.mode!=='test')
      return res.status(403).json({error:{code:'mode_mismatch',message:'Live key cannot use test provider'}});
  }
  const b=req.body||{};
  const authed=!!keyRec||auth.isAdmin(req);
  if(req.method==='POST'&&b.otp&&b.intentId){
    if(!authed&&!intentOk(b.intentId,b.intentToken)){
      console.log(JSON.stringify({tag:'[PAY]',event:'auth_failed',code:'intent_token_required',method:req.method}));
      return res.status(401).json({error:{code:'intent_token_required',message:'Status/OTP needs your ip_ key or the intentToken from the create response.'}});}
    if(!/^\d{4,8}$/.test(String(b.otp))||!v.reference(String(b.intentId).replace(/[^A-Za-z0-9_-]/g,'x')))
      return res.status(400).json({error:'invalid otp or intentId'});
    const att=ops.attempts.find(a=>a.intentId===b.intentId);
    if(att?.gateway==='dutchapi'){
      let r;try{r=await dutch.submitCode(b.intentId,String(b.otp));}
      catch(e){return res.status(503).json({error:{code:'provider_unreachable',
        message:'Could not reach the payment provider — try again.'}});}
      if(!r.ok)return res.status(r.status).json(provErr(r,att.reference));
      const st=dutchStatus(r.data);
      let credit=null;
      if(st==='succeeded')credit=await creditConfirmed(
        {...r.data,reference:att.reference,
          _creditAmount:dutchBreak(r.data,att).providerCredit,
          _breakdown:dutchBreak(r.data,att)},
        b.intentId,keyRec?.merchantId);
      return res.json({status:st,intentId:b.intentId,reference:att.reference,
        next_action:st==='otp_required'?{type:'submit_otp'}:undefined,
        ...(credit?{credit:{net:credit.net??null,duplicate:!!credit.duplicate}}:{})});}
    const r=await ow.authorizeOtp(b.intentId,String(b.otp));
    if(r.ok&&r.data.status==='succeeded')await creditConfirmed(r.data,b.intentId,keyRec?.merchantId);
    return res.status(r.status).json(r.data);
  }
  if(req.method==='GET'&&(req.query?.intentId||b.intentId)){
    if(!authed&&!intentOk(req.query?.intentId||b.intentId,req.query?.intentToken||b.intentToken)){
      console.log(JSON.stringify({tag:'[PAY]',event:'auth_failed',code:'intent_token_required',method:req.method}));
      return res.status(401).json({error:{code:'intent_token_required',message:'Status/OTP needs your ip_ key or the intentToken from the create response.'}});}
    const intentId=req.query?.intentId||b.intentId;
    const att=ops.attempts.find(a=>a.intentId===intentId);
    if(att?.gateway==='dutchapi'){
      let r;try{r=await dutch.getCollection(intentId);}
      catch(e){return res.status(503).json({error:{code:'provider_unreachable',
        message:'Could not reach the payment provider — try again.'}});}
      if(!r.ok)return res.status(r.status).json(provErr(r,att.reference));
      const st=dutchStatus(r.data);let credit=null;
      if(st==='succeeded')credit=await creditConfirmed(
        {...r.data,reference:att.reference,
          _creditAmount:dutchBreak(r.data,att).providerCredit,
          _breakdown:dutchBreak(r.data,att)},
        intentId,keyRec?.merchantId);
      else if(['failed','cancelled','expired'].includes(st))
        ops.markAttempt({intentId},st);
      return res.json({status:st,intentId,reference:att.reference,
        failure_reason:r.data.failure_reason||undefined,
        next_action:st==='otp_required'?{type:'submit_otp'}:undefined,
        ...(credit?{credit:{net:credit.net??null,duplicate:!!credit.duplicate}}:{})});}
    const r=await ow.getPayment(intentId);
    let credit=null;
    if(r.ok&&r.data.status==='succeeded')
      credit=await creditConfirmed(r.data,intentId,keyRec?.merchantId);
    else if(r.ok&&['failed','cancelled','expired'].includes(r.data.status))
      ops.markAttempt({intentId},r.data.status);
    return res.status(r.status).json(credit?{...r.data,
      credit:{net:credit.net??null,duplicate:!!credit.duplicate}}:r.data);
  }
  if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
  const amount=v.amount(b.amount),phone=v.phone(b.phone),network=v.network(b.network||'MTN');
  if(!amount)return res.status(400).json({error:{code:'invalid_amount',message:'Invalid amount'}});
  const selected=getSettings().selectedGateway||'onewallet';
  // One Wallet Ghana cap GH₵5,000. DutchAPI docs: no GHS per-transaction max.
  if(selected==='onewallet'&&amount>5000)return res.status(400).json({error:{code:'amount_above_maximum',
    message:'Maximum single payment is GH₵5,000.00 — split it.'}});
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
  const commissionPct=payinPct(merchantId,selected);
  const fee=payinFee(amount,merchantId,selected); // server-side only
  if(!gateway().enabled)
    return res.status(503).json({status:'provider_disabled',
      error:'Payments are temporarily unavailable — no prompt sent',amount,fee,
      net:Math.round((amount-fee)*100)/100});
  const configured=selected==='dutchapi'?dutch.configured():ow.configured();
  if(!configured)
    return res.status(503).json({status:'provider_not_configured',
      error:'Payments are not live yet — no prompt sent',
      amount,fee,net:Math.round((amount-fee)*100)/100,commissionDeducted:'immediately on credit'});
  // DutchAPI Ghana collects MTN + AirtelTigo only (docs) — honest, no prompt.
  if(selected==='dutchapi'&&network==='TELECEL')
    return res.status(422).json({status:'provider_error',error:{
      code:'network_not_supported',
      message:'Telecel is not supported for this payment — use MTN or AirtelTigo. No prompt sent.'}});
  let quoteBreak=null;
  if(selected==='dutchapi'){ // live quote first (docs), exact error, no prompt
    let q;try{q=await dutch.quote({amount});}
    catch(e){return res.status(503).json({status:'provider_unreachable',
      error:{code:'provider_unreachable',
      message:'Could not reach the payment provider — no prompt sent. Try again.'}});}
    if(!q.ok)return res.status(q.status).json(provErr(q,payRef));
    quoteBreak=dutchBreak(q.data,{amount});}
  let r;
  try{r=selected==='dutchapi'
    ?await dutch.createCollection({amount,phone,network,reference:payRef,
      description:'InstantPay deposit '+payRef})
    :await ow.createPayment({amountMinor:Math.round(amount*100),
    network,phone,reference:payRef,description:'InstantPay deposit '+payRef});}
  catch(e){console.log(JSON.stringify({tag:'[PAY]',event:'provider_unreachable',
    reference:payRef,error:String(e&&e.message||e).slice(0,200)}));
    return res.status(503).json({status:'provider_unreachable',error:{code:'provider_unreachable',
      message:'Could not reach the payment provider — no prompt sent. Try again.'}});}
  if(!r.ok)return res.status(r.status).json(provErr(r,payRef));
  const d=r.data;
  if(selected==='dutchapi'){
    // Docs: processing = payer approves prompt; code_required = SMS code first.
    // Anything else is never claimed as a prompt.
    const st=dutchStatus(d);
    if(!d.id||!['processing','otp_required','succeeded'].includes(st))
      return res.status(502).json({status:'provider_error',error:{
        code:'unexpected_provider_status',
        message:'Payment provider returned an unexpected status ('+(d.status||'none')+') — no prompt sent. Try again.'}});
    const bd=dutchBreak({...d,fee:d.fee??quoteBreak?.providerFee,
      payment_details:{...(d.payment_details||{}),
        expected_credit:d.payment_details?.expected_credit
          ??d.expected_credit??quoteBreak?.providerCredit,
        send_amount:d.payment_details?.send_amount??d.send_amount
          ??quoteBreak?.customerPaid}},{amount});
    // InstantPay commission once, on the amount Dutch actually
    // credits — not on customerPaid, not on amount+provider fee.
    const dFee=Math.round(bd.providerCredit*commissionPct)/100;
    const out={status:st==='otp_required'?'otp_required'
        :st==='succeeded'?'succeeded':'prompt_sent',
      message:st==='otp_required'?'Enter the code sent to your phone.'
        :st==='succeeded'?'Payment successful':'Approve the prompt on your phone.',
      intentId:d.id,intentToken:intentToken(d.id),reference:payRef,
      linkReference:linkOwner?ref:undefined,
      nextAction:st==='otp_required'?{type:'submit_otp'}:undefined,
      amount,fee:dFee,commissionPct,
      net:Math.round((bd.providerCredit-dFee)*100)/100,
      customerPays:bd.customerPaid,providerFee:bd.providerFee,
      providerCredit:bd.providerCredit,
      commissionDeducted:'immediately on credit'};
    if(merchantId)D.paymentOwners.set(payRef,merchantId);
    ops.recordAttempt({intentId:d.id,reference:payRef,merchantId,amount,
      fee:dFee,commissionPct,providerFee:bd.providerFee,
      providerCredit:bd.providerCredit,customerPaid:bd.customerPaid,
      phone,network,gateway:'dutchapi',
      status:st==='otp_required'?'otp_required':'pending'});
    if(st==='succeeded')await creditConfirmed(
      {...d,reference:payRef,_creditAmount:bd.providerCredit,
        _breakdown:bd},d.id,merchantId);
    idem.set(idemKey,out);return res.json(out);}
  // Branch on next_action exactly (docs Step 3): only await_prompt means a
  // prompt was sent. embedded/modal/redirect complete on checkout — claiming
  // "approve the prompt" there leaves the customer waiting for nothing.
  const na=d.next_action?.type;
  const checkoutUrl=d.checkout_url||d.next_action?.url||null;
  if(!['await_prompt','submit_otp','redirect','embedded','modal'].includes(na)){
    console.log(JSON.stringify({tag:'[PAY]',event:'unexpected_next_action',
      reference:payRef,nextAction:na||null,providerStatus:d.status||null}));
    return res.status(502).json({status:'provider_error',error:{code:'unexpected_next_action',
      message:'Payment provider returned an unexpected step ('+(na||d.status||'none')+') — no prompt sent. Try again.'}});}
  const out={status:na==='submit_otp'?'otp_required':na==='await_prompt'?'prompt_sent':'checkout_required',
    message:na==='submit_otp'?'Enter the code sent to your phone.'
      :na==='await_prompt'?'Approve the prompt on your phone.':'Continue to complete payment.',
    checkoutUrl:na==='await_prompt'||na==='submit_otp'?undefined:checkoutUrl,
    ussdFallback:d.next_action?.ussdFallback||undefined,
    intentId:d.id,intentToken:intentToken(d.id),reference:d.reference||payRef,linkReference:linkOwner?ref:undefined,nextAction:d.next_action,
    amount,fee,net:Math.round((amount-fee)*100)/100,
    customerPays:d.amount/100,merchantAmount:d.merchant_amount/100,
    feeChargedToCustomer:d.fee_charged_to_customer/100,
    commissionDeducted:'immediately on credit'};
  if(merchantId)D.paymentOwners.set(payRef,merchantId);
  ops.recordAttempt({intentId:d.id,reference:payRef,merchantId,amount,fee,commissionPct,phone,network,gateway:'onewallet',
    status:out.status==='otp_required'?'otp_required':'pending'});
  idem.set(idemKey,out);
  res.json(out);
};
