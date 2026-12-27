import {Card,Empty} from '@/components/ui';
export default function Page(){return(<>
 <header className="mainhead"><div><h2>Stuck payments</h2><p>Payments needing attention</p></div></header>
 <Card><Empty text="No stuck payments"/></Card></>);}
