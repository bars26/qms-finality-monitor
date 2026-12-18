const base='https://testnet.qmsscan.io/api/v2/'
function count(n){
 if(typeof n!=='number' && !(typeof n==='string'&&/^\d+$/.test(n)))return null
 return Number.isSafeInteger(+n)&&+n>=0?+n:null
}
function addr(a){return /^0x[0-9a-f]{40}$/i.test(a?.hash)?a.hash.toLowerCase():null}

export function aggregate(stats,chart,recent,now){
 const today=new Date(now).toISOString().slice(0,10)
 const days=new Map()
 for(const r of Array.isArray(chart?.chart_data)?chart.chart_data:[]){
  const n=count(r?.transactions_count),date=r?.date
  if(n!==null && /^\d{4}-\d\d-\d\d$/.test(date)&&date<today&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().startsWith(date))days.set(date,n)
 }
 const end=Array.from(days.keys()).sort().at(-1)
 const series=end?Array.from({length:14},(_,i)=>{
   const date=new Date(Date.parse(end)-(13-i)*86400000).toISOString().slice(0,10)
   return {date,n:days.get(date)??null}
 }):[]
 const sum=a=>a.length===7&&a.every(d=>d.n!==null)?a.reduce((s,d)=>s+d.n,0):null
 const transactions=count(stats?.total_transactions),addresses=count(stats?.total_addresses)
 const senders=new Set(),created=new Set(),calls=new Map(),seen=new Set(),times=[]
 for(const tx of Array.isArray(recent?.items)?recent.items.slice(0,50):[]){
   if(!/^0x[0-9a-f]{64}$/i.test(tx?.hash)||seen.has(tx.hash.toLowerCase())||count(tx.block_number)===null||!addr(tx.from))continue
   const time=Date.parse(tx.timestamp)
   if(!Number.isFinite(time)||time>now+30000)continue
   times.push(time)
   seen.add(tx.hash.toLowerCase())
   senders.add(addr(tx.from))
   const target=addr(tx.to),contract=addr(tx.created_contract)
   if(tx.status==='ok'&&contract)created.add(contract)
   if(tx.to?.is_contract===true&&target)calls.set(target,(calls.get(target)||0)+1)
 }
 const sample=seen.size?{size:seen.size,from:Math.min(...times),to:Math.max(...times),senders:senders.size,created:created.size,
  top:Array.from(calls.entries()).sort((a,b)=>b[1]-a[1]).slice(0,3)}:null
 if(!sample&&!end&&transactions===null&&addresses===null)return null
 return {at:now,transactions,addresses,series,week:sum(series.slice(7)),prior:sum(series.slice(0,7)),sample}
}

export default async function network(req,res){
 res.setHeader('Content-Type','application/json')
 if(req.method!=='GET'){res.statusCode=405;return res.end('{}')}
 const parts=await Promise.all(['stats','stats/charts/transactions','transactions'].map(async path=>{
  try{
   const r=await fetch(base+path,{signal:AbortSignal.timeout(6500),redirect:'error'})
   if(r.ok)return await r.json()
  }catch{}
  return null
 }))
 const data=aggregate(...parts,Date.now())
 if(data)res.setHeader('Cache-Control','public, max-age=30, s-maxage=120')
 else res.statusCode=503
 res.end(JSON.stringify(data||{}))
}
