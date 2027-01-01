// InstantPay merchant API keys: ip_live_... / ip_test_... Hashed at rest (SHA-256),
// plaintext shown once at issue, never stored or listed.
const crypto=require('crypto');
const keys=new Map(); // sha256(key) hex -> record
const hash=k=>crypto.createHash('sha256').update(k).digest('hex');
function issue(mode='live',merchantId=null){
  mode=mode==='test'?'test':'live';
  const key='ip_'+mode+'_'+crypto.randomBytes(24).toString('hex');
  keys.set(hash(key),{mode,merchantId,prefix:'ip_'+mode+'_',last4:key.slice(-4),
    createdAt:new Date().toISOString(),revoked:false});
  return key;
}
function verify(key){
  if(typeof key!=='string'||!/^ip_(live|test)_[a-f0-9]{40,}$/.test(key))return null;
  const rec=keys.get(hash(key));
  if(!rec||rec.revoked)return null;
  if(rec.mode!==key.split('_')[1])return null; // mode enforcement
  return rec;
}
function revoke(masked,merchantId){ // revoke by last4+mode; merchant scoped when given
  let n=0;for(const rec of keys.values())
    if(!rec.revoked&&rec.last4===masked?.last4&&rec.mode===masked?.mode
      &&(merchantId===undefined||rec.merchantId===merchantId)){rec.revoked=true;n++;}
  return n;
}
// Safe classification for logs/errors — prefix type only, never the key.
const keyType=k=>{const m=String(k||'').match(/^([a-z]{2,10})_(live|test)_/);return m?m[1]+'_'+m[2]:'other';};
function verifyReason(key){
  if(typeof key!=='string'||!/^ip_(live|test)_[a-f0-9]{40,}$/.test(key))
    return {reason:'malformed_key',keyType:keyType(key)};
  const rec=keys.get(hash(key));
  if(!rec||rec.revoked||rec.mode!==key.split('_')[1])
    return {reason:'unknown_or_revoked_key',keyType:keyType(key)};
  return {reason:null,keyType:keyType(key),rec};}
// Bearer or x-api-key, surrounding quotes stripped (common copy error).
const fromReq=req=>String(req.headers.authorization||'').replace(/^Bearer\s+/i,'').trim()
  .replace(/^["']|["']$/g,'')||String(req.headers['x-api-key']||'').trim().replace(/^["']|["']$/g,'');
module.exports={issue,verify,verifyReason,fromReq,keyType,revoke,
  list:(merchantId)=>[...keys.values()]
    .filter(v=>merchantId===undefined||v.merchantId===merchantId)
    .map(v=>({key:v.prefix+'…'+v.last4,mode:v.mode,merchantId:v.merchantId,
    createdAt:v.createdAt,revoked:v.revoked})),
  _hashes:()=>[...keys.keys()],_all:()=>[...keys.entries()],
  _restore(rows){keys.clear();for(const [h,r] of rows||[])keys.set(h,r);}}; // test hook: proves no plaintext stored
