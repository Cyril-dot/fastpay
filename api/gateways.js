// Admin per-gateway test connection. Selected gateway = active, never substituted.
const auth=require('../lib/auth');const ow=require('../lib/onewallet');const secrets=require('../lib/secrets');
const {getSettings}=require('../lib/store');
module.exports=async(req,res)=>{
  if(!auth.isAdmin(req))return res.status(401).json({error:'admin login required'});
  if(req.method==='GET'){const s=getSettings();const st=secrets.status();
    return res.json({gateways:[{id:'onewallet',selected:s.selectedGateway==='onewallet',
      enabled:!!s.gateways?.onewallet?.enabled,
      commissionPct:s.gateways?.onewallet?.commissionPct??null,
      apiKey:st.providerApiKey,providerSecret:st.providerSecret,
      webhookSigning:'ed25519'}]});} // One Wallet: no webhook secret, Ed25519 automatic
  if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
  const id=(req.body||{}).gateway||'onewallet';
  if(id!=='onewallet')return res.status(400).json({error:'unknown gateway'});
  const key=secrets.get('providerApiKey');
  if(!key)return res.json({gateway:id,ok:false,status:'not_configured',message:'No key set — add the gateway key, then test again.'});
  if(!/^ok_(live|test)_[A-Za-z0-9]{20,}$/.test(key))
    return res.json({gateway:id,ok:false,status:'invalid_key_format',message:'Key format looks wrong — expected ok_live_… or ok_test_…'});
  try{const r=await ow.account();
    return res.json({gateway:id,ok:r.ok,status:r.ok?'connected':'provider_error',
      providerStatus:r.status,
      message:r.ok?'Connected — gateway answered OK.':'Gateway answered '+r.status+': '+(r.data?.error?.message||r.data?.message||'check the key')});
  }catch(e){return res.json({gateway:id,ok:false,status:'unreachable',message:'Could not reach gateway: '+e.message});}
};
