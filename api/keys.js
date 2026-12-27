const auth=require('../lib/auth');
const apikeys=require('../lib/apikeys');
module.exports=(req,res)=>{
  if(!auth.isAdmin(req))return res.status(401).json({error:'admin login required'});
  if(req.method==='GET')return res.json({keys:apikeys.list()});
  if(req.method==='POST'){
    const mode=(req.body||{}).mode==='test'?'test':'live';
    return res.json({key:apikeys.issue(mode),mode,
      note:'Copy now — shown once, stored hashed. Use as Authorization: Bearer ip_...'});
  }
  if(req.method==='DELETE'){
    const n=apikeys.revoke(req.body||{});
    return res.json({revoked:n});
  }
  res.status(405).json({error:'method not allowed'});
};
