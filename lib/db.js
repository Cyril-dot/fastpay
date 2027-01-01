// Postgres persistence via DATABASE_URL (pg). Auto-creates tables and
// write-through snapshots every 2s when state changes; loads on boot.
// No DATABASE_URL -> in-memory fallback with a LOUD warning (accounts lost
// on restart). Snapshot rows keep the in-memory modules as source of truth
// in-process while surviving Render restarts/redeploys.
const crypto=require('crypto');
const {env}=require('./env');
const merchants=require('./merchants'),store=require('./store'),
 apikeys=require('./apikeys'),secrets=require('./secrets'),
 data=require('./data'),ledger=require('./ledger'),ops=require('./ops'),auth=require('./auth'),sms=require('./sms');
let pool=null,lastHash='',ready=null,persistChain=Promise.resolve();
const snapshot=()=>({
 merchants:merchants._all(),
 settings:{settings:store.getSettings(),payouts:store.payouts,secrets:secrets._all(),tokenSecret:auth.TOKEN_SECRET},
 api_keys:apikeys._all(),
 payment_links:{links:data.links,invoices:data.invoices,customers:data.customers,
  team:data.team,notifications:data.notifications,
  paymentOwners:[...data.paymentOwners.entries()],ledger:ledger.entries(),
  ops:{refunds:ops.refunds,sweeps:ops.sweeps,attempts:ops.attempts},smsLog:sms.log.slice(0,500)}});
function restore(s){
 if(!s)return;
 merchants._restore(s.merchants);
 if(s.settings){if(s.settings.settings)store.setSettings(s.settings.settings);
  if(Array.isArray(s.settings.payouts)){store.payouts.length=0;store.payouts.push(...s.settings.payouts);}
  secrets._restore(s.settings.secrets);auth.setTokenSecret(s.settings.tokenSecret);}
 apikeys._restore(s.api_keys);
 const d=s.payment_links||{};
 for(const k of ['links','invoices','customers','team','notifications'])
  if(Array.isArray(d[k])){data[k].length=0;data[k].push(...d[k]);}
 data.paymentOwners.clear();
 for(const [k,v] of d.paymentOwners||[])data.paymentOwners.set(k,v);
 for(const l of data.links)if(!data.paymentOwners.has(l.ref))data.paymentOwners.set(l.ref,l.merchantId);
 for(const i of data.invoices)if(!data.paymentOwners.has(i.ref))data.paymentOwners.set(i.ref,i.merchantId);
 ledger._restore(d.ledger);ops._restore(d.ops);sms._restore(d.smsLog);}
// Serialized: concurrent snapshots must never commit out of order — an
// older snapshot overwriting a newer one silently deletes fresh API keys.
function persist(){
 persistChain=persistChain.then(()=>persistOnce()).catch(()=>false);
 return persistChain;}
async function persistOnce(){
 if(!pool)return false;
 const s=snapshot(),json=JSON.stringify(s);
 const h=crypto.createHash('sha256').update(json).digest('hex');
 if(h===lastHash)return;
 const client=await pool.connect();
 try{await client.query('BEGIN');
  for(const [table,val] of Object.entries(s))
   await client.query(
    `INSERT INTO ${table}(id,data) VALUES('__snapshot__',$1)
     ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data`,[JSON.stringify(val)]);
  await client.query('COMMIT');lastHash=h;return true;
 }catch(e){await client.query('ROLLBACK').catch(()=>{});
  console.error('DB persist failed:',e.message);return false;}
 finally{client.release();}}
function init(){
 if(ready)return ready;
 ready=(async()=>{
  if(!env.databaseUrl&&!env.directDatabaseUrl){
   console.warn('WARNING: DATABASE_URL/DIRECT_DATABASE_URL not set — IN-MEMORY store, accounts/settings/keys will be LOST on restart. Set both on Render NOW.');
   return false;}
  try{
   const {Pool}=require('pg');
   const ssl=u=>/localhost|127\.0\.0\.1/.test(u)?false:{rejectUnauthorized:false};
   // DDL/migrations on the DIRECT connection (poolers can block DDL),
   // runtime reads/writes on the pooled DATABASE_URL.
   const ddl=new Pool({connectionString:env.directDatabaseUrl||env.databaseUrl,
    ssl:ssl(env.directDatabaseUrl||env.databaseUrl),max:1});
   for(const t of ['merchants','settings','api_keys','payment_links'])
    await ddl.query(`CREATE TABLE IF NOT EXISTS ${t}(id TEXT PRIMARY KEY,data JSONB NOT NULL,updated_at TIMESTAMPTZ DEFAULT now())`);
   await ddl.end();
   pool=new Pool({connectionString:env.databaseUrl||env.directDatabaseUrl,
    ssl:ssl(env.databaseUrl||env.directDatabaseUrl)});
   const s={};
   for(const t of ['merchants','settings','api_keys','payment_links']){
    const r=await pool.query(`SELECT data FROM ${t} WHERE id='__snapshot__'`);
    if(r.rows[0])s[t]=r.rows[0].data;}
   restore(s);
   lastHash=crypto.createHash('sha256').update(JSON.stringify(snapshot())).digest('hex');
   setInterval(()=>persist().catch(e=>console.error('DB persist failed:',e.message)),2000).unref();
   const flush=()=>persist().finally(()=>process.exit(0));
   process.once('SIGTERM',flush);process.once('SIGINT',flush);
   console.log('Postgres persistence ON (merchants/settings/api_keys/payment_links)');
   return true;
  }catch(e){pool=null;
   console.error('WARNING: DATABASE_URL/DIRECT_DATABASE_URL set but Postgres unavailable ('+e.message+') — IN-MEMORY fallback, data lost on restart.');
   return false;}
 })();
 return ready;}
module.exports={init,persist,snapshot,restore,get enabled(){return !!pool;}};
