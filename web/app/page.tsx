'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {Logo,Card} from '@/components/ui';
import {api,Settings} from '@/lib/api';
export default function Home(){
 const [s,setS]=useState<Settings|null>(null);
 useEffect(()=>{api('/api/settings').then(r=>r.ok&&setS(r.data));},[]);
 return(<>
  <header className="wrap topbar"><Logo/>
   <nav><Link href="/docs">Developers</Link><Link href="/login">Sign in</Link>
   <Link className="btn" href="/signup">Create account</Link></nav></header>
  <div className="hero"><div className="wrap">
   <span className="pill">PAYMENT INFRASTRUCTURE FOR GHANA</span>
   <h1>Accept payments.<br/>Settle same day.</h1>
   <p>InstantPay gives your business one integration for Mobile Money — MTN,
   Telecel and AirtelTigo — with a dashboard your finance team will actually enjoy using.</p>
   <p style={{display:'flex',gap:12,flexWrap:'wrap'}}>
    <Link className="btn" href="/signup">Create free account</Link>
    <Link className="btn ghost" href="/dashboard">View the dashboard</Link></p>
   <p className="muted">No setup or monthly fees · Direct MoMo push · Free test mode</p>
   <div className="networks">
    {[['mtn','MTN MoMo'],['telecel','Telecel Cash'],['airteltigo','AirtelTigo Money']]
     .map(([f,n])=>(<div className="network" key={f}><img src={`/payment/${f}.png`} alt=""/>{n}</div>))}
   </div>
  </div></div>
  <section className="block wrap"><h2>How it works</h2>
   <div className="grid">
    <Card title="1. Create a payment"><p className="muted">API or payment link. Customer gets a direct MoMo prompt — no redirect.</p></Card>
    <Card title="2. Customer approves"><p className="muted">They approve on their phone. OTP step handled when the network asks.</p></Card>
    <Card title="3. You get credited"><p className="muted">Commission deducted immediately on credit. You receive the net amount.</p></Card>
   </div></section>
  <section className="block wrap"><h2>Pricing</h2>
   <div className="grid">
    <Card title="Deposits"><div className="stat"><div className="v">{s?s.payinCommissionPct+'%':'—'}</div>
     <div className="s">per successful collection, deducted immediately</div></div></Card>
    <Card title="Withdrawals"><div className="stat"><div className="v">{s?s.payoutCommissionPct+'% + GH₵'+s.payoutFlatFee:'—'}</div>
     <div className="s">per payout to MoMo</div></div></Card>
    <Card title="Settlement"><div className="stat"><div className="v">{s?s.settlement:'—'}</div>
     <div className="s">admin-controlled payout schedule</div></div></Card>
   </div></section>
  <section className="block wrap"><h2>Developers</h2>
   <Card><p className="muted">Merchant keys are InstantPay keys — <code>ip_live_…</code> and <code>ip_test_…</code>.</p>
   <pre>{`curl https://your-domain/api/payments \\
  -H "Authorization: Bearer ip_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{"amount":250,"phone":"0244123456","network":"MTN"}'`}</pre>
   <Link className="btn" href="/docs">Read the API docs</Link></Card></section>
  <footer><div className="wrap"><Logo/>
   <p>Mobile Money collections and payouts for Ghana.</p></div></footer>
 </>);
}
