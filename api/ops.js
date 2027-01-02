// Admin operations: refunds, stuck payments, sweep, admin withdraw,
// settlements. Adapted CediLink/PrimeMarket logic on One Wallet:
// claim-before-send + send lease on refunds, stuck = non-terminal
// 15+ min, sweep pays settled merchant money to saved MoMo, admin
// withdraw pulls platform commission balance only, no commission.
const auth=require('../lib/auth');const M=require('../lib/merchants');
const ops=require('../lib/ops');const ow=require('../lib/onewallet');const dutch=require('../lib/dutch');
const ledger=require('../lib/ledger');const v=require('../lib/validate');
const {getSettings,payouts,gateway,round2}=require('../lib/store');
const {notify,clearAdmin,ownerOf}=require('../lib/data');const sms=require('../lib/sms');
const MAX_WITHDRAW=10000;
async function dispatchPayout(p){ // gateway payout; parks honestly, never fakes
  if(getSettings().selectedGateway==='dutchapi')
    return {ok:false,parked:true,detail:'DutchAPI selected for collections — admin withdraw stays manual, nothing sent.'};
  if(!gateway().enabled)return {ok:false,parked:true,detail:'Gateway is switched off in Admin Settings — nothing sent.'};
  if(!ow.configured())return {ok:false,parked:true,detail:'Gateway not configured — add the gateway key in Admin Settings. Nothing sent.'};
  try{const r=await ow.createPayout(Math.round(p.amount*100));
    if(!r.ok)return {ok:false,parked:false,status:r.status,
      detail:r.data?.error?.message||r.data?.message||('Gateway answered '+r.status)};
    p.providerId=r.data.id;p.providerStatus=r.data.status;
    if(Number.isFinite(r.data.net_minor))p.net=r.data.net_minor/100;
    p.status='processing';return {ok:true};}
  catch(e){return {ok:false,parked:true,detail:'Gateway unreachable: '+e.message};}}
