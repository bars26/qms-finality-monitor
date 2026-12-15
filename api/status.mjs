const rpcURL='https://rpc.testnet.qms.finance'
export async function rpc(method,params=[]){
 const res=await fetch(rpcURL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:1,method,jsonrpc:'2.0',params}),signal:AbortSignal.timeout(7500)})
 if(!res.ok)throw Error('RPC HTTP '+res.status)
 const data=await res.json()
 if(data.error||data.result===undefined)throw Error('RPC: '+method)
 return data.result
}
export async function observe(hash,call=rpc){
 const block=n=>call('eth_getBlockByNumber',[n,false])
 const [chain,fin,head,tx]=await Promise.all([call('eth_chainId'),block('finalized'),block('latest'),hash?call('eth_getTransactionReceipt',[hash]):null])
 if(Number(chain)!==19480||!fin?.hash||!head?.hash||Number(fin.number)>Number(head.number))throw Error('Tutarsız ağ verisi')
 if(![head,fin].every(b=>Number.isSafeInteger(Number(b.number))&&Number(b.number)>=0)||Number(head.number)===Number(fin.number)&&head.hash!==fin.hash)throw Error("Invalid snapshot")
 const snapshot={chain:Number(chain),head:Number(head.number),final:Number(fin.number),hash:head.hash,finalHash:fin.hash,at:Date.now(),gap:Number(head.timestamp)-Number(fin.timestamp)}
 if(!tx)return {...snapshot,state:hash?'waiting':'ready'}
 if(tx.transactionHash.toLowerCase()!==hash.toLowerCase()||!['0x0','0x1'].includes(tx.status))throw Error('Makbuz doğrulanamadı')
 const canonical=await block(tx.blockNumber)
 if(!tx.blockHash||canonical?.hash!==tx.blockHash||Number(tx.blockNumber)>snapshot.head)throw Error('Blok değişti, tekrar kontrol et')
 return {...snapshot,state:'included',height:Number(tx.blockNumber),blockHash:tx.blockHash,success:tx.status==='0x1',finalized:Number(tx.blockNumber)<=snapshot.final,contract:tx.contractAddress,gas:Number(tx.gasUsed)}
}
import artifact from '../public/probe.json' with {type:'json'}
const to='0xf444ea2ec170f1777ca49f596f9ef447bf463e95'
export async function probe(call=rpc){
 const [id,code]=await Promise.all([call('eth_chainId'),call('eth_getCode',[to,'latest'])])
 if(Number(id)!==19480||code!==artifact.runtime)return {match:false}
 const raw=await call('eth_call',[{to,data:'0x06661abd'},'latest'])
 return {match:true,count:BigInt(raw).toString()}
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store')
 const q=new URL(req.url,'http://localhost').searchParams,h=q.get('tx')||''
 const heights=(q.get('check')||'').split(',').filter(Boolean)
 if(req.method!=='GET'||(h&&!/^0x[0-9a-f]{64}$/i.test(h))||heights.length>8||heights.some(n=>!/^\d{1,12}$/.test(n))){res.writeHead(400);return res.end('Invalid request')}
 res.setHeader('Content-Type','application/json')
 try{
  if(q.has('probe'))return res.end(JSON.stringify(await probe()))
  const s=await observe(h)
  if(![s.head,s.final,s.gap].every(n=>Number.isSafeInteger(n)&&n>=0)||s.head===s.final&&s.hash!==s.finalHash)throw Error()
  s.confirmed={}
  await Promise.all([...new Set(heights)].filter(n=>+n<=s.final).map(async n=>{
    if(+n===s.final)s.confirmed[n]=s.finalHash
    else {
     const b=await rpc('eth_getBlockByNumber',['0x'+Number(n).toString(16),false])
     if(!b?.hash||Number(b.number)!==+n)throw Error()
     s.confirmed[n]=b.hash
    }
  }))
  res.end(JSON.stringify(s))
 }catch{res.statusCode=502;res.end(JSON.stringify({error:'Unavailable or inconsistent RPC response'}))}
}
