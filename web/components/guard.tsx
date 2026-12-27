'use client';
import {useEffect,useState} from 'react';
export function AdminGuard({children}:{children:React.ReactNode}){
 const [ok,setOk]=useState(false);
 useEffect(()=>{let live=true;
  const token=sessionStorage.getItem('fp_admin_token');
  if(!token){location.replace('/admin/login');return;}
  fetch('/api/secrets',{headers:{'x-admin-token':token}})
   .then(r=>{if(!live)return;
    if(r.status===401||r.status===403){sessionStorage.removeItem('fp_admin_token');
     location.replace('/admin/login');}
    else setOk(true);})
   .catch(()=>{if(live)setOk(true);});
  return ()=>{live=false;};
 },[]);
 if(!ok)return <div style={{minHeight:'100vh',display:'grid',placeItems:'center'}}>
  <p className="muted">Checking session…</p></div>;
 return <>{children}</>;
}
export function MerchantGuard({children}:{children:React.ReactNode}){
 const [ok,setOk]=useState(false);
 useEffect(()=>{let live=true;
  const token=sessionStorage.getItem('ip_merchant_token');
  if(!token){location.replace('/login');return;}
  fetch('/api/auth/me',{headers:{'x-merchant-token':token}})
   .then(r=>{if(!live)return;
    if(r.status===401||r.status===403){sessionStorage.removeItem('ip_merchant_token');
     location.replace('/login');}
    else setOk(true);})
   .catch(()=>{if(live)setOk(true);});
  return ()=>{live=false;};
 },[]);
 if(!ok)return <div style={{minHeight:'100vh',display:'grid',placeItems:'center'}}>
  <p className="muted">Checking session…</p></div>;
 return <>{children}</>;
}
