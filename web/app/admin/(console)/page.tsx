'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {Card,Empty} from '@/components/ui';
import {api,Settings} from '@/lib/api';
import {IncomeChart} from '@/components/income';
export default function AdminHome(){
 const [s,setS]=useState<Settings|null>(null);
 // backend: checking | live | unreachable (network) | error (HTTP)
 const [backend,setBackend]=useState('checking');
 const [secrets,setSecrets]=useState<any>(null);
 const [secretsErr,setSecretsErr]=useState(''); // '' | auth | unreachable | error
 const [payouts,setPayouts]=useState<any[]>([]);
 useEffect(()=>{
  api('/api/settings').then(r=>{
   if(r.ok){setS(r.data);setBackend('live');}
   else setBackend(r.status===0?'unreachable':'error');});
  api('/api/secrets').then(r=>{
   if(r.ok)setSecrets(r.data);
   else setSecretsErr(r.status===401||r.status===403?'auth'
    :r.status===0?'unreachable':'error');});
  api('/api/payouts').then(r=>r.ok&&Array.isArray(r.data)&&setPayouts(r.data));
 },[]);
 const pending=payouts.filter(p=>
  ['pending_approval','queued','processing'].includes(p.status));
 const merchants=s?.merchantCommissions
  ?Object.keys(s.merchantCommissions).length:0;
 const stats:[string,string,string][]=[
  ['Volume (30 days)','GH₵ 0.00',''],
  ['Platform balance','GH₵ 0.00',''],
  ['Payouts pending',String(pending.length),
   pending.length?'Needs attention':'Queue clear'],
  ['Merchants with custom commission',String(merchants),
   ''],
  ['Success rate','—',''],
  ['Deposit commission',s?s.payinCommissionPct+'%':'—',
   ''],
  ['Withdrawal commission',
   s?s.payoutCommissionPct+'% + GH₵'+s.payoutFlatFee:'—',
   ''],
  ['Settlement',s?`${s.settlement} · ${s.payoutMode}`:'—',
   s&&s.instantEnabled?'Instant offered':'Instant off']];
 const attention:[string,string,string][]=[];
 if(secrets&&secrets.providerApiKey!=='set')attention.push([
  'Provider key not set',
  '/admin/settings','Set key']);
 if(secrets&&secrets.webhookSecret!=='set')attention.push([
  'Webhook secret not set',
  '/admin/settings','Set secret']);
 if(pending.length)attention.push([
  pending.length+' payout(s) pending',
  '/admin/payouts','View queue']);
 if(secretsErr==='auth')attention.push([
  'Session expired — sign in again','/admin/login','Sign in']);
 else if(backend==='unreachable')attention.push([
  'Backend unreachable','/admin','Retry']);
 else if(backend==='error'||secretsErr)attention.push([
  'Backend error — retry','/admin','Retry']);
 const pill=(ok:boolean|null,label:string)=>(
  <span className={`statusPill ${ok===null?'pillNeutral':ok?'pillOk':'pillWarn'}`}>
   {label}</span>);
 const sysRow=(name:string,sub:string,node:React.ReactNode)=>(
  <div className="sysRow" key={name}>
   <span>{name}<small>{sub}</small></span>{node}</div>);
 return(<>
  <div className="pageHead"><h2>Overview</h2></div>
  <div className="grid statsGrid">{stats.map(([k,v,sub])=>(
   <div className="card stat statCard" key={k}><div className="k">{k}</div>
   <div className="v">{v}</div><div className="s">{sub}</div></div>))}</div>

  <IncomeChart title="Platform income (net)"/>

  <Card title="Needs attention">
   {attention.length?(
    <div className="attnList">{attention.map(([text,href,cta],i)=>(
     <div className="attnRow" key={i}><span className="attnDot"/>
      <p>{text}</p><Link href={href}>{cta}</Link></div>))}
    </div>)
   :(<div className="attnOk"><span className="attnDot"/>
     All clear</div>)}
  </Card>

  <Card title="Quick actions">
   <div className="quickGrid">
    <Link className="btn" href="/admin/settings">Settings & commissions</Link>
    <Link className="btn ghost" href="/admin/merchants">Merchants</Link>
    <Link className="btn ghost" href="/admin/payouts">Payout queue</Link>
    <Link className="btn ghost" href="/admin/settings">API keys</Link>
   </div>
  </Card>

  <Card title="System status">
   <div className="sysRows">
    {sysRow('Backend','',
     pill(backend==='checking'?null:backend==='live',
      backend==='live'?'Live':backend==='checking'?'Checking…'
       :backend==='unreachable'?'Unreachable':'Error'))}
    {sysRow('Provider key','',
     pill(secrets?secrets.providerApiKey==='set':null,
      secrets?(secrets.providerApiKey==='set'?'Configured':'Not set')
       :secretsErr==='auth'?'Sign in again':'—'))}
    {sysRow('Webhook secret','',
     pill(secrets?secrets.webhookSecret==='set':null,
      secrets?(secrets.webhookSecret==='set'?'Configured':'Not set')
       :secretsErr==='auth'?'Sign in again':'—'))}
    {sysRow('Merchant webhook URL','',
     pill(secrets?secrets.merchantWebhookUrl==='set':null,
      secrets?(secrets.merchantWebhookUrl==='set'?'Configured':'Not set'):'—'))}
   </div>
  </Card>

  <Card title="Recent activity">
   <Empty text="No activity yet"/>
  </Card>
 </>);
}
