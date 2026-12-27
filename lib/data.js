// Merchant-scoped collections. In-memory, DB-shaped (merchantId on every row).
const crypto=require('crypto');
const links=[],invoices=[],customers=[],team=[],notifications=[];
const paymentOwners=new Map(); // reference -> merchantId (for ledger credit)
const id=p=>p+crypto.randomBytes(8).toString('hex');
function notify(merchantId,title,body,audience='merchant'){
  const n={id:id('ntf_'),merchantId,audience,title,body,read:false,at:new Date().toISOString()};
  notifications.unshift(n);return n;}
module.exports={links,invoices,customers,team,notifications,paymentOwners,id,notify};
