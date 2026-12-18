import {stats} from './metrics.mjs'

const hour=3600000
const slot=hour/4
const duration=n=>n==null?'—':n.toFixed(1)+' s'
const stamp=n=>new Date(n).toISOString().slice(0,16).replace('T',' ')+' UTC'

export function summarize(rows,end,hours){
  const start=end-hours*hour
  const selected=rows.filter(r=>r.at>start && r.at<=end)
  const valid=selected.filter(r=>r.state==='ok' && Number.isFinite(r.seconds) && r.seconds>=0)
  const [,median,p95]=stats(valid)
  // One slot per 15 minutes, anchored at the report time. Both sources can hit one slot.
  const occupied=new Set(selected.map(r=>Math.floor((end-r.at)/slot))).size
  return {hours,valid:valid.length,total:selected.length,median,p95,occupied,slots:hours*4}
}

export function incidents(rows,end,hours){
  const start=end-hours*hour
  const events=[]
  let prev=null
  for(const r of rows){
    if(r.at>end)continue
    if(r.at>start){
      if(prev!==null && r.at-prev>hour)events.push({at:r.at,from:prev,type:'gap'})
      if(!['ok','already'].includes(r.state))events.push({at:r.at,type:'failed'})
      if(r.state==='ok' && r.seconds>=45)events.push({at:r.at,type:'slow',value:duration(r.seconds)})
      if(Number.isSafeInteger(r.gap) && r.gap>=5)events.push({at:r.at,type:'blocks',value:r.gap})
      if(Number.isFinite(r.rtt) && r.rtt>=5000)events.push({at:r.at,type:'rpc',value:duration(r.rtt/1000)})
    }
    prev=r.at
  }
  if(prev!==null && end-prev>hour)events.push({at:end,from:prev,type:'gap'})
  return events.reverse()
}

export function updateReport(rows,now,period,en,feeds,state){
  const t=(tr,eng)=>en?eng:tr
  const el=id=>document.getElementById(id)
  const ready=state==='ready'
  const pending=state==='pending'
  const sourceLines=['Cloudflare','GitHub'].map(name=>{
    const at=feeds[name]
    const age=Math.max(0,Math.floor((now-Number(at))/60000))
    let info=at==null?t('veri alınamadı','unavailable'):Number(at)===0?t('kayıt yok','empty'):
      age<60?age+t(' dk önce','m ago'):Math.floor(age/60)+t(' sa önce','h ago')
    if(!ready)info=pending?'…':t('yenilenemedi','refresh failed')
    return name+' · '+info
  })
  el('feeds').replaceChildren(...sourceLines.map((line,i)=>{
    const tag=document.createElement('span')
    tag.textContent=line
    const at=Number(Object.values(feeds)[i])
    if(at>0)tag.title=stamp(at)
    if(!pending&&(!ready||!at||now-at>hour))tag.className='late'
    return tag
  }))
  el('compare').textContent=t('Ölçüm karşılaştırması','Sample comparison')
  const labels=[t('Son 24 saat','Last 24h'),t('Önceki 24 saat','Prior 24h'),t('Son 7 gün','Last 7 days')]
  const windows=[summarize(rows,now,24),summarize(rows,now-24*hour,24),summarize(rows,now,168)]
  const lines=windows.map((s,i)=>[
    labels[i],t('Medyan ','Median ')+duration(s.median),'P95 '+duration(s.p95),
    s.valid+'/'+s.total+t(' geçerli',' valid'),s.occupied+'/'+s.slots+t(' aralık',' slots')])
  el('windows').replaceChildren(...lines.map((line,i)=>{
    const card=document.createElement('div')
    const s=windows[i]
    for(const [j,value] of line.entries()){
      const p=document.createElement(j===1?'b':'span')
      p.textContent=value
      card.append(p)
    }
    const meter=document.createElement('meter')
    meter.max=s.slots
    meter.value=s.occupied
    meter.setAttribute('aria-label',line[0]+' '+line[4])
    card.append(meter)
    return card
  }))
  const note=t('Aralık, en az bir kontrol bulunan 15 dakikadır. Boşluklar ağ kesintisini kanıtlamaz. Az örnekte P95 değişkendir.',
    'Slots count 15-minute intervals with a check. Gaps do not prove network outages. Small samples make P95 unstable.')
  el('coverage').textContent=note
  const rule=t('Bir saatten uzun kayıt boşlukları, tamamlanamayan kontroller, en az 45 sn gecikme, 5 blok fark veya 5 sn RPC süresi.',
    'Gaps over one hour, incomplete checks, delay ≥45 s, block gap ≥5 or RPC time ≥5 s.')
  el('rule').textContent=rule
  const names={gap:t('Kayıt boşluğu','Observation gap'),failed:t('Ölçüm tamamlanamadı','Incomplete check'),
    slow:t('Uzun kesinleşme','Slow finality'),blocks:t('Blok farkı','Block gap'),rpc:t('Yavaş RPC','Slow RPC')}
  const format=e=>[e.from!=null?stamp(e.from)+' → '+stamp(e.at):stamp(e.at),names[e.type],e.value].filter(Boolean).join(' · ')
  const events=incidents(rows,now,period)
  el('eventTitle').textContent=t('Ölçüm uyarıları','Observation alerts')+' · '+period+'h · '+(windows[period===24?0:2].total||events.length?events.length:'—')
  el('log').replaceChildren(...events.map(e=>{
    const li=document.createElement('li')
    li.textContent=format(e)
    return li
  }))
  const button=el('report')
  button.textContent=t('Haftalık rapor ↓','Weekly report ↓')
  button.disabled=!ready||!windows[2].total
  button.onclick=()=>{
    const text=['QMS Finality Monitor · Testnet 19480',stamp(now-168*hour)+' → '+stamp(now),
      ...sourceLines,'',...lines.map(line=>line.join(' · ')),note,'',rule,
      ...incidents(rows,now,168).map(format),'','https://qms-finality-monitor.vercel.app/'].join('\n')
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}))
    link.download='QMS-'+new Date(now).toISOString().slice(0,10)+'-'+(en?'EN':'TR')+'.txt'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
}
