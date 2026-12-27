'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {Card,Empty} from '@/components/ui';
import {api,Settings} from '@/lib/api';
import {IncomeChart} from '@/components/income';
export default function AdminHome(){
 const [s,setS]=useState<Settings|null>(null);
 const [health,setHealth]=useState<any>(null);
 const [secrets,setSecrets]=useState<any>(null);
 const [payouts,setPayouts]=useState<any[]>([]);
 useEffect(()=>{
  api('/api/settings').then(r=>r.ok&&setS(r.data));
  fetch('/health').then(r=>r.json()).then(setHealth).catch(()=>setHealth({status:'unreachable'}));
  api('/api/secrets').then(r=>r.ok&&setSecrets(r.data));
  api('/api/payouts').then(r=>r.ok&&Array.isArray(r.data)&&setPayouts(r.data));
 },[]);
 const pending=payouts.filter(p=>['pending_approval','queued','processing'].includes(p.status));
 const merchants=s?.merchantCommissions?Object.keys(s.merchantCommissions).length:0;
 const stats:[string,string,string][]=[
  ['Volume (30 days)','GH₵ 0.00','No collections yet'],
  ['Platform balance','GH₵ 0.00','Net of commission'],
  ['Payouts pending',String(pending.length),pending.length?'Needs attention':'Queue clear'],
  ['Merchants with custom commission',String(merchants),'Platform default otherwise'],
  ['Success rate','—','No activity yet'],
  ['Deposit commission',s?s.payinCommissionPct+'%':'—','Deducted immediately'],
  ['Withdrawal commission',s?s.payoutCommissionPct+'% + GH₵'+s.payoutFlatFee:'—','Per merchant override available'],
  ['Settlement',s?`${s.settlement} · ${s.payoutMode}`:'—',s&&s.instantEnabled?'Instant offered':'Instant off']];
 const attention:string[]=[];
 if(secrets&&secrets.providerApiKey!=='set')attention.push('One Wallet provider key not set — collections cannot send prompts yet.');
 if(secrets&&secrets.webhookSecret!=='set')attention.push('Webhook secret not set.');
 if(pending.length)attention.push(pending.length+' payout(s) waiting in the queue.');
 if(health&&health.status!=='ok')attention.push('Backend health check failing — check Render.');
 return(<>
  <div className="grid">{stats.map(([k,v,sub])=>(
   <div className="card stat statCard" key={k}><div className="k">{k}</div>
   <div className="v">{v}</div><div className="s">{sub}</div></div>))}</div>

  <IncomeChart title="Platform income (net of commission)"/>
  <Card title="Needs attention">
   {attention.length?<ul className="checkList">{attention.map((a,i)=><li key={i}>{a}</li>)}</ul>
    :<p className="muted">Nothing needs attention. Provider configured, queue clear.</p>}
  </Card>

  <Card title="Quick actions">
   <div className="devRow">
    <Link className="btn" href="/admin/settings">Settings & commissions</Link>
    <Link className="btn ghost" href="/admin/merchants">Merchants</Link>
    <Link className="btn ghost" href="/admin/payouts">Payout queue</Link>
    <Link className="btn ghost" href="/dashboard/developers">API keys</Link>
   </div>
  </Card>

  <Card title="System status">
   <div className="tableWrap"><table className="tbl"><tbody>
    <tr><td>Backend</td><td>{health?(health.status==='ok'?'Live':'Unreachable'):'Checking…'}</td></tr>
    <tr><td>Ingress + API</td><td>{health?.ingress==='ok'&&health?.api==='ok'?'OK':'—'}</td></tr>
    <tr><td>One Wallet provider key</td><td>{secrets?(secrets.providerApiKey==='set'?'Configured':'Not set — Admin Settings'):'Sign in as admin to check'}</td></tr>
    <tr><td>Webhook secret</td><td>{secrets?(secrets.webhookSecret==='set'?'Configured':'Not set'):'—'}</td></tr>
    <tr><td>Merchant webhook URL</td><td>{secrets?(secrets.merchantWebhookUrl==='set'?'Configured':'Not set'):'—'}</td></tr>
   </tbody></table></div>
  </Card>

  <Card title="Recent admin activity">
   <Empty text="No activity yet — payments, payouts and settings changes will appear here"/>
  </Card>
 </>);
}
