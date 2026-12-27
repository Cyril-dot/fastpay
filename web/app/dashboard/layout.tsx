import {Shell,dashLinks} from '@/components/ui';
import {MerchantGuard} from '@/components/guard';
export default function Layout({children}:{children:React.ReactNode}){
 return <MerchantGuard><Shell title="Dashboard" links={dashLinks}>{children}</Shell></MerchantGuard>;
}
