// Payouts move money: admin token or valid ip_ key required. Never public.
const {getSettings,payoutFee,payouts}=require('../lib/store');
const ow=require('../lib/onewallet');
const auth=require('../lib/auth');
const apikeys=require('../lib/apikeys');
const v=require('../lib/validate');
module.exports=async(req,res)=>{
  const bearer=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
  if(!auth.isAdmin(req)&&!apikeys.verify(bearer))
    return res.status(401).json({error:'admin login or InstantPay API key required'});
  const s=getSettings();
  if(req.method==='GET')return res.json(payouts);
  if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
  const b=req.body||{};
  const amount=v.amount(b.amount),phone=v.phone(b.phone),network=v.network(b.network||'MTN');
  const speed=b.speed==='instant'?'instant':'standard';
  if(!amount)return res.status(400).json({error:'invalid amount'});
  if(!phone)return res.status(400).json({error:'invalid Ghana MoMo phone number'});
  if(!network)return res.status(400).json({error:'network must be MTN, Telecel or AirtelTigo'});
  if(amount<s.minPayout)return res.status(400).json({error:'below minimum payout '+s.minPayout});
  if(speed==='instant'&&!s.instantEnabled)
    return res.status(400).json({error:'instant payout not enabled by admin'});
  const fee=payoutFee(amount,speed); // server-side only
  if(amount-fee<=0)return res.status(400).json({error:'amount does not cover payout fee'});
  let status='queued';
  if(s.payoutMode==='manual'||amount>s.autoApproveLimit)status='pending_approval';
  else if(s.payoutMode==='instant'||speed==='instant')status='processing';
  const payout={id:'PO-'+Date.now(),amount,fee,net:Math.round((amount-fee)*100)/100,
    phone,network,speed,status,createdAt:new Date().toISOString()};
  if(status!=='pending_approval'&&ow.configured()){
    const r=await ow.createPayout(Math.round(amount*100));
    if(!r.ok)return res.status(r.status).json(r.data);
    payout.providerId=r.data.id;payout.providerStatus=r.data.status;
    payout.net=r.data.net_minor/100;payout.status='processing';
  }
  payouts.unshift(payout);
  res.json(payout);
};
