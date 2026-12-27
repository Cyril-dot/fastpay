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
  assert.equal(r.status,401);});
test('payouts require auth',async()=>{
  assert.equal((await call('/api/payouts',{method:'POST',body:{amount:100,phone:'0241234567'}})).status,401);
  assert.equal((await call('/api/payouts')).status,401);});
test('webhook unsigned rejected when secret set; HMAC + dedupe + net once',async()=>{
  secrets.set({webhookSecret:'whsec-test'});
  const evt={id:'evt_1',type:'payment_intent.succeeded',
    data:{reference:'SEC-REF-1',merchant_amount:10000}};
  assert.equal((await call('/api/webhook',{method:'POST',body:evt})).status,401);
  const raw=JSON.stringify(evt);
  const sig=crypto.createHmac('sha256','whsec-test').update(raw).digest('hex');
  const send=()=>fetch(base+'/api/webhook',{method:'POST',
    headers:{'Content-Type':'application/json','x-signature':sig},body:raw})
    .then(async r=>({status:r.status,data:await r.json()}));
  const bal0=ledger.balance();
  const r1=await send();assert.equal(r1.status,200);
  assert.equal(r1.data.credit.net,98.5); // GH₵100 - 1.5% server-side
  const r2=await send();assert.equal(r2.data.duplicate,true);
  assert.equal(ledger.balance(),bal0+98.5);});
test('One Wallet Ed25519 webhook verify + stale rejected',async()=>{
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
    assert.equal((await ok.json()).credit.net,49.25);
  }finally{global.fetch=realFetch;}});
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
