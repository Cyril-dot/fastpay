const auth=require('../lib/auth');
const secrets=require('../lib/secrets');
module.exports=(req,res)=>{
  if(!auth.isAdmin(req))return res.status(401).json({error:'admin login required'});
  if(req.method==='GET')return res.json(secrets.status());
  if(req.method==='PUT'){secrets.set(req.body||{});return res.json(secrets.status());}
  res.status(405).json({error:'method not allowed'});
};
