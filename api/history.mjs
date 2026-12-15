const url='https://raw.githubusercontent.com/bars26/qms-finality-monitor/measurements/history.json'
export default async function history(req,res){
 res.setHeader('Content-Type','application/json')
 if(req.method!=='GET'){res.statusCode=405;return res.end('[]')}
 try{
  const r=await fetch(url,{signal:AbortSignal.timeout(8500)})
  if(!r.ok)throw Error()
  const rows=await r.json()
  if(!Array.isArray(rows)||rows.length>1000||rows.some(x=>!Number.isSafeInteger(x.at)||x.state==='ok'&&(!Number.isFinite(x.seconds)||x.seconds<0)))throw Error()
  res.setHeader('Cache-Control','public, max-age=60, s-maxage=180')
  res.end(JSON.stringify(rows))
 }catch{res.statusCode=503;res.end('[]')}
}
