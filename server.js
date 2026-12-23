// FastPay API service (Railway). Zero dependencies.
const http=require('http');
const routes={
  '/api/settings':require('./api/settings'),
  '/api/payments':require('./api/payments'),
  '/api/payouts':require('./api/payouts'),
  '/api/webhook':require('./api/webhook'),
};
const server=http.createServer((req,res)=>{
  res.json=o=>{res.writeHead(res.statusCode||200,{'Content-Type':'application/json',
    'Access-Control-Allow-Origin':process.env.CORS_ORIGIN||'*'});res.end(JSON.stringify(o));};
  const _status=res.status;res.status=c=>{res.statusCode=c;return res;};
  if(req.method==='OPTIONS'){
    res.writeHead(204,{'Access-Control-Allow-Origin':process.env.CORS_ORIGIN||'*',
      'Access-Control-Allow-Headers':'Content-Type,x-admin-key,x-signature',
      'Access-Control-Allow-Methods':'GET,POST,PUT,OPTIONS'});return res.end();}
  const path=req.url.split('?')[0];
  if(path==='/health'||path==='/')return res.json({service:'fastpay-api',status:'ok'});
  const handler=routes[path];
  if(!handler){res.statusCode=404;return res.json({error:'not found'});}
  let body='';req.on('data',c=>body+=c);req.on('end',()=>{
    try{req.body=body?JSON.parse(body):{};}catch{req.body={};}
    Promise.resolve(handler(req,res)).catch(e=>{res.statusCode=500;res.json({error:e.message});});
  });
});
const port=process.env.PORT||3000;
server.listen(port,()=>console.log('FastPay API listening on',port));
