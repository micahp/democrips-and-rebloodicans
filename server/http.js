'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {openAccounts,SESSION_MS}=require('./accounts');
const ROOT=path.resolve(__dirname,'..');
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json'};
const STATIC=/^\/(?:index|game|campaign|account|mint|legacy-character-picker|texas-election|road|texas)\.html$|^\/js\/[a-z0-9-]+\.js$|^\/art\/(?:illustrated|traits|placeholders)\/[A-Za-z0-9_.-]+\.(?:webp|png|jpg|svg)$/;
const cookie=req=>req.headers.cookie?.match(/(?:^|;\s*)dr_session=([A-Za-z0-9_-]+)/)?.[1];
const fail=(status,message)=>Object.assign(Error(message),{status});
function createServer({dbFile,origin,clock=Date.now,root=ROOT,electionTiming={}}){
 const base=new URL(origin);if(base.origin!==origin||!['http:','https:'].includes(base.protocol))throw Error('Set APP_ORIGIN to the actual origin, without trailing slash');
 if(base.protocol==='http:'&&!['localhost','127.0.0.1','[::1]'].includes(base.hostname))throw Error('Use HTTPS for a non-loopback deployment');
 const secure=base.protocol==='https:',accounts=openAccounts(dbFile,clock,electionTiming);
 const limits=new Map();
 function limit(req,action){
  // Conservatively use peer IP; trusted proxy deployments should rate-limit at the edge too.
  const key=req.socket.remoteAddress+':'+action,now=clock();
  for(const [k,v] of limits)if(v.expires<=now)limits.delete(k);
  const item=limits.get(key)||{count:0,expires:now+60000};
  if(++item.count>(action==='register'?5:30))throw fail(429,'Try again in a minute');
  limits.set(key,item);
 }
 function respond(res,status,body,token){
  const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'};
  if(token!==undefined)headers['Set-Cookie']='dr_session='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(token?SESSION_MS/1000:0)+(secure?'; Secure':'');
  res.writeHead(status,headers);res.end(JSON.stringify(body));
 }
 async function json(req){
  if((req.headers['content-type']||'').split(';')[0]!=='application/json')throw fail(415,'JSON required');
  let size=0,b=[];for await(const part of req){size+=part.length;if(size>8192)throw fail(413,'Request too large');b.push(part)}
  try{const value=JSON.parse(Buffer.concat(b));if(!value||typeof value!=='object'||Array.isArray(value))throw Error();return value}catch{throw fail(400,'Invalid JSON')}
 }
 const app=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  try{
   const url=new URL(req.url,origin),p=url.pathname;
   if(p.startsWith('/api/')){
    if(req.method==='GET'&&p==='/api/routes')return respond(res,200,accounts.routes(cookie(req)));
    if(req.method==='GET'&&p==='/api/profile')return respond(res,200,accounts.get(cookie(req)));
    if(req.method==='GET'&&p==='/api/texas')return respond(res,200,accounts.election(cookie(req)));
    if(req.method!=='POST')throw fail(404,'Unknown endpoint');
    if(req.headers.origin!==origin)throw fail(403,'Origin mismatch');
    const data=await json(req);
    if(p==='/api/routes')return respond(res,200,accounts.routes(cookie(req),true));
    if(p==='/api/register'){limit(req,'register');const r=accounts.register(data);return respond(res,201,{profile:r.profile,recovery:r.recovery},r.token)}
    if(p==='/api/login'){limit(req,'login');const r=accounts.login(data.recovery);return respond(res,200,{profile:r.profile},r.token)}
    if(p==='/api/logout'){accounts.logout(cookie(req));return respond(res,200,{ok:true},'')}
    if(p==='/api/portrait')return respond(res,200,accounts.setPortrait(cookie(req),data.portrait));
    if(p==='/api/work')return respond(res,200,accounts.work(cookie(req),data.requestId,data.job));
    if(p==='/api/texas/file')return respond(res,200,accounts.file(cookie(req),data.project));
    if(p==='/api/texas/vote')return respond(res,200,accounts.vote(cookie(req),data.candidate));
    if(p==='/api/texas/fund')return respond(res,200,accounts.fund(cookie(req),data.project));
    throw fail(404,'Unknown endpoint');
   }
   if(req.method!=='GET'&&req.method!=='HEAD')throw fail(405,'Method not allowed');
   const resource=p==='/'?'/index.html':p;
   if(!STATIC.test(resource)&&!['/mint-config.json','/vendor/ethers.min.js'].includes(resource))throw fail(404,'Not found');
   const file=resource==='/vendor/ethers.min.js'?path.join(ROOT,'node_modules/ethers/dist/ethers.umd.min.js'):path.join(root,resource);
   if(!fs.existsSync(file)||!fs.statSync(file).isFile())throw fail(404,'Not found');
   res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});
   if(req.method==='HEAD')return res.end();fs.createReadStream(file).pipe(res);
  }catch(e){if(!res.headersSent)respond(res,e.status||500,{error:e.status?e.message:'Server error'});else res.end()}
 });
 app.on('close',()=>accounts.close());return app;
}
if(require.main===module){
 const port=Number(process.env.PORT||8000),origin=process.env.APP_ORIGIN||'http://127.0.0.1:'+port;
 const dir=process.env.DR_DATA_DIR||path.join(ROOT,'.data');fs.mkdirSync(dir,{recursive:true});
 const seconds=process.env.DR_TEST_ELECTION_SECONDS;const electionTiming=seconds?{filing:Number(seconds)*1000,voting:Number(seconds)*1000,term:Number(seconds)*1000}:{};
 createServer({dbFile:path.join(dir,'accounts.sqlite'),origin,electionTiming}).listen(port,process.env.HOST||'127.0.0.1',()=>console.log('Listening at '+origin));
}
module.exports={createServer};
