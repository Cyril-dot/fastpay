// Payouts move money: admin token or valid ip_ key required. Never public.
const {getSettings,payoutFee,payouts,gateway}=require('../lib/store');
const ow=require('../lib/onewallet');
const auth=require('../lib/auth');
const apikeys=require('../lib/apikeys');
const v=require('../lib/validate');
const M=require('../lib/merchants');
const {notify}=require('../lib/data');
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
    if(action==='reject'){p.status='rejected';}
    else if(action==='approve'){
      if(!gateway().enabled)
        return res.status(503).json({status:'provider_disabled',error:'Gateway is switched off in Admin Settings — payout stays pending, nothing sent.'});
      if(ow.configured()){const r=await ow.createPayout(Math.round(p.amount*100));
        if(!r.ok)return res.status(r.status).json(r.data);
        p.providerId=r.data.id;p.net=r.data.net_minor/100;}
      p.status='processing';}
    else return res.status(400).json({error:'action must be approve or reject'});
    if(p.merchantId)notify(p.merchantId,'Payout '+p.status,'GH₵ '+p.net+' net · '+p.id);
    return res.json(p);}
  if(req.method==='GET')return res.json(admin?payouts:payouts.filter(p=>p.merchantId===merchantId));
  if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
  const b=req.body||{};
  const amount=v.amount(b.amount),phone=v.phone(b.phone||merchant?.payoutPhone),network=v.network(b.network||merchant?.network||'MTN');
  const speed=b.speed==='instant'?'instant':'standard';
  if(!amount)return res.status(400).json({error:'invalid amount'});
  if(!phone)return res.status(400).json({error:'invalid Ghana MoMo phone number'});
  if(!network)return res.status(400).json({error:'network must be MTN, Telecel or AirtelTigo'});
  if(amount<s.minPayout)return res.status(400).json({error:'below minimum payout '+s.minPayout});
  if(speed==='instant'&&!s.instantEnabled)
    return res.status(400).json({error:'instant payout not enabled by admin'});
  const fee=payoutFee(amount,speed,merchantId); // server-side only
  if(amount-fee<=0)return res.status(400).json({error:'amount does not cover payout fee'});
  let status='queued';
  if(s.payoutMode==='manual'||amount>s.autoApproveLimit)status='pending_approval';
  else if(s.payoutMode==='instant'||speed==='instant')status='processing';
  const payout={id:'PO-'+Date.now(),merchantId,amount,fee,net:Math.round((amount-fee)*100)/100,
    phone,network,speed,status,createdAt:new Date().toISOString()};
  if(status!=='pending_approval'&&ow.configured()&&gateway().enabled){
    const r=await ow.createPayout(Math.round(amount*100));
    if(!r.ok)return res.status(r.status).json(r.data);
    payout.providerId=r.data.id;payout.providerStatus=r.data.status;
    payout.net=r.data.net_minor/100;payout.status='processing';
  }
  payouts.unshift(payout);
  if(merchantId)notify(merchantId,'Payout '+status,'GH₵ '+payout.net+' net to '+phone);
  res.json(payout);
};
