const {getSettings,setSettings}=require('../lib/store');
const auth=require('../lib/auth');
module.exports=(req,res)=>{
  if(req.method==='GET')return res.json(getSettings());
  if(req.method==='PUT'){
    if(!auth.isAdmin(req))return res.status(401).json({error:'admin login required'});
    const b=req.body||{},patch={};
    if(['manual','scheduled','instant'].includes(b.payoutMode))patch.payoutMode=b.payoutMode;
    if(['Same day','T+1','T+2','Weekly'].includes(b.settlement))patch.settlement=b.settlement;
    if(typeof b.instantEnabled==='boolean')patch.instantEnabled=b.instantEnabled;
    for(const k of ['instantFeePct','payinCommissionPct','payoutCommissionPct'])
      if(Number.isFinite(+b[k]))patch[k]=Math.min(100,Math.max(0,+b[k]));
    for(const k of ['payoutFlatFee','minPayout','autoApproveLimit'])
      if(Number.isFinite(+b[k]))patch[k]=Math.max(0,+b[k]);
    if(b.merchantCommissions&&typeof b.merchantCommissions==='object')
      patch.merchantCommissions=b.merchantCommissions;
    return res.json(setSettings(patch));
  }
  res.status(405).json({error:'method not allowed'});
};
