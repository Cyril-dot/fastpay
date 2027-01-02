// Operations logic adapted from the CediLink/PrimeMarket admin model:
// refunds (match ref+phone, claim-before-send, 5-min send lease),
// stuck payments (non-terminal 15+ min or manual review), settlement
// timing buckets (today opens per schedule), sweep + platform balance.
// Money rules: credit net once (lib/ledger), never fake a send — an
// unconfigured/disabled gateway parks the row honestly for retry.
const crypto=require('crypto');
const ledger=require('./ledger');
const {getSettings,payouts,round2}=require('./store');
const refunds=[];        // refund requests
const sweeps=[];         // sweep run log
const attempts=[];       // payment attempts (prompt sent / OTP / terminal)
const id=p=>p+crypto.randomBytes(8).toString('hex');
const last9=p=>String(p||'').replace(/\D/g,'').slice(-9);
const RESERVED=['pending','queued','pending_approval','approved','processing','paid'];

/* ---- payment attempts / stuck ---- */
function recordAttempt(a){
  const row={id:a.id||id('pay_'),intentId:a.intentId||null,reference:a.reference,
    merchantId:a.merchantId||null,amount:a.amount,fee:a.fee??null,phone:a.phone||null,
    network:a.network||null,status:a.status||'pending',gateway:a.gateway||'onewallet',
    commissionPct:a.commissionPct??null,
    providerFee:a.providerFee??null,providerCredit:a.providerCredit??null,
    customerPaid:a.customerPaid??null,
    createdAt:a.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};
  attempts.unshift(row);return row;}
function markAttempt(match,status,extra={}){
  const row=attempts.find(x=>(match.intentId&&x.intentId===match.intentId)||
    (match.reference&&x.reference===match.reference));
  if(row){row.status=status;row.updatedAt=new Date().toISOString();Object.assign(row,extra);}
  return row||null;}
const TERMINAL=['succeeded','failed','cancelled','expired'];
function stuckList(now=Date.now()){
  return attempts.filter(a=>a.status==='manual_review'||
      (!TERMINAL.includes(a.status)&&now-new Date(a.createdAt).getTime()>=15*60*1000))
    .map(a=>({...a,ageMinutes:Math.floor((now-new Date(a.createdAt).getTime())/60000),
      reason:a.status==='manual_review'?'In manual review — never auto-resolves, check it now.'
        :'No resolution for 15+ minutes — customer may have been debited without the merchant being credited.'}));}

/* ---- refunds ---- */
// A request is created only when reference + paying phone match a
// credited deposit. Refund basis = net credited (gross minus the
// deposit commission already deducted); charged = gross.
function createRefund({reference,phone,reason,details,email,amount,admin=false,source}){
  const entry=ledger.entries().find(e=>e.type==='deposit'&&e.reference===reference);
  if(!entry||(!admin&&last9(entry.phone)!==last9(phone)))return {error:'not_matched'};
  const open=refunds.find(r=>r.reference===reference&&['pending','approved'].includes(r.status));
  if(open)return {duplicate:true,refund:open};
  // Amount asked for is the gross the payer paid. Merchant debit is the
  // matching net slice (commission already deducted), so a full refund
  // debits entry.net exactly and a partial debits proportionally.
  const already=round2(refunds.filter(r=>r.reference===reference&&r.status==='sent')
    .reduce((a,r)=>a+(r.charged??r.amount??0),0));
  const remaining=round2(entry.gross-already);
  const asked=amount==null||amount==='' ? remaining : round2(Number(amount));
  if(!Number.isFinite(asked)||asked<=0)return {error:'invalid_amount'};
  if(asked>remaining)return {error:'amount_exceeds',remaining};
  const ratio=entry.gross?asked/entry.gross:0;
  const refund={id:id('rfd_'),reference,merchantId:entry.merchantId||null,
    phone:entry.phone||phone||null,network:entry.network||null,
    amount:round2(entry.net*ratio),charged:asked,paidAmount:entry.gross,
    fee:round2((entry.fee||0)*ratio),
    reason:String(reason||'').trim().slice(0,80),
    details:String(details||'').trim().slice(0,1000),
    email:String(email||'').trim().toLowerCase().slice(0,120)||null,
    source:source||(admin?'admin':'public'),
    status:'pending',refundRef:null,
    failureReason:null,sendStartedAt:null,decidedAt:null,paidAt:null,
    createdAt:new Date().toISOString()};
  refunds.unshift(refund);return {refund};}

/* ---- settlements ---- */
// Ghana is GMT year-round, so Accra date = UTC date. Funds collected
// on day D become payable at 00:00 on D+days per admin schedule.
const SETTLE_DAYS={'Same day':0,'T+1':1,'T+2':2,'Weekly':7};
function availableAt(iso,schedule){
  const d=new Date(iso);const days=SETTLE_DAYS[schedule]??1;
  return new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()+days)).toISOString();}
function settlementsFor(merchantId,now=new Date()){
  const schedule=getSettings().settlement;
  const buckets=new Map();
  for(const e of ledger.entries()){
    if(e.type!=='deposit')continue;
    if(merchantId&&e.merchantId!==merchantId)continue;
    const date=String(e.at).slice(0,10),key=(e.merchantId||'platform')+'|'+date;
    const b=buckets.get(key)||{merchantId:e.merchantId||null,date,gross:0,fee:0,net:0,
      count:0,availableAt:availableAt(e.at,schedule),schedule};
    b.gross=round2(b.gross+e.gross);b.fee=round2(b.fee+e.fee);
    b.net=round2(b.net+e.net);b.count++;buckets.set(key,b);}
  const rows=[...buckets.values()].map(b=>({...b,
    status:new Date(b.availableAt)<=now?'settled':'pending'}))
    .sort((a,b)=>b.date.localeCompare(a.date));
  const settled=round2(rows.filter(r=>r.status==='settled').reduce((a,r)=>a+r.net,0));
  const pending=round2(rows.filter(r=>r.status==='pending').reduce((a,r)=>a+r.net,0));
  const reserved=round2(payouts.filter(p=>(!merchantId||p.merchantId===merchantId)&&
    RESERVED.includes(p.status)&&p.source!=='admin_withdrawal')
    .reduce((a,p)=>a+(p.amount??p.net??0),0));
  const refunded=round2(refunds.filter(r=>(!merchantId||r.merchantId===merchantId)&&['approved','sent'].includes(r.status))
    .reduce((a,r)=>a+r.amount,0));
  return {settlements:rows,summary:{settled,pending,reserved,refunded,
    available:round2(Math.max(0,settled-reserved-refunded)),schedule}};}

/* ---- platform balance (admin withdraw) ---- */
// Platform money = deposit commissions earned, minus admin
// withdrawals already committed. Merchant money is never withdrawable.
function platformBalance(){
  const fees=round2(ledger.entries().filter(e=>e.type==='deposit')
    .reduce((a,e)=>a+(e.fee||0),0));
  const withdrawn=round2(payouts.filter(p=>p.source==='admin_withdrawal'&&
    RESERVED.includes(p.status)).reduce((a,p)=>a+p.amount,0));
  return {feesEarned:fees,withdrawn,available:round2(Math.max(0,fees-withdrawn))};}

module.exports={refunds,sweeps,attempts,id,last9,RESERVED,
  recordAttempt,markAttempt,stuckList,createRefund,settlementsFor,platformBalance,
  _restore(d){if(!d)return;
    for(const k of ['refunds','sweeps','attempts'])
      if(Array.isArray(d[k])){module.exports[k].length=0;module.exports[k].push(...d[k]);}}};
