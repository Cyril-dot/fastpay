export async function api(path:string,opts:RequestInit={}){
  const admin=typeof window!=='undefined'?sessionStorage.getItem('fp_admin_token'):'';
  const merchant=typeof window!=='undefined'?sessionStorage.getItem('ip_merchant_token'):'';
  const r=await fetch(path,{...opts,headers:{'Content-Type':'application/json',
    ...(admin?{'x-admin-token':admin}:{}),
    ...(merchant?{'x-merchant-token':merchant}:{}),...(opts.headers||{})}});
  const data=await r.json().catch(()=>({}));
  return {ok:r.ok,status:r.status,data};
}
export type Settings={payoutMode:string;settlement:string;instantEnabled:boolean;
 instantFeePct:number;payinCommissionPct:number;payoutCommissionPct:number;
 payoutFlatFee:number;minPayout:number;autoApproveLimit:number;
 merchantCommissions?:Record<string,{depositPct?:number;withdrawalPct?:number;withdrawalFlatFee?:number}>;
 selectedGateway?:string;gateways?:Record<string,{enabled:boolean;commissionPct:number|null}>};
export type Merchant={id:string;businessName:string;email:string;phone:string;network:string;
 payoutPhone:string;payoutName:string;webhookUrl:string;
 notifications:{email:boolean;sms:boolean;payout:boolean};status:string;
 verification:any;createdAt:string};
