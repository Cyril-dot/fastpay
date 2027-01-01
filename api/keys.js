// API keys: admin (all) or merchant (own only). Hashed at rest, shown once.
const auth=require('../lib/auth');
const apikeys=require('../lib/apikeys');
const M=require('../lib/merchants');const db=require('../lib/db');
module.exports=async(req,res)=>{
  const admin=auth.isAdmin(req),merchant=M.fromReq(req);
  if(!admin&&!merchant)return res.status(401).json({error:'login required'});
  const scope=admin?undefined:merchant.id;
  if(req.method==='GET')return res.json({keys:apikeys.list(scope)});
  if(req.method==='POST'){
    const mode=(req.body||{}).mode==='test'?'test':'live';
    if(mode==='live'&&merchant&&!M.isApproved(merchant))
      return res.status(403).json({error:'live keys unlock after admin approval — create a test key now'});
    const issued=apikeys.issue(mode,merchant?merchant.id:null);
    // Await durability: returning a key that a restart then forgets makes
    // the merchant's saved key 401. Fail loudly instead.
    if(db.enabled&&!(await db.persist()))
      return res.status(503).json({error:'key created but could not be saved — try again'});
    return res.json({key:issued,mode,
      note:'Copy now — shown once, stored hashed. Use as Authorization: Bearer <key>'});
  }
  if(req.method==='DELETE'){
    const n=apikeys.revoke(req.body||{},scope);
    if(!n)return res.status(404).json({error:'key not found'});
    await db.persist().catch(()=>{});return res.json({revoked:n});
  }
  res.status(405).json({error:'method not allowed'});
};
