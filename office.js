'use strict'
// Offers use independent random streams so looking at a price never rolls a new game.
const Office=(()=>{
 const step=50000
 const moneyStep=x=>Math.round(x/step)*step
 const key=c=>c.p.id+'@'+c.row.year
 const pair=o=>o.from.p.id+'-'+o.to.p.id
 function requireValid(ok){if(!ok)throw Error('市场记录无效，请检查窗口、报价和球员名单')}
 function checkLog(state){
  for(const log of [state.bids??[],state.talks??[]]){
   requireValid(Array.isArray(log)&&log.length<=2&&(!log.length||state.v>=5))
   log.forEach((x,i)=>requireValid(x&&[5,10].includes(x.day)&&(!i||log[i-1].day<x.day)
    &&Number.isSafeInteger(x.amount)&&x.amount>0&&x.amount%step===0))
  }
 }
 // Deal two non-overlapping slates from players outside all sixteen rosters.
 function pool(d,teams,seed){
  const used=new Set([...d.used,...teams.slice(1).flatMap(t=>t.team.slice(0,5).map(c=>c.p.i))])
  const rng=Draft.random(seed^0xac4f2cb3)
  const min=d?.v>=8?10:25
  const free=Draft.mix(d.players.filter(p=>!used.has(p.i)&&p.seasons.some(r=>r.box&&r.games>=min)),rng)
  return [5,10].map(()=>{
   const seen=new Set(),cards=[]
   while(cards.length<4&&free.length){
    let j=free.findIndex(p=>!seen.has(p.pos))
    if(j<0)j=0
    const p=free.splice(j,1)[0],rows=p.seasons.filter(r=>r.games>=min&&r.box)
    seen.add(p.pos)
    const row=rows[Math.floor(rng()*rows.length)]
    cards.push({p,row})
   }
   return cards
  })
 }
 function list(cards,teams,seed,day,standings,value,profile){
  return cards.map(to=>{
   const pos=Draft.positions.indexOf(to.p.pos)
   const rng=Draft.random(seed^Math.imul(day*256+to.p.i,0x104fb197))
   const v=value(to),m=Exhibition.metrics(to)
   const base=Math.max(250000,moneyStep(10000*(22+Math.max(0,v-13)*3.25+Math.max(0,(to.row.rating||0)-85)*2)))
   const floor=Math.max(150000,moneyStep(base*(day===10?.75:.65)))
   const bids=[]
   for(let id=1;id<teams.length;id++){
    if(teams[id].team[pos+5].row)continue
    const five=teams[id].team.slice(0,5),a=profile(five)
    const need=a.space<3&&m.share>.24&&m.three>.33&&m.shots*m.share>2?'缺外线火力':
     a.blk<3&&m.blk>=1?'需要护筐':a.ast<18&&m.ast>=4?'缺少组织':
     value(five[pos])+3<v?'同位升级':'补充轮换'
    const push=standings.find(t=>t.id===id).w/day>=.6
    const priority=(need==='补充轮换'?0:.29)+(push?.08:0)+rng()
    // A contender may stretch past the user budget ceiling for a specific need.
    const urgent=push&&need!=='补充轮换'
    const stretch=urgent&&rng()<.26?.35:0
    const amount=Math.max(100000,moneyStep(base*(.46+rng()*.75+(need==='补充轮换'?0:.12)+(push?.06:0)+stretch)))
    bids.push({tid:id,need,priority,amount,push})
   }
   const count=Math.min(3,1+Math.floor(rng()*2+(v>30?.85:0)))
   const rivals=bids.sort((a,b)=>b.priority-a.priority).slice(0,count)
   const best=rivals.reduce((a,b)=>a.amount>=b.amount?a:b)
   return {key:key(to),to,pos,base,floor,cap:moneyStep(base*1.5),rivals,best}
  }).sort((a,b)=>a.floor-b.floor)
 }
 function bid(o,entry,roster,book,budget){
  requireValid(o&&Number.isInteger(entry.slot)&&entry.amount>=o.floor&&entry.amount<=o.cap&&entry.amount<=budget)
  const from=roster[entry.slot]
  requireValid(from&&from.p.pos===o.to.p.pos&&!book.get(from).out&&from.p.id===entry.release)
  return {day:entry.day,free:true,i:entry.slot,from,to:o.to,fee:entry.amount,won:entry.amount>o.best.amount,best:o.best,pos:o.pos}
 }
 function negotiate(offers,entry,seed){
  const o=offers.find(t=>pair(t)===entry.players)
  const x=entry.amount
  requireValid(o&&o.fee>=step*3&&x>=Math.max(step*2,moneyStep(o.fee*.5))&&x<o.fee)
  const rng=Draft.random(seed^Math.imul(239*entry.day+o.tid*11+o.i,0x94d049bb))
  const firm=(o.core?.08:0)+(entry.day===10?.06:0)
  const min=Math.min(o.fee,Math.max(2*step,moneyStep(o.fee*(.62+firm+rng()*.29))))
  const fee=x>=min?x:x<min-o.fee*.20?0:Math.min(o.fee,min+(rng()<.45?step:0))
  return {...o,day:entry.day,asked:o.fee,amount:x,fee,players:entry.players}
 }
 return {checkLog,pool,list,bid,negotiate,step,pair,requireValid}
})()
