// Admin-set secrets (Admin Settings panel). Env is only a fallback.
// Values are never returned by the API — only set/missing status.
const {env}=require('./env');
const {httpsUrl}=require('./validate');
// merchantSigningSecret = InstantPay->merchant HMAC only. One Wallet has
// NO webhook secret: its deliveries are Ed25519-signed (well-known keys).
const store={merchantSigningSecret:'',providerApiKey:'',providerSecret:'',providerBaseUrl:'',merchantWebhookUrl:'',arkeselApiKey:'',dutchApiKey:'',dutchBusinessId:'',dutchWebhookSecret:''};
const get=k=>store[k]||env[k]||'';
module.exports={
  get,
  set(patch){for(const k of Object.keys(store)){
    if(typeof patch[k]!=='string'||!patch[k].trim())continue;
    const v=patch[k].trim();
    if(k==='merchantWebhookUrl'&&!httpsUrl(v))continue; // https + no private hosts (SSRF)
    if(k==='providerBaseUrl'){const u=httpsUrl(v);
      if(!u||new URL(u).hostname!=='www.onenwallet.com')continue;store[k]=u;continue;}
    store[k]=v;}},
  _all:()=>({...store}),_restore(o){for(const k of Object.keys(store))store[k]=(o&&o[k])||'';
    if(!store.merchantSigningSecret&&o&&o.webhookSecret)store.merchantSigningSecret=o.webhookSecret;}, // legacy rename
  _reset(){for(const k of Object.keys(store))store[k]='';},
  status(){const o={};for(const k of Object.keys(store))o[k]=get(k)?'set':'missing';return o;}
};
