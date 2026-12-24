const el=id=>document.getElementById(id)
let data,state='pending',counted=false

// ?count=off keeps this browser out of the total (?count=on undoes it).
function excluded(){
 try{
  const choice=new URLSearchParams(location.search).get('count')
  if(choice==='off')localStorage.setItem('count','off')
  if(choice==='on')localStorage.removeItem('count')
  return localStorage.getItem('count')==='off'
 }catch{return false}
}
export function renderVisits(en){
 const t=(tr,eng)=>en?eng:tr
 el('visitTitle').textContent=t('Ziyaretçiler','Visitors')
 el('visits').replaceChildren(...[[t('Son 30 gün','Last 30 days'),data?.month],[t('Son 7 gün','Last 7 days'),data?.week],[t('Bugün (UTC)','Today (UTC)'),data?.today]].map(([label,n])=>{
  const box=document.createElement('div'),b=document.createElement('b')
  b.textContent=n==null?'—':n.toLocaleString(en?'en-US':'tr-TR')
  box.append(label,b)
  return box
 }))
 const note=t('Yaklaşık tekil sayı. Çerez yok, sayaç IP adresi saklamaz.','Approximate unique count. No cookies. The counter stores no IP address.')
 el('visitNote').textContent=state==='pending'?t('Veri alınıyor…','Loading…'):state==='error'?t('Ziyaretçi sayısı şu an alınamıyor.','Visitor count is unavailable right now.'):
  (data.since?t('Sayım başlangıcı ','Counting since ')+data.since+'. ':t('Henüz kayıt yok. ','No visits recorded yet. '))+note+(excluded()?t(' Bu tarayıcı sayılmıyor.',' This browser is not counted.'):'')
}
export function initVisits(render){
 const load=async()=>{
  try{
   const r=await fetch('/api/visits',{signal:AbortSignal.timeout(8000)})
   if(!r.ok)throw Error()
   const next=await r.json()
   if(![next.today,next.week,next.month].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error()
   data=next;state='ready'
  }catch{if(!data)state='error'}
  render()
 }
 load()
 setInterval(()=>{if(!document.hidden)load()},300000)
 // Count once per page load, after five seconds on a visible page.
 if(excluded()||navigator.webdriver)return
 let timer
 const watch=()=>{
  clearTimeout(timer)
  if(counted||document.hidden)return
  timer=setTimeout(()=>{counted=true;fetch('/api/visits',{method:'POST',keepalive:true}).catch(()=>{})},5000)
 }
 document.addEventListener('visibilitychange',watch)
 watch()
}
