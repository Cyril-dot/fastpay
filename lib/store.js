// InstantPay settings + fee engine. Swap in-memory store for Postgres via DATABASE_URL when ready.
const defaults={payoutMode:'scheduled',settlement:'T+1',instantEnabled:false,instantFeePct:0.5,
 payinCommissionPct:1.5,payoutCommissionPct:0.5,payoutFlatFee:2,minPayout:10,autoApproveLimit:5000};
let settings={...defaults};
const payouts=[];
const round2=n=>Math.round(n*100)/100;
const payinFee=a=>round2(a*settings.payinCommissionPct/100);
const payoutFee=(a,speed)=>round2(a*settings.payoutCommissionPct/100+settings.payoutFlatFee+(speed==='instant'?a*settings.instantFeePct/100:0));
module.exports={defaults,getSettings:()=>settings,
 setSettings:(patch)=>{settings={...settings,...patch};return settings;},
 payinFee,payoutFee,payouts,round2};
