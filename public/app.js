import {initNetwork} from './network.mjs'
import {updateReport} from './report.mjs'
import {initVisits,renderVisits} from './visits.mjs'
import {Monitor,stats} from './metrics.mjs'
const $=id=>document.getElementById(id),m=new Monitor(),input=document.querySelector('input'),scan='https://testnet.qmsscan.io/'
let en=false,paused=false,failed=false,last,probe,tx='',result,seen,timer,gen=0,probeAt=0
const t=(a,b)=>en?b:a,time=n=>new Date(n).toLocaleTimeString('tr-TR',{timeZone:'Europe/Istanbul'}),sec=n=>n==null?'—':n.toFixed(1)+' s'
const labels={
title:['Ağ görünümü','Network overview'],save:['JSON indir ↓','Export JSON ↓'],chart:['Canlı ölçümler','Live observations'],lag:['Blok farkı','Block gap'],delay:['Gözlenen süre','Observed delay'],basis:['İlk blok gözleminden kesinleşme gözlemine kadar.','First sight of a block to first observation of finality.'],analyze:['İşlem analizi','Transaction analysis'],track:['İzle','Track'],sample:['Örnek kayıt #2','Sample #2'],clear:['Temizle','Clear'],deploy:['Kurulum işlemini incele ↗','Inspect deployment ↗'],recent:['Son kesinleşen örnekler','Recent finalized samples'],block:['Blok','Block'],start:['İlk gözlem','First seen'],end:['Kesinleşme','Finalized'],duration:['Süre','Delay'],none:['İlk ölçüm için yeni bir bloğun kesinleşmesi bekleniyor.','Waiting for a newly observed block to finalize.'],method:['Nasıl ölçüyoruz?','How it works'],info:['Açık sekmede yaklaşık 6 saniyede bir latest ve finalized okunur. Blok özeti eşleşen son 200 örnek kullanılır. İlk görüldüğünde kesinleşmiş bloklar, kesintiler ve 20 saniyeyi aşan sorgu aralıkları ölçüm dışıdır. P95 en yakın üst sıradır. RPC gecikmesi sonucu etkiler. Tek bir RPC gözlemidir, bağımsız güvenlik kanıtı sağlamaz. İşlem kimliği yerel sunucuya ve RPC sağlayıcısına iletilir. Dışa aktarma işlem kimliğini içermez. Ziyaretçi sayısı, ağ adresi ve tarayıcı bilgisinden üretilen gizli anahtarlı özetle tahmin edilir. Adres ve özet saklanmaz. Sayılmamak için adresin sonuna ?count=off ekle.','The open tab polls latest and finalized about every 6 seconds. Statistics use up to 200 matching block hashes. Already-finalized blocks, interruptions and gaps over 20 seconds are excluded. P95 uses nearest rank. RPC latency affects timing. One RPC is not independent proof. Transaction hashes are sent to the server and RPC and omitted from exports. Visitors are estimated from a keyed hash of network address and browser. Neither the address nor the hash is stored. Add ?count=off to the address to opt out.']}
function plot(){
 const c=$('live'),w=c.clientWidth,h=c.clientHeight,d=devicePixelRatio,delay=$('mode').selectedIndex===1
 c.width=w*d;c.height=h*d
 const ctx=c.getContext('2d');ctx.scale(d,d)
 const rows=(delay?m.samples:m.rows).slice(-60),a=rows.map(r=>delay?r.seconds:r.gap),max=Math.max(4,Math.ceil(Math.max(...a)/4)*4)
 ctx.font='11px monospace'
 for(let i=0;i<=4;i++){const y=12+i*(h-24)/4;ctx.fillStyle='#8397ad';ctx.fillText(max*(4-i)/4+(delay?'s':''),0,y+4);ctx.fillStyle='#253442';ctx.fillRect(37,y,w-37,1)}
 const step=(w-46)/Math.max(12,a.length)
 a.forEach((v,i)=>{const x=w-6-(a.length-i-.5)*step,y=(h-24)*v/max;ctx.fillStyle=delay?'#a99dff':'#56dfba';ctx.fillRect(x-step*.34,h-12-y,step*.68,Math.max(2,y))})
 $('empty').textContent=a.length?'':t('Ölçüm bekleniyor','Waiting for data')
 $('range').textContent=a.length?time(rows[0].at)+' – '+time(rows.at(-1).at)+' TSİ':'—'
 $('total').textContent=a.length+t(' gözlem',' observations')
}
function render(){
 document.documentElement.lang=en?'en':'tr'
 document.querySelectorAll('[data-t]').forEach(e=>e.textContent=labels[e.dataset.t][+en])
 $('lang').textContent=en?'TR':'EN';$('pause').textContent=paused?t('Devam et','Resume'):t('Duraklat','Pause')
 const stale=last&&Date.now()-last.at>20000
 $('status').textContent=paused?t('Ⅱ DURAKLATILDI','Ⅱ PAUSED'):failed||stale?t('● RPC SORUNU · VERİ GÜNCEL DEĞİL','● RPC ISSUE · STALE DATA'):last?t('● CANLI · RPC YANIT VERİYOR','● LIVE · RPC RESPONDING'):t('○ BAĞLANIYOR','○ CONNECTING')
 $('status').className=paused||failed||stale?'warn':'ok'
 $('cards').replaceChildren()
 for(const [title,v] of [[t('Son blok','Latest block'),last?.head],[t('Kesinleşen blok','Finalized block'),last?.final],[t('Blok farkı','Block gap'),last?last.head-last.final:null],[t('Sorgu süresi','Request time'),last?last.rtt+' ms':null]]){
 const a=document.createElement('article'),b=document.createElement('b');b.textContent=v??'—';a.append(title,b);$('cards').append(a)}
 $('stats').innerHTML=stats(m.samples).map((v,i)=>'<div class="row"><span>'+[t('Ortalama','Mean'),t('Medyan','Median'),'P95'][i]+'</span><b>'+sec(v)+'</b></div>').join('')
 $('count').textContent=m.samples.length+t(' örnek',' samples')+' · '+m.pending.size+t(' bekliyor',' pending')+' · '+m.excluded+t(' dışlandı',' excluded')+' · '+m.errors+t(' hata',' errors')+' · '+m.changes+t(' blok değişimi',' block changes')
 $('update').textContent=last?time(last.at)+' TSİ':'—'
 $('export').disabled=!last
 $('none').hidden=!!m.samples.length
 document.querySelector('tbody').innerHTML=m.samples.slice(-6).reverse().map(r=>'<tr><td><a target="_blank" rel="noreferrer" href="'+scan+'block/'+r.height+'">#'+r.height+' ↗</a></td><td>'+time(r.at)+'</td><td>'+time(r.end)+'</td><td>'+sec(r.seconds)+'</td></tr>').join('')
 $('probe').textContent=probe===undefined?t('Kod kontrol ediliyor…','Checking code…'):!probe?t('Kontrat okunamadı','Contract unavailable'):probe.match?t('Kod eşleşti · Kayıt sayısı ','Code matched · Record count ')+probe.count+' · '+time(probeAt)+' TSİ':t('Kod veya ağ eşleşmedi','Code or chain mismatch')
 const box=$('tx')
 box.textContent=!tx?t('İşlem kimliğini gir veya kontratın ikinci kaydını incele.','Enter a transaction hash or inspect the second record.'):!result?t('Sorgulanıyor…','Checking…'):result.state==='waiting'?t('Makbuz bulunamadı. Ağ ve kimliği kontrol et.','No receipt yet. Check network and hash.'):(result.success?t('Başarılı','Success'):t('Geri alındı','Reverted'))+' · #'+result.height+' · '+result.gas+' gas · '+(result.finalized?t('Kesinleşti','Finalized'):t('Kesinleşme bekleniyor','Awaiting finality'))+' · '+(result.elapsed==null?t('Süre bilinmiyor','Unknown delay'):sec(result.elapsed))
 if(tx&&!result&&(paused||failed))box.textContent=paused?t('İzleme duraklatıldı','Tracking paused'):t('Tekrar denenecek','Retrying soon')
 if(tx){const a=document.createElement('a');a.href=scan+'tx/'+tx;a.rel='noreferrer';a.target='_blank';a.textContent=' '+tx.slice(0,8)+'…'+tx.slice(-6)+' ↗';box.append(a)}
 plot();trend();renderVisits(en)
}
async function read(query){
 const r=await fetch('/api/status?'+query,{signal:AbortSignal.timeout(18000)})
 if(!r.ok)throw Error()
 return r.json()
}
async function tick(){
 clearTimeout(timer)
 const id=++gen
 if(paused||document.hidden){m.resetPending();seen=null;render();return}
 const start=performance.now()
 if(Date.now()-probeAt>60000){
  probeAt=Date.now()
  read('probe=1').then(p=>probe=p).catch(()=>probe=null).finally(render)
 }
 try{
  const s=await read('check='+[...m.pending.keys()].join(',')+(tx?'&tx='+tx:''))
  if(id!==gen)return
  s.rtt=Math.round(performance.now()-start)
  if(last&&(s.at-last.at>20000||s.final<last.final||s.head<last.head))seen=null
  m.push(s);last=s;failed=false
  if(tx){
   if(s.state==='waiting'||seen?.hash!==s.blockHash)seen=null
   if(s.state==='included'&&!s.finalized&&!seen)seen={hash:s.blockHash,at:s.at}
   if(s.finalized&&seen)seen.elapsed??=(s.at-seen.at)/1000
   result={...s,elapsed:s.finalized?seen?.elapsed:null}
  }
 }catch{
  if(id!==gen)return
  failed=true;m.errors++;m.resetPending();seen=null
 }
 render();timer=setTimeout(tick,Math.max(1000,6000-(performance.now()-start)))
}
function track(h){input.value=tx=h;result=seen=null;render();tick()}
document.querySelector('form').onsubmit=e=>{e.preventDefault();track(input.value)}
$('sample').onclick=()=>track('0xf95248b07f4e5fc184e516995b0c580cd6c2ab36bd07c8553fb7ff11df1f4afe')
$('deploy').onclick=()=>track('0xd9ba3fe545ad9d7fae4c2f15c0929cdc2ed8c6eff2ee87fc8d255651bc2b81a8')
$('clear').onclick=()=>track('')
$('lang').onclick=()=>{en=!en;render()}
$('mode').onchange=plot
$('pause').onclick=()=>{paused=!paused;render();tick()}
$('export').onclick=()=>{
 const data={chain:19480,exported:new Date().toISOString(),observations:m.rows,samples:m.samples,excluded:m.excluded,errors:m.errors,changes:m.changes}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='qms-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
setInterval(()=>{if(last&&!paused&&!document.hidden&&Date.now()-last.at>20000)render()},3000)
window.onresize=()=>{plot();trend()}
document.addEventListener('visibilitychange',tick)

let feeds={},historyRows=[],period=24,archiveState='pending'
const hours=3600000
function trend(){
 const now=Date.now(),start=now-period*hours,rows=historyRows.filter(r=>r.at>start&&r.at<=now),good=rows.filter(r=>r.state==='ok')
 const lastRow=rows.at(-1),values=stats(good),wide=period===168
 $('day').setAttribute('aria-pressed',!wide);$('week').setAttribute('aria-pressed',wide)
 $('day').textContent=t('24 saat','24h');$('week').textContent=t('7 gün','7d')
 $('historyTitle').textContent=t('Kesinleşme geçmişi','Finality history')
 $('historyState').textContent=archiveState==='pending'?t('Arşiv okunuyor…','Loading history…'):!rows.length?t('Henüz arşiv ölçümü yok.','No archive data yet.'):
 good.length+'/'+rows.length+t(' geçerli örnek',' valid samples')+'   ·   '+t('Ortalama ','Mean ')+sec(values[0])+'   ·   '+t('Medyan ','Median ')+sec(values[1])+'   ·   P95 '+sec(values[2])
 const c=$('timeline'),w=c.clientWidth,h=c.clientHeight,d=devicePixelRatio
 c.width=w*d;c.height=h*d
 const ctx=c.getContext('2d');ctx.scale(d,d)
 const n=wide?28:24,bins=Array.from({length:n},()=>[])
 for(const r of good)bins[Math.min(n-1,Math.floor((r.at-start)*n/(now-start)))].push(r)
 const max=Math.max(40,Math.ceil(Math.max(...good.map(x=>x.seconds))/20)*20),step=(w-46)/n
 ctx.font='11px monospace'
 for(let i=0;i<5;i++){
  const y=9+i*(h-34)/4
  ctx.fillStyle='#8296aa';ctx.fillText(max*(4-i)/4+'s',0,y+4);ctx.fillStyle='#283845';ctx.fillRect(36,y,w-36,1)
 }
 bins.forEach((b,i)=>{
  const x=36+i*step
  if(i%(n/4)===0){ctx.fillStyle='#93a9c0';ctx.fillText('-'+(period-i*period/n)+'h',x,h-4)}
  if(!b.length)return
  const [,median,p95]=stats(b)
  const y=v=>h-25-v*(h-34)/max
  ctx.fillStyle='#59e6bd';ctx.fillRect(x+1,y(median),step*.7,h-25-y(median))
  ctx.fillStyle='#b5a0ff';ctx.fillRect(x+1,y(p95)-2,step*.7,3)
 })
 ctx.fillStyle='#93a9c0';ctx.fillText(t('şimdi','now'),w-33,h-4)
 $('legend').textContent=t('Yeşil medyan · Mor P95 · Boşlukta geçerli örnek yok','Mint median · Violet P95 · Gaps have no valid samples')+' · '+(wide?'6h':'1h')
 $('lastSample').textContent=lastRow?t('Son kontrol ','Last check ')+new Date(lastRow.at).toLocaleString(en?'en-GB':'tr-TR',{timeZone:'Europe/Istanbul'})+' TSİ':''
 updateReport(historyRows,now,period,en,feeds,archiveState)
 const warnings=[]
 if(archiveState==='error')warnings.push(t('Arşive erişilemiyor.','Archive unavailable.'))
 if(lastRow&&now-lastRow.at>3600000)warnings.push(t('Arşiv bir saatten eski.','Archive is over an hour old.'))
 if(lastRow&&lastRow.state!=='ok'&&lastRow.state!=='already')warnings.push(t('Son arşiv ölçümü tamamlanamadı.','Last archive measurement was incomplete.'))
 if(last&&!failed&&!paused&&now-last.at<20000){
  if(last.head-last.final>=5)warnings.push(t('Kesinleşme farkı en az 5 blok.','Finality gap is at least 5 blocks.'))
  if(m.samples.length>=3&&m.samples.slice(-3).every(r=>r.seconds>=45)&&now-m.samples.at(-1).end<120000)warnings.push(t('Son üç ölçüm en az 45 saniye.','Last three delays reached 45 seconds.'))
  if(last.rtt>=5000)warnings.push(t('Sorgu 5 saniyeyi aştı.','Request took at least 5 seconds.'))
 }
 $('health').textContent=warnings.join(' ')
}
async function loadTrend(){
 try{
  const r=await fetch('/api/history',{signal:AbortSignal.timeout(12000)})
  if(!r.ok)throw Error()
  const data=await r.json()
  if(!Array.isArray(data))throw Error()
  feeds=Object.fromEntries(['Cloudflare','GitHub'].map(name=>[name,r.headers.get('X-QMS-'+name)]))
  historyRows=data;archiveState='ready'
 }catch{archiveState='error'}
 trend()
}
$('day').onclick=()=>{period=24;trend()}
$('week').onclick=()=>{period=168;trend()}
render();tick();loadTrend()
setInterval(()=>{if(!document.hidden)loadTrend()},300000)

initNetwork()
initVisits(()=>renderVisits(en))
