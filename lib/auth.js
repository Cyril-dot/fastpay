// Admin login: email + password set in backend env, defaults below.
// Change on Render: ADMIN_EMAIL / ADMIN_PASSWORD.
const crypto=require('crypto');
const ADMIN_EMAIL=process.env.ADMIN_EMAIL||'admin@instantpay.gh';
const ADMIN_PASSWORD=process.env.ADMIN_PASSWORD||'instantpay-admin';
const tokenFor=email=>crypto.createHmac('sha256',ADMIN_PASSWORD).update(email).digest('hex');
module.exports={
  login(email,password){
    if(email===ADMIN_EMAIL&&password===ADMIN_PASSWORD)
      return {token:tokenFor(email),email};
    return null;
  },
  isAdmin(req){
    const t=req.headers['x-admin-token']||'';
    return t&&t===tokenFor(ADMIN_EMAIL);
  }
};
