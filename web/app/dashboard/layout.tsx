import {Shell,dashLinks} from '@/components/ui';
export default function Layout({children}:{children:React.ReactNode}){
 return <Shell title="Dashboard" links={dashLinks}>{children}</Shell>;
}
