import './globals.css';
import {Plus_Jakarta_Sans,JetBrains_Mono} from 'next/font/google';
const jakarta=Plus_Jakarta_Sans({subsets:['latin'],weight:['400','500','600','700','800'],variable:'--font-jakarta',display:'swap'});
const mono=JetBrains_Mono({subsets:['latin'],weight:['400','700'],variable:'--font-mono',display:'swap'});
export const metadata={title:'InstantPay — Modern payments for Ghana',
 description:'Mobile Money collections and payouts for Ghana.'};
export default function RootLayout({children}:{children:React.ReactNode}){
 return(<html lang="en" className={`${jakarta.variable} ${mono.variable}`}><body>{children}</body></html>);
}
