// Merchant-scoped collections. In-memory, DB-shaped (merchantId on every row).
const crypto=require('crypto');
const links=[],invoices=[],customers=[],team=[],notifications=[];
const paymentOwners=new Map(); // reference -> merchantId (for ledger credit)
const id=p=>p+crypto.randomBytes(8).toString('hex');
function notify(merchantId,title,body,audience='merchant',meta={}){
  const n={id:id('ntf_'),merchantId,audience,title,body,read:false,
    at:new Date().toISOString(),...meta};
  notifications.unshift(n);return n;}
// Mark admin action notifications for one item read (decision made).
function clearAdmin(kind,refId){let n=0;
  for(const x of notifications)
    if(x.audience==='admin'&&x.kind===kind&&x.refId===refId&&!x.read){
      x.read=true;x.clearedAt=new Date().toISOString();n++;}
  return n;}
// Merchant for a payment reference: direct map first, then the payment
// link / invoice that issued it, then a per-attempt ref (linkRef-SUFFIX).
function ownerOf(reference){
  if(!reference)return null;
  if(paymentOwners.has(reference))return paymentOwners.get(reference);
  const row=links.find(l=>l.ref===reference)||invoices.find(i=>i.ref===reference)
    ||links.find(l=>reference.startsWith(l.ref+'-'))
    ||invoices.find(i=>reference.startsWith(i.ref+'-'));
  return row?row.merchantId:null;}
module.exports={links,invoices,customers,team,notifications,paymentOwners,id,notify,clearAdmin,ownerOf};
