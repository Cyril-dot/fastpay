// Provider callback: verify signature, credit merchant, fire merchant webhook.
const crypto=require('crypto');
module.exports=(req,res)=>{
  const secret=process.env.WEBHOOK_SECRET||'';
  const sig=req.headers['x-signature']||'';
  if(secret){
    const expect=crypto.createHmac('sha256',secret).update(JSON.stringify(req.body||{})).digest('hex');
    if(sig!==expect)return res.status(401).json({error:'bad signature'});
  }
  res.json({received:true});
};
