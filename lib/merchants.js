// Real merchant accounts. In-process Map, persisted via lib/db.js snapshot
// (DATABASE_URL/DIRECT_DATABASE_URL); in-memory only if DB env missing.
const crypto=require('crypto');
const auth=require('./auth');
const merchants=new Map(); // id -> record (passwordHash never leaves server)
const byEmail=new Map();   // email -> id
const TTL_MS=30*24*60*60*1000; // 30 days
const attempts=new Map();
const resets=new Map(); // sha256(token) -> {id,exp} single-use
const resetHash=t=>crypto.createHash('sha256').update(String(t)).digest('hex');
const hashPw=pw=>{const salt=crypto.randomBytes(16);
  return salt.toString('hex')+':'+crypto.scryptSync(String(pw),salt,64).toString('hex');};
function checkPw(pw,stored){try{const [salt,hex]=String(stored).split(':');
  const got=crypto.scryptSync(String(pw),Buffer.from(salt,'hex'),64);
  return crypto.timingSafeEqual(got,Buffer.from(hex,'hex'));}catch{return false;}}
const pub=m=>m&&({id:m.id,businessName:m.businessName,email:m.email,phone:m.phone,
  network:m.network,payoutPhone:m.payoutPhone,payoutName:m.payoutName,
  webhookUrl:m.webhookUrl,notifications:m.notifications,status:m.status,
  verification:m.verification?{...m.verification,ghanaCardHash:undefined}:m.verification,
  // CediLink mirror: account.application.review_due_at (decision due
  // 48h after documents submitted; null until submitted).
  application:{status:m.verification?.status||'application_pending',
    submitted_at:m.verification?.status==='pending_review'?m.verification.submittedAt||null:null,
    review_due_at:m.verification?.status==='pending_review'&&m.verification.submittedAt
      ?new Date(new Date(m.verification.submittedAt).getTime()+48*60*60*1000).toISOString():null},
  createdAt:m.createdAt});
function issueToken(m){const exp=Date.now()+TTL_MS;
  const payload=Buffer.from(JSON.stringify({sub:m.id,role:'merchant',exp})).toString('base64url');
  return {token:payload+'.'+auth.sign(payload),expiresAt:new Date(exp).toISOString()};}
function fromToken(t){const [payload,sig]=String(t||'').split('.');
  if(!payload||!sig)return null;
  const a=Buffer.from(sig),b=Buffer.from(auth.sign(payload));
  if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return null;
  try{const d=JSON.parse(Buffer.from(payload,'base64url').toString());
    if(d.role!=='merchant'||d.exp<=Date.now())return null;
    return merchants.get(d.sub)||null;}catch{return null;}}
const fromReq=req=>fromToken(req.headers['x-merchant-token']||
  (req.headers.authorization||'').replace(/^Bearer\s+/i,''));
function locked(key){const a=attempts.get(key);return a&&a.until>Date.now();}
function fail(key){const now=Date.now();const a=attempts.get(key)||{n:0,until:0};
  if(now-(a.first||0)>15*60*1000){a.n=0;a.first=now;}
  a.n++;if(a.n>=5)a.until=now+15*60*1000;attempts.set(key,a);}
module.exports={merchants,pub,issueToken,fromToken,fromReq,hashPw,checkPw,locked,fail,attempts,
  createReset(m){const t=crypto.randomBytes(32).toString('base64url');
    for(const [k,v] of resets)if(v.id===m.id)resets.delete(k);
    resets.set(resetHash(t),{id:m.id,exp:Date.now()+60*60*1000});return t;},
  consumeReset(t){const k=resetHash(t||'');const r=resets.get(k);
    if(!r||r.exp<=Date.now()){resets.delete(k);return null;}
    resets.delete(k);return merchants.get(r.id)||null;},
  _resets:resets,
  create({businessName,email,phone,password,ghanaCard,registration}){
    email=String(email).trim().toLowerCase();
    if(byEmail.has(email))return {error:'email already registered',status:409};
    const m={id:'mer_'+crypto.randomBytes(8).toString('hex'),businessName:String(businessName).trim(),
      email,phone,passwordHash:hashPw(password),network:'MTN',payoutPhone:'',payoutName:'',
      webhookUrl:'',notifications:{email:true,sms:false,payout:true},status:'pending',
      verification:ghanaCard?{status:'pending_review',businessName:String(businessName).trim(),
        ghanaCardMasked:'GHA-\u2022\u2022\u2022\u2022\u2022\u2022'+String(ghanaCard).replace(/\s/g,'').slice(-4),
        ghanaCardHash:crypto.createHash('sha256').update(String(ghanaCard).replace(/\s/g,'').toUpperCase()).digest('hex'),
        registration:String(registration||'').slice(0,60),submittedAt:new Date().toISOString()}
        :{status:'application_pending',submittedAt:new Date().toISOString()},
      createdAt:new Date().toISOString()};
    merchants.set(m.id,m);byEmail.set(email,m.id);return {merchant:m};},
  byEmail:e=>merchants.get(byEmail.get(String(e||'').trim().toLowerCase()))||null,
  list:()=>[...merchants.values()].map(pub),
  // Application queue: signed up (pending) or documents in review.
  // Every detail used in creating the merchant, flat + nested (admin only;
  // Ghana Card masked only, hash/password never leave the server).
  applications:()=>[...merchants.values()]
    .filter(m=>m.status==='pending'||['application_pending','pending_review'].includes(m.verification?.status))
    .map(m=>{const p=pub(m);return {...p,
      registration:m.verification?.registration||'',
      ghanaCardMasked:m.verification?.ghanaCardMasked||'',
      payoutNetwork:m.network||'',payoutPhone:m.payoutPhone||'',
      payoutName:m.payoutName||'',
      submittedAt:m.verification?.submittedAt||m.createdAt||null,
      reviewDueAt:p.application.review_due_at,
      verificationStatus:m.verification?.status||'application_pending'};}),
  isApproved:m=>!!m&&m.status==='active'&&m.verification?.status==='verified',
  _all:()=>[...merchants.values()],
  byId(id){return merchants.get(id)||null;},
  decide(id,action,reason){const m=merchants.get(id);if(!m)return null;
    m.verification={...m.verification,status:action==='approve'?'verified':'rejected',
      decidedAt:new Date().toISOString(),reason:String(reason||'').slice(0,200)};
    m.status=action==='approve'?'active':'rejected';return m;},
  _restore(rows){merchants.clear();byEmail.clear();for(const m of rows||[]){merchants.set(m.id,m);byEmail.set(String(m.email).toLowerCase(),m.id);}}};
