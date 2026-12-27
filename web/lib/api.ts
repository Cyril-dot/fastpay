// Sessions persist in localStorage — refresh/restart never logs out.
// Only token expiry or explicit sign out ends a session.
export const getToken=(k:string)=>{if(typeof window==='undefined')return '';
  const v=localStorage.getItem(k);
  if(v)return v;
  const s=sessionStorage.getItem(k); // migrate old session-only login
  if(s){localStorage.setItem(k,s);sessionStorage.removeItem(k);return s;}
  return '';};
export function setToken(k:string,v:string){
  sessionStorage.removeItem(k);localStorage.setItem(k,v);}
export const clearToken=(k:string)=>{sessionStorage.removeItem(k);localStorage.removeItem(k);};
export async function api(path:string,opts:RequestInit={}){
  const admin=getToken('fp_admin_token');
  const merchant=getToken('ip_merchant_token');
  try{
   const r=await fetch(path,{...opts,headers:{'Content-Type':'application/json',
    ...(admin?{'x-admin-token':admin}:{}),
    ...(merchant?{'x-merchant-token':merchant}:{}),...(opts.headers||{})}});
   const data=await r.json().catch(()=>({}));
   if(!r.ok&&!data.error)data.error='Request failed ('+r.status+') — try again.';
   return {ok:r.ok,status:r.status,data};
  }catch{return {ok:false,status:0,
   data:{error:'Could not reach the InstantPay backend — check your connection and retry.'}};}
}
export type Settings={payoutMode:string;settlement:string;instantEnabled:boolean;
 instantFeePct:number;payinCommissionPct:number;payoutCommissionPct:number;
 payoutFlatFee:number;minPayout:number;autoApproveLimit:number;
 merchantCommissions?:Record<string,{depositPct?:number;withdrawalPct?:number;withdrawalFlatFee?:number}>;
 selectedGateway?:string;gateways?:Record<string,{enabled:boolean;commissionPct:number|null}>};
export const isApproved=(m:any)=>!!m&&m.status==='active'&&m.verification?.status==='verified';
export type Merchant={id:string;businessName:string;email:string;phone:string;network:string;
 payoutPhone:string;payoutName:string;webhookUrl:string;
 notifications:{email:boolean;sms:boolean;payout:boolean};status:string;
 verification:any;createdAt:string};
