// Admin SMS (Arkesel): config, test send, log. Admin-only throughout —
// the Arkesel key is never returned, only set/missing status.
const auth=require('../lib/auth');
const secrets=require('../lib/secrets');
const sms=require('../lib/sms');
const {getSettings,setSettings}=require('../lib/store');
const db=require('../lib/db');
const pubLog=()=>sms.log.slice(0,100).map(x=>({id:x.id,kind:x.kind,
  reference:x.reference,phone:x.phone,status:x.status,code:x.code,
  providerStatus:x.providerStatus||null,providerId:x.providerId||null,attempts:x.attempts||1,
  sandbox:!!x.sandbox,error:x.error||null,at:x.at}));
module.exports=async(req,res)=>{
  if(!auth.isAdmin(req))return res.status(401).json({error:'admin login required'});
  const path=req.url.split('?')[0],b=req.body||{};
  if(path==='/api/sms/log'){
    if(req.method!=='GET')return res.status(405).json({error:'method not allowed'});
    return res.json({log:pubLog()});}
  if(path==='/api/sms/test'){
    if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
    const r=await sms.sendTestSms({phone:b.phone,sandbox:b.sandbox===true,sample:b.sample});
    return res.status(r.ok?200:400).json(r);}
  if(path==='/api/sms'){
    if(req.method==='GET')return res.json({...sms.config(),log:pubLog()});
    if(req.method==='PUT'){
      const cur=getSettings().sms||{};
      const sender=b.sender===undefined?cur.sender:String(b.sender).trim();
      if(sender.length>11)
        return res.status(400).json({error:'Sender name must be 11 characters or fewer (Arkesel limit).'});
      if(b.sender!==undefined&&!sender)
        return res.status(400).json({error:'Sender name cannot be empty.'});
      const template=b.template===undefined?cur.template:String(b.template).trim();
      if(b.template!==undefined&&(!template||template.length>480))
        return res.status(400).json({error:'Template must be 1–480 characters.'});
      setSettings({sms:{enabled:typeof b.enabled==='boolean'?b.enabled:cur.enabled===true,
        sender:sender||'InstantPay',template:template||sms.DEFAULT_TEMPLATE}});
      if(typeof b.arkeselApiKey==='string'&&b.arkeselApiKey.trim())
        secrets.set({arkeselApiKey:b.arkeselApiKey});
      db.persist().catch(()=>{});
      return res.json(sms.config());}
    return res.status(405).json({error:'method not allowed'});}
  return res.status(404).json({error:'not found'});};
