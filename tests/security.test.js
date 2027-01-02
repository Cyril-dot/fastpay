// Security tests: node --test tests/security.test.js
process.env.ADMIN_EMAIL='admin@test.gh';process.env.ADMIN_PASSWORD='test-strong-pass-123';
process.env.CORS_ORIGIN='https://fastpay-flame-sigma.vercel.app';
const {test,before,after}=require('node:test');const assert=require('node:assert');
const crypto=require('crypto');
const server=require('../server');
const apikeys=require('../lib/apikeys');const ledger=require('../lib/ledger');
const secrets=require('../lib/secrets');
let base,token;
before(async()=>{await new Promise(r=>server.listen(0,r));
  base='http://127.0.0.1:'+server.address().port;});
after(()=>server.close());
const call=async(p,o={})=>{const r=await fetch(base+p,{method:o.method||'GET',
  headers:{'Content-Type':'application/json',...(o.headers||{})},
  body:o.body?JSON.stringify(o.body):undefined});
  return {status:r.status,headers:r.headers,data:await r.json().catch(()=>({}))};};

test('health leaks no env, security headers present',async()=>{
  const r=await call('/health');assert.equal(r.status,200);
  assert.equal(r.data.env,undefined);
  assert.match(r.headers.get('strict-transport-security'),/max-age/);
  assert.equal(r.headers.get('x-content-type-options'),'nosniff');
  assert.equal(r.headers.get('x-frame-options'),'DENY');});
test('CORS strict: foreign origin gets no ACAO',async()=>{
  const r=await call('/api/settings',{headers:{Origin:'https://evil.example'}});
  assert.equal(r.headers.get('access-control-allow-origin'),null);
  assert.equal(r.data.merchantCommissions,undefined);});
test('admin login: wrong rejected, right gets expiring token',async()=>{
  assert.equal((await call('/api/admin/login',{method:'POST',body:{email:'admin@test.gh',password:'wrong'}})).status,401);
  const r=await call('/api/admin/login',{method:'POST',body:{email:'admin@test.gh',password:'test-strong-pass-123'}});
  assert.equal(r.status,200);token=r.data.token;assert.ok(r.data.expiresAt);});
test('tampered/expired admin token rejected',async()=>{
  const bad=token.slice(0,-2)+'xx';
  assert.equal((await call('/api/secrets',{headers:{'x-admin-token':bad}})).status,401);
  assert.equal((await call('/api/secrets',{headers:{'x-admin-token':token}})).status,200);});
test('api keys hashed at rest, list masked, verify + mode',async()=>{
  const r=await call('/api/keys',{method:'POST',headers:{'x-admin-token':token},body:{mode:'live'}});
  const key=r.data.key;assert.match(key,/^ip_live_[a-f0-9]{48}$/);
  assert.ok(!apikeys._hashes().includes(key));
  assert.ok(apikeys._hashes().every(h=>/^[a-f0-9]{64}$/.test(h)));
  const list=await call('/api/keys',{headers:{'x-admin-token':token}});
  assert.ok(!JSON.stringify(list.data).includes(key));
  assert.equal(apikeys.verify(key).mode,'live');
  assert.equal(apikeys.verify(key.replace('live','test')),null);});
test('payments validation: bad amount/phone/network/key',async()=>{
  for(const body of [{amount:-5,phone:'0241234567'},{amount:10.005,phone:'0241234567'},
      {amount:10,phone:'123'},{amount:10,phone:'0241234567',network:'Vodafone'}])
    assert.equal((await call('/api/payments',{method:'POST',body})).status,400,JSON.stringify(body));
  const r=await call('/api/payments',{method:'POST',headers:{Authorization:'Bearer ip_live_deadbeef'},
    body:{amount:10,phone:'0241234567'}});
  assert.equal(r.status,401);assert.equal(r.data.error.code,'malformed_key');
  const unk=await call('/api/payments',{method:'POST',
    headers:{Authorization:'Bearer '+'ip_'+'live_'+'a'.repeat(48)},
    body:{amount:10,phone:'0241234567'}});
  assert.equal(unk.status,401);assert.equal(unk.data.error.code,'unknown_or_revoked_key');});
test('api key survives snapshot restore (redeploy)',async()=>{
  const k=apikeys.issue('live','m-restore-test');
  const rows=JSON.parse(JSON.stringify(apikeys._all())); // DB JSONB round-trip
  apikeys._restore(rows);
  assert.equal(apikeys.verify(k).merchantId,'m-restore-test');
  assert.equal(apikeys.verifyReason(k).reason,null);});
test('payouts require auth',async()=>{
  assert.equal((await call('/api/payouts',{method:'POST',body:{amount:100,phone:'0241234567'}})).status,401);
  assert.equal((await call('/api/payouts')).status,401);});
test('webhook: One Wallet has no secret — unsigned and HMAC-only rejected when key set',async()=>{
  secrets.set({providerApiKey:'ok_live_testkeyfortests123456',merchantSigningSecret:'whsec-test'});
  const evt={id:'evt_1',type:'payment_intent.succeeded',
    data:{reference:'SEC-REF-1',merchant_amount:10000}};
  assert.equal((await call('/api/webhook',{method:'POST',body:evt})).status,401);
  const raw=JSON.stringify(evt);
  const sig=crypto.createHmac('sha256','whsec-test').update(raw).digest('hex');
  const r=await fetch(base+'/api/webhook',{method:'POST',
    headers:{'Content-Type':'application/json','x-signature':sig},body:raw});
  assert.equal(r.status,401); // HMAC is merchant-forwarding only, never ingress
  secrets._reset();});
test('One Wallet Ed25519 webhook verify + stale rejected',async()=>{
  secrets.set({providerApiKey:'ok_live_testkeyfortests123456'});
  const {publicKey,privateKey}=crypto.generateKeyPairSync('ed25519');
  const pem=publicKey.export({type:'spki',format:'pem'});
  const realFetch=global.fetch;
  global.fetch=(url,o)=>String(url).includes('onewallet-webhook-keys')
    ?Promise.resolve({json:async()=>({keys:[{kid:'wk_test',public_key:pem}]})})
    :realFetch(url,o);
  try{
    const evt={id:'evt_ed1',type:'payment_intent.succeeded',
      data:{reference:'SEC-ED-1',merchant_amount:5000}};
    const raw=JSON.stringify(evt),ts=String(Math.floor(Date.now()/1000));
    const sig=crypto.sign(null,Buffer.from(ts+'.evt_ed1.'+raw),privateKey).toString('base64url');
    const send=t=>realFetch(base+'/api/webhook',{method:'POST',headers:{
      'Content-Type':'application/json','x-onewallet-timestamp':t,
      'x-onewallet-event-id':'evt_ed1',
      'x-onewallet-signature':'kid=wk_test,v1='+sig},body:raw});
    assert.equal((await send(String(Number(ts)-1000))).status,401); // stale replay
    const ok=await send(ts);assert.equal(ok.status,200);
    assert.equal((await ok.json()).credit.net,49.25); // net once
    const dup=await send(ts);assert.equal((await dup.json()).duplicate,true);
  }finally{global.fetch=realFetch;secrets._reset();}});
test('secrets never returned; SSRF urls rejected',async()=>{
  secrets.set({providerBaseUrl:'https://169.254.169.254/latest',merchantWebhookUrl:'http://localhost:3000/x'});
  const r=await call('/api/secrets',{headers:{'x-admin-token':token}});
  assert.ok(!JSON.stringify(r.data).includes('whsec-test'));
  assert.equal(secrets.get('providerBaseUrl'),'');
  assert.equal(secrets.get('merchantWebhookUrl'),'');});
test('oversized body 413, invalid JSON 400, no stack leak',async()=>{
  const big=await fetch(base+'/api/payments',{method:'POST',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({x:'a'.repeat(300000)})});
  assert.equal(big.status,413);
  const bad=await fetch(base+'/api/payments',{method:'POST',
    headers:{'Content-Type':'application/json'},body:'{nope'});
  assert.equal(bad.status,400);});
test('login lockout after 5 failures',async()=>{
  for(let i=0;i<5;i++)
    await call('/api/admin/login',{method:'POST',headers:{'x-forwarded-for':'9.9.9.9'},
      body:{email:'lock@test.gh',password:'wrong'}});
  const r=await call('/api/admin/login',{method:'POST',headers:{'x-forwarded-for':'9.9.9.9'},
    body:{email:'lock@test.gh',password:'wrong'}});
  assert.equal(r.status,429);});

test('AUTH MATRIX: every protected route unauthenticated = 401',async()=>{
  const cases=[
    ['GET','/api/secrets'],['PUT','/api/secrets'],['GET','/api/keys'],
    ['POST','/api/keys'],['DELETE','/api/keys'],['PUT','/api/settings'],
    ['GET','/api/payouts'],['POST','/api/payouts'],
    ['GET','/api/payments?intentId=pi_123'],
  ];
  for(const [m,p] of cases){
    const r=await call(p,{method:m,body:m==='GET'?undefined:{}});
    assert.equal(r.status,401,m+' '+p+' got '+r.status);}
  // OTP without intent token
  assert.equal((await call('/api/payments',{method:'POST',
    body:{otp:'123456',intentId:'pi_123'}})).status,401);
  // forged admin token / forged ip key
  assert.equal((await call('/api/secrets',{headers:{'x-admin-token':'x.y'}})).status,401);
  assert.equal((await call('/api/payouts',{headers:{Authorization:'Bearer ip_live_'+'a'.repeat(48)}})).status,401);
  // public routes stay public but leak nothing sensitive
  const s=await call('/api/settings');assert.equal(s.status,200);
  assert.equal(s.data.merchantCommissions,undefined);
  assert.equal((await call('/nope')).status,404);
  assert.equal((await call('/api/keys',{method:'PATCH',headers:{'x-admin-token':token}})).status,405);
});

