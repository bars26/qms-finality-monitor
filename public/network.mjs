const $=id=>document.getElementById(id)
const utc=ms=>new Date(ms).toISOString().slice(0,19).replace('T',' ')+' UTC'
let snapshot,busy=false,error=false,index=13
function display(){
 const en=document.documentElement.lang==='en'
 const tr=(a,b)=>en?b:a
 const fmt=n=>n==null?'—':n.toLocaleString(en?'en-US':'tr-TR')
 const s=snapshot
 $('asof').textContent=(error?tr('Veri yenilenemedi. ','Refresh failed. '):'')+
  (s?tr('Son sorgu ','Last fetch ')+utc(s.at):error?'':tr('Veri alınıyor…','Loading…'))
 $('sampleTitle').parentElement.hidden=!s
 if(!s)return
 const change=s.prior>0&&s.week!=null?(s.week/s.prior-1)*100:null
 const last=s.series.at(-1)
 const labels=[
  [tr('Toplam işlem','Total transactions'),fmt(s.transactions)],
  [tr('Toplam adres','Total addresses'),fmt(s.addresses)],
  [tr('7 günlük işlem','7-day transactions'),fmt(s.week)],
  [tr('Önceki 7 güne göre','vs prior 7 days'),change==null?'—':(change>0?'+':'')+change.toFixed(1)+'%']]
 $('volume').replaceChildren(...labels.map(([label,value])=>{
  const div=document.createElement('div'),b=document.createElement('b')
  b.textContent=value
  div.append(label,b)
  return div
 }))
 const peak=Math.max(1,...s.series.map(x=>x.n))
 function select(i){
  index=i
  const day=s.series[i]
  $('point').textContent=day?day.date+' · '+fmt(day.n)+tr(' işlem',' transactions')+'   /   '+tr('Haftanın son veri günü ','Week ending ')+last.date:tr('Günlük seri alınamadı','Daily series unavailable')
  Array.from($('spark').children).forEach((el,j)=>el.setAttribute('aria-pressed',j===i))
 }
 $('spark').replaceChildren(...s.series.map(({date,n},i)=>{
   const button=document.createElement('button')
   button.title=date+' · '+fmt(n)
   button.setAttribute('aria-label',button.title)
   const bar=document.createElement('meter')
   bar.max=peak
   bar.value=n??0
   bar.setAttribute('aria-hidden','true')
   button.append(bar,date.slice(-2))
   button.onclick=()=>select(i)
   return button
 }))
 select(index)
 const sample=s.sample
 $('contracts').replaceChildren()
 $('sampleTitle').textContent=sample?tr('Son işlemlerden örnek','Recent transaction sample')+' · '+sample.size:tr('Örneklem alınamadı','Sample unavailable')
 $('scope').textContent=''
 if(!sample)return
 $('scope').textContent=utc(sample.from)+' → '+utc(sample.to)+' · '+sample.senders+tr(' farklı gönderen',' unique senders')+' · '+sample.created+tr(' yeni kontrat. Aşağıda örnekte en çok çağrılan kontratlar var. Sayılar günlük aktif kullanıcıları göstermez.',' new contracts. Top contract targets in this sample follow. Counts do not measure daily active users.')
 for(const [hash,n] of sample.top){
  const link=document.createElement('a')
  link.href='https://testnet.qmsscan.io/address/'+hash
  link.target='_blank'
  link.rel='noreferrer'
  link.textContent=hash.slice(0,8)+'…'+hash.slice(-6)+' ↗ · '+n+tr(' çağrı',' calls')
  $('contracts').append(link)
 }
}
async function refresh(){
 if(busy||document.hidden)return
 busy=true
 try{
  const r=await fetch('/api/network',{signal:AbortSignal.timeout(10000)})
  if(!r.ok)throw Error()
  snapshot=await r.json()
  error=false
 }catch{error=true}
 finally{busy=false;display()}
}
export function initNetwork(){
 $('lang').addEventListener('click',display)
 display()
 refresh()
 setInterval(refresh,300000)
 document.addEventListener('visibilitychange',()=>{if(!snapshot||Date.now()-snapshot.at>300000)refresh()})
}
