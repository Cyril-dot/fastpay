import {Card,Empty} from '@/components/ui';
import Link from 'next/link';
import {IncomeChart} from '@/components/income';
export default function Overview(){
 const stats=[['Available balance','GH₵ 0.00','Net of commission'],
  ['Pending settlement','GH₵ 0.00','Nothing pending'],
  ['Volume (30 days)','GH₵ 0.00','No collections yet'],
  ['Success rate','—','No activity yet']];
 return(<>
  <p><Link className="btn" href="/dashboard/payment-links">Create payment link</Link></p>
  <div className="grid">{stats.map(([k,v,s])=>(
   <div className="card stat statCard" key={k}><div className="k">{k}</div>
   <div className="v">{v}</div><div className="s">{s}</div></div>))}</div>
  <IncomeChart/>
  <Card title="Recent transactions"><Empty text="No transactions yet"/></Card>
 </>);
}
