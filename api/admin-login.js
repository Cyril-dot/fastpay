const auth=require('../lib/auth');
module.exports=(req,res)=>{
  if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
  const {email,password}=req.body||{};
  const out=auth.login(email,password,req.ip);
  if(out?.locked)return res.status(429).json({error:'Too many attempts — try again in 15 minutes'});
  if(!out)return res.status(401).json({error:'Email or password is incorrect'});
  res.json(out);
};
