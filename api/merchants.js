// Admin: real merchant list.
const auth=require('../lib/auth');const M=require('../lib/merchants');
module.exports=(req,res)=>{
  if(!auth.isAdmin(req))return res.status(401).json({error:'admin login required'});
  if(req.method==='GET')return res.json({merchants:M.list()});
  res.status(405).json({error:'method not allowed'});
};
