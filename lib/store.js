// InstantPay settings + fee engine. Swap in-memory store for Postgres via DATABASE_URL when ready.
const defaults={payoutMode:'scheduled',settlement:'T+1',instantEnabled:false,instantFeePct:0.5,
 payinCommissionPct:1.5,payoutCommissionPct:0.5,payoutFlatFee:2,minPayout:10,autoApproveLimit:5000};
let settings={...defaults,merchantCommissions:{}};
const payouts=[];
const round2=n=>Math.round(n*100)/100;
const commissionFor=m=>(m&&settings.merchantCommissions[m])||{};
const payinFee=(a,m)=>round2(a*(commissionFor(m).depositPct??settings.payinCommissionPct)/100);
const payoutFee=(a,speed,m)=>round2(a*(commissionFor(m).withdrawalPct??settings.payoutCommissionPct)/100+(commissionFor(m).withdrawalFlatFee??settings.payoutFlatFee)+(speed==='instant'?a*settings.instantFeePct/100:0));
module.exports={defaults,getSettings:()=>settings,
 setSettings:(patch)=>{settings={...settings,...patch};return settings;},
 payinFee,payoutFee,payouts,round2};