module.exports=async(req,res)=>{
  const path=req.url.split('?')[0],b=req.body||{};
  const admin=auth.isAdmin(req),merchant=M.fromReq(req);

  /* ---- admin overview stats: counted from the ledger, never hardcoded ---- */
  if(path==='/api/admin/stats'){
    if(!admin)return res.status(401).json({error:'admin login required'});
    if(req.method!=='GET')return res.status(405).json({error:'method not allowed'});
    const entries=ledger.entries(),deposits=entries.filter(e=>e.type==='deposit');
    const sum=(rows,k)=>round2(rows.reduce((a,e)=>a+(e[k]||0),0));
    const collected=sum(entries,'net'); // deposits net of commission, minus refunds
    const reserved=round2(payouts.filter(p=>p.source!=='admin_withdrawal'&&
      ops.RESERVED.includes(p.status)).reduce((a,p)=>a+(p.amount??p.net??0),0));
    const terminal=ops.attempts.filter(a=>
      ['succeeded','failed','cancelled','expired'].includes(a.status));
    const succeeded=terminal.filter(a=>a.status==='succeeded').length;
    const name=id=>M.byId(id)?.businessName||'';
    const recent=[
      ...entries.map(e=>({kind:e.type,reference:e.reference,merchantId:e.merchantId,
        merchant:name(e.merchantId),gross:e.gross,fee:e.fee||0,net:e.net,
        customerPaid:e.customerPaid??null,providerFee:e.providerFee??null,
        providerCredit:e.providerCredit??e.gross,
        commissionPct:e.commissionPct??null,gateway:e.gateway||null,
        phone:e.phone||null,network:e.network||null,status:'succeeded',at:e.at})),
      ...payouts.map(p=>({kind:'payout',reference:p.id,merchantId:p.merchantId,
        merchant:p.business||name(p.merchantId),gross:p.amount??p.net,fee:p.fee||0,
        net:-(p.net??p.amount??0),phone:p.phone||null,network:p.network||null,
        status:p.status,at:p.requestedAt||p.createdAt})),
    ].sort((x,y)=>new Date(y.at)-new Date(x.at)).slice(0,10);
    return res.json({
      volume30:sum(deposits.filter(e=>Date.now()-new Date(e.at)<30*864e5),'gross'),
      balance:round2(collected-reserved),collected,reserved,
      gross:sum(deposits,'gross'),commission:sum(deposits,'fee'),net:sum(deposits,'net'),
      payments:deposits.length,
      successRate:terminal.length?Math.round(succeeded/terminal.length*100):null,
      succeeded,terminal:terminal.length,
      pendingPayouts:payouts.filter(p=>p.source!=='admin_withdrawal'&&
        ['pending','pending_approval','queued'].includes(p.status)).length,
      pendingWithdrawalNet:round2(payouts.filter(p=>p.source!=='admin_withdrawal'&&
        ['pending','pending_approval','queued'].includes(p.status))
        .reduce((a,p)=>a+(p.net??p.amount??0),0)),
      pendingApplications:M._all().filter(m=>
        m.verification?.status==='pending_review').length,
      pendingRefunds:ops.refunds.filter(r=>['pending','approved'].includes(r.status)).length,
      platform:ops.platformBalance(),
      transactions:entries.slice().reverse(),recent});}

  /* ---- refunds: public request -> admin approve (debit merchant
     once) -> admin manually pays payer -> Confirm refund paid ---- */
  const persist=()=>{try{require('../lib/db').persist().catch(()=>{});}catch{}};
  const publicRefund=r=>({id:r.id,status:r.status,reference:r.reference,
    amount:r.charged??r.amount,createdAt:r.createdAt,decidedAt:r.decidedAt||null,
    paidAt:r.paidAt||null});
  const enrichRefund=r=>{const m=r.merchantId?M.byId(r.merchantId):null;
    return {...r,business:m?.businessName||'',merchantEmail:m?.email||''};};
  if(path==='/api/refunds/request'){
    if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
    const reference=String(b.reference||'').trim();
    const phone=v.phone(String(b.phone||'').trim());
    if(!reference||!phone)
      return res.status(400).json({error:'Payment reference and a valid Ghana MoMo number are required.'});
    const amount=v.amount(b.amount);
    if(!amount)return res.status(400).json({error:'Enter the amount you paid (GH₵).'});
    const reason=String(b.reason||'').trim();
    if(!reason)return res.status(400).json({error:'Choose a reason.'});
    const email=String(b.email||'').trim().toLowerCase();
    if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return res.status(400).json({error:'Enter a valid contact email, or leave it blank.'});
    const r=ops.createRefund({reference,phone,amount,reason,
      details:b.details,email,source:'public'});
    if(r.error==='not_matched')
      return res.status(404).json({error:'We could not match that reference and number to a successful payment. Check both and try again.'});
    if(r.error==='amount_exceeds')
      return res.status(400).json({error:'Refund amount cannot be more than the amount paid.'});
    if(r.error)return res.status(400).json({error:'Check the amount and try again.'});
    if(r.duplicate)return res.status(409).json({alreadyRequested:true,
      error:'A refund for this payment is already open.',
      refund:publicRefund(r.refund)});
    notify(r.refund.merchantId,'Refund requested',
      r.refund.reference+' · GH₵ '+(r.refund.charged??r.refund.amount),
      'admin',{kind:'refund',href:'/admin/refunds',refId:r.refund.id,
        amount:r.refund.charged??r.refund.amount});
    persist();
    return res.status(201).json({refund:publicRefund(r.refund)});}
  if(path==='/api/refunds/status'){
    if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
    const id=String(b.id||b.refundId||'').trim();
    const phone=v.phone(String(b.phone||'').trim());
    if(!id||!phone)
      return res.status(400).json({error:'Refund ID and the number you paid with are required.'});
    const r=ops.refunds.find(x=>x.id===id);
    // Same answer for unknown ID and wrong phone: leak nothing.
    if(!r||ops.last9(r.phone)!==ops.last9(phone))
      return res.status(404).json({error:'We could not match that refund ID and number.'});
    return res.json({refund:publicRefund(r)});}
  if(path==='/api/refunds'){
    if(req.method==='GET'){
      if(admin){let rows=ops.refunds;
        if(req.query?.status)rows=rows.filter(r=>r.status===req.query.status);
        return res.json({refunds:rows.map(enrichRefund)});}
      if(merchant)return res.json({refunds:ops.refunds
        .filter(r=>r.merchantId===merchant.id).map(enrichRefund)});
      return res.status(401).json({error:'admin login required'});}
    if(req.method==='POST'){ // admin create against a credited deposit
      if(!admin)return res.status(401).json({error:'admin login required'});
      if(!b.reference)return res.status(400).json({error:'payment reference required'});
      const r=ops.createRefund({reference:String(b.reference).trim(),
        reason:b.reason,details:b.details,amount:b.amount,admin:true,source:'admin'});
      if(r.error==='amount_exceeds')
        return res.status(400).json({error:'Refund amount cannot be more than the amount paid.'});
      if(r.error)return res.status(404).json({error:'no credited payment with that reference'});
      if(r.duplicate)return res.status(409).json({alreadyRequested:true,
        error:'A refund for this payment is already open.',refund:enrichRefund(r.refund)});
      persist();
      return res.status(201).json({refund:enrichRefund(r.refund)});}
    return res.status(405).json({error:'method not allowed'});}
  if(path==='/api/refunds/decision'){
    if(!admin)return res.status(401).json({error:'admin login required'});
    if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
    const action={approve:'approve',reject:'reject',
      confirm_paid:'confirm_paid',confirm:'confirm_paid',paid:'confirm_paid'}[b.action];
    if(!action)
      return res.status(400).json({error:'action must be approve, reject or confirm_paid'});
    const r=ops.refunds.find(x=>x.id===b.id);
    if(!r)return res.status(404).json({error:'refund not found'});
    if(action==='reject'){
      if(r.status!=='pending')
        return res.status(409).json({error:'Only a pending refund can be rejected.'});
      r.status='rejected';r.decidedAt=new Date().toISOString();
      clearAdmin('refund',r.id);
      if(r.merchantId)notify(r.merchantId,'Refund rejected',r.reference);
      persist();
      return res.json({ok:true,status:'rejected',refund:enrichRefund(r)});}
    if(action==='approve'){
      if(r.status!=='pending')
        return res.status(409).json({error:'Refund is not awaiting a decision.'});
      // Claim + debit merchant net once. Admin then pays the payer
      // manually to the MoMo number on the card and confirms paid.
      r.status='approved';r.decidedAt=new Date().toISOString();
      r.failureReason=null;
      ledger.debitRefund({refundId:r.id,reference:r.reference,
        amount:r.amount,merchantId:r.merchantId});
      if(r.merchantId)notify(r.merchantId,'Refund approved',
        r.reference+' · GH₵ '+(r.charged??r.amount));
      persist();
      return res.json({ok:true,status:'approved',refund:enrichRefund(r),
        message:'Approved. Pay the customer manually, then confirm refund paid.'});}
    // confirm_paid: manual payer refund done, no second debit.
    if(r.status==='sent')
      return res.json({ok:true,status:'sent',refund:enrichRefund(r),alreadyPaid:true});
    if(r.status!=='approved')
      return res.status(409).json({error:'Approve the refund before confirming it paid.'});
    r.status='sent';r.paidAt=new Date().toISOString();
    clearAdmin('refund',r.id);
    r.refundRef=r.refundRef||'IP-RFD-'+r.id.replace(/^rfd_/,'').slice(0,12).toUpperCase();
    r.failureReason=null;
    if(r.merchantId)notify(r.merchantId,'Refund paid',
      r.reference+' · GH₵ '+(r.charged??r.amount));
    persist();
    return res.json({ok:true,status:'sent',refund:enrichRefund(r)});}

  /* ---- stuck payments ---- */
  if(path==='/api/stuck'){
    if(!admin)return res.status(401).json({error:'admin login required'});
    if(req.method!=='GET')return res.status(405).json({error:'method not allowed'});
    const stuck=ops.stuckList();
    const last=ledger.entries().filter(e=>e.type==='deposit').at(-1);
    return res.json({stuck,count:stuck.length,
      oldestAgeMinutes:stuck.length?Math.max(...stuck.map(s=>s.ageMinutes)):null,
      lastCreditedAt:last?last.at:null});}
  if(path==='/api/stuck/recheck'){
    if(!admin)return res.status(401).json({error:'admin login required'});
    if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
    const targets=b.all?ops.stuckList()
      :ops.attempts.filter(a=>a.id===b.id||a.reference===b.reference||a.intentId===b.intentId);
    if(!targets.length)return res.status(404).json({error:'payment not found'});
    if(targets.some(a=>a.gateway==='dutchapi')?!dutch.configured():!ow.configured())
      return res.status(503).json({error:'Gateway not configured — add the gateway key in Admin Settings, then recheck. Nothing was changed.'});
    const results=[];
    for(const a of targets){
      if(!a.intentId){results.push({id:a.id,reference:a.reference,ok:false,
        detail:'no provider reference on file — cannot recheck with the gateway'});continue;}
      try{const isDutch=a.gateway==='dutchapi';
        const r=isDutch?await dutch.getCollection(a.intentId)
          :await ow.getPayment(a.intentId);
        if(!r.ok){results.push({id:a.id,reference:a.reference,ok:false,
          detail:'Gateway answered '+r.status});continue;}
        const st=isDutch?(r.data.status==='completed'?'succeeded':r.data.status)
          :r.data.status;
        const ref=isDutch?a.reference:(r.data.reference||a.reference);
        const bd=isDutch?dutch.breakdown(r.data,a):null;
        const amt=isDutch?bd.providerCredit
          :(r.data.merchant_amount??r.data.amount)/100;
        if(st==='succeeded'){
          const credit=ledger.creditDeposit({reference:ref,amount:amt,
            merchantId:a.merchantId||ownerOf(ref),phone:a.phone,network:a.network,
            gateway:a.gateway,commissionPct:a.commissionPct,
            customerPaid:bd?.customerPaid??null,providerFee:bd?.providerFee??null,
            providerCredit:bd?.providerCredit??amt,
            requestedAmount:bd?.requestedAmount??a.amount});
          ops.markAttempt({intentId:a.intentId},'succeeded');
          if(credit&&!credit.error)
            await sms.sendPaymentSms({reference:ref,amount:bd?.customerPaid??amt,
              phone:a.phone,network:a.network,
              business:(a.merchantId||ownerOf(ref))
                ?M.byId(a.merchantId||ownerOf(ref))?.businessName:undefined});
          results.push({id:a.id,reference:a.reference,ok:true,status:'succeeded',
            credited:!credit.duplicate,net:credit.net??null});}
        else{ops.markAttempt({intentId:a.intentId},
            ['failed','cancelled','expired'].includes(st)?st:'pending');
          results.push({id:a.id,reference:a.reference,ok:true,status:st});}
      }catch(e){results.push({id:a.id,reference:a.reference,ok:false,detail:e.message});}}
    return res.json({results});}

  /* ---- settlements (merchant own / admin all) ---- */
  if(path==='/api/settlements'){
    if(req.method!=='GET')return res.status(405).json({error:'method not allowed'});
    if(admin)return res.json(ops.settlementsFor(req.query?.merchantId||null));
    if(merchant)return res.json(ops.settlementsFor(merchant.id));
    return res.status(401).json({error:'login required'});}

  /* ---- sweep ---- */
  if(path==='/api/sweep-log'){
    if(!admin)return res.status(401).json({error:'admin login required'});
    if(req.method!=='GET')return res.status(405).json({error:'method not allowed'});
    const sent=ops.sweeps.filter(s=>s.status==='sent');
    return res.json({sweeps:ops.sweeps,totals:{runs:ops.sweeps.length,
      sentRuns:sent.length,totalSwept:round2(ops.sweeps.reduce((a,s)=>a+s.total,0))}});}
  if(path==='/api/sweep/run'){
    if(!admin)return res.status(401).json({error:'admin login required'});
    if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
    const s=getSettings(),rows=[];let total=0;
    for(const m of M._all()){
      const {summary}=ops.settlementsFor(m.id);
      const amount=summary.available;
      if(amount<s.minPayout)continue;
      if(!M.isApproved(m)){rows.push({merchantId:m.id,amount,status:'skipped',
        reason:'merchant not approved yet'});continue;}
      if(!m.payoutPhone){rows.push({merchantId:m.id,amount,status:'skipped',
        reason:'no saved payout MoMo number'});continue;}
      const now=new Date().toISOString();
      const p={id:'PO-'+Date.now()+'-'+rows.length,merchantId:m.id,amount,fee:0,
        net:amount,phone:m.payoutPhone,network:m.network||'MTN',
        name:m.payoutName||'',payoutName:m.payoutName||'',
        business:m.businessName||'',email:m.email||'',speed:'standard',
        source:'sweep',manual:true,status:'pending',
        requestedAt:now,createdAt:now};
      payouts.unshift(p);
      let note=null; // manual only: admin confirms paid in Payouts, no gateway dispatch
      total=round2(total+amount);
      rows.push({merchantId:m.id,amount,payoutId:p.id,status:p.status,...(note?{note}:{})});
      notify(m.id,'Settlement sweep','GH₵ '+amount+' · '+p.status);
      notify(m.id,'Withdrawal requested',
        p.business+' · GH₵ '+amount.toFixed(2)+' · '+p.phone+' · '+p.network,
        'admin',{kind:'withdrawal',href:'/admin/payouts',refId:p.id,
          amount,net:amount,phone:p.phone,business:p.business});}
    // merchant/sweep payouts are manual (admin confirms paid) — never
    // gateway-dispatched. Only parked admin withdrawals retry here.
    let dispatched=0;
    for(const p of payouts.filter(x=>x.source==='admin_withdrawal'&&x.status==='approved')){
      if(rows.some(r=>r.payoutId===p.id))continue;
      const d=await dispatchPayout(p);if(d.ok)dispatched++;}
    const run={id:ops.id('swp_'),at:new Date().toISOString(),schedule:s.settlement,
      merchants:rows,total,dispatched,
      status:rows.some(r=>r.status==='pending')?'pending':rows.some(r=>['queued','processing'].includes(r.status))?'sent':'completed'};
    ops.sweeps.unshift(run);
    return res.json({sweep:run});}

  /* ---- admin withdraw (platform commission balance -> saved MoMo) ---- */
  if(path==='/api/withdraw'||path==='/api/admin/withdraw'){
    if(!admin)return res.status(401).json({error:'admin login required'});
    const s=getSettings();
    if(req.method==='GET'){
      let provider=null;
      if(ow.configured()){try{const r=await ow.account();
        provider={ok:r.ok,status:r.status,account:r.ok?r.data:null};}catch(e){
        provider={ok:false,detail:e.message};}}
      return res.json({platform:ops.platformBalance(),gatewayEnabled:!!gateway().enabled,
        gatewayConfigured:getSettings().selectedGateway==='dutchapi'?dutch.configured():ow.configured(),provider,
        savedMoMo:{phone:s.adminPayoutPhone||'',network:s.adminPayoutNetwork||'MTN'},
        maxPerWithdrawal:MAX_WITHDRAW,
        withdrawals:payouts.filter(p=>p.source==='admin_withdrawal')});}
    if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
    const idem=req.headers['idempotency-key'];
    if(idem){const prev=payouts.find(p=>p.source==='admin_withdrawal'&&p.idempotencyKey===idem);
      if(prev)return res.json({withdrawal:prev,idempotentReplay:true});}
    const amount=v.amount(b.amount);
    if(!amount)return res.status(400).json({error:'invalid amount'});
    if(amount>MAX_WITHDRAW)
      return res.status(400).json({error:'A single admin withdrawal is at most GH₵ '+MAX_WITHDRAW+'. Split the amount and try again.'});
    const phone=v.phone(b.phone||s.adminPayoutPhone);
    if(!phone)return res.status(400).json({error:'no saved MoMo number — set adminPayoutPhone in settings or send phone'});
    const network=v.network(b.network||s.adminPayoutNetwork||'MTN');
    if(!network)return res.status(400).json({error:'network must be MTN, Telecel or AirtelTigo'});
    const bal=ops.platformBalance();
    if(amount>bal.available)
      return res.status(409).json({error:'Platform balance holds GH₵ '+bal.available+' in earned commission — not enough for GH₵ '+amount+'. Nothing was sent.',platform:bal});
    const p={id:'WD-'+Date.now(),merchantId:null,amount,fee:0,net:amount,phone,network,
      speed:'standard',source:'admin_withdrawal',status:'approved',
      ...(idem?{idempotencyKey:idem}:{}),createdAt:new Date().toISOString()};
    payouts.unshift(p);
    const d=await dispatchPayout(p);
    if(!d.ok)return res.json({ok:false,status:p.status,withdrawal:p,
      message:d.detail+' Withdrawal is parked as approved — run a sweep to retry dispatch.'});
    return res.json({ok:true,status:p.status,withdrawal:p});}

  res.status(404).json({error:'not found'});
};
