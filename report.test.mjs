import assert from 'node:assert/strict'
import {summarize,incidents} from './public/report.mjs'
import history from './api/history.mjs'
const hour=3600000,end=Date.now(),row=(offset,seconds=5)=>({at:end-offset*hour,state:'ok',seconds})
const data=[row(24,21),row(2,45),row(.1,3),row(0,6),row(-1)]
assert.deepEqual(summarize(data,end,24),{hours:24,valid:3,total:3,occupied:2,slots:96,median:6,p95:45})
assert.equal(summarize(data,end-24*hour,24).median,21)
assert.equal(summarize([],end,168).median,null)
const incomplete=[{at:end-hour,state:'already'},{at:end,state:'timeout'}]
assert.equal(summarize(incomplete,end,24).valid,0)
assert.deepEqual(incidents(incomplete,end,24).map(e=>e.type),['failed'])
assert.deepEqual(incidents([{...row(2,45),gap:5,rtt:5000}],end,24).map(e=>e.type),['gap','rpc','blocks','slow'])
assert.equal(incidents([],end,24).length,0)
const saved=global.fetch
async function request(cloud,git){
  global.fetch=async url=>{
    const value=url.includes('workers.dev')?cloud:git
    if(value===null)throw Error()
    return Response.json(value)
  }
  const res={statusCode:200,setHeader(k,v){this[k]=v},end(body){this.rows=JSON.parse(body)}}
  await history({method:'GET'},res)
  return res
}
try{
 const both=await request([row(1),row(200)],[row(1),row(2)])
 assert.deepEqual(both.rows,[row(2),row(1)])
 assert.equal(both['X-QMS-Cloudflare'],String(end-hour))
 assert.equal((await request(null,[row(1)])).rows.length,1)
 assert.equal((await request([row(1)],null)).rows.length,1)
 assert.equal((await request([],null))['X-QMS-Cloudflare'],'0')
 assert.equal((await request(null,null)).statusCode,503)
}finally{global.fetch=saved}
console.log('Report and fallback tests passed')
