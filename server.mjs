import network from './api/network.mjs'
import history from './api/history.mjs'
import visits from './api/visits.mjs'
import http from 'node:http'
import fs from 'node:fs'
import handler from './api/status.mjs'
const files=new Map([['/network.mjs','text/javascript'],['/visits.mjs','text/javascript'],['/report.mjs','text/javascript'],['/','text/html'],['/app.js','text/javascript'],['/style.css','text/css'],['/metrics.mjs','text/javascript']])
http.createServer((req,res)=>{
 const path=req.url.split('?')[0]
 if(path==='/api/network')return network(req,res)
 if(path==='/api/history')return history(req,res)
 if(path==='/api/visits')return visits(req,res)
 if(path==='/api/status')return handler(req,res)
 if(!files.has(path)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',files.get(path)+'; charset=utf-8')
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'")
 res.end(fs.readFileSync(new URL('public'+(path==='/'?'/index.html':path),import.meta.url)))
}).listen(4199,'127.0.0.1',()=>console.log('QMS Finality Monitor → http://127.0.0.1:4199'))
