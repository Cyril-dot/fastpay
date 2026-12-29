// Manual payouts only. Merchant request deducts balance immediately
// (reserved amount) and stays pending. Admin Approve = confirm paid
// manually (mark paid, NO gateway dispatch). Reject refunds deduction.
const {getSettings,payoutFee,payouts,round2}=require('../lib/store');
const auth=require('../lib/auth');
const apikeys=require('../lib/apikeys');
const v=require('../lib/validate');
const M=require('../lib/merchants');
const ledger=require('../lib/ledger');
const {notify,clearAdmin}=require('../lib/data');
const RESERVED=['pending','pending_approval','queued','approved','processing','paid'];
const persist=()=>{try{require('../lib/db').persist().catch(()=>{});}catch{}};
function availableBalance(merchantId){
  const collected=round2(ledger.entries()
    .filter(e=>e.merchantId===merchantId).reduce((a,e)=>a+(e.net||0),0));
  const reserved=round2(payouts.filter(p=>p.merchantId===merchantId&&
    p.source!=='admin_withdrawal'&&RESERVED.includes(p.status))
    .reduce((a,p)=>a+(p.amount??p.net??0),0));
  return round2(collected-reserved);}
function enrich(p){
  const m=p.merchantId?M.byId(p.merchantId):null;
  return {...p,
    business:p.business||m?.businessName||m?.business||'',
    email:p.email||m?.email||'',
    payoutName:p.payoutName||p.name||m?.payoutName||'',
    name:p.name||p.payoutName||m?.payoutName||'',
    requestedAt:p.requestedAt||p.createdAt||null};}
module.exports=async(req,res)=>{
  const bearer=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
  const admin=auth.isAdmin(req),merchant=M.fromReq(req),keyRec=apikeys.verify(bearer);
  if(!admin&&!merchant&&!keyRec)
    return res.status(401).json({error:'login or InstantPay API key required'});
  const merchantId=merchant?merchant.id:(keyRec?keyRec.merchantId:null);
  const s=getSettings();
  if(req.url.split('?')[0]==='/api/payouts/decision'){
    if(!admin)return res.status(401).json({error:'admin login required'});
    const p=payouts.find(x=>x.id===(req.body||{}).id);
    if(!p)return res.status(404).json({error:'payout not found'});
    const action=(req.body||{}).action;
    if(action==='approve'){
      if(p.status==='paid')return res.json(enrich(p)); // idempotent, never double
      if(!['pending','pending_approval','queued'].includes(p.status))
        return res.status(409).json({error:'payout is not pending'});
      p.status='paid';p.decidedAt=new Date().toISOString();p.paidAt=p.decidedAt;
      p.manual=true;delete p.providerId;delete p.providerStatus;}
    else if(action==='reject'){
      if(p.status==='rejected')return res.json(enrich(p)); // idempotent refund
      if(!['pending','pending_approval','queued'].includes(p.status))
        return res.status(409).json({error:'payout is not pending'});
      p.status='rejected';p.decidedAt=new Date().toISOString();
      p.refundedAt=p.decidedAt;p.manual=true;}
    else return res.status(400).json({error:'action must be approve or reject'});
    clearAdmin('withdrawal',p.id);
    if(p.merchantId)notify(p.merchantId,'Payout '+p.status,'GH₵ '+p.net+' net · '+p.id);
    persist();
    return res.json(enrich(p));}
  if(req.method==='GET'){
    const rows=admin?payouts:payouts.filter(p=>p.merchantId===merchantId);
    return res.json(rows.map(enrich));}
  if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
  if(!merchantId)return res.status(403).json({error:'merchant account required'});
  const owner=merchant||M.byId(merchantId);
  const b=req.body||{};
  const amount=v.amount(b.amount),phone=v.phone(b.phone||owner?.payoutPhone),
    network=v.network(b.network||owner?.network||'MTN');
  const name=String(b.name||b.payoutName||owner?.payoutName||'').trim().slice(0,80);
  if(!amount)return res.status(400).json({error:'invalid amount'});
  if(!phone)return res.status(400).json({error:'invalid Ghana MoMo phone number'});
  if(!network)return res.status(400).json({error:'network must be MTN, Telecel or AirtelTigo'});
  if(!name)return res.status(400).json({error:'name on MoMo number required'});
  if(amount<s.minPayout)return res.status(400).json({error:'below minimum payout '+s.minPayout});
  const fee=payoutFee(amount,'standard',merchantId); // server-side only, no instant
  if(amount-fee<=0)return res.status(400).json({error:'amount does not cover payout fee'});
  const balanceBefore=availableBalance(merchantId);
  if(amount>balanceBefore)
    return res.status(409).json({error:'insufficient balance — GH₵ '+balanceBefore.toFixed(2)+' available',
      available:balanceBefore});
  const now=new Date().toISOString();
  const payout={id:'PO-'+Date.now(),merchantId,amount,fee,
    net:round2(amount-fee),phone,network,name,payoutName:name,
    business:owner?.businessName||owner?.business||'',email:owner?.email||'',
    speed:'standard',source:'merchant',manual:true,status:'pending',
    balanceBefore,balanceAfter:round2(balanceBefore-amount),
    requestedAt:now,createdAt:now};
  payouts.unshift(payout);
  notify(merchantId,'Payout pending','GH₵ '+payout.net+' net to '+phone);
  notify(merchantId,'Withdrawal requested',
    payout.business+' · GH₵ '+payout.amount.toFixed(2)+' (net GH₵ '+
    payout.net.toFixed(2)+') · '+name+' · '+phone+' · '+network,
    'admin',{kind:'withdrawal',href:'/admin/payouts',refId:payout.id,
      amount:payout.amount,net:payout.net,phone,business:payout.business});
  persist();
  res.json(enrich(payout));
};
module.exports.availableBalance=availableBalance;
module.exports.RESERVED=RESERVED;
