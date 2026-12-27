const {getSettings,setSettings}=require('../lib/store');
const auth=require('../lib/auth');
module.exports=(req,res)=>{
  if(req.method==='GET'){const s=getSettings();
    if(auth.isAdmin(req))return res.json(s);
    const {merchantCommissions,...pub}=s;return res.json(pub);} // per-merchant rates admin-only
  if(req.method==='PUT'){
    if(!auth.isAdmin(req))return res.status(401).json({error:'admin login required'});
    const b=req.body||{},patch={};
    if(['manual','scheduled','instant'].includes(b.payoutMode))patch.payoutMode=b.payoutMode;
    if(['Same day','T+1','T+2','Weekly'].includes(b.settlement))patch.settlement=b.settlement;
    if(typeof b.instantEnabled==='boolean')patch.instantEnabled=b.instantEnabled;
    if(b.selectedGateway==='onewallet')patch.selectedGateway='onewallet';
    if(b.gateways&&typeof b.gateways==='object'){patch.gateways={};
      for(const [id,g] of Object.entries(b.gateways).slice(0,20)){
        if(!/^[a-z0-9_-]{1,32}$/.test(id)||!g||typeof g!=='object')continue;
        patch.gateways[id]={enabled:g.enabled===true,
          commissionPct:Number.isFinite(+g.commissionPct)&&g.commissionPct!==null&&g.commissionPct!==''
            ?Math.min(100,Math.max(0,+g.commissionPct)):null};}}
    for(const k of ['instantFeePct','payinCommissionPct','payoutCommissionPct'])
      if(Number.isFinite(+b[k]))patch[k]=Math.min(100,Math.max(0,+b[k]));
    for(const k of ['payoutFlatFee','minPayout','autoApproveLimit'])
      if(Number.isFinite(+b[k]))patch[k]=Math.max(0,+b[k]);
    if(b.merchantCommissions&&typeof b.merchantCommissions==='object'){
      patch.merchantCommissions={};
      for(const [m,c] of Object.entries(b.merchantCommissions).slice(0,200)){
        if(!/^[A-Za-z0-9_-]{1,64}$/.test(m)||!c||typeof c!=='object')continue;
        const clean={};
        for(const k of ['depositPct','withdrawalPct'])
          if(Number.isFinite(+c[k]))clean[k]=Math.min(100,Math.max(0,+c[k]));
        if(Number.isFinite(+c.withdrawalFlatFee))clean.withdrawalFlatFee=Math.max(0,+c.withdrawalFlatFee);
        patch.merchantCommissions[m]=clean;}}
    return res.json(setSettings(patch));
  }
  res.status(405).json({error:'method not allowed'});
};
