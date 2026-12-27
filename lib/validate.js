// Shared input validation. Server-side only; never trust client amounts/fees.
const NETWORKS={MTN:'MTN',Telecel:'TELECEL',TELECEL:'TELECEL',AirtelTigo:'AIRTELTIGO',AIRTELTIGO:'AIRTELTIGO'};
const amount=v=>{const n=Number(v);
  return Number.isFinite(n)&&n>0&&n<=1000000&&Math.round(n*100)===n*100?n:null;};
const phone=v=>typeof v==='string'&&/^(\+233|233|0)[235]\d{8}$/.test(v.replace(/[\s-]/g,''))?v.replace(/[\s-]/g,''):null;
const network=v=>NETWORKS[v]||null;
const reference=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/.test(v)?v:null;
const httpsUrl=v=>{try{const u=new URL(v);
  if(u.protocol!=='https:')return null;
  if(/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.)/.test(u.hostname))return null;
  return u.toString();}catch{return null;}};
module.exports={amount,phone,network,reference,httpsUrl};
