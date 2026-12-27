// Admin-set secrets (Admin Settings panel). Env is only a fallback.
// Values are never returned by the API — only set/missing status.
const {env}=require('./env');
const {httpsUrl}=require('./validate');
const store={webhookSecret:'',providerApiKey:'',providerSecret:'',providerBaseUrl:'',merchantWebhookUrl:''};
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
  _all:()=>({...store}),_restore(o){for(const k of Object.keys(store))store[k]=(o&&o[k])||'';},
  _reset(){for(const k of Object.keys(store))store[k]='';},
  status(){const o={};for(const k of Object.keys(store))o[k]=get(k)?'set':'missing';return o;}
};
