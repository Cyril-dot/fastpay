// Single source of truth for env. Set once on Railway, every part reads from here.
const env={
  // Service
  port: process.env.PORT||3000,
  corsOrigin: process.env.CORS_ORIGIN||'',
  // Admin / security
  adminKey: process.env.ADMIN_KEY||'',
  merchantSigningSecret: process.env.MERCHANT_SIGNING_SECRET||process.env.WEBHOOK_SECRET||'', // internal only
  merchantWebhookUrl: process.env.MERCHANT_WEBHOOK_URL||'',
  // MoMo provider
  providerApiKey: process.env.PROVIDER_API_KEY||'',
  providerSecret: process.env.PROVIDER_SECRET||'',
  providerBaseUrl: process.env.PROVIDER_BASE_URL||'',
  arkeselApiKey: process.env.ARKESEL_API_KEY||'', // fallback only; admin-set wins
  dutchApiKey: process.env.DUTCH_API_KEY||'',
  dutchBusinessId: process.env.DUTCH_BUSINESS_ID||'',
  dutchWebhookSecret: process.env.DUTCH_WEBHOOK_SECRET||'',
  // Database
  databaseUrl: process.env.DATABASE_URL||'', // pooled, runtime
  directDatabaseUrl: process.env.DIRECT_DATABASE_URL||'', // direct, DDL/migrations
};
function envReport(){
  const mask=v=>v?'set':'MISSING';
  return {ADMIN_KEY:mask(env.adminKey),MERCHANT_SIGNING_SECRET:mask(env.merchantSigningSecret),
    PROVIDER_API_KEY:mask(env.providerApiKey),PROVIDER_SECRET:mask(env.providerSecret),
    DATABASE_URL:mask(env.databaseUrl),DIRECT_DATABASE_URL:mask(env.directDatabaseUrl),CORS_ORIGIN:env.corsOrigin};
}
module.exports={env,envReport};
