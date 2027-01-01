// Admin per-gateway list/test. Selected gateway = active, never substituted.
const auth=require('../lib/auth');const ow=require('../lib/onewallet');
const dutch=require('../lib/dutch');const secrets=require('../lib/secrets');
const {getSettings}=require('../lib/store');
const errMsg=d=>d?.error?.message||d?.message||
  (typeof d?.error==='string'?d.error:null);
module.exports=async(req,res)=>{
  if(!auth.isAdmin(req))return res.status(401).json({error:'admin login required'});
  if(req.method==='GET'){const s=getSettings();const st=secrets.status();
    const row=(id,name,extra)=>({id,name,selected:s.selectedGateway===id,
      enabled:!!s.gateways?.[id]?.enabled,
      commissionPct:s.gateways?.[id]?.commissionPct??null,...extra});
    return res.json({selectedGateway:s.selectedGateway,gateways:[
      row('onewallet','One Wallet',{apiKey:st.providerApiKey,
        baseUrl:'https://www.onenwallet.com/v1',webhookSigning:'ed25519'}),
      row('dutchapi','DutchAPI',{apiKey:st.dutchApiKey,
        businessId:st.dutchBusinessId,webhookSecret:st.dutchWebhookSecret,
        baseUrl:dutch.BASE,webhookSigning:'hmac-sha256'})]});}
  if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
  const id=(req.body||{}).gateway||'onewallet';
  if(!['onewallet','dutchapi'].includes(id))
    return res.status(400).json({error:'unknown gateway'});
  if(id==='dutchapi'){
    if(!secrets.get('dutchApiKey')||!secrets.get('dutchBusinessId'))
      return res.json({gateway:id,ok:false,status:'not_configured',
        message:'Add DutchAPI key + Business ID, then test again.'});
    try{const r=await dutch.ping(); // GET /v1/ping, documented, moves no money
      return res.json({gateway:id,ok:r.ok,
        status:r.ok?'connected':'provider_error',providerStatus:r.status,
        message:r.ok?'Connected — DutchAPI accepted key + Business ID.'
          :'DutchAPI answered '+r.status+': '+(errMsg(r.data)||'check key / Business ID')});
    }catch(e){return res.json({gateway:id,ok:false,status:'unreachable',
      message:'Could not reach DutchAPI: '+e.message});}}
  const key=secrets.get('providerApiKey');
  if(!key)return res.json({gateway:id,ok:false,status:'not_configured',message:'No key set — add the gateway key, then test again.'});
  if(!/^ok_(live|test)_[A-Za-z0-9]{20,}$/.test(key))
    return res.json({gateway:id,ok:false,status:'invalid_key_format',message:'Key format looks wrong — expected ok_live_… or ok_test_…'});
  try{const r=await ow.account();
    return res.json({gateway:id,ok:r.ok,status:r.ok?'connected':'provider_error',
      providerStatus:r.status,
      message:r.ok?'Connected — gateway answered OK.':'Gateway answered '+r.status+': '+(errMsg(r.data)||'check the key')});
  }catch(e){return res.json({gateway:id,ok:false,status:'unreachable',message:'Could not reach gateway: '+e.message});}
};
