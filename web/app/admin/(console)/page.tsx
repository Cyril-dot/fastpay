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
  fetch('/health').then(r=>r.json()).then(setHealth)
   .catch(()=>setHealth({status:'unreachable'}));
  api('/api/secrets').then(r=>r.ok&&setSecrets(r.data));
  api('/api/payouts').then(r=>r.ok&&Array.isArray(r.data)&&setPayouts(r.data));
 },[]);
 const pending=payouts.filter(p=>
  ['pending_approval','queued','processing'].includes(p.status));
 const merchants=s?.merchantCommissions
  ?Object.keys(s.merchantCommissions).length:0;
 const stats:[string,string,string][]=[
  ['Volume (30 days)','GH₵ 0.00','No collections yet'],
  ['Platform balance','GH₵ 0.00','Net of commission'],
  ['Payouts pending',String(pending.length),
   pending.length?'Needs attention':'Queue clear'],
  ['Merchants with custom commission',String(merchants),
   'Platform default otherwise'],
  ['Success rate','—','No activity yet'],
  ['Deposit commission',s?s.payinCommissionPct+'%':'—',
   'Deducted immediately'],
  ['Withdrawal commission',
   s?s.payoutCommissionPct+'% + GH₵'+s.payoutFlatFee:'—',
   'Per merchant override available'],
  ['Settlement',s?`${s.settlement} · ${s.payoutMode}`:'—',
   s&&s.instantEnabled?'Instant offered':'Instant off']];
 const attention:[string,string,string][]=[];
 if(secrets&&secrets.providerApiKey!=='set')attention.push([
  'One Wallet provider key not set — collections cannot send prompts yet.',
  '/admin/settings','Set key']);
 if(secrets&&secrets.webhookSecret!=='set')attention.push([
  'Webhook secret not set — signed deliveries cannot be verified.',
  '/admin/settings','Set secret']);
 if(pending.length)attention.push([
  pending.length+' payout(s) waiting in the queue.',
  '/admin/payouts','View queue']);
 if(health&&health.status!=='ok')attention.push([
  'Backend health check failing — check Render.','/admin','Retry']);
 const pill=(ok:boolean|null,label:string)=>(
  <span className={`statusPill ${ok===null?'pillNeutral':ok?'pillOk':'pillWarn'}`}>
   {label}</span>);
 const sysRow=(name:string,sub:string,node:React.ReactNode)=>(
  <div className="sysRow" key={name}>
   <span>{name}<small>{sub}</small></span>{node}</div>);
 return(<>
  <div className="pageHead"><h2>Overview</h2>
   <p>Platform money, income net of commission, and anything that
    needs your hand.</p></div>
  <div className="grid">{stats.map(([k,v,sub])=>(
   <div className="card stat statCard" key={k}><div className="k">{k}</div>
   <div className="v">{v}</div><div className="s">{sub}</div></div>))}</div>

  <IncomeChart title="Platform income (net of commission)"/>

  <Card title="Needs attention">
   {attention.length?(
    <div className="attnList">{attention.map(([text,href,cta],i)=>(
     <div className="attnRow" key={i}><span className="attnDot"/>
      <p>{text}</p><Link href={href}>{cta}</Link></div>))}
    </div>)
   :(<div className="attnOk"><span className="attnDot"/>
     Nothing needs attention. Provider configured, queue clear.</div>)}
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
    {sysRow('Backend','Render service',
     pill(health?health.status==='ok':null,
      health?(health.status==='ok'?'Live':'Unreachable'):'Checking…'))}
    {sysRow('Ingress + API','One combined service',
     pill(health?health.ingress==='ok'&&health.api==='ok':null,
      health?.ingress==='ok'&&health?.api==='ok'?'OK':'—'))}
    {sysRow('One Wallet provider key','Collections rail',
     pill(secrets?secrets.providerApiKey==='set':null,
      secrets?(secrets.providerApiKey==='set'?'Configured':'Not set')
       :'Sign in as admin'))}
    {sysRow('Webhook secret','Signed delivery verification',
     pill(secrets?secrets.webhookSecret==='set':null,
      secrets?(secrets.webhookSecret==='set'?'Configured':'Not set'):'—'))}
    {sysRow('Merchant webhook URL','Event forwarding',
     pill(secrets?secrets.merchantWebhookUrl==='set':null,
      secrets?(secrets.merchantWebhookUrl==='set'?'Configured':'Not set'):'—'))}
   </div>
  </Card>

  <Card title="Recent admin activity">
   <Empty text="No activity yet — payments, payouts and settings changes will appear here"/>
  </Card>
 </>);
}
