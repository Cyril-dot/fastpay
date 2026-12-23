// Ingress layer: single entry point in front of the API.
// Request IDs, rate limiting, CORS, body limits, access logs.
const crypto=require('crypto');
const {env}=require('./env');
const hits=new Map();
const WINDOW=60_000, LIMIT=120; // 120 req/min per IP
function ingress(req,res,next){
  const id=crypto.randomUUID();
  req.requestId=id;res.setHeader('x-request-id',id);
  res.setHeader('Access-Control-Allow-Origin',env.corsOrigin);
  res.setHeader('Access-Control-Allow-Headers','Content-Type,x-admin-key,x-signature');
  res.setHeader('Access-Control-Allow-Methods','GET,POST,PUT,OPTIONS');
  res.setHeader('x-content-type-options','nosniff');
  res.setHeader('x-frame-options','DENY');
  res.setHeader('referrer-policy','no-referrer');
  if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
  if(req.url.split('?')[0]==='/api/webhook')return next(); // signature-verified, never rate-limit provider callbacks
  const ip=req.headers['x-forwarded-for']?.split(',')[0]||req.socket.remoteAddress||'unknown';
  const now=Date.now();
  const bucket=(hits.get(ip)||[]).filter(t=>now-t<WINDOW);
  bucket.push(now);hits.set(ip,bucket);
  if(bucket.length>LIMIT){
    res.statusCode=429;res.setHeader('Content-Type','application/json');
    return res.end(JSON.stringify({error:'rate limited',requestId:id}));
  }
  const start=Date.now();
  res.on('finish',()=>console.log(JSON.stringify({
    ts:new Date().toISOString(),id,method:req.method,path:req.url,
    status:res.statusCode,ms:Date.now()-start,ip})));
  next();
}
setInterval(()=>{const now=Date.now();
  for(const [ip,ts] of hits){const keep=ts.filter(t=>now-t<WINDOW);
    keep.length?hits.set(ip,keep):hits.delete(ip);}},WINDOW).unref();
module.exports={ingress};
