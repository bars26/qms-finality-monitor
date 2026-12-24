import assert from 'node:assert/strict'
import visits,{network,visitor,dates} from './api/visits.mjs'

assert.equal(network('203.0.113.7'),'203.0.113.7')
assert.equal(network('::ffff:203.0.113.7'),'203.0.113.7')
assert.equal(network('2001:db8:1:2:aaaa::1'),network('2001:0DB8:1:2:bbbb:cccc:dddd:eeee'))
assert.notEqual(network('2001:db8:1:2::1'),network('2001:db8:1:3::1'))
assert.equal(network('2001:db8::1'),'2001:db8:0:0::/64')
assert.equal(network('::1'),'0:0:0:0::/64')
for(const bad of [undefined,'','unknown','203.0.113.7, 10.0.0.1'])assert.equal(network(bad),null)

const key='k'.repeat(32),chrome='Mozilla/5.0 (Macintosh) Chrome/140.0 Safari/537.36'
assert.equal(visitor('203.0.113.7',chrome,key),visitor('203.0.113.7',chrome,key))
assert.notEqual(visitor('203.0.113.7',chrome,key),visitor('203.0.113.8',chrome,key))
assert.notEqual(visitor('203.0.113.7',chrome,key),visitor('203.0.113.7',chrome,'x'.repeat(32)))
for(const agent of [undefined,'curl/8.7','Mozilla/5.0 (compatible; Googlebot/2.1)','Mozilla/5.0 HeadlessChrome/140','Mozilla/5.0 AdsBot-Google'])assert.equal(visitor('203.0.113.7',agent,key),null)
assert.ok(visitor('203.0.113.7','Mozilla/5.0 (Linux; Android 13; CUBOT P80)',key))
assert.deepEqual(dates(Date.parse('2027-01-01T00:30:00Z'),3),['2027-01-01','2026-12-31','2026-12-30'])

const db=new Map(),sent=[],savedFetch=global.fetch,savedNow=Date.now
let down=false
global.fetch=async(url,{body,headers})=>{
 assert.equal(url,'https://store.test/pipeline')
 assert.equal(headers.Authorization,'Bearer token')
 if(down)throw Error('offline')
 sent.push(body)
 return Response.json(JSON.parse(body).map(([name,k,...rest])=>{
  if(name==='PFADD'){db.set(k,(db.get(k)||new Set()).add(rest[0]));return {result:1}}
  if(name==='PFCOUNT')return {result:new Set([k,...rest].flatMap(x=>[...(db.get(x)||[])])).size}
  if(name==='SET'){if(!db.has(k))db.set(k,rest[0]);return {result:'OK'}}
  if(name==='GET')return {result:db.get(k)??null}
  if(name==='EXPIRE')return {result:1}
  return {error:'unknown'}
 }))
}
async function call(method,{ip='203.0.113.7',agent=chrome,origin='https://qms.test'}={}){
 const res={statusCode:200,setHeader(k,v){this[k]=v},end(body){this.body=body}}
 await visits({method,headers:{host:'qms.test',origin,'user-agent':agent,'x-real-ip':ip}},res)
 return {code:res.statusCode,cache:res['Cache-Control'],json:res.body?JSON.parse(res.body):null}
}
try{
 for(const k of ['KV_REST_API_URL','KV_REST_API_TOKEN','VISITOR_KEY'])delete process.env[k]
 assert.equal((await call('GET')).code,503)
 Object.assign(process.env,{KV_REST_API_URL:'https://store.test',KV_REST_API_TOKEN:'token',VISITOR_KEY:'short',VERCEL_ENV:'production'})
 assert.equal((await call('POST')).code,503)
 process.env.VISITOR_KEY=key
 let now=Date.parse('2026-12-24T22:00:00Z')
 Date.now=()=>now
 const empty=await call('GET')
 assert.deepEqual(empty.json,{at:now,since:null,today:0,week:0,month:0})
 assert.match(empty.cache,/s-maxage=120/)
 sent.length=0
 assert.equal((await call('POST')).code,204)
 await call('POST')
 assert.equal(sent.length,1,'A repeat on the same day is not written again')
 assert.ok(!sent[0].includes('203.0.113.7')&&!sent[0].includes('Mozilla'),'No address or browser string leaves the server')
 await call('POST',{ip:'203.0.113.8'})
 assert.equal((await call('POST',{origin:'https://other.test',ip:'203.0.113.9'})).code,403)
 assert.equal((await call('POST',{ip:'203.0.113.9'})).code,204)
 assert.equal((await call('POST',{origin:null,ip:'203.0.113.10'})).code,403)
 await call('POST',{agent:'Mozilla/5.0 (compatible; bingbot/2.0)'})
 assert.equal((await call('DELETE')).code,405)
 const reads=sent.length
 assert.equal((await call('GET')).json.month,0,'Repeat reads within a minute come from memory')
 assert.equal(sent.length,reads)
 now+=60000
 assert.deepEqual((await call('GET')).json,{at:now,since:'2026-12-24',today:3,week:3,month:3})
 now+=3*3600000
 await call('POST')
 assert.deepEqual((await call('GET')).json,{at:now,since:'2026-12-24',today:1,week:3,month:3},'A returning visitor is one person in the longer windows')
 now+=8*86400000
 assert.deepEqual((await call('GET')).json,{at:now,since:'2026-12-24',today:0,week:0,month:3})
 now+=30*86400000
 assert.equal((await call('GET')).json.month,0)
 sent.length=0
 for(let i=0;i<50;i++)await call('POST',{ip:'198.51.100.5',agent:chrome+' v'+i})
 assert.equal(sent.length,20,'One network cannot add unlimited browsers')
 for(let i=0;i<4000;i++)await call('POST',{ip:'10.'+(i>>16)+'.'+(i>>8&255)+'.'+(i&255)})
 assert.equal(sent.length,3000,'Daily writes per instance are capped')
 now+=86400000
 sent.length=0
 await call('POST',{ip:'198.51.100.5'})
 assert.equal(sent.length,1,'The cap resets the next day')
 process.env.VERCEL_ENV='preview'
 assert.equal((await call('GET')).json.since,null,'Preview visits stay out of the public total')
 now+=60000
 down=true
 const failed=await call('GET')
 assert.equal(failed.code,503);assert.equal(failed.cache,'no-store')
 assert.equal((await call('POST',{ip:'203.0.113.99'})).code,503)
}finally{global.fetch=savedFetch;Date.now=savedNow}
console.log('Visitor count tests passed')
