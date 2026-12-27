'use client';
import {useState} from 'react';
import {Card} from '@/components/ui';

// Income made minus commission (net). No transactions endpoint yet, so the
// series is honest zeros with a real axis — it fills in when data lands.
const PERIODS={
 Daily:{labels:['Mon','Tue','Wed','Thu','Fri','Sat','Today'],total:'GH₵ 0.00 made today'},
 Weekly:{labels:['W1','W2','W3','W4'],total:'GH₵ 0.00 made this month'},
 Monthly:{labels:['Jan','Mar','May','Jul','Sep','Nov'],total:'GH₵ 0.00 made this year'},
} as const;
type Period=keyof typeof PERIODS;

export function IncomeChart({title='Income (net of commission)'}:{title?:string}){
 const [period,setPeriod]=useState<Period>('Daily');
 const {labels,total}=PERIODS[period];
 const W=640,H=220,padL=44,padB=28,padT=16;
 const innerW=W-padL-16,innerH=H-padB-padT;
 const step=innerW/labels.length;
 return(<Card title={title}>
  <div className="devRow" style={{justifyContent:'space-between'}}>
   <div>
    <div style={{fontSize:'1.7rem',fontWeight:800,letterSpacing:'-.02em'}}>{total}</div>
    <p className="muted" style={{margin:'4px 0 0'}}>Gross GH₵ 0.00 · Commission GH₵ 0.00 · Net GH₵ 0.00</p>
   </div>
   <div className="seg" role="tablist" aria-label="Income period">
    {(Object.keys(PERIODS) as Period[]).map(p=>(
     <button key={p} className={period===p?'segOn':''} onClick={()=>setPeriod(p)}>{p}</button>))}
   </div>
  </div>
  <svg viewBox={`0 0 ${W} ${H}`} style={{width:'100%',height:'auto',marginTop:18}}
   role="img" aria-label={`${period} income chart, no income yet`}>
   {[0,.25,.5,.75,1].map((f,i)=>{const y=padT+innerH*(1-f);return(
    <g key={i}>
     <line x1={padL} x2={W-16} y1={y} y2={y} stroke="#eaecf0" strokeWidth="1"/>
     <text x={padL-8} y={y+4} textAnchor="end" fontSize="11" fill="#98a2b3">
      {f===0?'0':''}</text>
    </g>);})}
   {labels.map((l,i)=>{
    const x=padL+step*i+step/2;
    return(<g key={l}>
     <rect x={x-14} y={padT+innerH-2} width="28" height="2" rx="1" fill="#d6bbfb"/>
     <text x={x} y={H-8} textAnchor="middle" fontSize="11" fill="#667085">{l}</text>
    </g>);})}
   <text x={padL+innerW/2} y={padT+innerH/2} textAnchor="middle"
    fontSize="13" fill="#98a2b3">No income yet — collections will chart here</text>
  </svg>
  <div className="tableWrap"><table className="tbl"><thead><tr>
   <th>Period</th><th>Gross</th><th>Commission</th><th>Net made</th></tr></thead>
   <tbody><tr><td>{period}</td><td>GH₵ 0.00</td><td>GH₵ 0.00</td>
   <td><strong>GH₵ 0.00</strong></td></tr></tbody></table></div>
 </Card>);
}
