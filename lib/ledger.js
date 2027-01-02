// Merchant ledger. Deposit commission is deducted IMMEDIATELY when money
// enters: merchant is credited the NET amount only, never the gross.
const {payinFee,payinPct,round2}=require('./store');
const entries=[];const credited=new Set();
let balance=0;
function creditDeposit({reference,amount,phone,network,merchant,merchantId,gateway,commissionPct,customerPaid,providerFee,providerCredit,requestedAmount}){
  merchant=merchant||merchantId;
  if(!reference||!Number.isFinite(amount)||amount<=0)return {error:'invalid credit'};
  if(credited.has(reference)){const prev=entries.find(e=>e.reference===reference);
    return {...prev,duplicate:true,balance};}
  // Snapshot % from payment creation wins; else merchant > attempt
  // gateway > platform. Never selected-gateway-at-credit-time.
  const pct=Number.isFinite(+commissionPct)&&commissionPct!==null&&commissionPct!==''
    ?+commissionPct:payinPct(merchant,gateway);
  const fee=round2(amount*pct/100);
  const net=round2(amount-fee);
  balance=round2(balance+net);
  credited.add(reference);
  // gross = amount the provider credited to the wallet (commission
  // basis). providerFee/customerPaid are separate breakdown fields —
  // the provider fee is never deducted again here.
  const entry={type:'deposit',reference,merchantId:merchant||null,gross:amount,fee,net,
    customerPaid:customerPaid??null,providerFee:providerFee??null,
    providerCredit:providerCredit??amount,requestedAmount:requestedAmount??null,
    gateway:gateway||null,commissionPct:pct,
    phone,network,commissionDeducted:'immediately',balanceAfter:balance,
    at:new Date().toISOString()};
  entries.push(entry);
  return entry;
}
// Refund debit: merchant balance drops by the refunded net, once per
// refund id. Only called after the gateway accepted the send.
function debitRefund({refundId,reference,amount,merchantId}){
  const ref='refund:'+refundId;
  if(!refundId||!Number.isFinite(amount)||amount<=0)return {error:'invalid debit'};
  if(credited.has(ref))return {duplicate:true,reference:ref,balance};
  balance=round2(balance-amount);credited.add(ref);
  const entry={type:'refund',reference:ref,refundOf:reference,merchantId:merchantId||null,
    gross:-amount,fee:0,net:-amount,balanceAfter:balance,at:new Date().toISOString()};
  entries.push(entry);return entry;
}
module.exports={creditDeposit,debitRefund,entries:()=>entries,balance:()=>balance,
 _restore(rows){entries.length=0;credited.clear();balance=0;
  for(const e of rows||[]){entries.push(e);credited.add(e.reference);balance=round2(balance+(e.net||0));}}};
