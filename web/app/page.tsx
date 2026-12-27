'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {Logo,Card,NetworkBadge,Icon} from '@/components/ui';
import {api,Settings} from '@/lib/api';
const PRODUCTS=[
 ['M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71 M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71','Payment Links','Share a link, get paid by MoMo. No website needed.'],
 ['M12 19V5 M5 12l7-7 7 7','Payouts','Send money to any MoMo wallet, admin-controlled schedule.'],
 ['M16 18l6-6-6-6 M8 6l-6 6 6 6','Developer API','ip_live_ keys, direct MoMo push, OTP handled.'],
 ['M13 2L3 14h7l-1 8 10-12h-7l1-8z','Webhooks','Signed events the second money lands. Credit once.'],
 ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z','Security','Keys server-side, verified callbacks, honest statuses.'],
 ['M3 3v18h18 M7 14l4-4 3 3 5-6','Dashboard','Balances, transactions and settlements in one place.'],
];
export default function Home(){
 const [s,setS]=useState<Settings|null>(null);
 useEffect(()=>{api('/api/settings').then(r=>r.ok&&setS(r.data));},[]);
 return(<>
  <header className="siteHeader"><div className="wrap headerIn">
   <Logo/>
   <nav className="navCenter"><a href="#products">Products</a>
    <Link href="/docs">Developers</Link><a href="#pricing">Pricing</a></nav>
   <div className="headerActions"><Link className="signin" href="/login">Sign in</Link>
    <Link className="btn btnSm" href="/signup">Create account</Link></div>
  </div></header>
  <div className="hero"><div className="wrap heroGrid">
   <div>
    <span className="pill">PAYMENT INFRASTRUCTURE FOR GHANA</span>
    <h1>Accept payments.<br/><span className="grad">Settle same day.</span></h1>
    <p>One integration for Mobile Money — MTN, Telecel and AirtelTigo. Direct prompt on the customer phone, commission deducted immediately, net amount credited to you.</p>
    <p className="ctaRow">
     <Link className="btn" href="/signup">Create free account</Link>
     <Link className="btn ghost" href="/dashboard">View the dashboard</Link></p>
    <p className="muted">No setup or monthly fees · Direct MoMo push · Free test mode</p>
   </div>
   <div className="heroVisual">
    <div className="mock">
     <div className="mockRow"><span><span className="dot"/>Available balance</span><b>GH₵ 0.00</b></div>
     <div className="mockRow"><span>Pending settlement</span><b>GH₵ 0.00</b></div>
     <div className="mockRow"><span>Deposit commission</span><b>{s?s.payinCommissionPct+'%':'—'}</b></div>
     <div className="mockRow" style={{border:0}}><span>Settlement</span><b>{s?s.settlement:'—'}</b></div>
    </div>
    <div className="phone"><div className="phoneIn">
     <NetworkBadge net="MTN"/>
     <p style={{fontWeight:800,margin:'14px 0 4px'}}>Approve payment</p>
     <p className="muted" style={{margin:0}}>Enter your MoMo PIN to approve.<br/>Prompt sent by InstantPay.</p>
     <p><span className="btn" style={{padding:'10px 26px'}}>Approve</span></p>
    </div></div>
   </div>
  </div>
   <div className="wrap networks">
    {[['MTN','MTN MoMo'],['Telecel','Telecel Cash'],['AirtelTigo','AirtelTigo Money']]
     .map(([n,label])=>(<div className="network" key={n}><NetworkBadge net={n}/><span>{label}</span></div>))}
   </div>
  </div>
  <section className="block wrap" id="products"><h2>Everything you need to get paid</h2>
   <div className="grid">{PRODUCTS.map(([d,t,desc])=>(
    <div className="card prod" key={t}><div className="icon"><Icon d={d}/></div>
     <h3>{t}</h3><p className="muted">{desc}</p></div>))}</div></section>
  <section className="block wrap" style={{paddingTop:0}}><h2>How it works</h2>
   <div className="grid">
    <Card title="1. Create a payment"><p className="muted">API or payment link. Customer gets a direct MoMo prompt — no redirect, no checkout page.</p></Card>
    <Card title="2. Customer approves"><p className="muted">They approve on their phone. The OTP step is handled when the network asks for a code.</p></Card>
    <Card title="3. You get credited"><p className="muted">Commission deducted immediately the money enters. You receive the net amount, confirmed by webhook.</p></Card>
   </div></section>
  <section className="wrap"><div className="dark">
   <span className="pill">DEVELOPERS</span>
   <h2 style={{fontSize:'2.2rem',letterSpacing:'-.03em'}}>Built for developers,<br/>priced for Ghana.</h2>
   <p className="muted">Merchant keys are InstantPay keys — <code>ip_live_…</code> and <code>ip_test_…</code>. One call sends the prompt; signed webhooks confirm the money.</p>
   <pre>{`curl https://your-domain/api/payments \\
  -H "Authorization: Bearer ip_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{"amount":250,"phone":"0244123456","network":"MTN"}'`}</pre>
   <Link className="btn" href="/docs">Read the API docs</Link>
  </div></section>
  <section className="block wrap" id="pricing"><h2>Pricing</h2>
   <div className="grid">
    <div className="card stat statCard"><div className="k">Deposits</div>
     <div className="v">{s?s.payinCommissionPct+'%':'—'}</div>
     <div className="s">per successful collection, deducted immediately</div></div>
    <div className="card stat statCard"><div className="k">Withdrawals</div>
     <div className="v">{s?s.payoutCommissionPct+'% + GH₵'+s.payoutFlatFee:'—'}</div>
     <div className="s">per payout to MoMo</div></div>
    <div className="card stat statCard"><div className="k">Settlement</div>
     <div className="v">{s?s.settlement:'—'}</div>
     <div className="s">admin-controlled payout schedule</div></div>
   </div></section>
  <section className="block wrap" style={{paddingTop:0}}><h2>Questions</h2>
   <div className="grid">
    <Card title="Which networks?"><p className="muted">MTN MoMo, Telecel Cash and AirtelTigo Money — Mobile Money only, done properly.</p></Card>
    <Card title="When do I get my money?"><p className="muted">Credited net the moment payment confirms. Payout schedule is set by admin — same day, T+1, T+2 or weekly.</p></Card>
    <Card title="How do I integrate?"><p className="muted">Create an account, copy your ip_live_ key, one API call. Full docs with OTP and webhook flow included.</p></Card>
   </div></section>
  <section className="wrap" style={{paddingBottom:72}}><div className="cta">
   <h2 style={{fontSize:'2.2rem',letterSpacing:'-.03em',marginTop:0}}>Start accepting MoMo today</h2>
   <p>Create your account and send your first payment prompt in minutes.</p>
   <Link className="btn" href="/signup">Create free account</Link>
  </div></section>
  <footer><div className="wrap"><Logo/>
   <div className="cols">
    <div><b>Products</b><Link href="/pay">Payment links</Link><Link href="/dashboard/payouts">Payouts</Link><Link href="/docs">API</Link></div>
    <div><b>Company</b><Link href="/signup">Create account</Link><Link href="/login">Sign in</Link><Link href="/admin/login">Admin</Link></div>
    <div><b>Developers</b><Link href="/docs">Documentation</Link><Link href="/dashboard/developers">API keys</Link></div>
    <div><b>Networks</b><a>MTN MoMo</a><a>Telecel Cash</a><a>AirtelTigo Money</a></div>
   </div>
   <p>Mobile Money collections and payouts for Ghana. Secured by InstantPay.</p>
  </div></footer>
 </>);
}
