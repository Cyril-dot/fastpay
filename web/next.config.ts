import type {NextConfig} from 'next';
const backend=(process.env.BACKEND_URL||'https://fastpay-ohhb.onrender.com').replace(/\/$/,'');
const nextConfig:NextConfig={
 async rewrites(){return[{source:'/api/:path*',destination:backend+'/api/:path*'},{source:'/health',destination:backend+'/health'}];},
 async headers(){return[{source:'/:path*',headers:[
  {key:'Strict-Transport-Security',value:'max-age=31536000; includeSubDomains'},
  {key:'X-Content-Type-Options',value:'nosniff'},
  {key:'X-Frame-Options',value:'DENY'},
  {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
  {key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'},
 ]}];}};
export default nextConfig;
