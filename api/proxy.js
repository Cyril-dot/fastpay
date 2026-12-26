// Vercel serverless proxy: frontend env BACKEND_URL points at Render backend.
module.exports=async(req,res)=>{
  const base=(process.env.BACKEND_URL||'https://fastpay-ohhb.onrender.com').replace(/\/$/,'');
  const q=new URL(req.url,'http://x').searchParams.get('path')||'';
  const path='/api/'+q;
  try{
    const r=await fetch(base+path,{method:req.method,
      headers:{'Content-Type':'application/json',
        ...(req.headers['x-admin-token']?{'x-admin-token':req.headers['x-admin-token']}:{}),
        ...(req.headers['x-signature']?{'x-signature':req.headers['x-signature']}:{})},
      body:['GET','HEAD'].includes(req.method)?undefined:JSON.stringify(req.body||{})});
    const text=await r.text();
    res.status(r.status).setHeader('Content-Type','application/json').send(text);
  }catch(e){res.status(502).json({error:'backend unreachable',detail:e.message});}
};
