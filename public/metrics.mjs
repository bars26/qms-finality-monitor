export function stats(rows){
 const a=rows.map(x=>x.seconds).sort((a,b)=>a-b),n=a.length
 return n?[a.reduce((x,y)=>x+y,0)/n,(a[Math.floor((n-1)/2)]+a[Math.floor(n/2)])/2,a[Math.ceil(n*.95)-1]]:[null,null,null]
}
export class Monitor {
 rows=[]; samples=[]; pending=new Map(); excluded=0; errors=0; changes=0
 resetPending(){this.excluded+=this.pending.size;this.pending.clear()}
 push(s){
  const last=this.rows.at(-1)
  if(last&&(s.at<=last.at||s.at-last.at>20000||s.final<last.final||s.head<last.head||s.final===last.final&&s.finalHash!==last.finalHash)){
   this.resetPending()
   if(s.final<last.final||s.head<last.head||s.final===last.final&&s.finalHash!==last.finalHash){
    this.samples=[];this.rows=[];this.changes++
   }
  }
  for(const [height,p] of this.pending){
   if(height>s.final&&!(height===s.head&&p.hash!==s.hash))continue
   this.pending.delete(height)
   if(s.confirmed[height]===p.hash)this.samples.push({...p,end:s.at,seconds:(s.at-p.at)/1000})
   else {this.excluded++;this.changes++}
  }
  if(!this.pending.has(s.head)&&(!last||s.hash!==last.hash)){
   if(s.head>s.final&&this.pending.size<8)this.pending.set(s.head,{height:s.head,at:s.at,hash:s.hash})
   else this.excluded++
  }
  this.rows.push({at:s.at,head:s.head,final:s.final,hash:s.hash,finalHash:s.finalHash,gap:s.head-s.final,rtt:s.rtt})
  if(this.rows.length>600)this.rows.shift()
  if(this.samples.length>200)this.samples.shift()
 }
}
