import {createHmac} from 'node:crypto'
import {isIP} from 'node:net'

const day=86400000
const automated=/(?<!cu)bot\b|crawl|spider|slurp|headless|lighthouse|preview|vercel|playwright|puppeteer|selenium/i
const recent=new Set(),perNetwork=new Map()
let writes={day:'',n:0},cached={stage:'',at:0,body:null}
// Per server instance: a flood must not use up the free store.
function allowed(today,net){
 if(writes.day!==today){writes={day:today,n:0};perNetwork.clear();recent.clear()}
 const n=perNetwork.get(net)||0
 if(n>=20||writes.n>=3000)return false
 perNetwork.set(net,n+1);writes.n++
 return true
}

// Keep IPv4 as is. Reduce IPv6 to its /64 because devices rotate the rest.
export function network(ip){
 ip=String(ip||'').trim().toLowerCase().replace(/^::ffff:(?=\d+\.)/,'')
 if(isIP(ip)===4)return ip
 if(isIP(ip)!==6)return null
 const [head,tail]=ip.split('::')
 const left=head?head.split(':'):[]
 const right=tail?tail.split(':'):[]
 const groups=tail===undefined?left:[...left,...Array(Math.max(0,8-left.length-right.length)).fill('0'),...right]
 return groups.slice(0,4).map(g=>parseInt(g,16).toString(16)).join(':')+'::/64'
}
export function visitor(ip,agent,key){
 const net=network(ip)
 if(!net||!/^Mozilla\//.test(agent||'')||automated.test(agent))return null
 return createHmac('sha256',key).update(net+'\n'+agent).digest('hex').slice(0,32)
}
export const dates=(now,n)=>Array.from({length:n},(_,i)=>new Date(now-i*day).toISOString().slice(0,10))

async function redis(commands){
 const r=await fetch(process.env.KV_REST_API_URL+'/pipeline',{method:'POST',headers:{Authorization:'Bearer '+process.env.KV_REST_API_TOKEN},body:JSON.stringify(commands),signal:AbortSignal.timeout(4000),redirect:'error'})
 if(!r.ok)throw Error('Store HTTP '+r.status)
 const rows=await r.json()
 if(!Array.isArray(rows)||rows.length!==commands.length||rows.some(x=>x?.error))throw Error('Store error')
 return rows.map(x=>x.result)
}
function sameSite(req){
 try{return new URL(req.headers.origin).host===req.headers.host}catch{return false}
}
export default async function visits(req,res){
 const {KV_REST_API_URL:url,KV_REST_API_TOKEN:token,VISITOR_KEY:key,VERCEL_ENV:stage='local'}=process.env
 res.setHeader('Content-Type','application/json')
 res.setHeader('Cache-Control','no-store')
 const end=(code,body)=>{res.statusCode=code;res.end(body===undefined?'':JSON.stringify(body))}
 if(!['GET','POST'].includes(req.method))return end(405,{})
 if(!url||!token||!(key?.length>=32))return end(503,{})
 const now=Date.now(),prefix='qms:'+stage+':',seen=d=>prefix+'seen:'+d
 try{
  if(req.method==='POST'){
   if(!sameSite(req))return end(403,{})
   const ip=req.headers['x-real-ip']||(stage==='local'?req.socket?.remoteAddress:'')
   const id=visitor(ip,req.headers['user-agent'],key)
   if(!id)return end(204)
   const today=dates(now,1)[0]
   if(!(writes.day===today&&recent.has(id))&&allowed(today,network(ip))){
    // The HyperLogLog keeps registers for estimating a total, not the visitor id.
    await redis([['PFADD',seen(today),id],['EXPIRE',seen(today),40*day/1000],['SET',prefix+'since',today,'NX']])
    recent.add(id)
   }
   return end(204)
  }
  const fresh=()=>res.setHeader('Cache-Control','public, max-age=30, s-maxage=120')
  // Query strings bypass the CDN, so repeat reads are also answered from memory.
  if(cached.stage===stage&&now>=cached.at&&now-cached.at<60000){fresh();return end(200,cached.body)}
  const keys=dates(now,30).map(seen)
  const [since,...counts]=await redis([['GET',prefix+'since'],...[1,7,30].map(n=>['PFCOUNT',...keys.slice(0,n)])])
  if(counts.some(n=>!Number.isSafeInteger(n)||n<0))throw Error('Invalid count')
  fresh()
  cached={stage,at:now,body:{at:now,since:since??null,today:counts[0],week:counts[1],month:counts[2]}}
  end(200,cached.body)
 }catch{
  end(503,{})
 }
}
