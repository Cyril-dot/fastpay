import {Card,Empty} from '@/components/ui';
export default function Page(){return(<>
 <Card title="Customers"><p className="muted">People who pay you appear here with
  their payment history. Pass customer phone and name on each payment to build
  this list automatically.</p>
 <Empty text="No customers yet — your first payer will appear here"/></Card></>);}
