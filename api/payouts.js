const {getSettings,payoutFee,payouts}=require('../lib/store');
const ow=require('../lib/onewallet');
module.exports=async(req,res)=>{
  const s=getSettings();
  if(req.method==='GET')return res.json(payouts);
  if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
  const {amount,phone,network,speed='standard'}=req.body||{};
  if(!amount||!phone)return res.status(400).json({error:'amount and phone required'});
  if(amount<s.minPayout)return res.status(400).json({error:'below minimum payout '+s.minPayout});
  if(speed==='instant'&&!s.instantEnabled)
    return res.status(400).json({error:'instant payout not enabled by admin'});
  const fee=payoutFee(amount,speed);
  let status='queued';
  if(s.payoutMode==='manual'||amount>s.autoApproveLimit)status='pending_approval';
  else if(s.payoutMode==='instant'||speed==='instant')status='processing';
  const payout={id:'PO-'+Date.now(),amount,fee,net:amount-fee,phone,network:network||'MTN',speed,status,createdAt:new Date().toISOString()};
  if(status!=='pending_approval'&&ow.configured()){
    const r=await ow.createPayout(Math.round(amount*100));
    if(!r.ok)return res.status(r.status).json(r.data);
    payout.providerId=r.data.id;payout.providerStatus=r.data.status;
    payout.net=r.data.net_minor/100;payout.status='processing';
  }
  payouts.unshift(payout);
  res.json(payout);
};
