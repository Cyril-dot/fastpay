// Merchant auth: signup / login / me / profile / password / close.
const M=require('../lib/merchants');const v=require('../lib/validate');
const {notify}=require('../lib/data');
const emailOk=e=>typeof e==='string'&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e.trim());
module.exports=(req,res)=>{
  const path=req.url.split('?')[0],b=req.body||{};
  if(path==='/api/auth/signup'){
    if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
    if(!b.businessName||String(b.businessName).trim().length<2)
      return res.status(400).json({error:'business name required'});
    if(!emailOk(b.email))return res.status(400).json({error:'valid email required'});
    const phone=v.phone(b.phone);
    if(!phone)return res.status(400).json({error:'invalid Ghana phone number'});
    if(typeof b.password!=='string'||b.password.length<8)
      return res.status(400).json({error:'password must be at least 8 characters'});
    const card=b.ghanaCard?String(b.ghanaCard).replace(/\s/g,''):'';
    if(card&&!/^GHA-\d{9}-\d$/i.test(card))
      return res.status(400).json({error:'Ghana Card must look like GHA-XXXXXXXXX-X'});
    const r=M.create({businessName:b.businessName,email:b.email,phone,password:b.password,
      ghanaCard:card||undefined,registration:b.registration});
    if(r.error)return res.status(r.status).json({error:r.error});
    notify(r.merchant.id,'Application submitted','Your InstantPay application is pending. Live payments unlock after admin approval.');
    notify(r.merchant.id,'New application',r.merchant.businessName+' ('+r.merchant.email+')','admin',{kind:'application',href:'/admin/applications',refId:r.merchant.id,business:r.merchant.businessName});
    return res.status(201).json({merchant:M.pub(r.merchant),...M.issueToken(r.merchant)});
  }
  if(path==='/api/auth/login'){
    if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
    const key=(req.ip||'unknown')+'|'+String(b.email||'').toLowerCase();
    if(M.locked(key))return res.status(429).json({error:'too many attempts — try again in 15 minutes'});
    const m=M.byEmail(String(b.email||'').trim().toLowerCase());
    // timing-safe: always run scrypt, same error either way
    const ok=m?M.checkPw(b.password||'',m.passwordHash)
              :M.checkPw(b.password||'',M.hashPw('dummy-password'));
    if(!m||!ok){M.fail(key);return res.status(401).json({error:!m?'no account for that email — check the email or create an account':'password is incorrect for that account'});}
    if(m.status==='closed')return res.status(403).json({error:'account closed — contact InstantPay support'});
    M.attempts.delete(key);
    return res.json({merchant:M.pub(m),...M.issueToken(m)});
  }
  if(path==='/api/auth/forgot'){
    if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
    const m=M.byEmail(String(b.email||'').trim().toLowerCase());
    if(m&&m.status!=='closed'){const t=M.createReset(m);
      // No email service wired yet: token is generated + hashed, admin notified
      // to deliver the reset link. Token never returned in this response.
      notify(m.id,'Password reset requested',m.businessName+' ('+m.email+') requested a password reset. Deliver: /reset-password?token='+t,'admin');}
    return res.json({ok:true,message:'If an account exists for that email, reset instructions have been sent.'});
  }
  if(path==='/api/auth/reset'){
    if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
    if(typeof b.password!=='string'||b.password.length<8)
      return res.status(400).json({error:'password must be at least 8 characters'});
    const m=M.consumeReset(b.token);
    if(!m)return res.status(400).json({error:'reset link is invalid or expired — request a new one'});
    m.passwordHash=M.hashPw(b.password);
    notify(m.id,'Password reset','Your InstantPay password was reset. Sign in with the new password.');
    return res.json({ok:true});
  }
  const m=M.fromReq(req);
  if(!m)return res.status(401).json({error:'merchant login required'});
  if(path==='/api/auth/me'&&req.method==='GET')return res.json({merchant:M.pub(m)});
  if(path==='/api/auth/profile'&&req.method==='PUT'){
    if(b.businessName!==undefined){if(String(b.businessName).trim().length<2)
      return res.status(400).json({error:'business name required'});m.businessName=String(b.businessName).trim();}
    if(b.phone!==undefined){const p=v.phone(b.phone);if(!p)
      return res.status(400).json({error:'invalid Ghana phone number'});m.phone=p;}
    if(b.network!==undefined){const n=v.network(b.network);if(!n)
      return res.status(400).json({error:'network must be MTN, Telecel or AirtelTigo'});
      m.network={MTN:'MTN',TELECEL:'Telecel',AIRTELTIGO:'AirtelTigo'}[n];}
    if(b.payoutPhone!==undefined){if(b.payoutPhone==='')m.payoutPhone='';
      else{const p=v.phone(b.payoutPhone);if(!p)
        return res.status(400).json({error:'invalid payout MoMo number'});m.payoutPhone=p;}}
    if(b.payoutName!==undefined)m.payoutName=String(b.payoutName).slice(0,80);
    if(b.webhookUrl!==undefined){if(b.webhookUrl==='')m.webhookUrl='';
      else{const u=v.httpsUrl(b.webhookUrl);if(!u)
        return res.status(400).json({error:'webhook URL must be a public https URL'});m.webhookUrl=u;}}
    if(b.notifications&&typeof b.notifications==='object')
      m.notifications={email:!!b.notifications.email,sms:!!b.notifications.sms,payout:!!b.notifications.payout};
    return res.json({merchant:M.pub(m)});
  }
  if(path==='/api/auth/password'&&req.method==='POST'){
    if(!M.checkPw(b.currentPassword||'',m.passwordHash))
      return res.status(401).json({error:'current password is incorrect'});
    if(typeof b.newPassword!=='string'||b.newPassword.length<8)
      return res.status(400).json({error:'new password must be at least 8 characters'});
    m.passwordHash=M.hashPw(b.newPassword);
    notify(m.id,'Password changed','Your InstantPay password was changed.');
    return res.json({ok:true});
  }
  if(path==='/api/auth/close'&&req.method==='POST'){
    if(!M.checkPw(b.password||'',m.passwordHash))
      return res.status(401).json({error:'password is incorrect'});
    m.status='closure_requested';
    notify(m.id,'Account closure requested','InstantPay admin will settle money in flight, then close the account.');
    notify(m.id,'Closure requested',m.businessName+' ('+m.email+')','admin');
    return res.json({ok:true,status:m.status});
  }
  res.status(404).json({error:'not found'});
};