test('per-gateway toggle: disabled=503 provider_disabled, no key=503, test endpoint admin-only',async()=>{
  assert.equal((await call('/api/gateways/test',{method:'POST',body:{gateway:'onewallet'}})).status,401);
  let r=await call('/api/settings',{method:'PUT',headers:{'x-admin-token':token},
    body:{selectedGateway:'onewallet',gateways:{onewallet:{enabled:false,commissionPct:null}}}});
  assert.equal(r.data.gateways.onewallet.enabled,false);
  r=await call('/api/payments',{method:'POST',body:{amount:10,phone:'0241234567',network:'MTN',reference:'GW-OFF-1'}});
  assert.equal(r.status,503);assert.equal(r.data.status,'provider_disabled');
  r=await call('/api/gateways/test',{method:'POST',headers:{'x-admin-token':token},body:{gateway:'onewallet'}});
  assert.equal(r.data.ok,false);assert.equal(r.data.status,'not_configured');
  // toggle back ON, still no key -> honest provider_not_configured, never substituted
  await call('/api/settings',{method:'PUT',headers:{'x-admin-token':token},
    body:{selectedGateway:'onewallet',gateways:{onewallet:{enabled:true,commissionPct:2}}}});
  r=await call('/api/payments',{method:'POST',body:{amount:100,phone:'0241234567',network:'MTN',reference:'GW-ON-1'}});
  assert.equal(r.status,503);assert.equal(r.data.status,'provider_not_configured');
  assert.equal(r.data.fee,2); // per-gateway commission override 2%
  // fake key format -> test connection honest invalid format (no real call)
  secrets.set({providerApiKey:'not-a-key'});
  r=await call('/api/gateways/test',{method:'POST',headers:{'x-admin-token':token},body:{gateway:'onewallet'}});
  assert.equal(r.data.status,'invalid_key_format');
});

test('MERCHANT ACCOUNTS: signup/login/me/duplicate/wrong/lockout',async()=>{
  const body={businessName:'Test Shop',email:'shop@test.gh',phone:'0241234567',password:'merchant-pass-123'};
  const bad=await call('/api/auth/signup',{method:'POST',body:{...body,email:'nope'}});
  assert.equal(bad.status,400);
  const weak=await call('/api/auth/signup',{method:'POST',body:{...body,password:'short'}});
  assert.equal(weak.status,400);
  const r=await call('/api/auth/signup',{method:'POST',body});
  assert.equal(r.status,201);assert.ok(r.data.token);
  assert.equal(r.data.merchant.email,'shop@test.gh');
  assert.equal(r.data.merchant.passwordHash,undefined);
  globalThis.__mt=r.data.token;globalThis.__mid=r.data.merchant.id;
  assert.equal((await call('/api/auth/signup',{method:'POST',body})).status,409);
  assert.equal((await call('/api/auth/login',{method:'POST',
    body:{email:'shop@test.gh',password:'wrong-pass'}})).status,401);
  assert.equal((await call('/api/auth/login',{method:'POST',
    body:{email:'ghost@test.gh',password:'whatever-123'}})).status,401);
  const login=await call('/api/auth/login',{method:'POST',
    body:{email:'shop@test.gh',password:'merchant-pass-123'}});
  assert.equal(login.status,200);globalThis.__mt=login.data.token;
  const me=await call('/api/auth/me',{headers:{'x-merchant-token':globalThis.__mt}});
  assert.equal(me.status,200);assert.equal(me.data.merchant.businessName,'Test Shop');
  assert.equal((await call('/api/auth/me')).status,401);
  assert.equal((await call('/api/auth/me',{headers:{'x-merchant-token':'x.y'}})).status,401);
  // profile + payout + notifications save
  const prof=await call('/api/auth/profile',{method:'PUT',
    headers:{'x-merchant-token':globalThis.__mt},
    body:{payoutPhone:'0241234567',network:'Telecel',payoutName:'Test Shop',
      webhookUrl:'https://example.com/hook',notifications:{email:false,sms:true,payout:true}}});
  assert.equal(prof.status,200);assert.equal(prof.data.merchant.network,'Telecel');
  assert.equal(prof.data.merchant.notifications.sms,true);
  assert.equal((await call('/api/auth/profile',{method:'PUT',
    headers:{'x-merchant-token':globalThis.__mt},
    body:{webhookUrl:'http://localhost/x'}})).status,400);
});
test('MERCHANT SCOPED: keys/links/invoices/customers/team/verification/tx/payouts',async()=>{
  const H={'x-merchant-token':globalThis.__mt};
  // own API key
  const k=await call('/api/keys',{method:'POST',headers:H,body:{mode:'test'}});
  assert.equal(k.status,200);assert.match(k.data.key,/^ip_test_/);
  assert.equal(apikeys.verify(k.data.key).merchantId,globalThis.__mid);
  const list=await call('/api/keys',{headers:H});
  assert.ok(list.data.keys.every(x=>x.merchantId===globalThis.__mid));
  // second merchant cannot see/revoke first merchant key
  const r2=await call('/api/auth/signup',{method:'POST',body:{
    businessName:'Other',email:'other@test.gh',phone:'0241234568',password:'other-pass-123'}});
  const H2={'x-merchant-token':r2.data.token};
  assert.equal((await call('/api/keys',{headers:H2})).data.keys.length,0);
  assert.equal((await call('/api/keys',{method:'DELETE',headers:H2,
    body:{last4:k.data.key.slice(-4),mode:'test'}})).status,404);
  assert.ok(apikeys.verify(k.data.key)); // still alive
  // payment link + invoice + customer + team + verification
  const link=await call('/api/payment-links',{method:'POST',headers:H,body:{amount:25,desc:'Order 1'}});
  assert.equal(link.status,201);assert.match(link.data.link.url,/^\/pay\?amount=25&ref=IP-/);
  assert.equal((await call('/api/payment-links',{headers:H2})).data.links.length,0);
  const inv=await call('/api/invoices',{method:'POST',headers:H,
    body:{customer:'Ama',amount:50,note:'Goods'}});
  assert.equal(inv.status,201);
  assert.equal((await call('/api/customers',{method:'POST',headers:H,
    body:{name:'Ama',phone:'0241234569'}})).status,201);
  assert.equal((await call('/api/team',{method:'POST',headers:H,
    body:{email:'mate@test.gh',role:'Viewer'}})).status,201);
  assert.equal((await call('/api/team',{method:'POST',headers:H,
    body:{email:'mate@test.gh',role:'Viewer'}})).status,409);
  const ver=await call('/api/verification',{method:'POST',headers:H,
    body:{businessName:'Test Shop',ghanaCard:'GHA-123456789-0',registration:'REG1'}});
  assert.equal(ver.status,200);assert.equal(ver.data.verification.status,'pending_review');
  assert.ok(!JSON.stringify(ver.data).includes('123456789'));
  // transactions/balances/search/notifications scoped
  assert.equal((await call('/api/transactions',{headers:H})).status,200);
  assert.equal((await call('/api/balances',{headers:H})).status,200);
  const search=await call('/api/search?q='+encodeURIComponent(link.data.link.ref),{headers:H});
  assert.ok(search.data.results.length>=1);
  assert.equal((await call('/api/search?q='+encodeURIComponent(link.data.link.ref),{headers:H2})).data.results.length,0);
  const notes=await call('/api/notifications',{headers:H});
  assert.ok(notes.data.notifications.length>=1);
  // payout own + admin decision: manual, deducts immediately, pending
  secrets._reset();
  ledger.creditDeposit({reference:'PO-SEED-1',amount:500,phone:'0241234567',
    network:'MTN',merchantId:globalThis.__mid});
  const balBefore=(await call('/api/balances',{headers:H})).data.available;
  const po=await call('/api/payouts',{method:'POST',headers:H,body:{amount:100}});
  assert.equal(po.status,200,JSON.stringify(po.data));
  assert.equal(po.data.merchantId,globalThis.__mid);
  assert.equal(po.data.status,'pending');assert.equal(po.data.manual,true);
  assert.equal(po.data.phone,'0241234567'); // profile payout default
  assert.equal(po.data.payoutName,'Test Shop');
  assert.equal(po.data.business,'Test Shop');assert.equal(po.data.email,'shop@test.gh');
  assert.equal(po.data.balanceAfter,Math.round((balBefore-100)*100)/100);
  assert.equal((await call('/api/balances',{headers:H})).data.available,po.data.balanceAfter);
  assert.equal((await call('/api/payouts',{headers:H2})).data.length,0);
  assert.equal((await call('/api/payouts/decision',{method:'POST',headers:H,
    body:{id:po.data.id,action:'reject'}})).status,401);
  const dec=await call('/api/payouts/decision',{method:'POST',
    headers:{'x-admin-token':token},body:{id:po.data.id,action:'reject'}});
  assert.equal(dec.data.status,'rejected');
  // reject refunds the deduction in full
  assert.equal((await call('/api/balances',{headers:H})).data.available,balBefore);
  // admin merchants list real, merchant cannot
  assert.equal((await call('/api/merchants',{headers:H})).status,401);
  const ms=await call('/api/merchants',{headers:{'x-admin-token':token}});
  assert.ok(ms.data.merchants.some(m=>m.email==='shop@test.gh'));
  // revoke own key works
  assert.equal((await call('/api/keys',{method:'DELETE',headers:H,
    body:{last4:k.data.key.slice(-4),mode:'test'}})).status,200);
  assert.equal(apikeys.verify(k.data.key),null);
});
test('AUTH MATRIX merchant routes unauthenticated = 401',async()=>{
  const cases=[['GET','/api/auth/me'],['PUT','/api/auth/profile'],
    ['POST','/api/auth/password'],['POST','/api/auth/close'],
    ['GET','/api/payment-links'],['POST','/api/payment-links'],['DELETE','/api/payment-links'],
    ['GET','/api/invoices'],['POST','/api/invoices'],['GET','/api/customers'],
    ['POST','/api/customers'],['GET','/api/team'],['POST','/api/team'],
    ['GET','/api/verification'],['POST','/api/verification'],
    ['GET','/api/transactions'],['GET','/api/balances'],['GET','/api/notifications'],
    ['GET','/api/search?q=test'],['POST','/api/webhooks/test'],['GET','/api/merchants'],
    ['POST','/api/payouts/decision']];
  for(const [m,p] of cases){
    const r=await call(p,{method:m,body:m==='GET'?undefined:{}});
    assert.equal(r.status,401,m+' '+p+' got '+r.status);}
});

