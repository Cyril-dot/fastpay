// Webhook ingress (same service): provider -> InstantPay -> merchant.
const crypto=require('crypto');
const secrets=require('../lib/secrets');
const ledger=require('../lib/ledger');
module.exports=async(req,res)=>{
  if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
  const secret=secrets.get('webhookSecret');
  if(secret){
    const sig=req.headers['x-signature']||'';
    const expect=crypto.createHmac('sha256',secret)
      .update(JSON.stringify(req.body||{})).digest('hex');
    if(sig!==expect)return res.status(401).json({error:'bad signature'});
  }
  const event=req.body||{};
  let credit=null;
  if(event.type==='payment_intent.succeeded'&&event.data)
    credit=ledger.creditDeposit({reference:event.data.reference,
      amount:event.data.amount/100});
  else if(event.status==='successful'&&event.amount&&event.reference)
    credit=ledger.creditDeposit({reference:event.reference,amount:+event.amount,
      phone:event.phone,network:event.network});
  console.log(JSON.stringify({webhook:event.type||'payment',reference:event.reference,status:event.status}));
  // Forward to merchant webhook if configured, signed with the same secret
  if(secrets.get('merchantWebhookUrl')){
    try{
      const body=JSON.stringify(event);
      const sig=secret?crypto.createHmac('sha256',secret).update(body).digest('hex'):'';
      await fetch(secrets.get('merchantWebhookUrl'),{method:'POST',
        headers:{'Content-Type':'application/json','x-signature':sig},body});
    }catch(e){console.log('merchant webhook failed',e.message);}
  }
  res.json({received:true,credit});
};
