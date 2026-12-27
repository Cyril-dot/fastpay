// One Wallet API v1 client — per onewallet-api-integration.md exactly.
// Secret key set in Admin Settings (providerApiKey). Amounts minor units.
const crypto=require('crypto');
const secrets=require('./secrets');
const BASE=()=> (secrets.get('providerBaseUrl')||'https://www.onenwallet.com/v1').replace(/\/$/,'');
const KEY=()=>secrets.get('providerApiKey');
const configured=()=>!!KEY();
async function call(method,path,body,idem){
  const r=await fetch(BASE()+path,{method,signal:AbortSignal.timeout(25000),
    headers:{Authorization:'Bearer '+KEY(),'Content-Type':'application/json',
      ...(idem?{'Idempotency-Key':idem}:{})},
    body:body?JSON.stringify(body):undefined});
  const data=await r.json().catch(()=>({}));
  return {status:r.status,ok:r.ok,data};
}
module.exports={
  configured,
  account:()=>call('GET','/account'),
  createPayment:({amountMinor,network,phone,reference,description,metadata})=>{
    const nets={MTN:'MTN',Telecel:'TELECEL',TELECEL:'TELECEL',AirtelTigo:'AIRTELTIGO',AIRTELTIGO:'AIRTELTIGO'};
    return call('POST','/payment_intents',{
      amount:amountMinor,currency:'GHS',method:'mobile_money',
      network:nets[network]||'MTN',customer:{phone},reference,
      ...(description?{description}:{}),...(metadata?{metadata}:{})},
      crypto.randomUUID());
  },
  authorizeOtp:(intentId,otp)=>call('POST',`/payment_intents/${encodeURIComponent(intentId)}/authorize`,{otp}),
  getPayment:intentId=>call('GET',`/payment_intents/${encodeURIComponent(intentId)}`),
  verifyNumber:({phone,network,amountMinor})=>{
    const nets={MTN:'MTN',Telecel:'TELECEL',AirtelTigo:'AIRTELTIGO'};
    return call('POST','/verify-number',{phone,network:nets[network]||network,
      amount_minor:amountMinor,currency:'GHS'});
  },
  createPayout:amountMinor=>call('POST','/me/payouts',
    {amount_minor:amountMinor,currency:'GHS'},crypto.randomUUID()),
};
