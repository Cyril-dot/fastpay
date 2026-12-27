'use client';
import {useState} from 'react';
import {Card} from '@/components/ui';

// Income from real ledger entries (gross / commission / net). Daily =
// last 7 days, Weekly = last 4 weeks, Monthly = last 6 months (Accra=GMT).
type Entry={type?:string;gross?:number;fee?:number;net?:number;at?:string};
type Period='Daily'|'Weekly'|'Monthly';
const money=(n:number)=>'GH₵ '+n.toFixed(2);
const dayMs=864e5;
function buckets(entries:Entry[],period:Period){
 const now=new Date(),today=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate());
 const defs:{label:string;from:number;to:number}[]=[];
 if(period==='Daily')for(let i=6;i>=0;i--){const from=today-i*dayMs;
  defs.push({label:i===0?'Today':new Date(from).toLocaleDateString('en-GB',{weekday:'short',timeZone:'UTC'}),
   from,to:from+dayMs});}
 else if(period==='Weekly')for(let i=3;i>=0;i--){const to=today+(1-i*7)*dayMs;
  defs.push({label:'W'+(4-i),from:to-7*dayMs,to});}
 else for(let i=5;i>=0;i--){const from=Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-i,1);
  const to=Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-i+1,1);
  defs.push({label:new Date(from).toLocaleDateString('en-GB',{month:'short',timeZone:'UTC'}),from,to});}
 return defs.map(d=>{const rows=entries.filter(e=>{const t=new Date(e.at||'').getTime();
   return t>=d.from&&t<d.to;});
  const s=(k:'gross'|'fee'|'net')=>Math.round(rows.reduce((a,e)=>a+(e[k]||0),0)*100)/100;
  return {...d,gross:s('gross'),fee:s('fee'),net:s('net')};});
}

export function IncomeChart({title='Income (net)',entries=[]}:{title?:string;entries?:Entry[]}){
 const [period,setPeriod]=useState<Period>('Daily');
 const bars=buckets(entries.filter(e=>!e.type||e.type==='deposit'),period);
 const sum=(k:'gross'|'fee'|'net')=>Math.round(bars.reduce((a,b)=>a+b[k],0)*100)/100;
 const gross=sum('gross'),fee=sum('fee'),net=sum('net');
 const max=Math.max(...bars.map(b=>b.net),0);
 const W=640,H=220,padL=44,padB=28,padT=16;
 const innerW=W-padL-16,innerH=H-padB-padT;
 const step=innerW/bars.length;
 return(<Card title={title}>
  <div className="incomeHead">
   <div className="incomeTotal">{money(net)}</div>
   <div className="seg incomeSeg" role="tablist" aria-label="Income period">
    {(['Daily','Weekly','Monthly'] as Period[]).map(p=>(
     <button key={p} className={period===p?'segOn':''} onClick={()=>setPeriod(p)}>{p}</button>))}
   </div>
  </div>
  <svg viewBox={`0 0 ${W} ${H}`} className="incomeSvg"
   role="img" aria-label={`${period} income chart, net ${money(net)}`}>
   {[0,.25,.5,.75,1].map((f,i)=>{const y=padT+innerH*(1-f);return(
    <g key={i}>
     <line x1={padL} x2={W-16} y1={y} y2={y} stroke="#eaecf0" strokeWidth="1"/>
     <text x={padL-8} y={y+4} textAnchor="end" fontSize="11" fill="#98a2b3">
      {f===0?'0':f===1&&max>0?max.toFixed(max<10?2:0):''}</text>
    </g>);})}
   {bars.map((b,i)=>{
    const x=padL+step*i+step/2;
    const h=max>0?Math.max(2,b.net/max*innerH):2;
    return(<g key={b.label+i}>
     <rect x={x-14} y={padT+innerH-h} width="28" height={h} rx="3"
      fill={b.net>0?'#7c3aed':'#d6bbfb'}>
      <title>{b.label}: {money(b.net)}</title></rect>
     <text x={x} y={H-8} textAnchor="middle" fontSize="11" fill="#667085">{b.label}</text>
    </g>);})}
   {max<=0&&<text x={padL+innerW/2} y={padT+innerH/2} textAnchor="middle"
    fontSize="13" fill="#98a2b3">No income yet</text>}
  </svg>
  <div className="incomeBreak">
   <div><span>Period</span><b>{period}</b></div>
   <div><span>Gross</span><b>{money(gross)}</b></div>
   <div><span>Commission</span><b>{money(fee)}</b></div>
   <div className="incomeNet"><span>Net made</span><b>{money(net)}</b></div>
  </div>
 </Card>);
}