test('merchant settings persist + login errors distinguished + reset flow',async()=>{
  const email='Settings@Test.gh';
  const su=await call('/api/auth/signup',{method:'POST',
    body:{businessName:'Settings Biz',email,phone:'0539586356',password:'password123'}});
  assert.equal(su.status,201);
  const mt=su.data.token,H={'x-merchant-token':mt};
  const me=await call('/api/auth/me',{headers:H});
  assert.equal(me.data.merchant.email,'settings@test.gh');
  assert.equal(me.data.merchant.businessName,'Settings Biz');
  const save=await call('/api/auth/profile',{method:'PUT',headers:H,body:{
    businessName:'Settings Biz 2',phone:'0244123456',network:'Telecel',
    payoutPhone:'0244123456',payoutName:'Settings Biz',
    notifications:{email:true,sms:true,payout:false}}});
  assert.equal(save.status,200);
  assert.equal(save.data.merchant.businessName,'Settings Biz 2');
  const me2=await call('/api/auth/me',{headers:H});
  assert.equal(me2.data.merchant.payoutPhone,'0244123456');
  assert.equal(me2.data.merchant.network,'Telecel');
  assert.equal(me2.data.merchant.notifications.sms,true);
  // login: case/space-insensitive email, distinct errors
  const okLogin=await call('/api/auth/login',{method:'POST',
    body:{email:'  SETTINGS@test.gh ',password:'password123'}});
  assert.equal(okLogin.status,200);
  const wrong=await call('/api/auth/login',{method:'POST',
    body:{email:'settings@test.gh',password:'wrong-password'}});
  assert.equal(wrong.status,401);assert.match(wrong.data.error,/password is incorrect/);
  const none=await call('/api/auth/login',{method:'POST',
    body:{email:'nobody@test.gh',password:'password123'}});
  assert.equal(none.status,401);assert.match(none.data.error,/no account/);
  // forgot: no enumeration, token hashed + single-use + expiry shape
  const fg=await call('/api/auth/forgot',{method:'POST',body:{email:'settings@test.gh'}});
  assert.equal(fg.status,200);assert.equal(fg.data.token,undefined);
  const fg2=await call('/api/auth/forgot',{method:'POST',body:{email:'nobody@test.gh'}});
  assert.equal(fg2.status,200);assert.equal(fg2.data.message,fg.data.message);
  const M=require('../lib/merchants');
  const raw=M.createReset(M.byEmail('settings@test.gh'));
  assert.ok(![...M._resets.keys()].includes(raw)); // hashed at rest
  const rs=await call('/api/auth/reset',{method:'POST',body:{token:raw,password:'new-password-456'}});
  assert.equal(rs.status,200);
  const reuse=await call('/api/auth/reset',{method:'POST',body:{token:raw,password:'another-pass-789'}});
  assert.equal(reuse.status,400); // single-use
  const relogin=await call('/api/auth/login',{method:'POST',
    body:{email:'settings@test.gh',password:'new-password-456'}});
  assert.equal(relogin.status,200);
});
test('db snapshot/restore round-trip survives restart shape',async()=>{
  const db=require('../lib/db');
  const snap=JSON.parse(JSON.stringify(db.snapshot()));
  assert.ok(snap.merchants.some(m=>m.email==='settings@test.gh'));
  assert.ok(snap.settings.settings);assert.ok(Array.isArray(snap.api_keys));
  assert.ok(snap.payment_links);
  db.restore(snap); // simulate boot load
  const relogin=await call('/api/auth/login',{method:'POST',
    body:{email:'settings@test.gh',password:'new-password-456'}});
  assert.equal(relogin.status,200);
});

/* ---- application flow + gateway admin + ops (refunds/stuck/sweep/
   withdraw/settlements), CediLink/PrimeMarket logic on One Wallet ---- */
