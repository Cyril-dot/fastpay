const auth=require('../lib/auth');
const secrets=require('../lib/secrets');const db=require('../lib/db');
module.exports=(req,res)=>{
  if(!auth.isAdmin(req))return res.status(401).json({error:'admin login required'});
  if(req.method==='GET')return res.json(secrets.status());
  if(req.method==='PUT'){const b=req.body||{};
    if(b.gateway!==undefined&&!['onewallet','dutchapi'].includes(b.gateway))
      return res.status(400).json({error:'unknown gateway: '+b.gateway});
    secrets.set(b);db.persist().catch(()=>{});return res.json(secrets.status());}
  res.status(405).json({error:'method not allowed'});
};
