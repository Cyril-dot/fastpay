const {getSettings,setSettings}=require('../lib/store');
module.exports=(req,res)=>{
  if(req.method==='GET')return res.json(getSettings());
  if(req.method==='PUT'){
    if(req.headers['x-admin-key']!==process.env.ADMIN_KEY)
      return res.status(401).json({error:'admin key required'});
    return res.json(setSettings(req.body||{}));
  }
  res.status(405).json({error:'method not allowed'});
};