const ops=require('../lib/ops');
let appMt,appMid,appLinkRef;
test('APPLICATION FLOW: signup pending -> docs -> reject -> resubmit -> approve live',async()=>{
  const r=await call('/api/auth/signup',{method:'POST',body:{
    businessName:'Apply Biz',email:'apply@test.gh',phone:'0241234570',password:'apply-pass-123'}});
  assert.equal(r.status,201);
  assert.equal(r.data.merchant.status,'pending');
  assert.equal(r.data.merchant.verification.status,'application_pending');
  appMt=r.data.token;appMid=r.data.merchant.id;
  const H={'x-merchant-token':appMt},A={'x-admin-token':token};
  const me=await call('/api/auth/me',{headers:H});
  assert.equal(me.data.merchant.status,'pending'); // status visible to merchant
  // admin applications queue (pending merchants + verification), admin only
  assert.equal((await call('/api/applications')).status,401);
  assert.equal((await call('/api/applications',{headers:H})).status,401);
  let apps=await call('/api/applications',{headers:A});
  assert.ok(apps.data.applications.some(m=>m.id===appMid&&m.verification));
  assert.ok(!JSON.stringify(apps.data).includes('ghanaCardHash'));
  // approve before documents = 409
  assert.equal((await call('/api/merchants/decision',{method:'POST',headers:A,
    body:{id:appMid,action:'approve'}})).status,409);
  assert.equal((await call('/api/merchants/decision',{method:'POST',headers:H,
    body:{id:appMid,action:'approve'}})).status,401); // merchant cannot decide
  // test creation kept, live blocked: test key ok, live key 403, link not live
  assert.equal((await call('/api/keys',{method:'POST',headers:H,body:{mode:'test'}})).status,200);
  assert.equal((await call('/api/keys',{method:'POST',headers:H,body:{mode:'live'}})).status,403);
  const link=await call('/api/payment-links',{method:'POST',headers:H,body:{amount:25,desc:'Apply order'}});
  assert.equal(link.status,201);assert.equal(link.data.link.live,false);
  appLinkRef=link.data.link.ref;
  const pay=await call('/api/payments',{method:'POST',
    body:{amount:25,phone:'0241234571',network:'MTN',reference:appLinkRef}});
  assert.equal(pay.status,403);assert.equal(pay.data.status,'verification_required');
  // submit documents -> pending_review, still pending
  const ver=await call('/api/verification',{method:'POST',headers:H,
    body:{businessName:'Apply Biz',ghanaCard:'GHA-987654321-0',registration:'REG9'}});
  assert.equal(ver.data.verification.status,'pending_review');
  await call('/api/auth/profile',{method:'PUT',headers:H,
    body:{network:'Telecel',payoutPhone:'0201234570',payoutName:'Apply Biz'}});
  apps=await call('/api/applications?status=pending_review',{headers:A});
  const appRow=apps.data.applications.find(m=>m.id===appMid);
  assert.ok(appRow);
  // ALL creation details for admin review (card masked, no hash/password)
  assert.equal(appRow.businessName,'Apply Biz');
  assert.equal(appRow.email,'apply@test.gh');
  assert.ok(appRow.phone);assert.ok(appRow.ghanaCardMasked.startsWith('GHA-'));
  assert.ok(!appRow.ghanaCardMasked.includes('987654'));
  assert.equal(appRow.registration,'REG9');
  assert.equal(appRow.payoutNetwork,'Telecel');
  assert.ok(appRow.payoutPhone);assert.equal(appRow.payoutName,'Apply Biz');
  assert.ok(appRow.submittedAt);assert.ok(appRow.reviewDueAt);
  assert.equal(appRow.verificationStatus,'pending_review');
  assert.ok(!JSON.stringify(appRow).includes('passwordHash'));
  // reject -> rejected; resubmit reopens; approve -> active + verified
  const rej=await call('/api/applications/decision',{method:'POST',headers:A,
    body:{id:appMid,action:'reject',reason:'Blurry card'}});
  assert.equal(rej.data.merchant.status,'rejected');
  assert.equal(rej.data.merchant.verification.status,'rejected');
  await call('/api/verification',{method:'POST',headers:H,
    body:{businessName:'Apply Biz',ghanaCard:'GHA-987654321-0',registration:'REG9'}});
  const me2=await call('/api/auth/me',{headers:H});
  assert.equal(me2.data.merchant.status,'pending');
  assert.equal(me2.data.merchant.verification.status,'pending_review');
  const ok=await call('/api/merchants/decision',{method:'POST',headers:A,
    body:{id:appMid,action:'approve'}});
  assert.equal(ok.data.merchant.status,'active');
  assert.equal(ok.data.merchant.verification.status,'verified');
  apps=await call('/api/applications',{headers:A});
  assert.ok(!apps.data.applications.some(m=>m.id===appMid));
  assert.equal((await call('/api/keys',{method:'POST',headers:H,body:{mode:'live'}})).status,200);
  const links=await call('/api/payment-links',{headers:H});
  assert.equal(links.data.links.find(l=>l.ref===appLinkRef).live,true);
  // live payment now passes approval gate (503 = gateway key unset, honest)
  secrets._reset();
  const pay2=await call('/api/payments',{method:'POST',
    body:{amount:25,phone:'0241234571',network:'MTN',reference:appLinkRef}});
  assert.equal(pay2.status,503);assert.equal(pay2.data.status,'provider_not_configured');
});
test('GATEWAY ADMIN: per-gateway list/key/toggle, Ed25519 no webhook secret, unknown rejected',async()=>{
  const A={'x-admin-token':token};
  assert.equal((await call('/api/gateways')).status,401);
  const g=await call('/api/gateways',{headers:A});
  assert.equal(g.data.gateways.length,2);
  assert.equal(g.data.gateways[0].id,'onewallet');
  assert.equal(g.data.gateways[0].selected,true);
  assert.equal(g.data.gateways[0].enabled,true);
  assert.equal(g.data.gateways[0].apiKey,'missing');
  assert.equal((await call('/api/settings',{method:'PUT',headers:A,
    body:{gateways:{bogus:{enabled:true}}}})).status,400);
  assert.equal((await call('/api/settings',{method:'PUT',headers:A,
    body:{selectedGateway:'bogus'}})).status,400); // never substituted
  assert.equal((await call('/api/secrets',{method:'PUT',headers:A,
    body:{gateway:'bogus',providerApiKey:'x'}})).status,400);
  const sec=await call('/api/secrets',{method:'PUT',headers:A,
    body:{gateway:'onewallet',providerApiKey:'ok_live_opskeyfortests1234567'}});
  assert.equal(sec.data.providerApiKey,'set');
  assert.equal(sec.data.webhookSecret,undefined); // no such field
  assert.ok(!JSON.stringify(sec.data).includes('ok_live_ops')); // value never returned
  const g2=await call('/api/gateways',{headers:A});
  assert.equal(g2.data.gateways[0].apiKey,'set');
  assert.equal(g2.data.gateways[0].webhookSigning,'ed25519');
  assert.equal(g2.data.gateways[0].webhookSecret,undefined);
  secrets._reset();
});
test('REFUNDS: public request, match, duplicate, approve debit once, manual confirm',async()=>{
  const A={'x-admin-token':token},H={'x-merchant-token':appMt};
  ledger.creditDeposit({reference:'OPS-REF-1',amount:200,phone:'0241234572',
    network:'MTN',merchantId:appMid}); // 2% gateway commission -> net 196
  // mismatch leaks nothing (wrong phone, unknown reference: same 404)
  assert.equal((await call('/api/refunds/request',{method:'POST',
    body:{reference:'OPS-REF-1',phone:'0249999999',amount:200,reason:'Other'}})).status,404);
  assert.equal((await call('/api/refunds/request',{method:'POST',
    body:{reference:'NOPE-REF',phone:'0241234572',amount:200,reason:'Other'}})).status,404);
  // amount above paid + bad email refused before any row is created
  assert.equal((await call('/api/refunds/request',{method:'POST',
    body:{reference:'OPS-REF-1',phone:'0241234572',amount:200.01,reason:'Other'}})).status,400);
  assert.equal((await call('/api/refunds/request',{method:'POST',
    body:{reference:'OPS-REF-1',phone:'0241234572',amount:50,reason:'Other',email:'bad'}})).status,400);
  const r=await call('/api/refunds/request',{method:'POST',
    body:{reference:'OPS-REF-1',phone:'0241234572',amount:200,
      reason:'Service not received',details:'Order never arrived',
      email:'Payer@Example.com'}});
  assert.equal(r.status,201);assert.equal(r.data.refund.amount,200);
  assert.equal(r.data.refund.status,'pending');assert.ok(r.data.refund.id);
  assert.equal(r.data.refund.merchantId,undefined); // public shape only
  // duplicate open refund blocked, same ID handed back after match
  const dup=await call('/api/refunds/request',{method:'POST',
    body:{reference:'OPS-REF-1',phone:'0241234572',amount:200,reason:'Other'}});
  assert.equal(dup.status,409);assert.equal(dup.data.alreadyRequested,true);
  assert.equal(dup.data.refund.id,r.data.refund.id);
  // status check: ID + paying phone only
  const st=await call('/api/refunds/status',{method:'POST',
    body:{id:r.data.refund.id,phone:'0241234572'}});
  assert.equal(st.status,200);assert.equal(st.data.refund.status,'pending');
  assert.equal((await call('/api/refunds/status',{method:'POST',
    body:{id:r.data.refund.id,phone:'0249999999'}})).status,404);
  assert.equal((await call('/api/refunds/status',{method:'POST',
    body:{id:'rfd_nope',phone:'0241234572'}})).status,404);
  assert.equal((await call('/api/refunds')).status,401);
  const adminRows=(await call('/api/refunds',{headers:A})).data.refunds;
  const row=adminRows.find(x=>x.id===r.data.refund.id);
  assert.ok(row);assert.equal(row.amount,196); // merchant net debit
  assert.equal(row.charged,200);assert.equal(row.reason,'Service not received');
  assert.equal(row.details,'Order never arrived');
  assert.equal(row.email,'payer@example.com');assert.equal(row.network,'MTN');
  assert.ok(row.business); // merchant business shown to admin
  assert.ok((await call('/api/refunds',{headers:H})).data.refunds.every(x=>x.merchantId===appMid));
  // reject path (admin-created, partial amount)
  ledger.creditDeposit({reference:'OPS-REF-2',amount:100,phone:'0241234573',merchantId:appMid});
  const r2=await call('/api/refunds',{method:'POST',headers:A,
    body:{reference:'OPS-REF-2',amount:40,reason:'Wrong amount'}});
  assert.equal(r2.status,201);assert.equal(r2.data.refund.charged,40);
  assert.equal(r2.data.refund.amount,39.2); // proportional net
  assert.equal((await call('/api/refunds/decision',{method:'POST',headers:H,
    body:{id:r2.data.refund.id,action:'reject'}})).status,401);
  const rej=await call('/api/refunds/decision',{method:'POST',headers:A,
    body:{id:r2.data.refund.id,action:'reject'}});
  assert.equal(rej.data.refund.status,'rejected');
  assert.equal((await call('/api/refunds/decision',{method:'POST',headers:A,
    body:{id:r2.data.refund.id,action:'reject'}})).status,409);
  // confirm before approve refused
  assert.equal((await call('/api/refunds/decision',{method:'POST',headers:A,
    body:{id:r.data.refund.id,action:'confirm_paid'}})).status,409);
  // approve debits merchant net exactly once, no gateway dispatch
  const bal0=ledger.balance();
  const ap=await call('/api/refunds/decision',{method:'POST',headers:A,
    body:{id:r.data.refund.id,action:'approve'}});
  assert.equal(ap.data.status,'approved');
  assert.equal(ledger.balance(),Math.round((bal0-196)*100)/100);
  assert.equal((await call('/api/refunds/decision',{method:'POST',headers:A,
    body:{id:r.data.refund.id,action:'approve'}})).status,409); // no second debit
  assert.equal(ledger.balance(),Math.round((bal0-196)*100)/100);
  assert.equal((await call('/api/refunds/decision',{method:'POST',headers:A,
    body:{id:r.data.refund.id,action:'reject'}})).status,409); // approved cannot reject
  const st2=await call('/api/refunds/status',{method:'POST',
    body:{id:r.data.refund.id,phone:'+233241234572'}});
  assert.equal(st2.data.refund.status,'approved');
  // manual confirm paid: sent, refund ref, still no second debit, idempotent
  const sent=await call('/api/refunds/decision',{method:'POST',headers:A,
    body:{id:r.data.refund.id,action:'confirm_paid'}});
  assert.equal(sent.data.status,'sent');assert.ok(sent.data.refund.refundRef);
  assert.ok(sent.data.refund.paidAt);
  assert.equal(ledger.balance(),Math.round((bal0-196)*100)/100);
  const again=await call('/api/refunds/decision',{method:'POST',headers:A,
    body:{id:r.data.refund.id,action:'confirm_paid'}});
  assert.equal(again.data.alreadyPaid,true);
  assert.equal(ledger.balance(),Math.round((bal0-196)*100)/100);
  // fully refunded payment cannot be refunded again
  assert.equal((await call('/api/refunds/request',{method:'POST',
    body:{reference:'OPS-REF-1',phone:'0241234572',amount:1,reason:'Other'}})).status,400);
});
test('STUCK: 15min+ non-terminal + manual review, recheck credits once',async()=>{
  const A={'x-admin-token':token};
  ops.recordAttempt({intentId:'pi_stuck1',reference:'OPS-STUCK-1',merchantId:appMid,
    amount:100,phone:'0241234574',status:'pending',
    createdAt:new Date(Date.now()-20*60000).toISOString()});
  ops.recordAttempt({intentId:'pi_fresh1',reference:'OPS-FRESH-1',merchantId:appMid,
    amount:10,status:'pending'});
  ops.recordAttempt({intentId:'pi_rev1',reference:'OPS-REV-1',merchantId:appMid,
    amount:10,status:'manual_review'});
  assert.equal((await call('/api/stuck')).status,401);
  const s=await call('/api/stuck',{headers:A});
  const refs=s.data.stuck.map(x=>x.reference);
  assert.ok(refs.includes('OPS-STUCK-1')&&refs.includes('OPS-REV-1'));
  assert.ok(!refs.includes('OPS-FRESH-1'));
  assert.ok(s.data.stuck.find(x=>x.reference==='OPS-STUCK-1').ageMinutes>=20);
  assert.equal((await call('/api/stuck/recheck',{method:'POST',headers:A,
    body:{reference:'NOPE-404'}})).status,404);
  assert.equal((await call('/api/stuck/recheck',{method:'POST',headers:A,
    body:{reference:'OPS-STUCK-1'}})).status,503); // gateway unconfigured, honest
  secrets.set({providerApiKey:'ok_live_'+'b'.repeat(24)});
  const realFetch=global.fetch,bal0=ledger.balance();
  global.fetch=(url,o)=>String(url).includes('onenwallet.com')
    ?Promise.resolve({ok:true,status:200,json:async()=>({id:'pi_stuck1',status:'succeeded',
      reference:'OPS-STUCK-1',merchant_amount:10000,phone:'0241234574',network:'MTN'})})
    :realFetch(url,o);
  try{
    const rc=await call('/api/stuck/recheck',{method:'POST',headers:A,body:{reference:'OPS-STUCK-1'}});
    assert.equal(rc.data.results[0].status,'succeeded');
    assert.equal(rc.data.results[0].credited,true);
    assert.equal(ledger.balance(),Math.round((bal0+98)*100)/100); // 100 - 2%
    const rc2=await call('/api/stuck/recheck',{method:'POST',headers:A,body:{reference:'OPS-STUCK-1'}});
    assert.equal(rc2.data.results[0].credited,false); // dedupe, never twice
    assert.equal(ledger.balance(),Math.round((bal0+98)*100)/100);
  }finally{global.fetch=realFetch;secrets._reset();}
  const s2=await call('/api/stuck',{headers:A});
  assert.ok(!s2.data.stuck.some(x=>x.reference==='OPS-STUCK-1'));
});
test('SETTLEMENTS + SWEEP: timing buckets, sweep pays settled once, log kept',async()=>{
  const A={'x-admin-token':token},H={'x-merchant-token':appMt};
  await call('/api/auth/profile',{method:'PUT',headers:H,
    body:{payoutPhone:'0241234570',network:'MTN',payoutName:'Apply Biz'}});
  const e=ledger.creditDeposit({reference:'OPS-SETTLE-1',amount:500,phone:'0241234575',
    network:'MTN',merchantId:appMid});
  e.at=new Date(Date.now()-2*864e5).toISOString(); // collected 2 days ago, T+1 settled
  assert.equal((await call('/api/settlements')).status,401);
  const mine=await call('/api/settlements',{headers:H});
  assert.equal(mine.data.summary.schedule,'T+1');
  assert.ok(mine.data.settlements.some(x=>x.status==='settled'&&x.net>=490));
  assert.ok(mine.data.settlements.some(x=>x.status==='pending')); // today opens tomorrow
  assert.ok(mine.data.summary.available>=10);
  const avail=mine.data.summary.available;
  const all=await call('/api/settlements?merchantId='+appMid,{headers:A});
  assert.equal(all.data.summary.available,avail);
  assert.equal((await call('/api/sweep/run',{method:'POST',headers:H,body:{}})).status,401);
  const run=await call('/api/sweep/run',{method:'POST',headers:A,body:{}});
  const row=run.data.sweep.merchants.find(x=>x.merchantId===appMid);
  assert.ok(row);assert.equal(row.amount,avail);
  assert.equal(row.status,'pending'); // manual: admin confirms paid, no dispatch
  // second sweep: reserved, nothing left to sweep for this merchant
  const run2=await call('/api/sweep/run',{method:'POST',headers:A,body:{}});
  assert.ok(!run2.data.sweep.merchants.some(x=>x.merchantId===appMid&&x.payoutId));
  const log=await call('/api/sweep-log',{headers:A});
  assert.ok(log.data.sweeps.length>=2);assert.ok(log.data.totals.totalSwept>=avail);
  assert.equal((await call('/api/sweep-log')).status,401);
});
test('ADMIN WITHDRAW: platform commission only, saved MoMo, parked + idempotent',async()=>{
  const A={'x-admin-token':token},H={'x-merchant-token':appMt};
  assert.equal((await call('/api/withdraw')).status,401);
  assert.equal((await call('/api/withdraw',{headers:H})).status,401);
  const w=await call('/api/withdraw',{headers:A});
  assert.ok(w.data.platform.available>5);
  assert.equal(w.data.platform.available,
    Math.round((w.data.platform.feesEarned-w.data.platform.withdrawn)*100)/100);
  await call('/api/settings',{method:'PUT',headers:A,
    body:{adminPayoutPhone:'0241234576',adminPayoutNetwork:'MTN'}});
  const pub=await call('/api/settings');
  assert.equal(pub.data.adminPayoutPhone,undefined); // saved MoMo never public
  assert.equal((await call('/api/withdraw',{method:'POST',headers:A,
    body:{amount:10001}})).status,400); // per-withdrawal cap
  assert.equal((await call('/api/withdraw',{method:'POST',headers:A,
    body:{amount:w.data.platform.available+100}})).status,409); // merchant money untouched
  const idem={'Idempotency-Key':'wd-test-1'};
  const r=await call('/api/withdraw',{method:'POST',headers:{...A,...idem},body:{amount:5}});
  assert.equal(r.data.ok,false); // gateway unconfigured: parked, not faked
  assert.equal(r.data.withdrawal.status,'approved');
  assert.equal(r.data.withdrawal.phone,'0241234576'); // saved MoMo used
  assert.equal(r.data.withdrawal.fee,0); // no commission on platform withdraw
  const replay=await call('/api/withdraw',{method:'POST',headers:{...A,...idem},body:{amount:5}});
  assert.equal(replay.data.withdrawal.id,r.data.withdrawal.id);
  assert.equal(replay.data.idempotentReplay,true);
  const w2=await call('/api/withdraw',{headers:A});
  assert.equal(w2.data.platform.available,
    Math.round((w.data.platform.available-5)*100)/100);
});
test('AUTH MATRIX ops routes unauthenticated = 401',async()=>{
  const cases=[['GET','/api/applications'],['POST','/api/applications/decision'],
    ['GET','/api/gateways'],['GET','/api/refunds'],['POST','/api/refunds'],
    ['POST','/api/refunds/decision'],['GET','/api/stuck'],['POST','/api/stuck/recheck'],
    ['GET','/api/settlements'],['GET','/api/sweep-log'],['POST','/api/sweep/run'],
    ['GET','/api/admin/stats'],
    ['GET','/api/withdraw'],['POST','/api/withdraw'],['GET','/api/admin/withdraw']];
  for(const [m,p] of cases){
    const r=await call(p,{method:m,body:m==='GET'?undefined:{}});
    assert.equal(r.status,401,m+' '+p+' got '+r.status);}
  // public refund request validates, leaks nothing
  assert.equal((await call('/api/refunds/request',{method:'POST',body:{}})).status,400);
});
test('CREDIT: link payment unique ref, confirm poll credits merchant net once',async()=>{
  const H={'x-merchant-token':appMt};
  const link=await call('/api/payment-links',{method:'POST',headers:H,body:{amount:1,desc:'testpament'}});
  assert.equal(link.status,201);const linkRef=link.data.link.ref;
  const bal0=(await call('/api/balances',{headers:H})).data;
  secrets.set({providerApiKey:'ok_live_'+'c'.repeat(24)});
  const realFetch=global.fetch;let createdRef=null;
  global.fetch=(url,o)=>{
    if(!String(url).includes('onenwallet.com'))return realFetch(url,o);
    if(o&&o.method==='POST'){const body=JSON.parse(o.body);createdRef=body.reference;
      return Promise.resolve({ok:true,status:201,json:async()=>({id:'pi_credit1',
        status:'requires_action',reference:body.reference,amount:102,merchant_amount:100,
        fee_charged_to_customer:2,next_action:{type:'await_prompt'}})});}
    return Promise.resolve({ok:true,status:200,json:async()=>({id:'pi_credit1',
      status:'succeeded',reference:createdRef,amount:102,merchant_amount:100,
      fee_charged_to_customer:2})});}; // no phone/network: provider shape
  try{
    const pay=await call('/api/payments',{method:'POST',
      body:{amount:1,phone:'0248774213',network:'MTN',reference:linkRef}});
    assert.equal(pay.status,200,JSON.stringify(pay.data));
    assert.notEqual(pay.data.reference,linkRef); // reusable link, unique attempt
    assert.ok(pay.data.reference.startsWith(linkRef+'-'));
    assert.equal(createdRef,pay.data.reference);
    const q='/api/payments?intentId='+pay.data.intentId+'&intentToken='+pay.data.intentToken;
    const conf=await call(q);
    assert.equal(conf.data.status,'succeeded');
    assert.ok(conf.data.credit.net>0&&conf.data.credit.net<1); // net of commission
    const bal1=(await call('/api/balances',{headers:H})).data;
    assert.equal(bal1.available,Math.round((bal0.available+conf.data.credit.net)*100)/100);
    assert.equal(bal1.byNetwork.find(n=>n.network==='MTN').total,
      Math.round((bal0.byNetwork.find(n=>n.network==='MTN').total+conf.data.credit.net)*100)/100);
    const tx=await call('/api/transactions',{headers:H});
    const entry=tx.data.transactions.find(t=>t.reference===pay.data.reference);
    assert.ok(entry&&entry.merchantId===appMid&&entry.net===conf.data.credit.net);
    // duplicate confirm poll: no double credit
    const conf2=await call(q);
    assert.equal(conf2.data.credit.duplicate,true);
    const bal2=(await call('/api/balances',{headers:H})).data;
    assert.equal(bal2.available,bal1.available);
  }finally{global.fetch=realFetch;secrets._reset();}
});
test('ADMIN STATS: credited payment counted in volume/balance/income/recent',async()=>{
  const A={'x-admin-token':token};
  const before=(await call('/api/admin/stats',{headers:A})).data;
  const credit=ledger.creditDeposit({reference:'STATS-1',amount:1,phone:'0248774213',
    network:'MTN',merchantId:appMid});
  assert.ok(!credit.duplicate&&credit.net>0);
  const st=(await call('/api/admin/stats',{headers:A})).data;
  const r2=n=>Math.round(n*100)/100;
  assert.equal(st.volume30,r2(before.volume30+1)); // gross
  assert.equal(st.gross,r2(before.gross+1));
  assert.equal(st.commission,r2(before.commission+credit.fee));
  assert.equal(st.net,r2(before.net+credit.net));
  assert.equal(st.balance,r2(before.balance+credit.net)); // merchant money held
  assert.equal(st.payments,before.payments+1);
  const row=st.recent.find(x=>x.reference==='STATS-1');
  assert.ok(row&&row.kind==='deposit'&&row.gross===1&&row.net===credit.net&&row.merchant);
  assert.ok(st.transactions.some(x=>x.reference==='STATS-1')); // income chart source
  // duplicate credit changes nothing
  ledger.creditDeposit({reference:'STATS-1',amount:1,merchantId:appMid});
  const st2=(await call('/api/admin/stats',{headers:A})).data;
  assert.equal(st2.volume30,st.volume30);assert.equal(st2.balance,st.balance);
});
test('PAY errors exact: provider code surfaced, embedded=checkout, GH₵5,000 cap',async()=>{
  // Above Ghana cap: refused locally, provider never called
  let r=await call('/api/payments',{method:'POST',
    body:{amount:5001,phone:'0241234599',network:'MTN',reference:'CAP-1'}});
  assert.equal(r.status,400);assert.equal(r.data.error.code,'amount_above_maximum');
  secrets.set({providerApiKey:'ok_live_'+'d'.repeat(24)});
  const realFetch=global.fetch;let mode='inprogress';
  global.fetch=(url,o)=>{
    if(!String(url).includes('onenwallet.com'))return realFetch(url,o);
    const body=JSON.parse(o.body);
    if(mode==='inprogress')return Promise.resolve({ok:false,status:429,
      json:async()=>({error:{code:'payment_in_progress',
        message:'A prompt is already live for that number.',retry_after_seconds:240}})});
    if(mode==='embedded')return Promise.resolve({ok:true,status:201,
      json:async()=>({id:'pi_emb1',status:'requires_action',reference:body.reference,
        amount:102,merchant_amount:100,fee_charged_to_customer:2,
        checkout_url:'https://www.onenwallet.com/checkout/pi_emb1',
        next_action:{type:'embedded'}})});
    return Promise.resolve({ok:true,status:201,
      json:async()=>({id:'pi_weird1',status:'requires_action',reference:body.reference,
        amount:102,merchant_amount:100,fee_charged_to_customer:2,
        next_action:{type:'carrier_pigeon'}})});};
  try{
    r=await call('/api/payments',{method:'POST',
      body:{amount:1,phone:'0241234598',network:'MTN',reference:'ERR-1'}});
    assert.equal(r.status,429);
    assert.equal(r.data.error.code,'payment_in_progress');
    assert.equal(r.data.error.retry_after_seconds,240);
    mode='embedded';
    r=await call('/api/payments',{method:'POST',
      body:{amount:1,phone:'0241234597',network:'Telecel',reference:'EMB-1'}});
    assert.equal(r.status,200,JSON.stringify(r.data));
    assert.equal(r.data.status,'checkout_required'); // never fake prompt_sent
    assert.match(r.data.checkoutUrl,/onenwallet\.com\/checkout/);
    mode='weird';
    r=await call('/api/payments',{method:'POST',
      body:{amount:1,phone:'0241234596',network:'AirtelTigo',reference:'WEIRD-1'}});
    assert.equal(r.status,502);
    assert.equal(r.data.error.code,'unexpected_next_action');
  }finally{global.fetch=realFetch;secrets._reset();}
});

