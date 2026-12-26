// Admin-set secrets (Admin Settings panel). Env is only a fallback.
// Values are never returned by the API — only set/missing status.
const {env}=require('./env');
const store={webhookSecret:'',providerApiKey:'',providerSecret:'',providerBaseUrl:'',merchantWebhookUrl:''};
const get=k=>store[k]||env[k]||'';
module.exports={
  get,
  set(patch){for(const k of Object.keys(store))
    if(typeof patch[k]==='string'&&patch[k].trim())store[k]=patch[k].trim();},
  status(){const o={};for(const k of Object.keys(store))o[k]=get(k)?'set':'missing';return o;}
};
