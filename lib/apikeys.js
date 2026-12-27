// InstantPay merchant API keys: ip_live_... / ip_test_...
const crypto=require('crypto');
const keys=new Map();
function issue(mode='live'){
  const key='ip_'+mode+'_'+crypto.randomBytes(20).toString('hex');
  keys.set(key,{mode,createdAt:new Date().toISOString(),revoked:false});
  return key;
}
function verify(key){
  const rec=keys.get(key||'');
  return rec&&!rec.revoked?rec:null;
}
module.exports={issue,verify,list:()=>[...keys.entries()].map(([k,v])=>({
  key:k.slice(0,12)+'…'+k.slice(-4),mode:v.mode,createdAt:v.createdAt,revoked:v.revoked}))};
