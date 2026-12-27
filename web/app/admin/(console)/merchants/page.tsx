'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {Card,Empty} from '@/components/ui';
import {api} from '@/lib/api';
type Override={depositPct?:number;withdrawalPct?:number;withdrawalFlatFee?:number};
export default function Merchants(){
 const [rows,setRows]=useState<[string,Override][]|null>(null);
 const [err,setErr]=useState('');const [accounts,setAccounts]=useState<any[]>([]);
 useEffect(()=>{api('/api/merchants').then(r=>r.ok&&setAccounts(r.data.merchants||[]));},[]);
 useEffect(()=>{api('/api/settings').then(r=>{
  if(r.ok)setRows(Object.entries(r.data.merchantCommissions||{}));
  else{setRows([]);setErr(r.status===401
   ?'Sign in as admin to see merchants.':'Could not load merchants — check the backend.');}
 });},[]);
 const pct=(v?:number)=>v===undefined||v===null?'Platform default':v+'%';
 return(<>
  <div className="pageHead"><h2>Merchants</h2>
   <p>Merchants with their own commission rates. Everyone else pays the
    platform default set in Settings.</p></div>
  {err&&<div className="toast err">{err}</div>}
  <div className="grid">
   <div className="card stat statCard"><div className="k">Custom commission</div>
    <div className="v">{rows?rows.length:'—'}</div>
    <div className="s">Merchants with an override</div></div>
   <div className="card stat statCard"><div className="k">Everyone else</div>
    <div className="v">Default</div>
    <div className="s">Platform commission applies</div></div>
  </div>
  <Card title="Merchant accounts">
   {accounts.length?<table className="admTable"><thead><tr>
     <th>Business</th><th>Email</th><th>Phone</th><th>Verification</th><th>Status</th></tr></thead>
    <tbody>{accounts.map(m=>(<tr key={m.id}>
     <td className="cellMain"><b>{m.businessName}</b><br/><small className="muted">{m.id}</small></td>
     <td data-label="Email">{m.email}</td><td data-label="Phone">{m.phone}</td>
     <td data-label="Verification">{(m.verification?.status||'not submitted').replace(/_/g,' ')}</td>
     <td data-label="Status">{m.status.replace(/_/g,' ')}</td></tr>))}</tbody></table>
   :<Empty text="No merchant accounts yet"/>}
  </Card>
  <Card title="Commission overrides">
   {rows===null?<p className="muted">Loading merchants…</p>
   :rows.length?(
    <table className="admTable"><thead><tr>
     <th>Merchant</th><th>Deposit</th><th>Withdrawal</th><th>Flat fee</th><th></th>
    </tr></thead><tbody>
     {rows.map(([id,c])=>(
      <tr key={id}>
       <td className="cellMain"><b>{id}</b></td>
       <td data-label="Deposit">{pct(c.depositPct)}</td>
       <td data-label="Withdrawal">{pct(c.withdrawalPct)}</td>
       <td data-label="Flat fee">{c.withdrawalFlatFee===undefined
        ?'Platform default':'GH₵ '+Number(c.withdrawalFlatFee).toFixed(2)}</td>
       <td data-label="Action"><span className="rowActions">
        <Link className="btn ghost btnXs" href="/admin/settings">Edit rates</Link>
       </span></td>
      </tr>))}
    </tbody></table>)
   :(<div className="emptyCta">
     <Empty text="No merchants with custom commission yet"/>
     <p>Set a merchant's own deposit and withdrawal rates in Settings —
      they apply immediately, no code change.</p>
     <Link className="btn" href="/admin/settings">Set merchant commission</Link>
    </div>)}
  </Card>
 </>);
}
