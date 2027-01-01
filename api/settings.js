const {getSettings,setSettings,GATEWAYS}=require('../lib/store');
const auth=require('../lib/auth');const v=require('../lib/validate');const db=require('../lib/db');
module.exports=(req,res)=>{
  if(req.method==='GET'){const s=getSettings();
    if(auth.isAdmin(req))return res.json(s);
    const {merchantCommissions,adminPayoutPhone,adminPayoutNetwork,sms,...pub}=s;return res.json(pub);} // per-merchant rates + admin MoMo admin-only
  if(req.method==='PUT'){
    if(!auth.isAdmin(req))return res.status(401).json({error:'admin login required'});
    const b=req.body||{},patch={};
    if(['manual','scheduled','instant'].includes(b.payoutMode))patch.payoutMode=b.payoutMode;
    if(['Same day','T+1','T+2','Weekly'].includes(b.settlement))patch.settlement=b.settlement;
    if(typeof b.instantEnabled==='boolean')patch.instantEnabled=b.instantEnabled;
    if(b.selectedGateway!==undefined){
      if(!GATEWAYS.includes(b.selectedGateway))
        return res.status(400).json({error:'unknown gateway — selected gateway is never substituted'});
      patch.selectedGateway=b.selectedGateway;}
    if(b.adminPayoutPhone!==undefined){if(b.adminPayoutPhone==='')patch.adminPayoutPhone='';
      else{const p=v.phone(b.adminPayoutPhone);if(!p)
        return res.status(400).json({error:'invalid admin payout MoMo number'});patch.adminPayoutPhone=p;}}
    if(b.adminPayoutNetwork!==undefined){const n=v.network(b.adminPayoutNetwork);if(!n)
      return res.status(400).json({error:'network must be MTN, Telecel or AirtelTigo'});
      patch.adminPayoutNetwork={MTN:'MTN',TELECEL:'Telecel',AIRTELTIGO:'AirtelTigo'}[n];}
    if(b.gateways&&typeof b.gateways==='object'){
      // Merge, never remove: adding/toggling one gateway keeps the other.
      patch.gateways={onewallet:{enabled:true,commissionPct:null},
        dutchapi:{enabled:false,commissionPct:null},
        ...(getSettings().gateways||{})};
      for(const [id,g] of Object.entries(b.gateways).slice(0,20)){
        if(!GATEWAYS.includes(id))return res.status(400).json({error:'unknown gateway: '+id});
        if(!g||typeof g!=='object')continue;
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
    const out=setSettings(patch);db.persist().catch(()=>{});return res.json(out);
  }
  res.status(405).json({error:'method not allowed'});
};