test('MANUAL PAYOUTS: deduct on request, confirm paid no double, reject refunds',async()=>{
  const A={'x-admin-token':token},H={'x-merchant-token':globalThis.__mt};
  ledger.creditDeposit({reference:'PO-SEED-2',amount:1000,phone:'0241234567',
    network:'MTN',merchantId:globalThis.__mid});
  const bal0=(await call('/api/balances',{headers:H})).data.available;
  // over balance refused, nothing deducted
  const over=await call('/api/payouts',{method:'POST',headers:H,
    body:{amount:bal0+100,phone:'0241234567',network:'MTN',name:'Test Shop'}});
  assert.equal(over.status,409);
  assert.equal((await call('/api/balances',{headers:H})).data.available,bal0);
  // request deducts immediately, pending, all admin details present
  const po=await call('/api/payouts',{method:'POST',headers:H,
    body:{amount:200,phone:'0241234567',network:'MTN',name:'Test Shop'}});
  assert.equal(po.status,200,JSON.stringify(po.data));
  assert.equal(po.data.status,'pending');
  assert.ok(po.data.fee>0);assert.equal(po.data.net,Math.round((200-po.data.fee)*100)/100);
  assert.equal(po.data.balanceAfter,Math.round((bal0-200)*100)/100);
  assert.equal((await call('/api/balances',{headers:H})).data.available,po.data.balanceAfter);
  // admin notified: bell counts + panel entry with amount/merchant/number
  let notes=await call('/api/notifications',{headers:A});
  assert.ok(notes.data.counts.withdrawals>=1);
  assert.equal(notes.data.counts.total,
    notes.data.counts.withdrawals+notes.data.counts.applications+notes.data.counts.refunds);
  const wn=notes.data.notifications.find(n=>n.kind==='withdrawal'&&n.refId===po.data.id);
  assert.ok(wn&&!wn.read&&wn.href==='/admin/payouts');
  assert.match(wn.body,/200\.00/);assert.match(wn.body,/0241234567/);
  const wBefore=notes.data.counts.withdrawals;
  const adminList=await call('/api/payouts',{headers:A});
  const row=adminList.data.find(x=>x.id===po.data.id);
  for(const k of ['amount','fee','net','phone','payoutName','network','business','email','requestedAt','balanceAfter'])
    assert.ok(row[k]!==undefined&&row[k]!=='',k);
  // approve = confirm paid, no gateway fields, idempotent no double
  const ap=await call('/api/payouts/decision',{method:'POST',headers:A,
    body:{id:po.data.id,action:'approve'}});
  assert.equal(ap.data.status,'paid');assert.ok(ap.data.paidAt);
  assert.equal(ap.data.providerId,undefined);
  const ap2=await call('/api/payouts/decision',{method:'POST',headers:A,
    body:{id:po.data.id,action:'approve'}});
  assert.equal(ap2.data.status,'paid');
  assert.equal((await call('/api/balances',{headers:H})).data.available,po.data.balanceAfter);
  // approve clears the admin withdrawal notification + count drops
  notes=await call('/api/notifications',{headers:A});
  assert.equal(notes.data.counts.withdrawals,wBefore-1);
  assert.equal(notes.data.notifications
    .find(n=>n.kind==='withdrawal'&&n.refId===po.data.id).read,true);
  // paid cannot be rejected/refunded
  assert.equal((await call('/api/payouts/decision',{method:'POST',headers:A,
    body:{id:po.data.id,action:'reject'}})).status,409);
  // second request then reject refunds in full, idempotent
  const po2=await call('/api/payouts',{method:'POST',headers:H,body:{amount:50}});
  assert.equal(po2.data.status,'pending');
  assert.equal((await call('/api/balances',{headers:H})).data.available,
    Math.round((po.data.balanceAfter-50)*100)/100);
  const rj=await call('/api/payouts/decision',{method:'POST',headers:A,
    body:{id:po2.data.id,action:'reject'}});
  assert.equal(rj.data.status,'rejected');assert.ok(rj.data.refundedAt);
  assert.equal((await call('/api/balances',{headers:H})).data.available,po.data.balanceAfter);
  notes=await call('/api/notifications',{headers:A});
  assert.equal(notes.data.notifications
    .find(n=>n.kind==='withdrawal'&&n.refId===po2.data.id).read,true);
  const rj2=await call('/api/payouts/decision',{method:'POST',headers:A,
    body:{id:po2.data.id,action:'reject'}});
  assert.equal(rj2.data.status,'rejected');
  assert.equal((await call('/api/balances',{headers:H})).data.available,po.data.balanceAfter);
  // merchant history shows pending/paid/rejected states
  const mine=await call('/api/payouts',{headers:H});
  assert.ok(mine.data.some(x=>x.id===po.data.id&&x.status==='paid'));
  assert.ok(mine.data.some(x=>x.id===po2.data.id&&x.status==='rejected'));
});

