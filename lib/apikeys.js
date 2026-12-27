// InstantPay merchant API keys: ip_live_... / ip_test_... Hashed at rest (SHA-256),
// plaintext shown once at issue, never stored or listed.
const crypto=require('crypto');
const keys=new Map(); // sha256(key) hex -> record
const hash=k=>crypto.createHash('sha256').update(k).digest('hex');
function issue(mode='live'){
  mode=mode==='test'?'test':'live';
  const key='ip_'+mode+'_'+crypto.randomBytes(24).toString('hex');
  keys.set(hash(key),{mode,prefix:'ip_'+mode+'_',last4:key.slice(-4),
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
function revoke(masked){ // revoke by last4+mode from list view
  let n=0;for(const rec of keys.values())
    if(!rec.revoked&&rec.last4===masked?.last4&&rec.mode===masked?.mode){rec.revoked=true;n++;}
  return n;
}
module.exports={issue,verify,revoke,
  list:()=>[...keys.values()].map(v=>({key:v.prefix+'…'+v.last4,mode:v.mode,
    createdAt:v.createdAt,revoked:v.revoked})),
  _hashes:()=>[...keys.keys()]}; // test hook: proves no plaintext stored
