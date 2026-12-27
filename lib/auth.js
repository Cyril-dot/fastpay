// Admin login: email + password in backend env. Token = HMAC-signed, expiring.
// Change on Render: ADMIN_EMAIL / ADMIN_PASSWORD (default password is public knowledge).
const crypto=require('crypto');
const ADMIN_EMAIL=process.env.ADMIN_EMAIL||'admin@instantpay.gh';
const ADMIN_PASSWORD=process.env.ADMIN_PASSWORD||'instantpay-admin';
const usingDefaultPassword=!process.env.ADMIN_PASSWORD||ADMIN_PASSWORD==='instantpay-admin';
const TTL_MS=30*24*60*60*1000; // 30 days: refresh never logs out
const h=s=>crypto.createHash('sha256').update(String(s)).digest();
const safeEq=(a,b)=>crypto.timingSafeEqual(h(a),h(b));
// Stable across restarts so sessions survive redeploys: env secret, else
// derived from the (secret) DB URLs, else persisted via DB snapshot
// (lib/db.js restore calls setTokenSecret). Random only with no DB/env.
let TOKEN_SECRET=process.env.ADMIN_TOKEN_SECRET
  ||((process.env.DATABASE_URL||process.env.DIRECT_DATABASE_URL)
    ?crypto.createHash('sha256').update('instantpay-token:'+(process.env.DATABASE_URL||process.env.DIRECT_DATABASE_URL)).digest('hex')
    :crypto.randomBytes(32).toString('hex'));
const sign=payload=>crypto.createHmac('sha256',TOKEN_SECRET).update(payload).digest('base64url');
// Login lockout: 5 failures per IP+email -> locked 15 min.
const attempts=new Map();
function locked(key){const a=attempts.get(key);return a&&a.until>Date.now();}
function fail(key){const now=Date.now();const a=attempts.get(key)||{n:0,until:0};
  if(now-(a.first||0)>15*60*1000){a.n=0;a.first=now;}
  a.n++;if(a.n>=5)a.until=now+15*60*1000;attempts.set(key,a);}
module.exports={
  usingDefaultPassword,sign,
  get TOKEN_SECRET(){return TOKEN_SECRET;},
  setTokenSecret(s){if(!process.env.ADMIN_TOKEN_SECRET&&typeof s==='string'&&s.length>=32)TOKEN_SECRET=s;},
  login(email,password,ip='unknown'){
    const key=ip+'|'+String(email||'').toLowerCase();
    if(locked(key))return {locked:true};
    if(typeof email==='string'&&typeof password==='string'
       &&safeEq(email.toLowerCase(),ADMIN_EMAIL.toLowerCase())&&safeEq(password,ADMIN_PASSWORD)){
      attempts.delete(key);
      const exp=Date.now()+TTL_MS;
      const payload=Buffer.from(JSON.stringify({email:ADMIN_EMAIL,exp})).toString('base64url');
      return {token:payload+'.'+sign(payload),email:ADMIN_EMAIL,expiresAt:new Date(exp).toISOString(),
        ...(usingDefaultPassword?{warning:'Default admin password in use — set ADMIN_PASSWORD on Render now'}:{})};
    }
    fail(key);return null;
  },
  isAdmin(req){
    const t=req.headers['x-admin-token']||'';
    const [payload,sig]=String(t).split('.');
    if(!payload||!sig)return false;
    if(!safeEq(sig,sign(payload)))return false;
    try{const d=JSON.parse(Buffer.from(payload,'base64url').toString());
      return d.email===ADMIN_EMAIL&&d.exp>Date.now();}catch{return false;}
  }
};
