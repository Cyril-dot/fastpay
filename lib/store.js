// InstantPay settings + fee engine. Persisted via lib/db.js snapshot.
const defaults={payoutMode:'scheduled',settlement:'T+1',instantEnabled:false,instantFeePct:0.5,
 payinCommissionPct:1.5,payoutCommissionPct:0.5,payoutFlatFee:2,minPayout:10,autoApproveLimit:5000};
let settings={...defaults,merchantCommissions:{},selectedGateway:'onewallet',gateways:{onewallet:{enabled:true,commissionPct:null},dutchapi:{enabled:false,commissionPct:null}},adminPayoutPhone:'',adminPayoutNetwork:'MTN',
 sms:{enabled:false,sender:'InstantPay',
  template:'Payment successful. GH₵{amount} paid to {business}. Ref: {reference}. Thank you.'}};
const payouts=[];
const round2=n=>Math.round(n*100)/100;
const commissionFor=m=>(m&&settings.merchantCommissions[m])||{};
const gateway=()=>settings.gateways?.[settings.selectedGateway]||{enabled:false};
const GATEWAYS=['onewallet','dutchapi'];
const payinFee=(a,m)=>round2(a*(commissionFor(m).depositPct??gateway().commissionPct??settings.payinCommissionPct)/100);
const payoutFee=(a,speed,m)=>round2(a*(commissionFor(m).withdrawalPct??settings.payoutCommissionPct)/100+(commissionFor(m).withdrawalFlatFee??settings.payoutFlatFee)+(speed==='instant'?a*settings.instantFeePct/100:0));
module.exports={defaults,getSettings:()=>settings,
 setSettings:(patch)=>{settings={...settings,...patch};return settings;},
 payinFee,payoutFee,payouts,round2,gateway,GATEWAYS};
