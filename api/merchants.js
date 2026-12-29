// Admin: merchant list, application queue, approve/reject decision.
// Application flow: signup -> status pending (application_pending)
// -> merchant submits Ghana Card/business (pending_review)
// -> admin approve (active + verified, live) or reject (rejected;
// merchant may resubmit documents, back to pending_review).
const auth=require('../lib/auth');const M=require('../lib/merchants');const D=require('../lib/data');
module.exports=(req,res)=>{
  if(!auth.isAdmin(req))return res.status(401).json({error:'admin login required'});
  const path=req.url.split('?')[0];
  if(req.method==='GET'&&(path==='/api/applications'||path==='/api/admin/applications')){
    let rows=M.applications();
    const wanted=req.query?.status;
    if(wanted)rows=rows.filter(m=>m.status===wanted||m.verification?.status===wanted);
    return res.json({applications:rows});}
  if(req.method==='GET')return res.json({merchants:M.list()});
  if(req.method==='POST'){const b=req.body||{};
    if(!['approve','reject'].includes(b.action))
      return res.status(400).json({error:'action must be approve or reject'});
    const m=M.byId(b.id);if(!m)return res.status(404).json({error:'merchant not found'});
    if(b.action==='approve'&&m.verification?.status!=='pending_review')
      return res.status(409).json({error:'merchant must submit Ghana Card/business details before approval'});
    if(b.action==='reject'&&!['application_pending','pending_review'].includes(m.verification?.status))
      return res.status(409).json({error:'application is not awaiting a decision'});
    const out=M.decide(b.id,b.action,b.reason);
    D.clearAdmin('application',m.id);
    D.notify(m.id,b.action==='approve'?'Account verified — live':'Application rejected',
      b.action==='approve'?'Your payment links and live keys are now live.':(b.reason||'Submit updated documents to try again.'));
    return res.json({merchant:M.pub(out)});}
  res.status(405).json({error:'method not allowed'});
};
