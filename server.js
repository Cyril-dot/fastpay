// InstantPay service: ingress + API combined in one Railway service.
const http=require('http');
const {ingress}=require('./lib/ingress');
const {env,envReport}=require('./lib/env');
const routes={
  '/api/settings':require('./api/settings'),
  '/api/payments':require('./api/payments'),
  '/api/payouts':require('./api/payouts'),
  '/api/webhook':require('./api/webhook'),
  '/api/secrets':require('./api/secrets'),
  '/api/admin/login':require('./api/admin-login'),
  '/api/keys':require('./api/keys'),
};
const server=http.createServer((req,res)=>{
  res.json=o=>{res.writeHead(res.statusCode||200,{'Content-Type':'application/json'});res.end(JSON.stringify(o));};
  res.status=c=>{res.statusCode=c;return res;};
  ingress(req,res,()=>{
    const path=req.url.split('?')[0];
    if(path==='/health'||path==='/')
      return res.json({service:'instantpay',ingress:'ok',api:'ok',status:'ok',env:envReport()});
    const handler=routes[path];
    if(!handler){res.statusCode=404;return res.json({error:'not found',requestId:req.requestId});}
    let body='',size=0;
    req.on('data',c=>{size+=c.length;if(size>1_000_000){req.destroy();}body+=c;});
    req.on('end',()=>{
      try{req.body=body?JSON.parse(body):{};}catch{req.body={};}
      Promise.resolve(handler(req,res)).catch(e=>{res.statusCode=500;res.json({error:e.message});});
    });
  });
});
const port=env.port;
server.listen(port,()=>{console.log('InstantPay ingress+API listening on',port);console.log('Env:',envReport());});
