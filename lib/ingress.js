// Ingress: request IDs, per-route rate limits, strict CORS, security headers, logs.
const crypto=require('crypto');
const {env}=require('./env');
const hits=new Map();
const WINDOW=60_000;
const LIMITS=[[/^\/api\/(admin\/login|auth\/(login|signup|forgot|reset)|refunds\/(request|status))$/,10],[/^\/api\/payments$/,30],[/^\/api\/payouts/,60],
  [/^\/api\/(keys|secrets|sms)$/,30],[/^\/api\/sms\/test$/,10],[/^\/api\/webhook$/,300]];
const limitFor=(p,m)=>m==='GET'&&/^\/api\/(keys|secrets)$/.test(p)?300:(LIMITS.find(([re])=>re.test(p))||[null,120])[1]; // guard polls secrets per route; writes stay strict
function ingress(req,res,next){
  const id=crypto.randomUUID();
  req.requestId=id;res.setHeader('x-request-id',id);
  const path=req.url.split('?')[0];
  // Strict CORS: only the configured origin. No CORS_ORIGIN = same-origin only.
  const origin=req.headers.origin;
  if(origin&&env.corsOrigin&&origin===env.corsOrigin){
    res.setHeader('Access-Control-Allow-Origin',origin);
    res.setHeader('Vary','Origin');
    res.setHeader('Access-Control-Allow-Headers','Content-Type,Authorization,x-admin-token,x-merchant-token,x-signature,Idempotency-Key');
    res.setHeader('Access-Control-Allow-Methods','GET,POST,PUT,DELETE,OPTIONS');
  }
  res.setHeader('Strict-Transport-Security','max-age=31536000; includeSubDomains');
  res.setHeader('x-content-type-options','nosniff');
  res.setHeader('x-frame-options','DENY');
  res.setHeader('referrer-policy','no-referrer');
  res.setHeader('content-security-policy',"default-src 'none'; frame-ancestors 'none'");
  res.setHeader('cache-control','no-store');
  if(req.method==='OPTIONS'){
    if(origin&&env.corsOrigin&&origin!==env.corsOrigin){res.statusCode=403;return res.end();}
    res.writeHead(204);return res.end();}
  const ip=(req.headers['x-forwarded-for']||'').split(',')[0].trim()||req.socket.remoteAddress||'unknown';
  req.ip=ip;
  const now=Date.now(),key=ip+'|'+path;
  const bucket=(hits.get(key)||[]).filter(t=>now-t<WINDOW);
  bucket.push(now);hits.set(key,bucket);
  if(bucket.length>limitFor(path,req.method)){
    res.statusCode=429;res.setHeader('Content-Type','application/json');
    res.setHeader('Retry-After','60');
    return res.end(JSON.stringify({error:'rate limited',requestId:id}));
  }
  const start=Date.now();
  res.on('finish',()=>console.log(JSON.stringify({ // path only: never log query/secrets
    ts:new Date().toISOString(),id,method:req.method,path,
    status:res.statusCode,ms:Date.now()-start,ip})));
  next();
}
setInterval(()=>{const now=Date.now();
  for(const [k,ts] of hits){const keep=ts.filter(t=>now-t<WINDOW);
    keep.length?hits.set(k,keep):hits.delete(k);}},WINDOW).unref();
module.exports={ingress};
