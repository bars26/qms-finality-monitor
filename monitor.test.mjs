import assert from 'node:assert/strict'
import {Monitor,stats} from './public/metrics.mjs'
import {probe,observe} from './api/status.mjs'
import a from './public/probe.json' with {type:'json'}
assert.deepEqual(stats([]),[null,null,null])
assert.deepEqual(stats(Array.from({length:20},(_,i)=>({seconds:i+1}))),[10.5,10.5,19])
const m=new Monitor()
function push(at,head,final,confirmed={}){m.push({at,head,final,confirmed,hash:'b'+head,finalHash:'b'+final})}
push(1,5,5);push(5001,6,5);push(10001,6,5);push(15001,7,6,{6:'b6'})
assert.equal(m.samples[0].seconds,10)
push(20001,8,7,{7:'other'});assert.equal(m.changes,1)
push(60001,9,8,{8:'b8'});assert.equal(m.samples.length,1)
push(61001,3,1);assert.equal(m.samples.length,0)
assert.equal((await probe(async n=>n==='eth_chainId'?19480:n==='eth_getCode'?a.runtime:'0x02')).count,'2')
assert.equal((await probe(async()=>1)).match,false)
let final=4,status='0x1',canonical='a'
const read=async(m,[n]=[])=>m==='eth_chainId'?19480:m==='eth_getTransactionReceipt'?{status,blockNumber:5,transactionHash:'h',blockHash:'a'}:{hash:canonical,number:n==='finalized'?final:6,timestamp:10}
assert.equal((await observe('h',read)).finalized,false)
final=5
assert.equal((await observe('h',read)).finalized,true)
status='0x0'
assert.equal((await observe('h',read)).success,false)
canonical='b'
await assert.rejects(observe('h',read))
console.log('PASS')
