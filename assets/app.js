// InstantPay shared frontend: API client, shell, toast. No demo data.
const IP=(()=>{
  const base=(location.pathname.includes('/dashboard/')||location.pathname.includes('/admin/'))?'../':'./';
  const api=async(path,opts={})=>{
    const headers={'Content-Type':'application/json',...(opts.headers||{})};
    const tok=sessionStorage.getItem('fp_admin_token');
    if(tok&&opts.admin)headers['x-admin-token']=tok;
    const r=await fetch(path,{...opts,headers,
      body:opts.body&&typeof opts.body!=='string'?JSON.stringify(opts.body):opts.body});
    const data=await r.json().catch(()=>({}));
    return {ok:r.ok,status:r.status,data};
  };
  let toastEl;
  const toast=msg=>{
    if(!toastEl){toastEl=document.createElement('div');toastEl.id='toast';document.body.appendChild(toastEl);}
    toastEl.textContent=msg;toastEl.classList.add('on');
    clearTimeout(toastEl._t);toastEl._t=setTimeout(()=>toastEl.classList.remove('on'),3400);
  };
  const money=n=>'GH₵ '+Number(n||0).toLocaleString('en-GH',{minimumFractionDigits:2,maximumFractionDigits:2});
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ICONS={
    home:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
    tx:'<path d="M4 6h16M4 12h16M4 18h10"/>',
    link:'<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7L12.5 18.5"/>',
    payout:'<path d="M12 3v13"/><path d="m6 11 6 6 6-6"/><path d="M4 21h16"/>',
    code:'<path d="m8 8-4 4 4 4M16 8l4 4-4 4"/>',
    gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.5 4.5l2 2M17.5 17.5l2 2M19.5 4.5l-2 2M6.5 17.5l-2 2"/>',
    users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5"/><path d="M16 5a3.5 3.5 0 0 1 0 6.6M18.5 15.3c1.6.7 2.7 2.3 3 4.7"/>',
    out:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>'};
  const icon=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]||''}</svg>`;
  const MERCHANT_NAV=[
    ['Overview','dashboard/index.html','home'],
    ['Transactions','dashboard/transactions.html','tx'],
    ['Payment links','dashboard/payment-links.html','link'],
    ['Payouts','dashboard/payouts.html','payout'],
    ['Developers','dashboard/developers.html','code'],
    ['Settings','dashboard/settings.html','gear']];
  const ADMIN_NAV=[
    ['Overview','admin/index.html','home'],
    ['Merchants','admin/merchants.html','users'],
    ['Payouts','admin/payouts.html','payout'],
    ['Settings','admin/settings.html','gear']];
  function shell(kind,active){
    const nav=kind==='admin'?ADMIN_NAV:MERCHANT_NAV;
    const links=nav.map(([label,href,ic])=>
      `<a href="${base}${href}" class="${label===active?'on':''}">${icon(ic)}${label}</a>`).join('');
    const mobile=nav.map(([label,href])=>
      `<a href="${base}${href}" class="${label===active?'on':''}">${label}</a>`).join('');
    const badge=kind==='admin'?'<div class="badge"><span class="pill">Admin console</span></div>':'';
    const out=kind==='admin'?'IP.adminLogout()':'IP.merchantLogout()';
    document.getElementById('shell').insertAdjacentHTML('afterbegin',`
      <aside class="sidebar">
        <a class="brand" href="${base}index.html"><img src="${base}logo.svg" alt="">Instant<em>Pay</em></a>
        ${badge}
        <nav class="snav">${links}</nav>
        <div class="foot"><nav class="snav">
          <a href="${base}index.html">${icon('home')}Back to site</a>
          <a href="#" onclick="${out};return false">${icon('out')}Sign out</a>
        </nav></div>
      </aside>
      <div class="mobilenav">
        <div class="bar">
          <a class="brand" href="${base}index.html"><img src="${base}logo.svg" alt="">Instant<em>Pay</em></a>
          <a href="#" onclick="${out};return false" style="color:var(--muted);font-weight:600;font-size:.92rem">Sign out</a>
        </div>
        <div class="row">${mobile}</div>
      </div>`);
  }
  const adminGuard=()=>{
    if(!sessionStorage.getItem('fp_admin_token')){location.href=base+'admin/login.html';return false;}
    return true;
  };
  const adminLogout=()=>{
    sessionStorage.removeItem('fp_admin_token');sessionStorage.removeItem('fp_admin');
    location.href=base+'admin/login.html';
  };
  const merchantLogout=()=>{sessionStorage.removeItem('fp_merchant');location.href=base+'login.html';};
  const settings=async()=>{try{const r=await api('/api/settings');return r.ok?r.data:null;}catch{return null;}};
  return {base,api,toast,money,esc,icon,shell,adminGuard,adminLogout,merchantLogout,settings};
})();
