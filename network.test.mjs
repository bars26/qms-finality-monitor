import assert from 'node:assert/strict'
import {aggregate} from './api/network.mjs'
const now=Date.parse('2026-12-18T22:50:00Z')
const chart_data=Array.from({length:15},(_,i)=>({date:'2026-12-'+String(18-i).padStart(2,'0'),transactions_count:i}))
const tx={hash:'0x'+'a'.repeat(64),block_number:3,timestamp:'2026-12-18T22:00:00Z',from:{hash:'0x'+'1'.repeat(40)},to:{hash:'0x'+'2'.repeat(40),is_contract:true},status:'ok'}
const s=aggregate({total_addresses:'15'},{chart_data},{items:[tx,tx,{},null]},now)
assert.equal(s.week,28)
assert.equal(s.prior,77)
assert.equal(s.series.at(-1).date,'2026-12-17')
assert.equal(s.addresses,15)
assert.equal(s.transactions,null)
assert.equal(s.sample.size,1)
assert.deepEqual(s.sample.top,[[tx.to.hash,1]])
assert.ok(!JSON.stringify(s).includes(tx.from.hash))
chart_data.splice(3,1)
assert.equal(aggregate(null,{chart_data},null,now).week,null)
assert.equal(aggregate(null,null,null,now),null)
console.log('Network tests passed')
