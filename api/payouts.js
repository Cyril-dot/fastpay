const {getSettings,payoutFee,payouts}=require('../lib/store');
module.exports=(req,res)=>{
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
  payouts.unshift(payout);
  res.json(payout);
};