test('ARKESEL SMS: config masked, template, send once, duplicate no second, disabled no send',async()=>{
  const sms=require('../lib/sms');const A={'x-admin-token':token};
  // admin-only + key never returned
  assert.equal((await call('/api/sms')).status,401);
  assert.equal((await call('/api/sms/log')).status,401);
  assert.equal((await call('/api/sms/test',{method:'POST',body:{phone:'0241234567'}})).status,401);
  let r=await call('/api/sms',{method:'PUT',headers:A,body:{enabled:true,
    sender:'InstantPay',arkeselApiKey:'ark-test-key-1234567890',
    template:'Paid GH₵{amount} to {business} ref {reference} {network} {phone} {date}'}});
  assert.equal(r.status,200,JSON.stringify(r.data));
  assert.equal(r.data.keySet,true);
  assert.ok(!JSON.stringify(r.data).includes('ark-test-key'));
  r=await call('/api/sms',{headers:A});
  assert.ok(!JSON.stringify(r.data).includes('ark-test-key'));
  // public settings leak neither sms config nor key; merchant cannot read it
  const pub=await call('/api/settings');assert.equal(pub.data.sms,undefined);
  assert.ok(!JSON.stringify(pub.data).includes('ark-test-key'));
  assert.equal((await call('/api/sms',{headers:{'x-merchant-token':globalThis.__mt}})).status,401);
  // sender >11 refused (Arkesel documented limit)
  assert.equal((await call('/api/sms',{method:'PUT',headers:A,
    body:{sender:'InstantPayLong'}})).status,400);
  // template render exact
  assert.equal(sms.renderTemplate('GH₵{amount} {business} {reference} {network}',
    {amount:'50.00',business:'Test Shop',reference:'IP-1',network:'MTN'}),
    'GH₵50.00 Test Shop IP-1 MTN');
  assert.equal(sms.intlPhone('0241234567'),'+233241234567');
  assert.equal(sms.maskPhone('0241234567'),'0241•••567');
  // mocked Arkesel: documented endpoint/header/body shape
  const sends=[];
  sms._setFetch(async(url,o)=>{sends.push({url,headers:o.headers,body:JSON.parse(o.body)});
    return {ok:true,status:200,json:async()=>({status:'success',
      data:[{recipient:'+233241234567',id:'sms-id-1'}]})};});
  try{
    const one=await sms.sendPaymentSms({reference:'SMS-REF-1',amount:50,
      phone:'0241234567',network:'MTN',business:'Test Shop'});
    assert.equal(one.status,'sent');assert.equal(sends.length,1);
    assert.equal(sends[0].url,'https://sms.arkesel.com/api/v2/sms/send');
    assert.equal(sends[0].headers['api-key'],'ark-test-key-1234567890');
    assert.equal(sends[0].body.sender,'InstantPay');
    assert.deepEqual(sends[0].body.recipients,['+233241234567']);
    assert.match(sends[0].body.message,/Paid GH₵50\.00 to Test Shop ref SMS-REF-1 MTN 0241234567/);
    // duplicate confirmation / webhook path: no second SMS
    const dup=await sms.sendPaymentSms({reference:'SMS-REF-1',amount:50,
      phone:'0241234567',network:'MTN',business:'Test Shop'});
    assert.equal(dup.duplicate,true);assert.equal(sends.length,1);
    // concurrent race: claim-before-send, still one
    await Promise.all([1,2,3].map(()=>sms.sendPaymentSms({reference:'SMS-REF-2',
      amount:5,phone:'0241234567',network:'MTN',business:'Test Shop'})));
    assert.equal(sends.length,2);
    // disabled: no send
    await call('/api/sms',{method:'PUT',headers:A,body:{enabled:false}});
    const off=await sms.sendPaymentSms({reference:'SMS-REF-3',amount:5,
      phone:'0241234567',network:'MTN',business:'Test Shop'});
    assert.equal(off.skipped,'disabled');assert.equal(sends.length,2);
    // sample SMS still works while off: editable sample data, sandbox flag,
    // exact rendered message, detailed result, log entry
    r=await call('/api/sms/test',{method:'POST',headers:A,
      body:{phone:'0241234567',sandbox:true,
        sample:{amount:'75.50',business:'Ama Store',reference:'IP-SAMPLE1',
          network:'Telecel'}}});
    assert.equal(r.status,200,JSON.stringify(r.data));assert.equal(r.data.ok,true);
    assert.equal(sends.at(-1).body.sandbox,true);
    assert.match(sends.at(-1).body.message,
      /Paid GH₵75\.50 to Ama Store ref IP-SAMPLE1 Telecel 0241234567/);
    assert.equal(r.data.renderedMessage,sends.at(-1).body.message);
    assert.equal(r.data.providerId,'sms-id-1');assert.equal(r.data.code,'success');
    assert.equal(r.data.status,200);assert.equal(r.data.sandbox,true);
    assert.equal(r.data.recipient,'0241•••567');
    assert.equal(r.data.reference,'IP-SAMPLE1');assert.ok(r.data.at);
    assert.ok(r.data.chars>0&&r.data.segments>=1);
    assert.match(r.data.message,/not billed, not delivered/);
    r=await call('/api/sms/log',{headers:A});
    const srow=r.data.log.find(x=>x.reference==='IP-SAMPLE1');
    assert.ok(srow);assert.equal(srow.kind,'test');assert.equal(srow.status,'sent');
    assert.equal(srow.providerId,'sms-id-1');assert.equal(srow.sandbox,true);
    // log: masked number, status, code; no key anywhere
    r=await call('/api/sms/log',{headers:A});
    const row=r.data.log.find(x=>x.reference==='SMS-REF-1');
    assert.ok(row);assert.equal(row.phone,'0241•••567');
    assert.equal(row.status,'sent');assert.equal(row.code,'success');
    assert.ok(!JSON.stringify(r.data).includes('ark-test-key'));
    assert.ok(!JSON.stringify(r.data).includes('0241234567'));
  }finally{sms._setFetch(null);}
  // failure logged, credit path unblocked, retry on next confirmation succeeds once
  await call('/api/sms',{method:'PUT',headers:A,body:{enabled:true}});
  let n=0;
  sms._setFetch(async()=>{n++;
    return n===1?{ok:false,status:402,json:async()=>({status:'error',message:'Insufficient balance'})}
      :{ok:true,status:200,json:async()=>({status:'success',data:[{recipient:'+233241234567',id:'sms-id-2'}]})};});
  try{
    const f=await sms.sendPaymentSms({reference:'SMS-REF-4',amount:5,
      phone:'0241234567',network:'MTN',business:'Test Shop'});
    assert.equal(f.status,'failed');
    const ok=await sms.sendPaymentSms({reference:'SMS-REF-4',amount:5,
      phone:'0241234567',network:'MTN',business:'Test Shop'});
    assert.equal(ok.status,'sent');assert.equal(n,2);
    const again=await sms.sendPaymentSms({reference:'SMS-REF-4',amount:5,
      phone:'0241234567',network:'MTN',business:'Test Shop'});
    assert.equal(again.duplicate,true);assert.equal(n,2);
    // failed sample: honest result panel data + failed log entry
    sms._setFetch(async()=>({ok:false,status:402,
      json:async()=>({status:'error',message:'Insufficient balance'})}));
    r=await call('/api/sms/test',{method:'POST',headers:A,
      body:{phone:'0241234567',sandbox:false,
        sample:{amount:10,business:'Ama Store',reference:'IP-SAMPLE2',
          network:'MTN'}}});
    assert.equal(r.status,400);assert.equal(r.data.ok,false);
    assert.equal(r.data.status,402);assert.equal(r.data.sandbox,false);
    assert.match(r.data.message,/Insufficient balance/);
    assert.match(r.data.renderedMessage,/Paid GH₵10\.00 to Ama Store/);
    r=await call('/api/sms/log',{headers:A});
    const frow=r.data.log.find(x=>x.reference==='IP-SAMPLE2');
    assert.ok(frow);assert.equal(frow.status,'failed');
    assert.equal(frow.providerStatus,402);
  }finally{sms._setFetch(null);
    await call('/api/sms',{method:'PUT',headers:A,body:{enabled:false}});secrets._reset();}
});

