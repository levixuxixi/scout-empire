'use strict'
// v0.24 交易中心核心：球员估值、球队经营画像、报价评估、反报价、自由市场与阵容规则。
// 所有金额均为游戏内虚拟美元。交易只在两场比赛之间生效，已经结束的比赛不会被重算。
const FO=(()=>{
 const VERSION=1
 const CASH=50000                 // 1 点交易价值约等于 5 万美元
 const CASH_MAX=5000000           // 单笔现金上限
 const CASH_SEASON_MAX=6000000    // 单季收到现金上限，防止连续交易刷钱
 const TPE_MAX=3000000
 const ROSTER_MIN=10,ROSTER_MAX=13
 const AI_MIN=10,AI_MAX=18
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
 const round1=x=>Math.round(x*10)/10
 const posIndex=p=>Draft.positions.indexOf(p)
 const money=n=>(n<0?'−$':'$')+Math.abs(Math.round(n)).toLocaleString('en-US')
 const seasonLabel=y=>y-1+'–'+String(y).slice(-2)
 const key=c=>c.p.id+'@'+c.row.year
 const split=k=>{const [id,year]=String(k).split('@');return {id,year:Number(year)}}
 const cache=new Map()
 function resolve(k){
  if(cache.has(k))return cache.get(k)
  const {id,year}=split(k)
  const p=Draft.people.find(x=>x.id===id)
  const row=p?.seasons.find(r=>r.year===year)
  const out=p&&row?{p,row}:null
  cache.set(k,out)
  return out
 }
 function metrics(c){return Exhibition.metrics(c)}
 function value(c){
  if(!c?.p||!c.row)return .5
  const m=metrics(c),rating=Number(c.row.rating)||0
  const impact=m.pts+1.15*m.ast+.9*m.orb+1.2*(m.stl+m.blk)-.55*m.tov
  const star=rating?Math.pow(Math.max(0,rating-72),1.18)*.55:0
  const eff=m.shots>=5?clamp((m.pts/m.shots-1.02)*18,-4,7):0
  const volume=Math.max(0,m.shots-11)*.5
  // 伤停不直接写进历史价值，只在报价评估时折价，避免交易后数值永久变低。
  return Math.max(1,round1(4+Math.max(0,impact-7)*1.75+star+eff+volume))
 }
 function age(c){return Number(c?.row?.age)||26}
 function rating(c){return Number(c?.row?.rating)||0}
 function effRating(c){const r=rating(c);return r||clamp(60+value(c)*.5,60,95)}
 function isSpacer(c){
  const m=metrics(c)
  return m.share>.24&&m.three>.33&&m.shots*m.share>2
 }
 function injury(c,book){
  const x=book?.get?book.get(c):c?.form
  return x?.out||0
 }
 function availability(c,book,day){
  const out=injury(c,book)
  if(!out)return 1
  const left=Math.max(0,15-day)
  // 伤停覆盖剩余常规赛时价值大幅下降；短期伤停只打折扣。
  return out>=left?0.34:out>=2?0.62:0.78
 }
 function cashValue(n,mult=1){return n/CASH*mult}
 function cashFor(v){return Math.round(v*CASH/100000)*100000}
 function capCash(n){return clamp(Math.round(n/100000)*100000,-CASH_MAX,CASH_MAX)}

 // ---------- 球队画像 ----------
 function positionScore(c){
  if(!c?.row)return 0
  const m=metrics(c)
  return m.pts+1.1*m.ast+.8*m.orb+1.5*(m.stl+m.blk)-.4*m.tov
 }
 function median(a){
  if(!a.length)return 0
  const s=a.slice().sort((x,y)=>x-y),i=Math.floor(s.length/2)
  return s.length%2?s[i]:(s[i-1]+s[i])/2
 }
 function strength(five){
  if(!five||five.length!==5)return 0
  const p=Season.profile(five)
  return p.pts+1.15*p.ast+.7*p.reb+1.5*p.blk+1.05*p.stl+2.2*p.space-p.fit.crowd*4
 }
 let ctxCache={sig:'',profiles:null,L:null}
 function signature(w){
  let s=w.regular+'|'+w.standings.map(t=>t.id+':'+t.w+':'+Math.round(t.diff)).join(',')+'|'+(w.fo?.deals?.length||0)+'|'
  for(let i=0;i<w.teams.length;i++){
   const t=w.teams[i];if(!t)continue
   s+=i+':'+(t.chem??4)+':'+t.team.map(c=>c.p.id+'@'+(c.row?.year||0)+(c.form?.out?'x'+c.form.out:'')+(c.m?':'+c.m.pts.toFixed(1):'')).join(',')+'|'+(t.depth||[]).map(c=>c.p.id+'@'+(c.row?.year||0)).join(',')+';'
  }
  return s
 }
 function buildLeague(w){
  const profiles=w.teams.slice(1).map(t=>Season.profile(t.team.slice(0,5)))
  const med={
   space:median(profiles.map(p=>p.space)),
   blk:median(profiles.map(p=>p.blk)),
   ast:median(profiles.map(p=>p.ast)),
   handler:median(profiles.map(p=>p.handler)),
   big:median(profiles.map(p=>p.big)),
   pos:Draft.positions.map((_,i)=>median(w.teams.slice(1).map(t=>positionScore(t.team[i]))))
  }
  const pool=w.teams.slice(1).flatMap(t=>[...t.team.slice(0,5),...(t.depth||[])]).filter(c=>c?.row)
  const scarcity={}
  for(const pos of Draft.positions){
   const list=pool.filter(c=>c.p.pos===pos)
   scarcity[pos]=list.length?list.filter(c=>value(c)>=45).length/Math.max(1,list.length):0
  }
  return {med,scarcity}
 }
 function ensure(w){
  const sig=signature(w)
  if(ctxCache.sig!==sig)ctxCache={sig,profiles:new Map(),L:buildLeague(w)}
 }
 function league(w){ensure(w);return ctxCache.L}
 function archetype(rec,day,rank){
  const pct=day?rec.w/day:0
  if(rank<=5||pct>=.6)return 'contender'
  if(rank<=10||pct>=.4)return 'fringe'
  return 'rebuild'
 }
 const arcName={contender:'争冠',fringe:'季后赛边缘',rebuild:'重建'}
 const needName={spacing:'缺少空间',rim:'内线护筐薄弱',play:'缺少组织',pg:'缺少控卫',big:'内线终结不足',youth:'需要年轻版本',win:'需要即战力'}
 function teamProfile(tid,w){
  ensure(w)
  if(ctxCache.profiles.has(tid))return ctxCache.profiles.get(tid)
  const t=w.teams[tid]
  const rec=w.standings.find(x=>x.id===tid)||{w:0,diff:0,for:0}
  const rank=w.standings.findIndex(x=>x.id===tid)+1
  const day=Math.max(0,w.regular)
  const arch=archetype(rec,day,rank)
  const L=league(w)
  const p=Season.profile(t.team.slice(0,5))
  const needs=[]
  if(p.space<2)needs.push('spacing')
  if(p.blk<3)needs.push('rim')
  if(p.ast<18)needs.push('play')
  if(p.handler<5.5)needs.push('pg')
  if(p.big<.50)needs.push('big')
  Draft.positions.forEach((pos,i)=>{
   if(positionScore(t.team[i])<L.med.pos[i]*.86)needs.push('pos:'+pos)
  })
  const ages=[...t.team.slice(0,5),...(t.depth||[])].filter(c=>c?.row).map(age)
  if(arch==='rebuild'&&ages.length&&ages.reduce((a,b)=>a+b,0)/ages.length>27)needs.push('youth')
  if(arch==='contender'&&15-day<=8)needs.push('win')
  const ranked=[...t.team.slice(0,5),...(t.depth||[])].filter(c=>c?.row).sort((a,b)=>value(b)-value(a))
  const coreCount=arch==='contender'?2:1
  const core=ranked.slice(0,coreCount).filter(c=>value(c)>=52)
  const untouchable=new Map(core.map((c,i)=>[key(c),i===0?'球队基石':'非卖品']))
  const deals=(w.fo?.deals||[]).filter(d=>d.tid===tid&&d.kind==='trade')
  const chem=t.chem??4
  let willing=58
  if(arch==='contender')willing-=8
  if(arch==='rebuild')willing+=6
  willing+=needs.length*3
  willing-=deals.length*7
  willing-=Math.max(0,3-chem)*3
  if(day>=10)willing+=4
  willing=clamp(willing,8,96)
  const out={tid,name:Season.names[tid],t,rec,rank,day,arch,archName:arcName[arch],needs,needNames:needs.filter(n=>!n.startsWith('pos:')).map(n=>needName[n]).concat(needs.filter(n=>n.startsWith('pos:')).map(n=>Draft.cn[Draft.positions.indexOf(n.slice(4))]+'偏弱')),p,L,untouchable,deals,willing,chem,scarcity:L.scarcity}
  ctxCache.profiles.set(tid,out)
  return out
 }
 function untouchableOf(prof,c){
  const k=key(c)
  return prof.untouchable.has(k)?prof.untouchable.get(k):null
 }
 function postFive(t,give,get){
  const remove=new Set(get.map(key))
  const pool=[...t.team.slice(0,5),...(t.depth||[])].filter(c=>c?.row&&!remove.has(key(c)))
  const five=[]
  for(const pos of Draft.positions){
   const cand=pool.filter(c=>c.p.pos===pos).concat(give.filter(c=>c.p.pos===pos)).sort((a,b)=>value(b)-value(a))
   if(cand[0])five.push(cand[0])
  }
  return five
 }

 // ---------- 阵容规则 ----------
 function uniqueOk(cards){return new Set(cards.map(c=>c.p.id)).size===cards.length}
 function rosterPlan(roster,extras,outKeys,inCards){
  const r=roster.slice(),e=extras.slice(),out=new Set(outKeys)
  for(const k of outKeys){
   const i=r.findIndex(c=>c&&key(c)===k)
   if(i>=0){r[i]=null;continue}
   const j=e.findIndex(c=>key(c)===k)
   if(j>=0){e.splice(j,1);continue}
   return {error:'送出的球员不在本队名单中'}
  }
  const incoming=inCards.slice()
  // 从储备名单激活时，先把他从 extras 取出，避免同一人被重复加入。
  for(const c of incoming){
   const j=e.findIndex(x=>x&&key(x)===key(c))
   if(j>=0)e.splice(j,1)
  }
  for(const c of incoming){
   const i=r.findIndex((x,i)=>!x&&i%5===posIndex(c.p.pos))
   if(i>=0)r[i]=c
   else e.push(c)
  }
  for(let i=0;i<10;i++)if(!r[i]){
   const pos=Draft.positions[i%5],j=e.findIndex(c=>c.p.pos===pos)
   if(j<0)return {error:'交易后 '+pos+' 位置人数不足，需要补入同位置球员'}
   r[i]=e.splice(j,1)[0]
  }
  const all=[...r,...e]
  if(all.some(x=>!x))return {error:'阵容人数不足'}
  const ids=new Set()
  for(const c of all){
   const id=c.p.id??c.p.name
   if(ids.has(id))return {error:'同一名球员不能重复进入阵容'}
   ids.add(id)
  }
  if(all.length<ROSTER_MIN)return {error:'本队至少需要 '+ROSTER_MIN+' 人'}
  if(all.length>ROSTER_MAX)return {error:'本队最多 '+ROSTER_MAX+' 人，请先裁掉或送出球员'}
  for(const pos of Draft.positions){
   if(all.filter(c=>c.p.pos===pos).length<2)return {error:pos+' 位置至少保留 2 人'}
  }
  if(!uniqueOk(all))return {error:'同一名球员不能重复出现在阵容中'}
  return {roster:r,extras:e}
 }
 function aiPlan(t,outKeys,inCards){
  const team=t.team.slice(),depth=(t.depth||[]).slice(),out=new Set(outKeys)
  for(const k of outKeys){
   const i=team.findIndex(c=>c?.row&&key(c)===k)
   if(i>=0){team[i]=null;continue}
   const j=depth.findIndex(c=>c?.row&&key(c)===k)
   if(j>=0){depth.splice(j,1);continue}
   return {error:'对方名单中没有这名球员'}
  }
  const incoming=inCards.slice()
  for(let i=0;i<10;i++)if(!team[i]){
   const pos=Draft.positions[i%5]
   let j=incoming.findIndex(c=>c.p.pos===pos)
   if(j>=0){team[i]=incoming.splice(j,1)[0];continue}
   j=depth.findIndex(c=>c.p.pos===pos)
   if(j>=0){team[i]=depth.splice(j,1)[0];continue}
   const fb=t.fallback?.[i%5]
   if(fb)team[i]={...fb,p:{...fb.p,name:'补位'+String(fb.p.name).replace('轮换','')}}
   else return {error:'对方 '+pos+' 位置人数不足'}
  }
  for(const c of incoming)depth.push(c)
  if(depth.length>8)depth.sort((a,b)=>value(b)-value(a)).length=8
  const all=[...team.filter(Boolean),...depth]
  if(all.length<AI_MIN)return {error:'对方阵容不足 '+AI_MIN+' 人'}
  if(all.length>AI_MAX)return {error:'对方阵容超过 '+AI_MAX+' 人'}
  const ids=new Set()
  for(const c of all){
   const id=c.p.id??c.p.name
   if(ids.has(id))return {error:'对方阵容出现重复球员'}
   ids.add(id)
  }
  for(const pos of Draft.positions){
   if([...team,...depth].filter(c=>c?.p?.pos===pos).length<2)return {error:'对方 '+pos+' 位置人数不足'}
  }
  return {team,depth}
 }

 // ---------- 报价评估 ----------
 function needFit(prof,c){
  const pos=c.p.pos,m=metrics(c)
  let bonus=0
  if(prof.needs.includes('pos:'+pos))bonus+=.10
  if(prof.needs.includes('spacing')&&isSpacer(c))bonus+=.10
  if(prof.needs.includes('rim')&&m.blk>=1.1)bonus+=.09
  if(prof.needs.includes('play')&&m.ast>=4.5)bonus+=.09
  if(prof.needs.includes('pg')&&pos==='PG'&&m.ast>=5)bonus+=.10
  if(prof.needs.includes('big')&&(pos==='C'||pos==='PF')&&(m.blk>=.8||m.orb>=6))bonus+=.08
  return clamp(bonus,0,.24)
 }
 function ageFit(prof,c){
  const a=age(c)
  if(prof.arch==='rebuild')return a<=23?.14:a>=31?-.16:a>=28?-.04:.03
  if(prof.arch==='contender')return a>=27&&a<=32?.05:a<=21?-.04:a>=35?-.08:0
  return a<=24?.04:a>=33?-.05:0
 }
 function evaluate(d,w,offer,fo={}){
  const tid=offer.tid
  if(!tid||!w.teams[tid])return {status:'reject',reason:'请选择一支有效球队'}
  const prof=teamProfile(tid,w)
  const book=w.book
  const give=(offer.give||[]).map(resolve).filter(Boolean)
  const get=(offer.get||[]).map(resolve).filter(Boolean)
  if(give.length!==(offer.give||[]).length||get.length!==(offer.get||[]).length)
   return {status:'reject',reason:'报价中的球员资料缺失，请重新选择'}
  if(!give.length&&!(offer.cash>0))return {status:'reject',reason:'交易特例只能补差价，请加入球员或现金'}
  if(!give.length&&!get.length)return {status:'reject',reason:'这笔报价没有任何球员'}
  if(give.length>2||get.length>2)return {status:'reject',reason:'单笔交易最多各送出两名球员'}
  if(!uniqueOk(give)||!uniqueOk(get))return {status:'reject',reason:'同一名球员不能重复出现在报价中'}
  const myAll=[...w.teams[0].team,...(w.extras||[])]
  const aiAll=[...prof.t.team.slice(0,5),...(prof.t.depth||[])]
  for(const c of give)if(!myAll.some(x=>key(x)===key(c)))return {status:'reject',reason:'送出的球员不在本队名单中'}
  for(const c of get)if(!aiAll.some(x=>key(x)===key(c)))return {status:'reject',reason:'对方名单中没有这名球员'}
  if([...give,...get].some((c,i,a)=>a.some((x,j)=>j<i&&x.p.id===c.p.id)))return {status:'reject',reason:'同一名球员不能在同一笔交易中重复出现'}
  const locked=new Set((fo.deals||[]).filter(x=>x.kind==='fa'&&x.expires&&x.expires>w.regular).flatMap(x=>x.inn||[]))
  for(const k of w.locks||[])locked.add(k)
  const lock=give.find(c=>locked.has(key(c)))
  if(lock)return {status:'reject',reason:lock.p.name+' 涉及临时替代合同，到期前不能交易'}
  // 不能把刚交易来的球员立刻送回原队。
  const flip=get.find(c=>(fo.deals||[]).some(x=>x.kind==='trade'&&x.tid===tid&&(x.out||[]).includes(key(c))&&x.day>=w.regular-3))
  if(flip)return {status:'reject',reason:'对方不愿意立即收回刚送出的球员，请换一个筹码'}

  // 2 换 1 等人数不对等的报价，由对方自动补入最低价值的同位置球员，
  // 保证交易完成后双方都符合人数与位置规则。补偿球员也会计入对方付出。
  let finalGet=get.slice()
  for(let pass=0;pass<2;pass++){
   const test=rosterPlan(w.teams[0].team,w.extras||[],give.map(key),finalGet)
   if(!test.error)break
   const m=/(PG|SG|SF|PF|C)/.exec(test.error)
   const pool=[...prof.t.team.slice(0,5),...(prof.t.depth||[])].filter(c=>c?.row&&value(c)<=22&&!finalGet.some(x=>key(x)===key(c))&&!untouchableOf(prof,c))
   let pick=null
   if(m)pick=pool.filter(c=>c.p.pos===m[1]).sort((a,b)=>value(a)-value(b))[0]
   else pick=pool.sort((a,b)=>value(a)-value(b))[0]
   if(!pick)break
   finalGet.push(pick)
  }
  const remaining=Math.max(0,15-w.regular)
  const inflate=c=>{
   let v=value(c)*availability(c,book,w.regular)
   if(c.row?.games>=25)v*=prof.arch==='contender'?(.86+.28*clamp(remaining/15,0,1)):1
   return v
  }
  let outValue=finalGet.reduce((s,c)=>s+inflate(c),0)
  let inValue=give.reduce((s,c)=>s+inflate(c),0)
  // 现金与交易特例：对方对现金的需求不同。交易特例不是现金，按 80% 计入。
  const cash=Number(offer.cash)||0,tpe=Number(offer.tpe)||0
  if(Math.abs(cash)>CASH_MAX)return {status:'reject',reason:'单笔现金不能超过 500 万'}
  if(tpe<0||tpe>TPE_MAX)return {status:'reject',reason:'交易特例额度异常'}
  const cashNeed=prof.arch==='rebuild'?1.18:prof.arch==='fringe'?1.02:.84
  const cashIn=cash>0?cashValue(cash,cashNeed):0
  const cashOut=cash<0?cashValue(-cash,1.06):0
  const tpeValue=tpeValueOf(tpe)
  inValue+=cashIn+tpeValue
  outValue+=cashOut
  if(tpe>0&&tpe>(fo.tpe||0))return {status:'reject',reason:'交易特例额度不足'}
  if(cash>0&&cash>available(d,w,fo))return {status:'reject',reason:'现金部分超过本队可用余额'}
  if(cash<0&&incomeOf(fo)-cash>CASH_SEASON_MAX)
   return {status:'reject',reason:'本赛季从交易中收到的现金即将达到上限，无法再收现金'}

  // 位置与阵容规则先检查。
  const myPlan=rosterPlan(w.teams[0].team,w.extras||[],give.map(key),finalGet)
  if(myPlan.error)return {status:'reject',reason:myPlan.error}
  const rivalPlan=aiPlan(prof.t,finalGet.map(key),give)
  if(rivalPlan.error)return {status:'reject',reason:rivalPlan.error}
  if(give.length>0&&finalGet.length===0&&cash>=0)return {status:'reject',reason:'只送出球员不收回报，请通过裁员处理'}

  // 非卖品与高评分换低评分。
  const untouchable=finalGet.filter(c=>untouchableOf(prof,c))
  const maxGet=Math.max(0,...get.map(effRating)),maxGive=Math.max(0,...give.map(effRating))
  if(untouchable.length&&inValue<outValue*1.75+12)
   return {status:'reject',reason:untouchable[0].p.name+' 是'+untouchableOf(prof,untouchable[0])+'。除非报价达到约 '+money(cashFor(outValue*1.75+12))+' 的价值，否则不会讨论'}
  if(give.length&&get.length&&maxGet-maxGive>=8&&inValue<outValue*1.55)
   return {status:'reject',reason:'对方不会用评分高 '+Math.round(maxGet-maxGive)+' 的球员换低评分筹码，除非补足大量现金或即战力'}
  if(give.length&&get.length&&maxGet-maxGive>=15&&inValue<outValue*1.85)
   return {status:'reject',reason:'这是一笔明显的降级报价，对方要求至少接近两倍的价值'}

  // 需求、年龄、位置稀缺、资金需求和连续交易疲劳。
  let fit=0
  give.forEach(c=>fit+=needFit(prof,c))
  give.forEach(c=>fit+=ageFit(prof,c))
  if(give.some(c=>injury(c,book)>0))fit-=.10
  const surplus=give.filter(c=>{
   const list=[...prof.t.team.slice(0,5),...(prof.t.depth||[])].filter(x=>x.p.pos===c.p.pos&&x.row)
   return list.length>=3&&value(c)<=value(list.sort((a,b)=>value(b)-value(a))[2])
  }).length
  fit-=surplus*.06
  const scarcity=give.reduce((s,c)=>s+(prof.scarcity[c.p.pos]||0)*.06,0)
  const dealsWith=(fo.deals||[]).filter(x=>x.tid===tid&&x.kind==='trade').length
  const fatigue=dealsWith*.065
  const seasonIn=(fo.deals||[]).filter(x=>x.kind==='trade'&&(x.cash||0)<0).reduce((s,x)=>s+Math.abs(x.cash||0),0)
  const gain=(fo.deals||[]).filter(x=>x.kind==='trade').reduce((s,x)=>{
   const gi=(x.inn||[]).reduce((n,k)=>n+(resolve(k)?value(resolve(k)):0),0)
   const go=(x.out||[]).reduce((n,k)=>n+(resolve(k)?value(resolve(k)):0),0)
   return s+gi-go
  },0)
  const vigilant=gain>28?Math.min(.22,(gain-28)/120):0
  let margin=.09+fatigue+vigilant
  if(prof.arch==='contender')margin+=.05
  if(prof.arch==='rebuild')margin+=.02
  margin-=clamp(fit,0,.22)
  if(prof.willing<25)margin+=.06
  if(dayDeadline(w))margin+=prof.arch==='contender'?.03:0
  if(cash<0&&seasonIn+(-cash)>CASH_SEASON_MAX)return {status:'reject',reason:'联盟本季现金流动额度已用完，对方不能再用现金收购球员'}
  let loss=''
  if(d?.risk28){
   const now=Season.profile(prof.t.team.slice(0,5)),next=Season.profile(rivalPlan.team.slice(0,5))
   const gaps=p=>[p.handler<5,p.space<2,p.blk<3]
   const prior=gaps(now),later=gaps(next)
   const labels=['首发缺少主控，优先补入能组织进攻的后卫','首发射手不足两人，需要能拉开空间的球员','首发护筐薄弱，需要内线防守']
   const lost=later.map((v,i)=>v&&!prior[i]?labels[i]:'').filter(Boolean)
   margin+=lost.length*.065-prior.filter((v,i)=>v&&!later[i]).length*.025
   if(lost.length)loss=lost.join('；')+'。'
  }
  const need=outValue*(1+margin)
  const ratio=outValue?inValue/outValue:9
  const score=round1(inValue-outValue)
  const post=postFive(prof.t,give,finalGet)
  const before=strength(prof.t.team.slice(0,5)),after=strength(post)
  if(prof.arch==='contender'&&after<before-1.4&&finalGet.some(c=>prof.t.team.slice(0,5).some(x=>key(x)===key(c))))
   return {status:'reject',reason:'这笔交易会削弱我们的首发竞争力，争冠球队不会这样降级'}
  if(prof.arch==='rebuild'&&finalGet.length&&finalGet.every(c=>age(c)>=31)&&give.every(c=>age(c)>=30))
   return {status:'reject',reason:'我们在重建，需要更年轻的版本或有价值的筹码'}

  const detail={inValue:round1(inValue),outValue:round1(outValue),ratio:round1(ratio),need:round1(need),fit:round1(fit),fatigue:round1(fatigue),post:round1(after-before),cashNeed,untouchable:untouchable.map(c=>c.p.name),willing:prof.willing,fillers:finalGet.filter(c=>!get.some(x=>key(x)===key(c))).map(c=>c.p.name)}
  if(inValue>=need){
   const extreme=untouchable.length>0
   return {status:'accept',reason:extreme?'对方重新考虑了非卖品，接受了这份极高价值报价':'对方接受了报价：'+reasonText(prof,give,finalGet,fit),detail,tpeGain:tpeGainOf(give,finalGet),finalGet:finalGet.map(key)}
  }
  if(ratio>=.76&&outValue>0){
   const counter=counterFor(d,w,prof,offer,give,finalGet,need,fo)
   if(counter)return {status:'counter',reason:loss+'对方没有直接接受，提出了反报价：'+counter.note,detail,counter}
  }
  return {status:'reject',reason:loss+rejectText(prof,give,finalGet,ratio,detail,book),detail}
 }
 function tpeValueOf(n){return n/CASH*.8}
 function tpeGainOf(give,get){
  const out=give.reduce((s,c)=>s+value(c),0),inn=get.reduce((s,c)=>s+value(c),0)
  return out>inn?clamp(Math.round((out-inn)*CASH*.35/100000)*100000,0,1500000):0
 }
 function dayDeadline(w){return w.regular>=10}
 function reasonText(prof,give,get,fit){
  const need=give.length?prof.needs.find(n=>{
   const c=give.find(x=>n==='pos:'+x.p.pos)
   return !!c
  }):null
  if(need==='spacing'||give.some(isSpacer))return '他补上了我们缺少的外线空间'
  if(need==='rim'||give.some(c=>metrics(c).blk>=1.2))return '他能保护篮筐'
  if(need==='play'||need==='pg'||give.some(c=>metrics(c).ast>=5))return '我们需要一个能组织进攻的人'
  if(prof.arch==='rebuild'&&give.some(c=>age(c)<=24))return '我们看重他的年轻版本'
  return fit>.12?'他适合我们的轮换':'筹码的总价值达到了要求'
 }
 function rejectText(prof,give,get,ratio,d,book){
  if(prof.arch==='rebuild'&&get.length&&get.every(c=>age(c)>=31))return '我们在重建，不会接手年龄偏大的版本'
  if(prof.arch==='contender'&&get.some(c=>injury(c,book)>0))return '我们需要即战力，不能接手伤停球员'
  if(give.some(c=>injury(c,book)>0))return '报价里有伤停球员，对方要求更大的补偿'
  if(ratio<.45)return '这份报价离我们的估值差得太远，没有讨论基础'
  if(ratio<.76)return '价值不够。我们更想保留现有轮换，或者得到更符合需求的球员'
  return '总价值仍差 '+money(cashFor(d.need-d.inValue))+' 左右，暂时无法接受'
 }
 function counterFor(d,w,prof,offer,give,get,need,fo){
  const short=Math.max(0,need-(give.reduce((s,c)=>s+value(c)*availability(c,w.book,w.regular),0)+Math.max(0,offer.cash||0)/CASH*(prof.arch==='rebuild'?1.18:prof.arch==='fringe'?1.02:.84)+tpeValueOf(offer.tpe||0)))
  const base={give:give.map(key),get:get.map(key),cash:offer.cash||0,tpe:offer.tpe||0,tid:offer.tid}
  // 优先要现金；对方缺现金时改为要一名同位置轮换。
  const cashAsk=capCash((offer.cash||0)+short*CASH*1.08)
  if(cashAsk<=CASH_MAX&&cashAsk<=available(d,w,fo)&&cashAsk>=(offer.cash||0)+100000){
   return {...base,cash:cashAsk,note:'把现金提高到 '+money(cashAsk)+' 就可以成交'}
  }
  const mine=[...w.teams[0].team,...(w.extras||[])].filter(c=>!give.some(x=>key(x)===key(c))&&injury(c,w.book)===0)
  const add=mine.filter(c=>get.some(g=>g.p.pos===c.p.pos)).sort((a,b)=>value(b)-value(a))[0]||mine.sort((a,b)=>value(b)-value(a))[0]
  if(add&&give.length<2){
   const cg=[...give,add]
   const plan=rosterPlan(w.teams[0].team,w.extras||[],cg.map(key),get)
   if(!plan.error)return {...base,give:cg.map(key),note:'再加入 '+add.p.name+'（'+add.p.pos+'）'}
  }
  return null
 }

 // ---------- 可执行操作 ----------
 function available(d,w,fo={}){
  return Math.max(0,(d.left||0)-(w.fees||0)+(w.income||0))
 }
 function tpeBalance(fo){return clamp(Number(fo.tpe)||0,0,TPE_MAX)}
 function chemPenalty(fo,day){
  if(!fo)return 0
  return Math.min(2,(fo.deals||[]).filter(x=>x.kind==='trade'&&x.day<=day&&x.day>day-3).length)
 }
 function check(state){
  const fo=state?.fo
  if(!fo)return true
  if(fo.v!==VERSION||!Array.isArray(fo.deals)||fo.deals.length>48)throw Error('交易中心记录异常')
  let last=-1
  for(const x of fo.deals){
   if(!x||!Number.isInteger(x.id)||!Number.isInteger(x.day)||x.day<0||x.day>15||!['trade','fa','ai-fa','waive','swap'].includes(x.kind))throw Error('交易记录格式异常')
   if(x.id<=last)throw Error('交易记录顺序异常')
   last=x.id
   for(const k of ['out','inn'])if(x[k]!==undefined&&(!Array.isArray(x[k])||x[k].length>(k==='inn'?4:2)||!x[k].every(k=>{const c=resolve(k);return !!c})))throw Error('交易球员资料异常')
   if(x.cash!==undefined&&(!Number.isSafeInteger(x.cash)||Math.abs(x.cash)>CASH_MAX||x.cash%100000!==0))throw Error('交易现金异常')
   if(x.tpe!==undefined&&(!Number.isSafeInteger(x.tpe)||x.tpe<0||x.tpe>TPE_MAX))throw Error('交易特例异常')
   if(x.kind==='trade'&&(!x.tid||!x.inn?.length||(!x.out?.length&&!(x.cash>0))))throw Error('交易双方球员缺失')
   if(x.kind==='fa'&&(!x.inn?.length||!['full','short','vet','injury'].includes(x.term)))throw Error('自由市场签约异常')
   if(x.kind==='fa'&&x.term==='injury'&&(!Number.isInteger(x.slot)||x.slot<0||x.slot>9||!x.back||!resolve(x.back)))throw Error('伤病替代记录异常')
  }
  if(fo.tpe!==undefined&&(!Number.isSafeInteger(fo.tpe)||fo.tpe<0||fo.tpe>TPE_MAX))throw Error('交易特例余额异常')
  if(fo.rejects!==undefined&&(!Array.isArray(fo.rejects)||fo.rejects.length>12||!fo.rejects.every(x=>typeof x==='string')))throw Error('拒绝报价记录异常')
  if(incomeOf(fo)>CASH_SEASON_MAX)throw Error('本赛季交易现金收入已超过上限')
  return true
 }
 function dealsWith(fo,tid){return (fo?.deals||[]).filter(x=>x.tid===tid&&x.kind==='trade').length}
 function incomeOf(fo){return (fo?.deals||[]).filter(x=>x.kind==='trade'&&(x.cash||0)<0).reduce((s,x)=>s+Math.abs(x.cash),0)}

 // ---------- 收到的报价 ----------
 let inCache={key:'',list:null}
 function incoming(d,w,fo={},seed){
  const ck=(seed||0)+'|'+signature(w)+'|'+JSON.stringify([fo.deals,fo.rejects,fo.tpe,d.left,w.fees])
  if(inCache.key===ck)return inCache.list
  const day=w.regular
  if(day<1||day>=15||w.finish){inCache={key:ck,list:[]};return []}
  const rng=Draft.random((seed^Math.imul(day+17,0x6d2b79f5))>>>0)
  const rejected=new Set(fo.rejects||[])
  const list=[]
  const mine=[...w.teams[0].team,...(w.extras||[])].filter(c=>injury(c,w.book)===0)
  const ids=Draft.mix(Array.from({length:15},(_,i)=>i+1),rng)
  for(const tid of ids){
   if(list.length>=2)break
   const prof=teamProfile(tid,w)
   const wants=mine.filter(c=>prof.needs.includes('pos:'+c.p.pos)||prof.needs.includes(c.p.pos==='PG'?'pg':''))
    .sort((a,b)=>value(b)-value(a))
   if(!wants.length)continue
   const target=wants[0]
   const aiCards=[...prof.t.team.slice(0,5),...(prof.t.depth||[])].filter(c=>c?.row)
   const pool=aiCards.filter(c=>c.p.pos===target.p.pos).sort((a,b)=>Math.abs(value(a)-value(target))-Math.abs(value(b)-value(target)))
   if(!pool.length)continue
   const give=pool[0]
   const raw=value(target)-value(give)
   const cash=capCash(-Math.round(raw*CASH*.62/100000)*100000)
   if(cash<0&&incomeOf(fo)-cash>CASH_SEASON_MAX)continue
   const id=day+'-'+tid
   if(rejected.has(id))continue
   const plan=rosterPlan(w.teams[0].team,w.extras||[],[key(target)],[give])
   if(plan.error)continue
   const aplan=aiPlan(prof.t,[key(give)],[target])
   if(aplan.error)continue
   // 对方认为这笔报价至少不亏，才会主动发来。
   const inValue=value(target)+(cash>0?cashValue(cash,1):0)
   const outValue=value(give)+(cash<0?cashValue(-cash,1):0)
   if(inValue<outValue*.94)continue
   const reasons=[]
   if(prof.needs.includes('spacing')&&isSpacer(target))reasons.push('我们需要外线空间')
   else if(prof.needs.includes('rim')&&metrics(target).blk>=1)reasons.push('我们想补护筐')
   else if(prof.needs.includes('pg')&&target.p.pos==='PG')reasons.push('我们缺一个控卫')
   else if(prof.needs.includes('pos:'+target.p.pos))reasons.push('这个位置是我们的短板')
   else reasons.push('我们愿意谈一笔轮换互换')
   if(untouchableOf(prof,give)||evaluate(d,w,{tid,give:[key(target)],get:[key(give)],cash,tpe:0},fo).status!=='accept')continue
   list.push({id,tid,day,want:[key(target)],give:[key(give)],cash,reason:reasons[0],expires:day+2,value:round1(value(target)-value(give))})
  }
  inCache={key:ck,list}
  return list
 }

 // ---------- 自由市场 ----------
 let faCache={key:'',list:null}
 function freeAgents(d,w,fo,seed){
  const ck=(seed||0)+'|'+signature(w)+'|'+(fo?.deals?.length||0)
  if(faCache.key===ck)return faCache.list
  const used=new Set()
  const add=c=>{if(c?.p?.id)used.add(c.p.id)}
  for(const k of w.locks||[])add(resolve(k))
  w.teams[0].team.forEach(add);(w.extras||[]).forEach(add)
  w.teams.slice(1).forEach(t=>{t.team.slice(0,5).forEach(add);(t.depth||[]).forEach(add)})
  const rng=Draft.random((seed^0x71a4c93b)>>>0)
  const pool=Draft.mix(Draft.people.filter(p=>!used.has(p.id)&&p.seasons.some(r=>r.games>=25)),rng)
  const picked=[],seen=new Set()
  for(const [index,p] of pool.concat(pool).entries()){
   if(picked.some(x=>x.c.p.id===p.id))continue
   if(picked.length>=6)break
   if(index<pool.length&&seen.has(p.pos)&&picked.length<4)continue
   const rows=p.seasons.filter(r=>r.games>=25)
   if(!rows.length)continue
   const row=rows[Math.floor(rng()*rows.length)]
   const c={p,row}
   const v=value(c)
   // 自由市场以轮换、老将和伤病替代为主，避免出现整季无人问津的巅峰巨星。
   if(v>48)continue
   const ask=Math.max(100000,Math.round(v*CASH*.95/100000)*100000)
   const floor=Math.max(100000,Math.round(ask*.55/100000)*100000)
   const cap=Math.round(ask*1.7/100000)*100000
   const ageN=age(c)
   const bids=[]
   for(let tid=1;tid<16;tid++){
    const prof=teamProfile(tid,w)
    const need=prof.needs.includes('pos:'+p.pos)||prof.needs.includes(p.pos==='PG'?'pg':'')
    const push=prof.arch==='contender'
    const cash=prof.arch==='rebuild'?.9:1
    const amount=Math.max(100000,Math.round(ask*(.55+rng()*.55+(need?.18:0)+(push?.08:0))*cash/100000)*100000)
    bids.push({tid,amount,need,push})
   }
   const rivals=bids.sort((a,b)=>b.amount-a.amount).slice(0,Math.min(3,1+Math.floor(rng()*2+(v>45?.8:0))))
   const best=rivals[0]||{tid:0,amount:floor}
   picked.push({key:key(c),c,pos:p.pos,v,ask,floor,cap,rivals,best,short:Math.max(100000,Math.round(ask*.55/100000)*100000),injury:Math.max(100000,Math.round(ask*.7/100000)*100000),vet:v<=22||ageN>=32})
   seen.add(p.pos)
  }
  faCache={key:ck,list:picked}
  return picked
 }
 function signFA(d,w,fo,entry,fa){
  const c=resolve(fa.key)
  if(!c)throw Error('自由球员资料缺失')
  if(!['full','short','vet','injury'].includes(entry.term))throw Error('合同类型无效')
  if(!Number.isSafeInteger(entry.amount)||entry.amount<0||entry.amount>CASH_MAX)throw Error('报价金额异常')
  if(entry.term==='vet'&&!fa.vet)throw Error('该球员不符合老将底薪条件')
  if(entry.term==='injury'){
   const hurt=w.teams[0].team.findIndex(x=>x.p.pos===c.p.pos&&injury(x,w.book)>0)
   if(hurt<0)throw Error('同位置没有伤停球员，不能使用伤病替代名额')
   entry.slot=hurt;entry.back=key(w.teams[0].team[hurt])
  }
  const fee=entry.term==='vet'?100000:entry.term==='short'?fa.short:entry.term==='injury'?fa.injury:entry.amount
  if(fee>available(d,w,fo))throw Error('可用余额不足')
  const outKeys=[]
  if(entry.release&&((w.locks||[]).includes(entry.release)||entry.term==='injury'||entry.term==='short'))throw Error('临时合同不能搭配裁员')
  if(entry.back&&(w.locks||[]).includes(entry.back))throw Error('该位置已有替代合同')
  if(entry.term==='injury')outKeys.push(entry.back)
  if(entry.release)outKeys.push(entry.release)
  const plan=rosterPlan(w.teams[0].team,w.extras||[],outKeys,[c])
  if(plan.error)throw Error(plan.error)
  const won=entry.term==='full'?entry.amount>fa.best.amount:true
  return {won,fee,deal:{kind:'fa',inn:[fa.key],cash:fee,term:entry.term,release:entry.release||null,slot:entry.slot??null,back:entry.back??null,expires:entry.term==='short'?w.regular+3:entry.term==='injury'?w.regular+injury(resolve(entry.back),w.book):null},ai:won?null:fa.best}
 }

 return {VERSION,CASH,CASH_MAX,TPE_MAX,ROSTER_MIN,ROSTER_MAX,key,resolve,value,metrics,age,rating,injury,availability,cashFor,cashValue,capCash,teamProfile,league,strength,untouchableOf,rosterPlan,aiPlan,evaluate,tpeValueOf,tpeGainOf,available,tpeBalance,chemPenalty,check,dealsWith,incomeOf,incoming,freeAgents,signFA,arcName,needName,seasonLabel}
})()