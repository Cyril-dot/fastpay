import {Card} from '@/components/ui';
import Link from 'next/link';
export default function Developers(){
 return(<><Card title="API keys">
  <p className="muted">Your keys look like <code>ip_live_…</code> and
  <code> ip_test_…</code>. Keys are issued by InstantPay admin.</p>
  <pre>Authorization: Bearer ip_live_...</pre></Card>
 <Card title="Webhooks"><p className="muted">Signed events confirm every
  payment. Verify, re-query, fulfil once.</p>
  <Link className="btn" href="/docs">API docs</Link></Card></>);
}
