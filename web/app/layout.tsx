import './globals.css';
export const metadata={title:'InstantPay — Modern payments for Ghana',
 description:'Mobile Money collections and payouts for Ghana.'};
export default function RootLayout({children}:{children:React.ReactNode}){
 return(<html lang="en"><body>{children}</body></html>);
}
