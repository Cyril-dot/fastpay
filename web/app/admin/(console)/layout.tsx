import {Shell,adminLinks} from '@/components/ui';
export default function Layout({children}:{children:React.ReactNode}){
 return <Shell title="Admin" links={adminLinks} admin>{children}</Shell>;
}