test('DUTCHAPI: toggle active, quote+prompt, confirm/webhook credit net once',async()=>{
  const A={'x-admin-token':token};
  secrets.set({dutchApiKey:'dapi_live_testkey123',dutchBusinessId:'biz-test',
    dutchWebhookSecret:'whsec_dutch_test'});
  let r=await call('/api/settings',{method:'PUT',headers:A,
    body:{selectedGateway:'dutchapi',gateways:{dutchapi:{enabled:true,commissionPct:null}}}});
  assert.equal(r.data.selectedGateway,'dutchapi');
  assert.ok(r.data.gateways.onewallet); // adding never removes One Wallet
  const g=await call('/api/gateways',{headers:A});
  const dg=g.data.gateways.find(x=>x.id==='dutchapi');
  assert.equal(dg.selected,true);assert.equal(dg.apiKey,'set');
  assert.equal(dg.webhookSecret,'set');assert.equal(dg.webhookSigning,'hmac-sha256');
  assert.ok(!JSON.stringify(g.data).includes('dapi_live_testkey'));
  const realFetch=global.fetch;const calls=[];
  global.fetch=(url,o={})=>{const u=String(url);
    if(!u.includes('production.dutchapi.co'))return realFetch(url,o);
    calls.push({u,headers:o.headers,body:o.body?JSON.parse(o.body):null});
    const json=(status,data)=>Promise.resolve({ok:status<300,status,
      json:async()=>data});
    if(u.endsWith('/v1/ping'))return json(200,{ok:true});
    if(u.endsWith('/collections/quote'))
      return json(200,{amount:100,currency:'GHS',you_receive:96.75,
        fees:{dutchFee:3.25,totalFee:3.25}});
    if(u.endsWith('/v1/collections'))
      return json(201,{id:'col_test1',status:'processing',amount:100,
        currency:'GHS',fee:3.25,method:'mobile_money',country:'GH'});
    if(u.includes('/v1/collections/col_test1'))
      return json(200,{id:'col_test1',status:'completed',amount:100,
        currency:'GHS',fee:3.25,payment_details:{expected_credit:96.75}});
    return json(404,{error:'route_not_found',message:'no route'});};
  try{
    r=await call('/api/gateways/test',{method:'POST',headers:A,body:{gateway:'dutchapi'}});
    assert.equal(r.data.ok,true);
    r=await call('/api/payments',{method:'POST',
      body:{amount:100,phone:'0241234599',network:'MTN',reference:'DUTCH-1'}});
    assert.equal(r.status,200);assert.equal(r.data.status,'prompt_sent');
    assert.equal(r.data.intentId,'col_test1');
    const create=calls.find(c=>c.u.endsWith('/v1/collections'));
    assert.equal(create.headers.Authorization,'Bearer dapi_live_testkey123');
    assert.equal(create.headers['X-Business-Id'],'biz-test');
    assert.ok(create.headers['Idempotency-Key']);
    assert.equal(create.body.network,undefined); // docs: do not send network
    assert.equal(create.body.phone,'+233241234599');
    assert.ok(calls.some(c=>c.u.endsWith('/collections/quote'))); // quote first
    const bal0=ledger.balance();
    const conf=await call('/api/payments?intentId=col_test1&intentToken='+
      encodeURIComponent(r.data.intentToken));
    assert.equal(conf.data.status,'succeeded');
    assert.equal(conf.data.credit.net,95.3); // 96.75 - 1.5% InstantPay fee
    const dup=await call('/api/payments?intentId=col_test1&intentToken='+
      encodeURIComponent(r.data.intentToken));
    assert.equal(dup.data.credit.duplicate,true);
    assert.equal(ledger.balance(),Math.round((bal0+95.3)*100)/100);
    // signed webhook duplicate event: no second credit
    const evt={id:'evt_dutch1',type:'collection.received',data:{id:'col_test1'}};
    const raw=JSON.stringify(evt),t=String(Math.floor(Date.now()/1000));
    const sig=crypto.createHmac('sha256','whsec_dutch_test')
      .update(t+'.'+raw).digest('hex');
    const send=()=>realFetch(base+'/api/webhook',{method:'POST',headers:{
      'Content-Type':'application/json','x-dutch-event':'collection.received',
      'x-dutch-signature':'t='+t+',v1='+sig},body:raw});
    assert.equal((await send()).status,200);
    const wd=await send();assert.equal((await wd.json()).duplicate,true);
    assert.equal(ledger.balance(),Math.round((bal0+95.3)*100)/100);
    // bad signature rejected
    const bad=await realFetch(base+'/api/webhook',{method:'POST',headers:{
      'Content-Type':'application/json','x-dutch-event':'collection.received',
      'x-dutch-signature':'t='+t+',v1=deadbeef'},body:raw});
    assert.equal(bad.status,401);
  }finally{global.fetch=realFetch;
    await call('/api/settings',{method:'PUT',headers:A,
      body:{selectedGateway:'onewallet',gateways:{onewallet:{enabled:true,commissionPct:2}}}});
    secrets._reset();}
});

