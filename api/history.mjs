const archive='https://qms-finality-archive.eylulbaris.workers.dev/history.json'
const backup='https://raw.githubusercontent.com/bars26/qms-finality-monitor/measurements/history.json'

async function load(url){
  const response=await fetch(url,{signal:AbortSignal.timeout(5500),redirect:'error'})
  if(!response.ok)throw Error('Archive unavailable')
  const rows=await response.json()
  if(!Array.isArray(rows)||rows.length>1000||rows.some(x=>!Number.isSafeInteger(x?.at)||x.state==='ok'&&(!Number.isFinite(x.seconds)||x.seconds<0)))throw Error('Invalid archive')
  return rows
}

export default async function history(req,res){
  res.setHeader('Content-Type','application/json')
  if(req.method!=='GET'){res.statusCode=405;return res.end('[]')}
  const [cloud,git]=await Promise.all([archive,backup].map(url=>load(url).catch(()=>null)))
  if(!cloud&&!git){res.statusCode=503;return res.end('[]')}
  const now=Date.now()
  // Missing header = failed request, 0 = reachable but empty in the retained window.
  for(const [name,input] of [['Cloudflare',cloud],['GitHub',git]]){
    if(!input)continue
    const times=input.map(r=>r.at).filter(at=>at>=now-604800000&&at<=now)
    res.setHeader('X-QMS-'+name,String(Math.max(0,...times)))
  }
  const rows=new Map()
  for(const row of [...(git||[]),...(cloud||[])]){
    if(row.at>=now-604800000&&row.at<=now+30000)rows.set(row.at,row)
  }
  res.setHeader('Cache-Control','public, max-age=30, s-maxage=60')
  res.setHeader('X-QMS-Sources',[cloud&&'cloudflare',git&&'github'].filter(Boolean).join(','))
  res.end(JSON.stringify([...rows.values()].sort((a,b)=>a.at-b.at).slice(-1000)))
}
