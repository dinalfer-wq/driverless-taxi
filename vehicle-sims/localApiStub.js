import express from 'express';
const app = express();
app.use(express.json());

app.post(['/crash','/battery','/ride'], (req,res)=>{
  console.log('HTTP got', req.path, req.body);
  res.json({ok:true, path:req.path});
});

app.listen(8080, ()=>console.log('stub listening on :8080'));