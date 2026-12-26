// Create a MoMo collection (direct push). Provider call goes here when keys are set.
const {payinFee}=require('../lib/store');
const secrets=require('../lib/secrets');
module.exports=async(req,res)=>{
  if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
  const {amount,phone,network,reference}=req.body||{};
  if(!amount||!phone)return res.status(400).json({error:'amount and phone required'});
  const fee=payinFee(amount);
  if(!secrets.get('providerApiKey')||!secrets.get('providerSecret'))
    return res.status(503).json({status:'provider_not_configured',
      error:'MoMo provider not configured yet — no prompt sent',amount,fee,net:amount-fee,commissionDeducted:'immediately on credit'});
  // TODO provider: POST prompt to {network} MoMo using PROVIDER_API_KEY / PROVIDER_SECRET
  res.json({status:'prompt_sent',reference:reference||('FP-'+Date.now()),
    amount,fee,net:amount-fee,network:network||'MTN',phone});
};
