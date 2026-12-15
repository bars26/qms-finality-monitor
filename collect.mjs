import {readFile,writeFile} from 'node:fs/promises'
import {setTimeout as wait} from 'node:timers/promises'
import {observe,rpc} from './api/status.mjs'
const file=process.argv[2] || 'history.json'
const old=await readFile(file,'utf8').then(JSON.parse).catch(e=>{if(e.code==='ENOENT')return [];throw e})
const at=Date.now()
const row={at,state:'unavailable'}
try{
 const first=await observe()
 const height=first.head
 Object.assign(row,{height,gap:height-first.final,at:first.at,rtt:first.at-at})
 if(first.final===height)row.state='already'
 else {
  row.state='timeout'
  let previous=first
  for(let i=0;i<18;i++){
   await wait(5000)
   const s=await observe()
   if(s.at-previous.at>20000||s.at-first.at>95000){row.state='interrupted';break}
   if(s.final<previous.final||s.head<previous.head){row.state='reset';break}
   previous=s
   if(s.final<height)continue
   const hash=s.final===height?s.finalHash:(await rpc('eth_getBlockByNumber',['0x'+height.toString(16),false]))?.hash
   if(!hash)throw Error()
   row.state=hash===first.hash?'ok':'changed'
   if(row.state==='ok')row.seconds=(s.at-first.at)/1000
   break
  }
 }
}catch{row.state='unavailable'}
const rows=old.filter(x=>x.at>at-7*86400000&&x.at<row.at)
rows.push(row)
await writeFile(file,JSON.stringify(rows.slice(-1000))+'\n')
console.log(row)
