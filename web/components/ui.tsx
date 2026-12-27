import Link from 'next/link';
export const Logo=()=>(<Link href="/" className="brand"><img src="/logo.svg" alt=""/><span>Instant<em>Pay</em></span></Link>);
export const Card=({title,children}:{title?:string;children:React.ReactNode})=>(
 <section className="card">{title&&<h3>{title}</h3>}{children}</section>);
export const Empty=({text}:{text:string})=>(<div className="empty">{text}</div>);
export function Shell({title,sub,links,children,admin}:{title:string;sub?:string;
 links:[string,string][];children:React.ReactNode;admin?:boolean}){
 return(<div className="shell">
  <aside className="side"><div className="sideTop"><Logo/><Link href={admin?'/admin/login':'/login'} className="signoutMobile">Sign out</Link></div>
   {admin&&<div className="badge">ADMIN CONSOLE</div>}
   <nav>{links.map(([href,label])=>(<Link key={href} href={href}>{label}</Link>))}</nav>
   <Link href={admin?'/admin/login':'/login'} className="signout">Sign out</Link>
  </aside>
  <main className="main">
   <div className="topTools">
    <input className="inp searchInp" placeholder="Search payments, customers, references" aria-label="Search"/>
    <span className="modePill">Test mode</span>
    <Link href={admin?'/admin':'/dashboard'} className="toolBtn" aria-label="Notifications">Notifications</Link>
    <Link href={admin?'/admin/settings':'/dashboard/settings'} className="avatar" aria-label="Profile">IP</Link>
   </div>
   <header className="mainhead"><div><h1>{title}</h1>
   {sub&&<p>{sub}</p>}</div></header>{children}</main>
 </div>);
}
export const dashLinks:[string,string][]=[['/dashboard','Overview'],
 ['/dashboard/transactions','Transactions'],['/dashboard/payment-links','Payment links'],
 ['/dashboard/invoices','Invoices'],['/dashboard/customers','Customers'],
 ['/dashboard/balances','Balances'],['/dashboard/payouts','Payouts'],
 ['/dashboard/developers','Developers'],['/dashboard/verification','Verification'],
 ['/dashboard/team','Team'],['/dashboard/settings','Settings']];
export const adminLinks:[string,string][]=[['/admin','Overview'],
 ['/admin/settings','Settings'],['/admin/merchants','Merchants'],['/admin/payouts','Payouts']];

export const NetworkBadge=({net}:{net:string})=>{
 const map:Record<string,[string,string]>={MTN:['mtn','MTN'],Telecel:['telecel','telecel'],
  AirtelTigo:['airteltigo','AirtelTigo']};
 const [cls,label]=map[net]||['mtn',net];
 return <span className={`badgeNet ${cls}`}>{label}</span>;
};
export const Icon=({d}:{d:string})=>(<svg width="22" height="22" viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d}/></svg>);
