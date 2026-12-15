'use strict'
// Pack entitlements are derived from the club record. Purchases spend only virtual funds.
const Packs=(()=>{
 const tiers=[
  {name:'新锐',min:60,max:74,tint:'#a6dbbf',reward:'建队 · 第 9 至 16 名 · 猜人 10–14 分'},
  {name:'轮换',min:75,max:79,tint:'#75c8ff',reward:'八强出局 · 王朝 41 胜 · 猜人满分'},
  {name:'主力',min:80,max:84,tint:'#c6a3ff',reward:'第 3、4 名 · 王朝 50 胜'},
  {name:'全明星',min:85,max:89,tint:'#ff9863',reward:'亚军 · 王朝 60 胜'},
  {name:'巅峰',min:90,max:99,tint:'#ffdb68',reward:'首次登录 · 冠军 · 王朝 73 胜'},
  {name:'经典档案',min:0,max:0,tint:'#b8c2cc',reward:'v0.22 数据库纪念 · 历史档案（含暂无评分）'}
 ]
 const prices=[300,600,1200,2200,4000].map(n=>n*10000)
 function buy(club,tier){
  if(!club||club.run||!Number.isInteger(tier)||!prices[tier]||club.cash-prices[tier]<1000000)throw Error('须在征战外购买，购后至少留 100 万')
  return League.save({...club,cash:club.cash-prices[tier],ledger:[...club.ledger,{at:Date.now(),purchase:tier,delta:-prices[tier]}]})
 }
 const goals=[41,50,60,73]
 const pool=new Map()
 for(const p of Draft.people)for(const row of p.seasons){
  if(!Number.isInteger(row.rating)||row.games<25)continue
  const tier=tiers.findIndex(t=>row.rating>=t.min&&row.rating<=t.max)
  if(tier>=0){
   const key=p.id+'@'+row.year
   pool.set(key,{p,row,tier,key})
  }
 }
 // v0.22 经典档案组：真实存在但缺少可用基础名单评分（或样本不足）的球星，
 // 单列一档，不借用 MyTEAM 特殊卡评分，卡面明确显示暂无评分。
 const classicRows=[['23',1996],['wangzhizhi',2002],['1627753',2018],['sunyue',2009]]
 for(const [id,year] of classicRows){
  const p=Draft.people.find(x=>x.id===id),row=p?.seasons.find(r=>r.year===year)
  if(p&&row){
   const key=p.id+'@'+row.year
   pool.set(key,{p,row,tier:5,key,classic:true})
  }
 }
 const groups=tiers.map((_,tier)=>Array.from(pool.values()).filter(c=>c.tier===tier))
 const forRank=rank=>rank===1?4:rank===2?3:rank<=4?2:rank<=8?1:0
 function rewards(club){
  if(!club)return []
  const entries=[{source:0,tier:0,label:'建队礼物'},{source:-9000000,tier:5,label:'v0.22 经典档案包'}]
  for(let i=1;i<club.ledger.length;i++){
   const {summary:x,purchase}=club.ledger[i]
   if(purchase!=null)entries.push({source:i,tier:purchase,label:'商店购入'})
   if(x?.finish>0&&x.played>=15)entries.push({source:i,tier:forRank(x.finish),label:'征战第 '+x.finish+' 名'})
  }
  goals.forEach((wins,i)=>{
   if(club.dynasty?.best>=wins)entries.push({source:-wins,tier:i+1,label:'王朝首次达到 '+wins+' 胜'})
  })
  for(const g of club.quiz||[]){
   const tier=NumbersGame.tier(g)
   if(tier>=0)entries.push({source:-g.day,tier,label:'球衣猜人 '+g.day})
  }
  for(const [i,g] of (club.giftPacks||[]).entries()){
   entries.push({source:-1000000-i,tier:g.tier,label:g.label||'福利卡包'})
  }
  return entries
 }
 function inventory(club){
  const draws=club?.packs||[]
  const used=new Set(draws.map(d=>d.source))
  const left=rewards(club).filter(e=>!used.has(e.source))
  const pending=draws.at(-1)?.chosen===null?draws.at(-1):null
  return {left,pending,count:left.length+Number(!!pending)}
 }
 function resolve(club,ref){
  const draw=club.packs?.[-1-ref]
  if(!draw||!Number.isInteger(draw.chosen))return null
  const c=pool.get(draw.keys[draw.chosen])
  return c?{...c,stars:0,skills:[0,0,0],pack:tiers[c.tier].name}:null
 }
 function validate(club){
  const draws=club.packs
  if(!Array.isArray(draws))throw Error('卡包记录异常')
  const available=new Map(rewards(club).map(e=>[e.source,e.tier]))
  for(const [i,d] of draws.entries()){
   const tier=available.get(d.source)
   if(tier==null||!Array.isArray(d.keys)||d.keys.length!==3||!['',...Draft.positions].includes(d.focus))throw Error('卡包来源或数量异常')
   const cards=d.keys.map(k=>pool.get(k))
   if(cards.some(c=>!c||c.tier!==tier)||new Set(cards.map(c=>c.p.id)).size!==3||
    (d.focus&&!cards.some(c=>c.p.pos===d.focus)))throw Error('卡包球员或赛季异常')
   if(d.chosen===null?i!==draws.length-1:![0,1,2].includes(d.chosen)||!club.dynasty)throw Error('卡包选择记录异常')
   available.delete(d.source)
  }
 }
 function draw(club,tier,focus=''){
  const {left,pending}=inventory(club)
  const reward=left.find(e=>e.tier===tier)
  if(pending||!reward||!['',...Draft.positions].includes(focus))throw Error('没有可用的卡包，或上次开包尚未选完')
  const owned=new Set(League.collection(club).map(c=>c.p.id+'@'+c.row.year))
  // Stable for this club and reward. Saving the three keys also preserves
  // pending offers if the catalogue is expanded after an update.
  const rng=Draft.random((club.ledger[0].at^Math.imul(reward.source+1,0x85ebca6b))>>>0)
  const picks=[],seen=new Set(),positions=new Set()
  for(let i=0;i<3;i++){
   let candidates=groups[tier].filter(c=>!seen.has(c.p.id)&&(i||!focus||c.p.pos===focus))
   if(!candidates.length&&i===0)candidates=groups[tier].filter(c=>!seen.has(c.p.id))
   if(!candidates.length)candidates=groups[tier].filter(c=>!seen.has(c.p.id))
   const fresh=candidates.filter(c=>!owned.has(c.key))
   if(fresh.length)candidates=fresh
   const other=candidates.filter(c=>!positions.has(c.p.pos))
   if(other.length)candidates=other
   const choice=candidates[Math.floor(rng()*candidates.length)]
   picks.push(choice.key);seen.add(choice.p.id);positions.add(choice.p.pos)
  }
  const keys=Draft.mix(picks,rng)
  const focusOut=focus&&keys.some(k=>pool.get(k).p.pos===focus)?focus:''
  const record={source:reward.source,focus:focusOut,keys,chosen:null}
  return League.save({...club,packs:[...(club.packs||[]),record]})
 }
 function keep(club,idx,source){
  const d=inventory(club).pending
  if(!d||source!==d.source||![0,1,2].includes(idx))throw Error('这份卡包已经领取或选择无效')
  const packs=[...club.packs.slice(0,-1),{...d,chosen:idx,acquiredAt:Date.now()}]
  const dynasty=League.roster(club)
  const slot=Draft.positions.indexOf(pool.get(d.keys[idx]).p.pos)
  if(!dynasty.line[slot]&&League.card(club,dynasty.bench?.[slot])?.p.id!==pool.get(packs.at(-1).keys[idx]).p.id)dynasty.line[slot]=-packs.length
  return League.save({...club,packs,dynasty})
 }
 return {buy,prices,tiers,goals,groups,pool,forRank,rewards,inventory,validate,resolve,draw,keep}
})()
