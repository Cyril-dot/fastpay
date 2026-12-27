import {Shell,adminLinks} from '@/components/ui';
import {AdminGuard} from '@/components/guard';
export default function Layout({children}:{children:React.ReactNode}){
 return <AdminGuard><Shell title="Admin" links={adminLinks} admin>{children}</Shell></AdminGuard>;
}
