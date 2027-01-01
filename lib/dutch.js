// DutchAPI public developer API — dashboard.dutchapi.co docs (checked 1 Jan 2027).
// Base fixed from docs. Auth: Bearer project key + X-Business-Id.
// Collections: POST /v1/collections direct MoMo prompt (GH/GHS, MTN/AirtelTigo),
// GET /v1/collections/:id, POST /v1/collections/:id/code only if code_required.
// Webhook HMAC-SHA256 t.rawBody, X-Dutch-Signature t=<unix>,v1=<hex>, 5-min window.
const crypto=require('crypto');const secrets=require('./secrets');
const BASE='https://production.dutchapi.co/v1';
const KEY=()=>secrets.get('dutchApiKey');
const BIZ=()=>secrets.get('dutchBusinessId');
const configured=()=>!!(KEY()&&BIZ());
async function call(method,path,body,idem){
  const r=await fetch(BASE+path,{method,signal:AbortSignal.timeout(30000),
    headers:{Authorization:'Bearer '+KEY(),'X-Business-Id':BIZ(),
      'Content-Type':'application/json',...(idem?{'Idempotency-Key':idem}:{})},
    body:body?JSON.stringify(body):undefined});
  const data=await r.json().catch(()=>({}));
  return {status:r.status,ok:r.ok,data};
}
const nets={MTN:'mtn',Telecel:'telecel',TELECEL:'telecel',AirtelTigo:'airteltigo',AIRTELTIGO:'airteltigo'};
const intl=p=>{const d=String(p||'').replace(/\D/g,'');
  return d.startsWith('233')?'+'+d:'+233'+d.replace(/^0/,'');};
function verifyWebhook(req){
  const secret=secrets.get('dutchWebhookSecret');
  const header=req.headers['x-dutch-signature']||'';
  if(!secret||!header)return false;
  const parts=Object.fromEntries(header.split(',').map(p=>p.trim().split('=')));
  if(!parts.t||!parts.v1||Math.abs(Date.now()/1000-Number(parts.t))>300)return false;
  const expected=crypto.createHmac('sha256',secret)
    .update(parts.t+'.'+(req.rawBody||'')).digest('hex');
  try{return crypto.timingSafeEqual(Buffer.from(expected),Buffer.from(parts.v1));}
  catch{return false;}
}
module.exports={BASE,configured,verifyWebhook,
  ping:()=>call('GET','/ping'),
  // Docs: successful live quote required before starting a collection.
  quote:({amount})=>call('POST','/collections/quote',
    {amount,currency:'GHS',country:'GH'}),
  // No network field: docs say provider reads it from the number;
  // sending a named network can return network_not_supported.
  createCollection:({amount,phone,reference,description})=>
    call('POST','/collections',{amount,currency:'GHS',country:'GH',
      phone:intl(phone),reference,
      ...(description?{description:String(description).slice(0,140)}:{})},
      crypto.randomUUID()),
  getCollection:id=>call('GET','/collections/'+encodeURIComponent(id)),
  submitCode:(id,code)=>call('POST','/collections/'+encodeURIComponent(id)+'/code',{code:String(code)}),
};
