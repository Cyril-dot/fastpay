// Merchant-scoped resources: payment links, invoices, customers, team,
// verification, transactions, balances, notifications, search, webhook test.
const crypto=require('crypto');
const M=require('../lib/merchants');const auth=require('../lib/auth');
const apikeys=require('../lib/apikeys');const ledger=require('../lib/ledger');
const {payouts}=require('../lib/store');const v=require('../lib/validate');
const D=require('../lib/data');const opsLib=require('../lib/ops');
const round2=n=>Math.round(n*100)/100;
function scope(req){ // {merchantId} merchant, {admin:true}, or null
  const m=M.fromReq(req);if(m)return {merchant:m,merchantId:m.id};
  if(auth.isAdmin(req))return {admin:true};
  const bearer=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
  const k=apikeys.verify(bearer);
  if(k&&k.merchantId)return {merchantId:k.merchantId};
  return null;}
const own=(rows,s)=>s.admin?rows:rows.filter(r=>r.merchantId===s.merchantId);
module.exports=async(req,res)=>{
  const path=req.url.split('?')[0],b=req.body||{},s=scope(req);
  if(!s)return res.status(401).json({error:'merchant login required'});
  const mid=s.merchantId;
  if(path==='/api/payment-links'){
    if(req.method==='GET')return res.json({links:own(D.links,s).map(l=>({...l,
      live:M.isApproved(M.byId(l.merchantId))}))});
    if(req.method==='POST'){if(!mid)return res.status(403).json({error:'merchant account required'});
      const amount=v.amount(b.amount);if(!amount)return res.status(400).json({error:'invalid amount'});
      const ref='IP-'+crypto.randomBytes(5).toString('hex').toUpperCase();
      const link={id:D.id('lnk_'),merchantId:mid,amount,desc:String(b.desc||'').slice(0,120),
        ref,url:'/pay?amount='+amount+'&ref='+ref+(b.desc?'&desc='+encodeURIComponent(String(b.desc).slice(0,120)):''),
        status:'active',live:M.isApproved(s.merchant),createdAt:new Date().toISOString()};
      D.links.unshift(link);D.paymentOwners.set(ref,mid);
      return res.status(201).json({link});}
    if(req.method==='DELETE'){const i=D.links.findIndex(l=>l.ref===b.ref&&(s.admin||l.merchantId===mid));
      if(i<0)return res.status(404).json({error:'link not found'});
      D.links.splice(i,1);return res.json({ok:true});}
  }
  if(path==='/api/invoices'){
    if(req.method==='GET')return res.json({invoices:own(D.invoices,s)});
    if(req.method==='POST'){if(!mid)return res.status(403).json({error:'merchant account required'});
      const amount=v.amount(b.amount);
      if(!b.customer||!amount)return res.status(400).json({error:'customer and valid amount required'});
      const ref='INV-'+crypto.randomBytes(4).toString('hex').toUpperCase();
      const inv={id:D.id('inv_'),merchantId:mid,customer:String(b.customer).slice(0,80),amount,
        note:String(b.note||'').slice(0,160),ref,status:'unpaid',
        url:'/pay?amount='+amount+'&ref='+ref,createdAt:new Date().toISOString()};
      D.invoices.unshift(inv);D.paymentOwners.set(ref,mid);
      D.notify(mid,'Invoice created',ref+' · GH₵ '+amount.toFixed(2)+' · '+inv.customer);
      return res.status(201).json({invoice:inv});}
    if(req.method==='DELETE'){const i=D.invoices.findIndex(x=>x.id===b.id&&(s.admin||x.merchantId===mid));
      if(i<0)return res.status(404).json({error:'invoice not found'});
      D.invoices.splice(i,1);return res.json({ok:true});}
  }
  if(path==='/api/customers'){
    const derived={};
    for(const e of own(ledger.entries(),s))if(e.phone){
      derived[e.phone]=derived[e.phone]||{id:'cus_'+e.phone,phone:e.phone,name:'',payments:0,total:0,lastAt:e.at};
      derived[e.phone].payments++;derived[e.phone].total=round2(derived[e.phone].total+e.net);
      derived[e.phone].lastAt=e.at;}
    if(req.method==='GET')return res.json({customers:[...own(D.customers,s),...Object.values(derived)]});
    if(req.method==='POST'){if(!mid)return res.status(403).json({error:'merchant account required'});
      const phone=v.phone(b.phone);if(!phone)return res.status(400).json({error:'invalid Ghana phone number'});
      const c={id:D.id('cus_'),merchantId:mid,name:String(b.name||'').slice(0,80),phone,
        payments:0,total:0,createdAt:new Date().toISOString()};
      D.customers.unshift(c);return res.status(201).json({customer:c});}
    if(req.method==='DELETE'){const i=D.customers.findIndex(x=>x.id===b.id&&(s.admin||x.merchantId===mid));
      if(i<0)return res.status(404).json({error:'customer not found'});
      D.customers.splice(i,1);return res.json({ok:true});}
  }
  if(path==='/api/team'){
    if(req.method==='GET')return res.json({members:own(D.team,s)});
    if(req.method==='POST'){if(!mid)return res.status(403).json({error:'merchant account required'});
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(b.email||'')))
        return res.status(400).json({error:'valid email required'});
      const role=b.role==='Admin'?'Admin':'Viewer';
      if(D.team.some(t=>t.merchantId===mid&&t.email===b.email.toLowerCase()))
        return res.status(409).json({error:'already invited'});
      const t={id:D.id('tm_'),merchantId:mid,email:String(b.email).toLowerCase(),role,
        status:'invited',createdAt:new Date().toISOString()};
      D.team.unshift(t);D.notify(mid,'Teammate invited',t.email+' as '+role);
      return res.status(201).json({member:t});}
    if(req.method==='DELETE'){const i=D.team.findIndex(x=>x.id===b.id&&(s.admin||x.merchantId===mid));
      if(i<0)return res.status(404).json({error:'member not found'});
      D.team.splice(i,1);return res.json({ok:true});}
  }
  if(path==='/api/verification'){
    if(!s.merchant)return res.status(403).json({error:'merchant account required'});
    if(req.method==='GET')return res.json({verification:s.merchant.verification});
    if(req.method==='POST'){
      if(!b.businessName||!b.ghanaCard)return res.status(400).json({error:'business name and Ghana Card number required'});
      const card=String(b.ghanaCard).replace(/\s/g,'');
      if(!/^GHA-\d{9}-\d$/i.test(card))return res.status(400).json({error:'Ghana Card must look like GHA-XXXXXXXXX-X'});
      // never store full ID: masked + hash only
      s.merchant.verification={status:'pending_review',businessName:String(b.businessName).slice(0,100),
        ghanaCardMasked:'GHA-••••••'+card.slice(-4),
        ghanaCardHash:crypto.createHash('sha256').update(card.toUpperCase()).digest('hex'),
        registration:String(b.registration||'').slice(0,60),submittedAt:new Date().toISOString()};
      if(s.merchant.status==='rejected')s.merchant.status='pending'; // resubmission reopens application
      D.notify(mid,'Verification submitted','InstantPay admin will review your documents.');
      D.notify(mid,'Verification to review',s.merchant.businessName,'admin');
      return res.json({verification:{status:'pending_review',businessName:s.merchant.verification.businessName,
        ghanaCardMasked:s.merchant.verification.ghanaCardMasked,submittedAt:s.merchant.verification.submittedAt}});}
  }
  if(path==='/api/transactions'&&req.method==='GET')
    return res.json({transactions:own(ledger.entries(),s).slice().reverse()});
  if(path==='/api/balances'&&req.method==='GET'){
    const entries=own(ledger.entries(),s),pays=own(payouts,s);
    const collected=round2(entries.reduce((a,e)=>a+e.net,0));
    const reserved=round2(pays.filter(p=>p.source!=='admin_withdrawal'&&
      ['pending','pending_approval','queued','approved','processing','paid'].includes(p.status))
      .reduce((a,p)=>a+(p.amount??p.net??0),0));
    const paidOut=round2(pays.filter(p=>['processing','paid'].includes(p.status))
      .reduce((a,p)=>a+(p.amount??p.net??0),0));
    const pendingPayouts=round2(pays.filter(p=>['pending','pending_approval','queued'].includes(p.status))
      .reduce((a,p)=>a+(p.amount??p.net??0),0));
    return res.json({available:round2(collected-reserved),collected,paidOut,pendingPayouts,
      volume30:round2(entries.filter(e=>e.type==='deposit'&&Date.now()-new Date(e.at)<30*864e5)
        .reduce((a,e)=>a+e.gross,0)),count:entries.length,
      byNetwork:['MTN','TELECEL','AIRTELTIGO'].map(n=>({network:n,
        total:round2(entries.filter(e=>e.network===n).reduce((a,e)=>a+e.net,0))}))});}
  if(path==='/api/notifications'){
    const mine=D.notifications.filter(n=>s.admin?n.audience==='admin'
      :(n.merchantId===mid&&n.audience==='merchant'));
    if(req.method==='GET'){
      const out={notifications:mine.slice(0,50),
        unread:mine.filter(n=>!n.read).length};
      if(s.admin){ // actionable pending counts drive the bell badge
        const withdrawals=payouts.filter(p=>p.source!=='admin_withdrawal'&&
          ['pending','pending_approval','queued'].includes(p.status)).length;
        const applications=M._all().filter(m=>
          m.verification?.status==='pending_review').length;
        const refunds=opsLib.refunds.filter(r=>
          ['pending','approved'].includes(r.status)).length;
        out.counts={withdrawals,applications,refunds,
          total:withdrawals+applications+refunds};}
      return res.json(out);}
    if(req.method==='POST'){mine.forEach(n=>{if(!b.id||n.id===b.id)n.read=true;});
      try{require('../lib/db').persist().catch(()=>{});}catch{}
      return res.json({ok:true});}
  }
  if(path==='/api/search'&&req.method==='GET'){
    const q=String(req.query?.q||'').toLowerCase();if(q.length<2)return res.json({results:[]});
    const hit=o=>JSON.stringify(o).toLowerCase().includes(q);
    const results=[
      ...own(ledger.entries(),s).filter(hit).map(e=>({type:'payment',label:e.reference+' · GH₵ '+e.net,href:'/dashboard/transactions'})),
      ...own(D.links,s).filter(hit).map(l=>({type:'payment link',label:l.ref+' · GH₵ '+l.amount,href:'/dashboard/payment-links'})),
      ...own(D.invoices,s).filter(hit).map(i=>({type:'invoice',label:i.ref+' · '+i.customer,href:'/dashboard/invoices'})),
      ...own(D.customers,s).filter(hit).map(c=>({type:'customer',label:(c.name||c.phone),href:'/dashboard/customers'})),
      ...own(payouts,s).filter(hit).map(p=>({type:'payout',label:p.id+' · GH₵ '+p.net,href:'/dashboard/payouts'})),
    ].slice(0,20);
    return res.json({results});}
  if(path==='/api/webhooks/test'&&req.method==='POST'){
    if(!s.merchant)return res.status(403).json({error:'merchant account required'});
    const url=s.merchant.webhookUrl;
    if(!url)return res.status(400).json({error:'save your webhook URL first'});
    const body=JSON.stringify({type:'instantpay.test',id:D.id('evt_'),
      data:{merchant:s.merchant.id,at:new Date().toISOString()}});
    const sig=crypto.createHmac('sha256',auth.TOKEN_SECRET).update(body).digest('hex');
    try{const r=await fetch(url,{method:'POST',signal:AbortSignal.timeout(10000),
      headers:{'Content-Type':'application/json','x-signature':sig},body});
      return res.json({ok:r.ok,status:r.status});}
    catch{return res.status(502).json({error:'your webhook URL did not respond'});}
  }
  res.status(404).json({error:'not found'});
};
