// InstantPay service: ingress + API combined in one service.
const http=require('http');
const {ingress}=require('./lib/ingress');
const {env,envReport}=require('./lib/env');
const auth=require('./lib/auth');
const db=require('./lib/db');db.init();
const routes={
  '/api/settings':require('./api/settings'),
  '/api/payments':require('./api/payments'),
  '/api/payouts':require('./api/payouts'),
  '/api/webhook':require('./api/webhook'),
  '/api/secrets':require('./api/secrets'),
  '/api/admin/login':require('./api/admin-login'),
  '/api/keys':require('./api/keys'),
  '/api/gateways/test':require('./api/gateways'),
  '/api/auth/signup':require('./api/auth'),'/api/auth/login':require('./api/auth'),
  '/api/auth/me':require('./api/auth'),'/api/auth/profile':require('./api/auth'),
  '/api/auth/password':require('./api/auth'),'/api/auth/close':require('./api/auth'),
  '/api/auth/forgot':require('./api/auth'),'/api/auth/reset':require('./api/auth'),
  '/api/payment-links':require('./api/merchant'),'/api/invoices':require('./api/merchant'),
  '/api/customers':require('./api/merchant'),'/api/team':require('./api/merchant'),
  '/api/verification':require('./api/merchant'),'/api/transactions':require('./api/merchant'),
  '/api/balances':require('./api/merchant'),'/api/notifications':require('./api/merchant'),
  '/api/search':require('./api/merchant'),'/api/webhooks/test':require('./api/merchant'),
  '/api/merchants':require('./api/merchants'),'/api/merchants/decision':require('./api/merchants'),'/api/payouts/decision':require('./api/payouts'),
  '/api/applications':require('./api/merchants'),'/api/admin/applications':require('./api/merchants'),
  '/api/applications/decision':require('./api/merchants'),'/api/gateways':require('./api/gateways'),
  '/api/refunds':require('./api/ops'),'/api/refunds/request':require('./api/ops'),
  '/api/refunds/decision':require('./api/ops'),'/api/refunds/status':require('./api/ops'),'/api/stuck':require('./api/ops'),
  '/api/stuck/recheck':require('./api/ops'),'/api/settlements':require('./api/ops'),
  '/api/sweep-log':require('./api/ops'),'/api/sweep/run':require('./api/ops'),
  '/api/withdraw':require('./api/ops'),'/api/admin/withdraw':require('./api/ops'),
  '/api/admin/stats':require('./api/ops'),
  '/api/sms':require('./api/sms'),'/api/sms/test':require('./api/sms'),
  '/api/sms/log':require('./api/sms'),
};
const server=http.createServer(async(req,res)=>{await db.init();
  res.json=o=>{if(!res.headersSent)res.writeHead(res.statusCode||200,{'Content-Type':'application/json'});res.end(JSON.stringify(o));};
  res.status=c=>{res.statusCode=c;return res;};
  ingress(req,res,()=>{
    const u=new URL(req.url,'http://localhost');
    req.query=Object.fromEntries(u.searchParams);
    if(u.pathname==='/health'||u.pathname==='/')
      return res.json({service:'instantpay',status:'ok'}); // no env details publicly
    const handler=routes[u.pathname];
    if(!handler){res.statusCode=404;return res.json({error:'not found',requestId:req.requestId});}
    let body='',size=0,tooBig=false;
    req.on('data',c=>{size+=c.length;
      if(size>262144){tooBig=true;return;} body+=c;});
    req.on('end',()=>{
      if(tooBig){res.statusCode=413;return res.json({error:'body too large'});}
      req.rawBody=body;
      try{req.body=body?JSON.parse(body):{};}
      catch{res.statusCode=400;return res.json({error:'invalid JSON'});}
      Promise.resolve(handler(req,res)).catch(e=>{
        console.error('handler error',req.requestId,e.message); // log detail, leak none
        if(!res.headersSent){res.statusCode=500;res.json({error:'internal error',requestId:req.requestId});}});
    });
  });
});
server.headersTimeout=15000;server.requestTimeout=30000;
if(require.main===module){
  server.listen(env.port,()=>{console.log('InstantPay ingress+API listening on',env.port);
    console.log('Env:',envReport());
    if(auth.usingDefaultPassword)
      console.warn('WARNING: default admin password in use — set ADMIN_PASSWORD on Render NOW');});
}
module.exports=server;
