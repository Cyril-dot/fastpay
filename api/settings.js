const {getSettings,setSettings}=require('../lib/store');
const {env}=require('../lib/env');
module.exports=(req,res)=>{
  if(req.method==='GET')return res.json(getSettings());
  if(req.method==='PUT'){
    if(!env.adminKey)
      return res.status(503).json({error:'ADMIN_KEY not set on server'});
    if(req.headers['x-admin-key']!==env.adminKey)
      return res.status(401).json({error:'admin key required'});
    const b=req.body||{},patch={};
    if(['manual','scheduled','instant'].includes(b.payoutMode))patch.payoutMode=b.payoutMode;
    if(['Same day','T+1','T+2','Weekly'].includes(b.settlement))patch.settlement=b.settlement;
    if(typeof b.instantEnabled==='boolean')patch.instantEnabled=b.instantEnabled;
    for(const k of ['instantFeePct','payinCommissionPct','payoutCommissionPct'])
      if(Number.isFinite(+b[k]))patch[k]=Math.min(100,Math.max(0,+b[k]));
    for(const k of ['payoutFlatFee','minPayout','autoApproveLimit'])
      if(Number.isFinite(+b[k]))patch[k]=Math.max(0,+b[k]);
    return res.json(setSettings(patch));
  }
  res.status(405).json({error:'method not allowed'});
};
