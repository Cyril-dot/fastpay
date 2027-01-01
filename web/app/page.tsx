'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {Logo,Card,NetworkBadge,Icon} from '@/components/ui';
import {api,Settings} from '@/lib/api';
const PRODUCTS=[
 ['M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71 M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71','Payment Links','Share a link, get paid by MoMo. No website needed.'],
 ['M12 19V5 M5 12l7-7 7 7','Payouts','Send money to any MoMo wallet, admin-controlled schedule.'],
 ['M16 18l6-6-6-6 M8 6l-6 6 6 6','Developer API','ip_live_ keys, direct MoMo push.'],
 ['M13 2L3 14h7l-1 8 10-12h-7l1-8z','Webhooks','Instant notifications the second money lands. Credit once.'],
 ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z','Security','Keys server-side, verified callbacks, honest statuses.'],
 ['M3 3v18h18 M7 14l4-4 3 3 5-6','Dashboard','Balances, transactions and settlements in one place.'],
];
export default function Home(){
 const [s,setS]=useState<Settings|null>(null);
 useEffect(()=>{api('/api/settings').then(r=>r.ok&&setS(r.data));},[]);
 return(<div className="homePage">
  <header className="siteHeader"><div className="wrap headerIn">
   <Logo/>
   <nav className="navCenter"><a href="#products">Products</a>
    <Link href="/docs">Developers</Link><a href="#pricing">Pricing</a><Link href="/refunds">Refunds</Link></nav>
   <div className="headerActions"><Link className="signin" href="/login">Sign in</Link>
    <Link className="btn btnSm" href="/signup">Create account</Link></div>
  </div></header>
  <div className="hero"><div className="wrap heroGrid">
   <div>
    <span className="pill">PAYMENT INFRASTRUCTURE FOR GHANA</span>
    <h1>Accept payments.<br/><span className="grad">Settle same day.</span></h1>
    <p>MTN · Telecel · AirtelTigo</p>
    <p className="ctaRow">
     <Link className="btn" href="/signup">Create free account</Link>
     <Link className="btn ghost" href="/dashboard">View the dashboard</Link></p>
    
   </div>
   <div className="heroVisual">
    <div className="mock">
     <div className="mockHead"><span className="dot"/>Merchant dashboard</div>
     <div className="mockBalance"><span>Available balance</span><b>GH₵ 0.00</b></div>
     <div className="mockRow"><span>Pending settlement</span><b>GH₵ 0.00</b></div>
     <div className="mockRow"><span>Deposit commission</span><b>{s?s.payinCommissionPct+'%':'—'}</b></div>
     <div className="mockRow"><span>Settlement</span><b>{s?s.settlement:'—'}</b></div>
     <div className="mockNetworks">
      {[['MTN','MTN MoMo'],['Telecel','Telecel Cash'],['AirtelTigo','AirtelTigo Money']]
       .map(([n,label])=>(<div className="mockNet" key={n}><NetworkBadge net={n}/><span>{label}</span></div>))}
     </div>
    </div>
   </div>
  </div>
  </div>
  <section className="block wrap" id="products"><div className="secHead"><span className="eyebrow2">Products</span><h2>Everything MoMo.</h2></div>
   <div className="grid">{PRODUCTS.map(([d,t,desc])=>(
    <div className="card prod" key={t}><div className="icon"><Icon d={d}/></div><h3>{t}</h3><p>{desc}</p></div>))}</div></section>
  <section className="block wrap tightTop"><div className="secHead"><span className="eyebrow2">How it works</span><h2>Paid in three steps.</h2></div>
   <div className="grid">
    <div className="card step"><span>1</span><h3>Create payment</h3><p>Link or API</p></div>
    <div className="card step"><span>2</span><h3>Customer approves</h3><p>MoMo prompt</p></div>
    <div className="card step"><span>3</span><h3>Net credited</h3><p>Commission deducted</p></div>
   </div></section>
  <section className="wrap devWrap"><div className="dark">
   <div className="darkCopy">
    <span className="pill pillDark">Developers</span>
    <h2>Built for developers,<br/>priced for Ghana.</h2>
    <p>ip_live_ keys · Webhook notifications</p>
    <Link className="btn" href="/docs">Read the API docs</Link>
   </div>
   <pre>{`curl https://your-domain/api/payments \\
  -H "Authorization: Bearer ip_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{"amount":250,"phone":"0244123456","network":"MTN"}'`}</pre>
  </div></section>
  <section className="block wrap" id="pricing"><div className="secHead"><span className="eyebrow2">Pricing</span><h2>Simple rates.</h2></div>
   <div className="grid">
    <div className="card stat statCard"><div className="k">Deposits</div>
     <div className="v">{s?s.payinCommissionPct+'%':'—'}</div>
     </div>
    <div className="card stat statCard"><div className="k">Withdrawals</div>
     <div className="v">{s?s.payoutCommissionPct+'% + GH₵'+s.payoutFlatFee:'—'}</div>
     </div>
    <div className="card stat statCard"><div className="k">Settlement</div>
     <div className="v">{s?s.settlement:'—'}</div>
     </div>
   </div></section>
  <section className="block wrap tightTop"><div className="secHead"><span className="eyebrow2">Questions</span><h2>Good to know.</h2></div>
   <div className="grid">
    <Card title="Networks"><p className="muted">MTN · Telecel · AirtelTigo</p></Card>
    <Card title="Settlement"><p className="muted">Same day · T+1 · T+2 · Weekly</p></Card>
    <Card title="API"><p className="muted">ip_live_ key · <Link href="/docs">Docs</Link></p></Card>
   </div></section>
  <section className="wrap ctaWrap"><div className="cta">
   <h2>Start accepting MoMo today</h2><p>MTN · Telecel · AirtelTigo</p>
   
   <Link className="btn" href="/signup">Create free account</Link>
  </div></section>
  <footer><div className="wrap"><Logo/>
   <div className="cols">
    <div><b>Products</b><Link href="/pay">Payment links</Link><Link href="/dashboard/payouts">Payouts</Link><Link href="/docs">API</Link></div>
    <div><b>Company</b><Link href="/signup">Create account</Link><Link href="/login">Sign in</Link><Link href="/admin/login">Admin</Link></div>
    <div><b>Support</b><Link href="/refunds">Request a refund</Link><Link href="/refunds">Check refund status</Link></div>
    <div><b>Developers</b><Link href="/docs">Documentation</Link><Link href="/dashboard/developers">API keys</Link></div>
    <div><b>Networks</b><a>MTN MoMo</a><a>Telecel Cash</a><a>AirtelTigo Money</a></div>
   </div>
   <div className="footBase"><span>InstantPay</span><span>Accra, Ghana</span></div>
  </div></footer>
 </div>);
}
