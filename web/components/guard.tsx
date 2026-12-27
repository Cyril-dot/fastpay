'use client';
import {getToken,clearToken,isApproved} from '@/lib/api';
import {useEffect,useState} from 'react';
const Checking=()=>(<div style={{minHeight:'100vh',display:'grid',placeItems:'center'}}>
 <p className="muted">Checking session…</p></div>);
export function AdminGuard({children}:{children:React.ReactNode}){
 const [ok,setOk]=useState(false);
 useEffect(()=>{let live=true;
  const token=getToken('fp_admin_token');
  if(!token){location.replace('/admin/login');return;}
  fetch('/api/secrets',{headers:{'x-admin-token':token}})
   .then(r=>{if(!live)return;
    if(r.status===401||r.status===403){clearToken('fp_admin_token');
     location.replace('/admin/login');}
    else setOk(true);})
   .catch(()=>{if(live)setOk(true);});
  return ()=>{live=false;};
 },[]);
 if(!ok)return <Checking/>;
 return <>{children}</>;
}
// CediLink Shell gate mirror: not-active merchants never render the
// dashboard — sent to /pending (the one waiting page) first.
export function MerchantGuard({children}:{children:React.ReactNode}){
 const [ok,setOk]=useState(false);
 useEffect(()=>{let live=true;
  const token=getToken('ip_merchant_token');
  if(!token){location.replace('/login');return;}
  fetch('/api/auth/me',{headers:{'x-merchant-token':token}})
   .then(async r=>{if(!live)return;
    if(r.status===401||r.status===403){clearToken('ip_merchant_token');
     location.replace('/login');return;}
    if(!r.ok){setOk(true);return;}
    const d=await r.json().catch(()=>({}));
    if(isApproved(d.merchant))setOk(true);
    else location.replace('/pending');})
   .catch(()=>{if(live)setOk(true);});
  return ()=>{live=false;};
 },[]);
 if(!ok)return <Checking/>;
 return <>{children}</>;
}