test('COMMISSION: admin 5% saves, reloads, merchant credit fee 5 net 95',async()=>{
  const A={'x-admin-token':token};
  // Partial save: commission only, enabled/selected preserved.
  let r=await call('/api/settings',{method:'PUT',headers:A,body:{
    selectedGateway:'dutchapi',
    gateways:{dutchapi:{enabled:true,commissionPct:10},
      onewallet:{enabled:true,commissionPct:10}}}});
  assert.equal(r.data.gateways.dutchapi.commissionPct,10);
  r=await call('/api/settings',{method:'PUT',headers:A,
    body:{gateways:{dutchapi:{commissionPct:5}}}});
  assert.equal(r.data.gateways.dutchapi.commissionPct,5);
  assert.equal(r.data.gateways.dutchapi.enabled,true); // not flipped off
  assert.equal(r.data.gateways.onewallet.commissionPct,10); // untouched
  const reload=await call('/api/settings',{headers:A});
  assert.equal(reload.data.gateways.dutchapi.commissionPct,5); // reload shows 5
  // GH100 credit on DutchAPI: fee exactly 5, net 95 — even after admin
  // switches selected gateway back to One Wallet (10%) before confirm.
  await call('/api/settings',{method:'PUT',headers:A,
    body:{selectedGateway:'onewallet'}});
  const credit=ledger.creditDeposit({reference:'COMM-5PCT-1',amount:100,
    merchantId:'comm-merchant',gateway:'dutchapi',commissionPct:5,
    phone:'0241234601',network:'MTN'});
  assert.equal(credit.fee,5);assert.equal(credit.net,95);
  assert.equal(credit.commissionPct,5);assert.equal(credit.gateway,'dutchapi');
  // No snapshot: attempt gateway rate (5) beats selected gateway (10).
  const credit2=ledger.creditDeposit({reference:'COMM-5PCT-2',amount:100,
    merchantId:'comm-merchant',gateway:'dutchapi',
    phone:'0241234601',network:'MTN'});
  assert.equal(credit2.fee,5);assert.equal(credit2.net,95);
  // Merchant override still wins over gateway.
  await call('/api/settings',{method:'PUT',headers:A,
    body:{merchantCommissions:{'comm-merchant':{depositPct:3}}}});
  const credit3=ledger.creditDeposit({reference:'COMM-5PCT-3',amount:100,
    merchantId:'comm-merchant',gateway:'dutchapi',
    phone:'0241234601',network:'MTN'});
  assert.equal(credit3.fee,3);assert.equal(credit3.net,97);
  // Merchant merge: removing one keeps others; restore defaults.
  await call('/api/settings',{method:'PUT',headers:A,
    body:{merchantCommissions:{'comm-merchant':null},
      gateways:{onewallet:{enabled:true,commissionPct:2},
        dutchapi:{enabled:false,commissionPct:null}},
      selectedGateway:'onewallet'}});
});

test('DUTCH DEDUCTION: provider fee never deducted twice, 5% on credit only',async()=>{
  const dutch=require('../lib/dutch');
  // Ghana docs shape: fee added on top. amount 100, fee 10,
  // send_amount 110, expected_credit 100.
  let bd=dutch.breakdown({amount:100,fee:10,send_amount:110,
    expected_credit:100},{amount:100});
  assert.equal(bd.providerCredit,100);assert.equal(bd.providerFee,10);
  assert.equal(bd.customerPaid,110);
  // Create/confirm shape with no expected_credit: credit is the
  // requested amount, NOT amount-fee (the ~20% double-deduction bug).
  bd=dutch.breakdown({amount:100,fee:10},{amount:100});
  assert.equal(bd.providerCredit,100);assert.equal(bd.customerPaid,110);
  // Deducted-credit shape: expected_credit 90 wins as-is.
  bd=dutch.breakdown({amount:100,fee:10,
    payment_details:{expected_credit:90}},{amount:100});
  assert.equal(bd.providerCredit,90);assert.equal(bd.customerPaid,100);
  // Exact example: GH100, Dutch fee 10, credit 90, InstantPay 5%
  // = 4.50, merchant net 85.50, total deducted 14.50 — never 20.
  const c1=ledger.creditDeposit({reference:'DUTCH-DED-1',amount:90,
    merchantId:'ded-merchant',gateway:'dutchapi',commissionPct:5,
    customerPaid:100,providerFee:10,providerCredit:90,requestedAmount:100,
    phone:'0241234602',network:'MTN'});
  assert.equal(c1.fee,4.5);assert.equal(c1.net,85.5);
  assert.equal(c1.providerFee,10);assert.equal(c1.customerPaid,100);
  assert.equal(Math.round((100-c1.net)*100)/100,14.5);
  // On-top example: credit 100, InstantPay 5% = 5, net 95.
  const c2=ledger.creditDeposit({reference:'DUTCH-DED-2',amount:100,
    merchantId:'ded-merchant',gateway:'dutchapi',commissionPct:5,
    customerPaid:110,providerFee:10,providerCredit:100,requestedAmount:100,
    phone:'0241234602',network:'MTN'});
  assert.equal(c2.fee,5);assert.equal(c2.net,95);
  // One Wallet unchanged: merchant_amount basis, no provider fee fields.
  const c3=ledger.creditDeposit({reference:'OW-DED-1',amount:100,
    merchantId:'ded-merchant',gateway:'onewallet',commissionPct:5,
    phone:'0241234602',network:'MTN'});
  assert.equal(c3.fee,5);assert.equal(c3.net,95);assert.equal(c3.providerFee,null);
});

test('DUTCH DEDUCTION E2E: Ghana quote/create/confirm, admin 5% net 95',async()=>{
  const A={'x-admin-token':token};
  secrets.set({dutchApiKey:'dapi_live_testkey123',dutchBusinessId:'biz-test',
    dutchWebhookSecret:'whsec_dutch_test'});
  await call('/api/settings',{method:'PUT',headers:A,body:{
    selectedGateway:'dutchapi',
    gateways:{dutchapi:{enabled:true,commissionPct:5},
      onewallet:{enabled:true,commissionPct:5}}}});
  const realFetch=global.fetch;
  global.fetch=(url,o={})=>{const u=String(url);
    if(!u.includes('production.dutchapi.co'))return realFetch(url,o);
    const json=(status,data)=>Promise.resolve({ok:status<300,status,
      json:async()=>data});
    if(u.endsWith('/collections/quote'))
      return json(200,{amount:100,currency:'GHS',fee:10,fee_percent:10,
        send_amount:110,expected_credit:100,method:'mobile_money'});
    if(u.endsWith('/v1/collections'))
      return json(201,{id:'col_ded1',status:'processing',amount:100,
        currency:'GHS',fee:10,method:'mobile_money',country:'GH'});
    if(u.includes('/v1/collections/col_ded1'))
      return json(200,{id:'col_ded1',status:'completed',amount:100,
        currency:'GHS',fee:10,method:'mobile_money',country:'GH'});
    return json(404,{error:'route_not_found',message:'no route'});};
  try{
    const r=await call('/api/payments',{method:'POST',
      body:{amount:100,phone:'0241234603',network:'MTN',reference:'DUTCH-DED-E2E'}});
    assert.equal(r.data.status,'prompt_sent');
    assert.equal(r.data.customerPays,110);assert.equal(r.data.providerFee,10);
    assert.equal(r.data.providerCredit,100);
    assert.equal(r.data.fee,5);assert.equal(r.data.net,95);
    const conf=await call('/api/payments?intentId=col_ded1&intentToken='+
      encodeURIComponent(r.data.intentToken));
    assert.equal(conf.data.status,'succeeded');
    assert.equal(conf.data.credit.net,95); // not 85.50, not 80
    const entry=ledger.entries().find(e=>e.reference==='DUTCH-DED-E2E');
    assert.equal(entry.gross,100);assert.equal(entry.fee,5);
    assert.equal(entry.net,95);assert.equal(entry.providerFee,10);
    assert.equal(entry.customerPaid,110);assert.equal(entry.commissionPct,5);
  }finally{global.fetch=realFetch;
    await call('/api/settings',{method:'PUT',headers:A,body:{
      selectedGateway:'onewallet',
      gateways:{onewallet:{enabled:true,commissionPct:2},
        dutchapi:{enabled:false,commissionPct:null}}}});
    secrets._reset();}
});
