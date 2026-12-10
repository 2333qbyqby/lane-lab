// Local loopback-only server for the portable production bundle. Node.js 20+.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../dist/',import.meta.url));
const port = 4173;
const types={'.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
const server=createServer(async(req,res)=>{
 try{
  if(req.method!=='GET' && req.method!=='HEAD'){res.writeHead(405);res.end();return}
  const url=new URL(req.url??'/', 'http://127.0.0.1');
  const rel=decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
  const file=path.resolve(root,rel);
  if(!file.startsWith(path.resolve(root)+path.sep)) {res.writeHead(403);res.end();return}
  const info=await stat(file);
  if(!info.isFile()){res.writeHead(404);res.end();return}
  const headers={'Content-Type':types[path.extname(file)]??'application/octet-stream','Content-Length':info.size,'X-Content-Type-Options':'nosniff'};
  res.writeHead(200,headers);
  if(req.method==='HEAD')res.end();else createReadStream(file).pipe(res);
 }catch{res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('没有找到已构建的资源；请检查 dist 目录。');}
});
server.on('error',err=>{ console.error(err.message);process.exitCode=1; });
server.listen(port,'127.0.0.1',()=>console.log('LANE LAB: http://127.0.0.1:'+port+'/'));
