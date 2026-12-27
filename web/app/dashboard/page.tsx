import {Card,Empty,NetworkBadge} from '@/components/ui';
import {IncomeChart} from '@/components/income';
import Link from 'next/link';
export default function Overview(){
 const stats=[['Available balance','GH\u20b5 0.00','Net of commission'],
  ['Pending settlement','GH\u20b5 0.00','Nothing pending'],
  ['Volume (30 days)','GH\u20b5 0.00','No collections yet'],
  ['Success rate','\u2014','No activity yet']];
 return(<>
  <div className="grid">{stats.map(([k,v,s])=>(
   <div className="card stat statCard" key={k}><div className="k">{k}</div>
   <div className="v">{v}</div><div className="s">{s}</div></div>))}</div>
  <IncomeChart/>
  <Card title="Live activity"><Empty text="No payments yet \u2014 collections will appear here as they happen"/></Card>
  <Card title="Mobile money by network">
   {['MTN','Telecel','AirtelTigo'].map(n=>(
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'10px 0'}} key={n}><NetworkBadge net={n}/><span>GH\u20b5 0.00</span></div>))}
  </Card>
  <Card title="Settlements"><Empty text="No settlements yet"/>
   <p><Link href="/dashboard/balances">View all</Link></p></Card>
  <Card title="Latest payout"><Empty text="No payouts yet"/></Card>
 </>);
}
