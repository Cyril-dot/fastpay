// Deposit: One Wallet direct MoMo push. Commission deducted immediately
// on credit (webhook/poll succeeded -> ledger net-only).
const {payinFee}=require('../lib/store');
const ow=require('../lib/onewallet');
const ledger=require('../lib/ledger');
const apikeys=require('../lib/apikeys');
module.exports=async(req,res)=>{
  const bearer=(req.headers.authorization||'').replace('Bearer ','');
  if(bearer&&!apikeys.verify(bearer))
    return res.status(401).json({error:{code:'invalid_credentials',
      message:'InstantPay key must look like ip_live_... or ip_test_...'}});
  const {amount,phone,network,reference,otp,intentId}=req.body||{};
  if(req.method==='POST'&&otp&&intentId){ // OTP step
    const r=await ow.authorizeOtp(intentId,otp);
    return res.status(r.status).json(r.data);
  }
  if(req.method==='GET'&&intentId){ // confirm by re-query
    const r=await ow.getPayment(intentId);
    if(r.ok&&r.data.status==='succeeded')
      ledger.creditDeposit({reference:r.data.reference,
        amount:r.data.merchant_amount/100,phone,network});
    return res.status(r.status).json(r.data);
  }
  if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
  if(!amount||!phone)return res.status(400).json({error:'amount and phone required'});
  const fee=payinFee(amount);
  if(!ow.configured())
    return res.status(503).json({status:'provider_not_configured',
      error:'One Wallet key not set in Admin Settings yet — no prompt sent',
      amount,fee,net:amount-fee,commissionDeducted:'immediately on credit'});
  const ref=reference||('IP-'+Date.now());
  const r=await ow.createPayment({amountMinor:Math.round(amount*100),
    network,phone,reference:ref,description:'InstantPay deposit '+ref});
  if(!r.ok)return res.status(r.status).json(r.data);
  const d=r.data;
  res.json({status:d.next_action?.type==='submit_otp'?'otp_required':'prompt_sent',
    intentId:d.id,reference:d.reference,nextAction:d.next_action,
    amount,fee,net:amount-fee,
    customerPays:d.amount/100,merchantAmount:d.merchant_amount/100,
    feeChargedToCustomer:d.fee_charged_to_customer/100,
    commissionDeducted:'immediately on credit'});
};
