'use strict';
// v0.25.1 回合模拟引擎（正确性修复）。旧版 12 号引擎保持原样；13 号引擎只在 v0.25 新赛程中使用。
const Sim25=(()=>{
 const VERSION=13, ENGINE='25.1.1', MAX_OT=24
 const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
 const posIndex=p=>Draft.positions.indexOf(p)
 const key=c=>{
  // AI 的深度替补是没有真实 id / 赛季行的占位卡；不能用 undefined@0，否则五个人共用同一个统计 key。
  if(!c||!c.p)return 'unknown'
  return c.row?(String(c.p.id??c.p.name)+'@'+String(c.row.year??0)):'bench@'+String(c.p.name||c.p.pos||'x')
 }
 const metric=c=>c.m||Exhibition.metrics(c)
 const pmeta=c=>{
  const m=metric(c),pos=posIndex(c.p.pos)
  return {...m,pos,pi:pos,big:pos>=3,guard:pos<=1,wing:pos===1||pos===2||pos===3,
   tov:Number(m.tov)||0,
   star:m.shots>=18,shooter:m.share>.24&&m.three>.33&&m.shots*m.share>2,
   rim:m.two>.53&&m.shots*(1-m.share)>=4,cut:m.two>.5&&m.share<.3&&m.shots>=3,
   play: m.ast>=5}
 }
 const sum=(a,k)=>a.reduce((n,x)=>n+(Number(x[k])||0),0)
 function clone(cfg={}){
  return {...cfg,team:Array.isArray(cfg.team)?cfg.team.slice():[],mins:Array.isArray(cfg.mins)?cfg.mins.slice():[32,32,32,32,32],
   attack:clamp(Number(cfg.attack)||0,0,7),defense:clamp(Number(cfg.defense)||0,0,6),
   focus:Number(cfg.focus)||0,mark:Number(cfg.mark)||0,chem:Number(cfg.chem)||0}
 }
 function teamProfile(cfg){
  const cards=cfg.team||[],m=cards.map(pmeta),space=m.filter(x=>x.shooter).length
  return {cards,m,space,ast:sum(m,'ast'),orb:sum(m,'orb'),stl:sum(m,'stl'),blk:sum(m,'blk'),
   pts:sum(m,'pts'),two:sum(m,'two')/Math.max(1,m.length),three:sum(m,'three')/Math.max(1,m.length),
   heavy:m.filter(x=>x.shots>=18).length,play:m.filter(x=>x.play).length,bigs:m.filter(x=>x.big).length,
   guards:m.filter(x=>x.guard).length,wings:m.filter(x=>x.wing).length,stars:m.filter(x=>x.star).length,
   cutters:m.filter(x=>x.cut).length,mismatch:cards.reduce((n,c,i)=>n+Math.abs(posIndex(c.p.pos)-i%5),0)}
 }
 function quality(cards,ids=[0,1,2,3,4],cfg={},bench=false){
  const m=cards.map(pmeta),space=m.filter(x=>x.shooter).length,heavy=m.filter(x=>x.shots>=18).length
  const play=m.filter(x=>x.play).length,ast=sum(m,'ast'),orb=sum(m,'orb'),blk=sum(m,'blk'),stl=sum(m,'stl')
  const bigs=m.filter(x=>x.big).length,guards=m.filter(x=>x.guard).length,wings=m.filter(x=>x.wing).length
  const stars=m.filter(x=>x.star).length,cutters=m.filter(x=>x.cut).length,rim=m.filter(x=>x.rim).length
  const mismatch=m.reduce((n,x,i)=>n+Math.abs(x.pos-(ids[i]%5)),0)
  const noCreator=play===0&&ast<15
  const fiveOut=space>=4,doubleBig=bigs>=2,benchNoCreator=bench&&play===0&&ast<16
  const conflict=Math.max(0,heavy-1)*.014+Math.max(0,stars-1)*.006
  const spacingMod=clamp((space-2)*.012,-.03,.045)
  const passingMod=clamp((ast-16)*.0013,-.022,.026)
  const mismatchMod=-mismatch*.011
  const fiveOutMod=fiveOut?.018:0,doubleBigMod=doubleBig?-.008:0
  const chemMod=((Number(cfg.chem)||0)-3)*.004
  const attMod=clamp(spacingMod+passingMod-conflict-mismatchMod*0+fiveOutMod+doubleBigMod+chemMod-(noCreator?.028:0)-(benchNoCreator?.025:0)-(mismatch*.011),-.09,.075)
  const rimProt=clamp((blk-2.8)*.012,-.02,.055),wingD=clamp((stl-3.6)*.008,-.02,.035)
  const defMod=clamp(rimProt+wingD+(doubleBig?.018:0)-(doubleBig?.012:0)-(mismatch*.006),-.06,.07)
  const weak=m.reduce((best,x,i)=>x.stl+x.blk<best.v?{i,v:x.stl+x.blk}:best,{i:0,v:Infinity})
  return {m,ids,space,heavy,play,ast,orb,blk,stl,bigs,guards,wings,stars,cutters,rim,mismatch,noCreator,fiveOut,doubleBig,benchNoCreator,conflict,attMod,defMod,weak:weak.i,bench}
 }
 // 七种进攻。need 为游戏内可解释的适用条件；fail 为条件不满足时的代价。
 const OFF=[
  {name:'均衡进攻',short:'均衡',desc:'不额外倾斜球权，按赛季出手分布选择终结点。',benefit:'稳定，不依赖特定阵容。',cost:'没有专项加成。',need:()=>true,eff:{three:0,rim:0,mid:0,ft:0,to:0,orb:0,ast:0,star:0,pace:0},fail:{}},
  {name:'五外进攻',short:'五外',desc:'五名球员拉出三分线，制造突破和分球空间。',benefit:'三分与突破空间提升；适合至少 3 名射手。',cost:'前场篮板下降。',need:q=>q.space>=3,eff:{three:.062,rim:.016,mid:-.028,ft:-.008,to:.006,orb:-.032,ast:.018,star:.008,pace:.012},fail:{three:-.035,rim:-.02,to:.018}},
  {name:'高位挡拆',short:'挡拆',desc:'持球人与顺下内线反复打二人配合。',benefit:'篮下终结和罚球提升；需要组织者与吃饼内线。',cost:'缺少顺下威胁时容易被沉退限制。',need:q=>q.play>=1&&q.rim>=1,eff:{three:-.018,rim:.072,mid:-.012,ft:.045,to:.004,orb:.008,ast:.03,star:.015,pace:.006},fail:{rim:-.032,to:.018}},
  {name:'低位单打',short:'低位',desc:'把球交给低位球员，吸引夹击后寻找外线。',benefit:'中距离和罚球提升，能惩罚小个换防。',cost:'节奏变慢，失误和被夹击的风险上升。',need:q=>q.bigs>=1,eff:{three:-.09,rim:.035,mid:.085,ft:.038,to:.012,orb:.018,ast:-.028,star:.015,pace:-.018},fail:{mid:-.035,to:.022}},
  {name:'无球掩护',short:'无球',desc:'连续无球掩护制造空位三分和空切。',benefit:'三分与助攻提升；需要至少两名射手。',cost:'前场篮板略降，年轻/低传球阵容容易跑乱。',need:q=>q.space>=2,eff:{three:.05,rim:.01,mid:-.006,ft:-.004,to:.004,orb:-.012,ast:.036,star:-.005,pace:-.004},fail:{three:-.028,to:.016}},
  {name:'转换快攻',short:'快攻',desc:'抢下篮板后快速推进，趁对手落位前终结。',benefit:'节奏、篮下出手和罚球提升；适合后卫与侧翼多的阵容。',cost:'失误增加，体力消耗更大，阵地战组织下降。',need:q=>q.guards>=2||q.wings>=3,eff:{three:.018,rim:.07,mid:-.035,ft:.018,to:.014,orb:.008,ast:-.012,star:.008,pace:.055},fail:{rim:-.018,to:.02}},
  {name:'球星单打',short:'单打',desc:'把大量球权集中给最强得分点，其他人拉开。',benefit:'球星终结权重和罚球明显提升；适合有明确核心。',cost:'助攻下降、失误上升，容易被夹击和联防针对。',need:q=>q.stars>=1,eff:{three:.025,rim:.018,mid:.065,ft:.028,to:.025,orb:-.004,ast:-.038,star:.13,pace:-.016},fail:{mid:-.02,to:.024}},
  {name:'传切进攻',short:'传切',desc:'不断传球、切入和手递手，让防守不断轮转。',benefit:'助攻和篮下效率提升；需要多个组织点与空切者。',cost:'对默契要求高，缺少组织时容易停球。',need:q=>q.play>=2&&q.cutters>=2,eff:{three:.022,rim:.045,mid:-.02,ft:.012,to:-.006,orb:.004,ast:.05,star:-.01,pace:.004},fail:{ast:-.02,to:.012}}
 ]
 // 七种防守。eff 是加在对手命中率/失误率上的修正。
 const DEF=[
  {name:'均衡防守',short:'均衡',desc:'常规对位，优先保护篮下但不极端收缩。',benefit:'没有明显短板。',cost:'没有专项克制。',need:()=>true,eff:{three:0,rim:0,mid:0,ft:0,to:0,orb:0,foul:0},fail:{}},
  {name:'无限换防',short:'换防',desc:'所有掩护直接换人，破坏对手的挡拆和手递手。',benefit:'压制三分和篮下，制造少量失误。',cost:'双塔或横移慢的阵容会被小个针对。',need:q=>q.wings>=3&&!q.doubleBig,eff:{three:-.014,rim:-.02,mid:.008,ft:-.004,to:.008,orb:.008,foul:0},fail:{rim:.025,ft:.012}},
  {name:'沉退护筐',short:'沉退',desc:'中锋留在篮下，优先保护篮筐和防守篮板。',benefit:'大幅降低篮下命中，减少罚球。',cost:'给对手更多三分和中期投篮空间。',need:q=>q.bigs>=1,eff:{three:.035,rim:-.042,mid:.012,ft:-.01,to:-.004,orb:.012,foul:-.004},fail:{rim:.02,three:.02}},
  {name:'夹击持球人',short:'夹击',desc:'持球人过掩护或进入肘区时立即夹击。',benefit:'制造失误，打乱对方组织。',cost:'对手有多个组织点时容易漏出空位三分。',need:q=>q.stl>=3,eff:{three:.018,rim:.014,mid:.006,ft:.012,to:.022,orb:-.006,foul:.012},fail:{three:.04,to:.01}},
  {name:'联防',short:'联防',desc:'收缩成区域，保护禁区并切断突破分球。',benefit:'降低篮下命中，制造失误。',cost:'底角三分和进攻篮板是风险。',need:q=>q.wings>=2,eff:{three:.024,rim:-.03,mid:.008,ft:-.006,to:.016,orb:-.008,foul:-.004},fail:{three:.045,rim:.01}},
  {name:'封锁外线',short:'锁外线',desc:'贴身追防射手，优先拿走三分。',benefit:'明显降低对手三分命中。',cost:'突破路线和篮下保护变差。',need:q=>q.wings>=3,eff:{three:-.042,rim:.024,mid:.014,ft:-.006,to:.006,orb:.004,foul:-.004},fail:{rim:.03,three:.012}},
  {name:'保护篮筐',short:'护筐',desc:'弱侧提前收缩，优先封盖和干扰篮下。',benefit:'大幅降低篮下命中，制造盖帽。',cost:'中距离和底角三分会被放出。',need:q=>q.blk>=3,eff:{three:.012,rim:-.06,mid:.022,ft:-.004,to:.002,orb:.016,foul:.006},fail:{rim:.02,mid:.02}}
 ]
 // 1=克制，-1=被克制。只影响投篮质量和失误，不直接决定胜负。
 const COUNTER=[
  [0,0,0,0,0,0,0],
  [0,-1,1,0,1,-1,1],
  [0,-1,1,-1,0,0,1],
  [0,1,0,-1,-1,0,0],
  [0,-1,1,0,1,-1,0],
  [0,0,1,-1,1,0,-1],
  [0,1,0,-1,-1,-1,0],
  [0,1,0,1,0,-1,-1]
 ]
 function counter(attack,defense){
  const v=COUNTER[clamp(attack,0,7)]?.[clamp(defense,0,6)]||0
  return {value:v,label:v>0?'克制':v<0?'被克制':'均势'}
 }
 function info(attack,defense,q,dq){
  attack=clamp(Number(attack)||0,0,7);defense=clamp(Number(defense)||0,0,6)
  const o=OFF[attack],d=DEF[defense],ok=!!o.need(q),dk=!!d.need(dq),c=counter(attack,defense)
  const zero={three:0,rim:0,mid:0,ft:0,to:0,orb:0,ast:0,star:0,pace:0,foul:0},norm=x=>Object.assign({},zero,x||{})
  return {attack,defense,name:o.name,defName:d.name,short:o.short,defShort:d.short,desc:o.desc,defDesc:d.desc,
   benefit:o.benefit,cost:o.cost,defBenefit:d.benefit,defCost:d.cost,ok,defOk:dk,
   reason:ok?'条件满足':o.short+'需要：'+(attack===1?'至少 3 名射手':attack===2?'组织者与顺下内线':attack===3?'至少 1 名内线':attack===4?'至少 2 名射手':attack===5?'至少 2 名后卫或 3 名侧翼':attack===6?'至少 1 名高使用率核心':'至少 2 名组织者与 2 名空切者'),
   defReason:dk?'条件满足':d.short+'需要更合适的防守配置',
   off:norm(ok?o.eff:o.fail),def:norm(dk?d.eff:d.fail),counter:c.value,counterLabel:c.label}
 }
 function resolveCard(k){
  if(k&&typeof k==='object'&&k.p)return k
  const [id,year]=String(k).split('@'),p=Draft.people.find(x=>String(x.id)===String(id))||Draft.people[Number(id)]
  if(!p)throw Error('球员不存在')
  const row=p.seasons.find(r=>String(r.year)===String(year))||p.seasons[0]
  return {p,row,m:Exhibition.metrics({p,row})}
 }
 // ft2/ft3 是普通两分/三分投篮犯规产生的罚球次数，and1 是加罚（命中并造犯规，1 次罚球）次数。
 // secondA/secondM 是补篮出手/命中，second 是二次进攻得分；fast 是转换快攻中实际命中的运动战得分。
 function newLine(card){return {card,fg:0,fga:0,th:0,ta:0,ft:0,fta:0,reb:0,orb:0,drb:0,ast:0,stl:0,blk:0,to:0,pf:0,pm:0,pts:0,rimA:0,rimM:0,midA:0,midM:0,threeA:0,threeM:0,poss:0,second:0,secondA:0,secondM:0,fast:0,ft2:0,ft3:0,and1:0}}
 function stat(m,card){let s=m.get(key(card));if(!s){s=newLine(card);m.set(key(card),s)}return s}
 function minMap(cfg){const m=new Map();for(const c of cfg.team||[])m.set(key(c),0);return m}
 function fatigueMap(cfg){const m=new Map();for(const c of cfg.team||[])m.set(key(c),Number(c.form?.fatigue)||0);return m}
 function benchSet(mins){
  const s=Math.max(0,Math.min(12,Math.round((Number(mins)||0)/4))),n=12-s,set=new Set()
  if(n>=12)for(let i=0;i<12;i++)set.add(i)
  else for(let i=0;i<n;i++)set.add(Math.min(11,Math.floor((i+.5)*12/n)))
  return set
 }
 function rotation(cfg,modern=false){
  const mins=cfg.mins||[32,32,32,32,32],sets=mins.map((n,i)=>{
   if(!modern||n===0||n===48)return benchSet(n)
   const rests=12-Math.round(n/4)
   // 首尾四分钟由首发承担。其余十段分散休息，避免全队同时下场。
   return new Set(Array.from({length:rests},(_,j)=>1+Math.floor((j+(i+.5)/5)*10/rests)))
  }),units=[]
  for(let b=0;b<12;b++){
   const ids=mins.map((n,i)=>n===0?i+5:sets[i].has(b)?i+5:i)
   const cards=ids.map(i=>cfg.team[i]),q=quality(cards,ids,cfg,ids.some(i=>i>=5))
   units.push({ids,cards,q})
  }
  return units
 }
 function choose(weights,rng){
  let total=weights.reduce((a,b)=>a+b,0),r=rng()*total
  for(let i=0;i<weights.length;i++){r-=weights[i];if(r<=0)return i}
  return weights.length-1
 }
 function teamName(cfg){return cfg.name||cfg.title||'球队'}
 function addPM(unit,pts){for(const c of unit.cards){const s=stat(unit.stats,c);s.pm+=pts}}
 // 单次进攻。每个分支都写入实际日志，复盘只读取这些字段。
 function possession(ou,du,side,st,rng){
  const cfg=ou.cfg,dcfg=du.cfg,q=ou.q,dq=du.q
  const inf=info(cfg.attack,dcfg.defense,q,dq)
  const oi=inf.off,di=inf.def,c=inf.counter
  let weights=ou.cards.map((c,i)=>{
   const p=pmeta(c),f=st.fatigue[side].get(key(c))||0
   let w=Math.max(.35,p.shots)*(1+.12*Math.min(1,p.shots/24))
   if(cfg.focus===i+1)w*=1.85
   if(cfg.attack===1&&p.shooter)w*=1.35
   if(cfg.attack===2&&(p.play||p.rim))w*=1.22
   if(cfg.attack===3&&p.big)w*=1.5
   if(cfg.attack===4&&p.shooter)w*=1.38
   if(cfg.attack===5&&p.guard)w*=1.18
   if(cfg.attack===6)w*=1+2.3*Math.min(.4,p.shots/50)
   // 战术的 star 字段：更多把球权集中给高使用率核心。
   if(oi.star)w*=1+(oi.star||0)*(p.star?1:.25)
   if(cfg.attack===7)w=.65+.45*p.shots
   if(dcfg.mark===i+1)w*=.66
   // 弱点针对：对手防守质量里 stl+blk 最低的弱点会被更多地攻击。
   if(dq.weak===i)w*=1.08
   if(f>=55)w*=.78
   return Math.max(.1,w)
  })
  let slot=choose(weights,rng),card=ou.cards[slot],p=pmeta(card),s=stat(st.stats[side],card)
  s.poss++
  // 防守对位：同位置优先；换防时按横移和体型重新计算。
  let dslot=slot
  if(dcfg.defense===1&&dq.wings>=3)dslot=(slot+1)%5
   let dcard=du.cards[dslot],dp=pmeta(dcard),ds=stat(st.stats[1-side],dcard)
   let mismatch=Math.abs(p.pos-dp.pos)
   const fatigue=(st.fatigue[side].get(key(card))||0),ftg=clamp(fatigue/100,0,.9)
  // 失误：战术、组织、夹击、疲劳与球权冲突都在这里结算。
  let toChance=clamp(.105+(p.tov/(p.shots+2)-.11)*.18+(q.noCreator?.035:0)+(q.conflict*.35)+oi.to+di.to+(dcfg.defense===3?.025:0)+(cfg.attack===6?.012:0)+ftg*.03-(q.play*.004),.045,.32)
  if(rng()<toChance){
   st.stats[side].get(key(card)).to++
   const steal=dcfg.defense===3||dcfg.defense===1?clamp(.42+dp.stl*.04,.35,.75):.22
   if(rng()<steal){const dsx=stat(st.stats[1-side],dcard);dsx.stl++;dsx.pm+=0}
   return {kind:'to',points:0,slot,card,inf}
  }
  // 投篮区域。三分频率来自球员赛季三分出手占比，再叠加战术和防守。
  let threeChance=p.share+(oi.three||0)+(di.three||0)+(q.space-2)*.018+(q.fiveOut?.016:0)-(dcfg.defense===5?.04:dcfg.defense===6?.012:0)-(dcfg.defense===2?.028:0)
  threeChance=clamp(threeChance+ (c*.012),.03,.78)
  if(st.court27)threeChance=p.share===0?0:clamp(threeChance,p.share*.6,Math.min(.90,p.share*1.5+.02))
  const isThree=rng()<threeChance
  let rimChance=.53+(p.big?.08:0)+(q.big?.04:0)+(cfg.attack===2?.05:0)+(di.rim||0)- (dcfg.defense===2?.06:0)-(dcfg.defense===6?.06:0)+(dcfg.defense===5?.03:0)
  const isRim=!isThree&&rng()<clamp(rimChance,.28,.8)
  const zone=isThree?'three':isRim?'rim':'mid'
  // 投篮命中率：赛季命中率为底，阵容空间、战术、对位、疲劳和防守修正。
  let base=isThree?p.three:isRim?p.two+.055:p.two-.035
  let mod=(q.attMod||0)+(oi[zone]||0)+(di[zone]||0)+(c*.011)+(dq.defMod||0)*(st.court27?-.35:.35)
  if(isThree)mod+= (q.space-2)*.012
  if(isRim)mod+= (q.play? .012:0)+(q.rim?-.006:0)
  if(isThree)mod-= (dq.blk-3)*.002
  if(isRim)mod-= (dq.blk-3)*.008
  if(st.court27){
   // 使用场上五人的持球需求和空间，额外收益限于相应的终结区域。
   if(isRim)mod+=clamp((q.space-2)*.007,-.014,.018)
   if(!p.star&&q.play&&p.shots<15)mod+=.008
   if(q.heavy>=3&&p.star)mod-=.006*(q.heavy-2)
   // 战术已改变三分出手比例，命中率只保留部分战术修正。
   if(isThree){
    mod-=.70*((oi.three||0)+(di.three||0))
    if(p.share<.08)mod-=.025
   }
   if(fatigue>24)mod-=Math.min(.024,(fatigue-24)*.0015)
  }
  mod-=ftg*.035
  if(cfg.focus===slot+1)mod-=.008
  if(dcfg.mark===slot+1)mod-=.025
  if(dcfg.defense===5&&mismatch>1)mod+=.018
  if(dcfg.defense===4&&q.space>=3)mod+=.012
  if(dcfg.defense===6&&isRim)mod-=.012
  if(dcfg.defense===2&&isThree)mod+=.01
  if(dq.weak===dslot)mod+=.008
  // 王朝：空间已影响出手分布，阵容和战术的命中率叠加取递减收益。
  if(st.dyn29){
   mod-=.55*q.attMod
   if(isThree)mod-=(q.space-2)*.010
   mod=.055*Math.tanh(mod/.055)
  }
  const make=isThree?clamp(base+mod,.13,.62):isRim?clamp(base+mod,.25,.78):clamp(base+mod,.24,.68)
  const isFast=cfg.attack===5
  // 投篮犯规：先判犯规。被犯规且未命中的出手不计 FGA；被犯规且命中则记 FGA/FG 并加罚 1 球。
  // 犯规数如实累计，不在这里修改；本版没有实现六犯离场（规则简化，见修复说明）。
  const foulChance=clamp((st.court27?(isThree?.015:isRim?.075:.04)+clamp(p.draw||0,0,.9)*(isThree?.09:.30):.045+(p.draw||0)*.10)+(dcfg.defense===3?.012:0)+(dcfg.defense===6?.008:0)+(isRim?.018:0)+(oi.ft||0)*.30+(di.ft||0)*.30+(di.foul||0),.03,st.court27?.36:.22)
  const ftProb=clamp(p.ft+(isThree?-.01:0)+(fatigue>55?-.02:0)+(oi.ft||0)+(di.ft||0),.4,.95)
  if(rng()<foulChance){
   ds.pf++
   if(rng()<make){
    // 加罚：运动战出手命中，记 FGA/FG/区域命中与 2 或 3 分，随后只执行 1 次罚球。
    s.fga++;if(isThree){s.ta++;s.threeA++;}else if(isRim)s.rimA++;else s.midA++
    const pts=isThree?3:2
    s.fg++;s.pts+=pts;st.pts[side]+=pts
    if(isThree){s.th++;s.threeM++;}else if(isRim){s.rimM++;}else{s.midM++}
    s.and1++;s.fta++
    let bonus=0
    if(rng()<ftProb){bonus=1;s.ft++}
    s.pts+=bonus;st.pts[side]+=bonus
    if(isFast)s.fast+=pts
    addPM(ou,pts+bonus);addPM(du,-(pts+bonus))
    let assist=null
    const assistChance=clamp(.56+(q.ast-17)*.012+(oi.ast||0),.35,.8)
    if(rng()<assistChance){
     const aw=ou.cards.map((x,i)=>i===slot?0:Math.max(.1,pmeta(x).ast))
     const ai=choose(aw,rng);if(ai!==slot){const as=stat(st.stats[side],ou.cards[ai]);as.ast++;assist=ou.cards[ai].p.name}
    }
    return {kind:'and1',points:pts+bonus,zone,slot,card,assist,inf}
   }
   // 被犯规且未命中：不计 FGA/区域出手，按两分犯规 2 罚、三分犯规 3 罚。
   const n=isThree?3:2
   s.fta+=n
   if(isThree)s.ft3+=n;else s.ft2+=n
   let made=0
   for(let i=0;i<n;i++){if(rng()<ftProb){made++;s.ft++}}
   s.pts+=made;st.pts[side]+=made
   addPM(ou,made);addPM(du,-made)
   return {kind:'ft',points:made,zone,slot,card,inf}
  }
  s.fga++;if(isThree){s.ta++;s.threeA++;}else if(isRim)s.rimA++;else s.midA++
  const hit=rng()<make
  if(hit){
   const pts=isThree?3:2
   s.fg++;s.pts+=pts;st.pts[side]+=pts
   if(isThree){s.th++;s.threeM++;}else if(isRim){s.rimM++;}else{s.midM++;}
   if(isFast)s.fast+=pts
   addPM(ou,pts);addPM(du,-pts)
   // 助攻：由场上另一个实际传球点获得，按助攻数加权。
   let assist=null
   const assistChance=clamp(.56+(q.ast-17)*.012+(oi.ast||0),.35,.8)
   if(rng()<assistChance){
    const aw=ou.cards.map((x,i)=>i===slot?0:Math.max(.1,pmeta(x).ast))
    const ai=choose(aw,rng);if(ai!==slot){const as=stat(st.stats[side],ou.cards[ai]);as.ast++;assist=ou.cards[ai].p.name}
   }
   return {kind:'make',points:pts,zone,slot,card,assist,inf}
  }
  // 盖帽与篮板；盖帽只记在防守球员身上。
  let blockedBy=null
  if(rng()<clamp(.055+(dp.blk*.028)+(dcfg.defense===6?.025:0)+(isRim?.02:0),.02,.26)){
   ds.blk++;blockedBy=dcard.p.name
  }
  const orbChance=clamp(.225+(q.orb-du.q.orb)*.007+(q.space>=4?-.018:0)+(oi.orb||0)+(di.orb||0)+(isThree?-.028:isRim?.018:0),.10,.42)
  if(rng()<orbChance){
   const ow=ou.cards.map(x=>Math.max(.1,pmeta(x).orb)),oi2=choose(ow,rng),oc=ou.cards[oi2],os=stat(st.stats[side],oc)
   os.orb++;os.reb++;st.orb[side]++
   // 二次进攻：只有一次补篮，避免无限循环。无论补篮命中与否都记 FGA 和篮下出手。
   const putTry=rng()<clamp(.48+pmeta(oc).two*.25,.3,.72)
   if(putTry){
    os.fga++;os.rimA++;os.secondA++
    const putHit=rng()<clamp(pmeta(oc).two+.06,.3,.78)
    if(putHit){
     const pp=2;os.fg++;os.rimM++;os.secondM++;os.pts+=pp;os.second+=pp;st.pts[side]+=pp
     addPM(ou,pp);addPM(du,-pp)
     return {kind:'putback',points:2,zone:'rim',slot,card:st.court27?oc:card,assist:null,inf,blockedBy}
    }
    return {kind:'putback-miss',points:0,zone:'rim',slot,card,assist:null,inf,blockedBy}
   }
   return {kind:'orb',points:0,zone,slot,card,inf,blockedBy}
  }
  const dr=stat(st.stats[1-side],dcard);dr.reb++;dr.drb++
  return {kind:'miss',points:0,zone,slot,card,inf,blockedBy}
 }
 function start(a,b,seed,ctx={}){
  const A=clone(a),B=clone(b),rng=Draft.random((seed>>>0)||1)
  const tpA=teamProfile({...A,team:A.team.slice(0,5)}),tpB=teamProfile({...B,team:B.team.slice(0,5)})
  // 节奏：主客队使用同一套规则，把双方战术实际生效的 pace 修正相加；夹击防守的降速也对双方对称。
  const qA=quality(A.team.slice(0,5),[0,1,2,3,4],A,false),qB=quality(B.team.slice(0,5),[0,1,2,3,4],B,false)
  const paceA=info(A.attack,B.defense,qA,qB).off.pace||0,paceB=info(B.attack,A.defense,qB,qA).off.pace||0
  const pace=clamp(Math.round(94+(tpA.pts+tpB.pts-200)*.03+(paceA+paceB)*40-(A.defense===3?1:0)-(B.defense===3?1:0)+(rng()-.5)*4),88,100)
  const statsA=new Map(),statsB=new Map(),minA=minMap(A),minB=minMap(B),fatA=fatigueMap(A),fatB=fatigueMap(B)
  // otGuard 只用于测试诊断保护；正式比赛恢复使用 MAX_OT，ctx 伪造该值不会改变默认上限。
  const otGuard=Number.isInteger(ctx.otGuard)&&ctx.otGuard>0?ctx.otGuard:MAX_OT
  const st={dyn29:ctx.dyn29===true,court27:ctx.court27===true,A,B,rng,seed:(seed>>>0)||1,pts:[0,0],stats:[statsA,statsB],minutes:[minA,minB],fatigue:[fatA,fatB],orb:[0,0],to:[0,0],fta:[0,0],three:[0,0],ta:[0,0],q:[[],[]],decisions:[],stage:'start',pace,used:new Set(),ot:0,error:null}
  const user=ctx.userSide==null?null:Number(ctx.userSide),ai=user==null?1:1-user
  const sc=scout(ctx.history||[],user===1?B:A,user===1?A:B,seed)
  if(!ctx.noScout){
   if(ai===1){B.defense=sc.defense;B.attack=sc.attack;B.mark=sc.mark;B.scout=sc}
   else if(ai===0){A.defense=sc.defense;A.attack=sc.attack;A.mark=sc.mark;A.scout=sc}
  }
  st.scout=sc;st.aiSide=ai;st.userSide=user
  const rotations=[rotation(A,st.court27),rotation(B,st.court27)]
  function unit(side,block){
   const cfg=side?B:A,rot=rotations[side][block]
   return {ids:rot.ids,cards:rot.cards,q:rot.q,cfg,stats:st.stats[side],side}
  }
  function addMinutes(side,block,amount=4,tag=''){
   const id=side+'-'+block+(tag?'-'+tag:'');if(st.used.has(id))return;st.used.add(id)
   const rot=rotations[side][block]
   const extra=(side?B:A).attack===5?amount*.25:0 // 转换快攻的体力代价
   for(const c of rot.cards){const k=key(c);st.minutes[side].set(k,(st.minutes[side].get(k)||0)+amount);st.fatigue[side].set(k,Math.min(100,(st.fatigue[side].get(k)||0)+amount*.8+extra))}
  }
  const track=[]
  function trip(ou,du,side,period){
   const event=possession(ou,du,side,st,rng)
   if(!st.dyn29&&st.court27&&ctx.userSide!=null&&event.points>0)
    track.push([period,side,event.points,event.card.p.name,event.kind,event.zone,...st.pts])
  }
  function playQuarter(qnum,portion){
   const blocks=portion==='q4a'?[9,10]:portion==='q4b'?[11]:[qnum*3,qnum*3+1,qnum*3+2]
   const count=Math.round(pace/4),last=Math.round(count/3)
   const n=st.court27?(portion==='q4a'?count-last:portion==='q4b'?last:count):portion==='q4a'||portion==='q4b'?Math.round(pace/8):count
   const startA=portion==='q4b'&&st.q4Start?st.q4Start[0]:st.pts[0]
   const startB=portion==='q4b'&&st.q4Start?st.q4Start[1]:st.pts[1]
   for(let k=0;k<n;k++){
    const block=blocks[Math.min(blocks.length-1,Math.floor(k*blocks.length/n))]
    addMinutes(0,block);addMinutes(1,block)
    const ua=unit(0,block),ub=unit(1,block)
    trip(ua,ub,0,qnum)
    trip(ub,ua,1,qnum)
   }
   const a=st.pts[0]-startA,b2=st.pts[1]-startB
   if(portion==='q4a'){st.q4a=[a,b2]}else if(portion==='q4b'){st.q[0].push(a);st.q[1].push(b2)}else{st.q[0].push(a);st.q[1].push(b2)}
   return [a,b2]
  }
  function snapshot(){
   // box 与 minutes 为累计快照，用于核对暂停调整不会改写已经发生的回合与统计。
   const box=[0,1].map(side=>[...st.stats[side].entries()].map(([k,s])=>{const {card,...num}=s;return {key:k,name:card?.p?.name||'',...num}}))
   const mins=[0,1].map(side=>[...st.minutes[side].entries()].map(([k,min])=>({key:k,min})))
   return {stage:st.stage,score:st.pts.slice(),q:st.q.map(x=>x.slice()),pace:st.pace,ot:Math.max(0,st.q[0].length-4),
    leaders:[0,1].map(side=>st.stats[side].size?[...st.stats[side].values()].sort((x,y)=>y.pts-x.pts).slice(0,3).map(x=>({name:x.card.p.name,pts:x.pts,reb:x.reb,ast:x.ast})):[]),box,minutes:mins}
  }
  function runTo(target){
   const order={start:0,half:1,q3:2,clutch:3,end:4}
   let t=order[target];if(t==null)throw Error('比赛阶段无效')
   if(st.stage==='aborted')throw st.error||Error('比赛已异常中止，未产生正式赛果')
   if(st.stage==='end')return snapshot()
   if(t>=1&&st.stage==='start'){playQuarter(0,'q1');playQuarter(1,'q2');st.stage='half';st.q[0].length=2;st.q[1].length=2}
   if(t>=2&&order[st.stage]<2){playQuarter(2,'q3');st.stage='q3'}
   if(t>=3&&order[st.stage]<3){st.q4Start=st.pts.slice();playQuarter(3,'q4a');st.stage='clutch'}
   if(t>=4&&order[st.stage]<4){playQuarter(3,'q4b');
    while(st.pts[0]===st.pts[1]){
     if(st.ot>=otGuard){
      const err=Error('加时决胜超过诊断上限 '+otGuard+' 次，比赛未完成（seed '+st.seed+'，比分 '+st.pts[0]+'-'+st.pts[1]+'）')
      err.code='OT_LIMIT';err.seed=st.seed;err.score=st.pts.slice();err.overtime=st.ot
      st.error=err;st.stage='aborted'
      throw err
     }
     const a=st.pts[0],b2=st.pts[1]
     // 加时 5 分钟：给实际在场的 5 人各加 5 分钟；轮换与常规时间一样使用当前 block 11 阵容。
     addMinutes(0,11,5,'ot'+st.ot);addMinutes(1,11,5,'ot'+st.ot)
     for(let k=0;k<8;k++){const ua=unit(0,11),ub=unit(1,11);trip(ua,ub,0,4+st.ot);trip(ub,ua,1,4+st.ot)}
     st.q[0].push(st.pts[0]-a);st.q[1].push(st.pts[1]-b2);st.ot++
    }
    st.stage='end'}
   return snapshot()
  }
  function decide(d={}){
   if(!['half','q3','clutch'].includes(st.stage))throw Error('当前没有暂停调整')
   const side=st.userSide==null?0:st.userSide,cfg=side?B:A
   if(d.attack!=null)cfg.attack=clamp(Number(d.attack)||0,0,7)
   if(d.defense!=null)cfg.defense=clamp(Number(d.defense)||0,0,6)
   if(d.focus!=null)cfg.focus=clamp(Number(d.focus)||0,0,5)
   if(d.mark!=null)cfg.mark=clamp(Number(d.mark)||0,0,5)
   if(Array.isArray(d.team)&&d.team.length===10)cfg.team=d.team.map(resolveCard)
   if(Array.isArray(d.mins)&&d.mins.length===5)cfg.mins=d.mins.map(n=>clamp(Number(n)||32,24,40))
   const rec={after:st.stage,...d};if(Array.isArray(d.team))rec.team=d.team.map(x=>typeof x==='string'?x:key(x))
   st.decisions.push(rec);rotations[side]=rotation(cfg,st.court27)
   return snapshot()
  }
  function outSide(side){
   const cfg=side?B:A,team=cfg.team,q=quality(team.slice(0,5),[0,1,2,3,4],cfg,false)
   const totals={pts:st.pts[side],q:st.q[side].slice(),three:0,ta:0,to:0,orb:0,fta:0,fg:0,fga:0,ft:0,reb:0,ast:0,stl:0,blk:0,pf:0,min:0,bench:0,benchMin:0,drb:0,and1:0,ft2:0,ft3:0,second:0,secondA:0,secondM:0,fast:0}
   const points=[],minutes=[],rows=[]
   for(const c of team){const s=st.stats[side].get(key(c))||newLine(c),mn=st.minutes[side].get(key(c))||0;points.push(s.pts);minutes.push(mn);rows.push(s);for(const k of ['ta','to','orb','fta','fg','fga','ft','reb','ast','stl','blk','pf','drb','and1','ft2','ft3','second','secondA','secondM','fast'])totals[k]+=Number(s[k])||0;totals.three+=Number(s.th)||0;totals.min+=mn}
   for(let i=5;i<10;i++){totals.bench+=points[i]||0;totals.benchMin+=minutes[i]||0}
   const zones={rim:{a:rows.reduce((n,s)=>n+s.rimA,0),m:rows.reduce((n,s)=>n+s.rimM,0)},mid:{a:rows.reduce((n,s)=>n+s.midA,0),m:rows.reduce((n,s)=>n+s.midM,0)},three:{a:rows.reduce((n,s)=>n+s.threeA,0),m:rows.reduce((n,s)=>n+s.threeM,0)}}
   const log={zones,starts:quality(team.slice(0,5),[0,1,2,3,4],cfg,false),team:{...totals},poss:rows.reduce((n,s)=>n+s.poss,0),lineup:team.map(c=>c.p.name),attack:cfg.attack,defense:cfg.defense,counter:counter(cfg.attack,cfg.defense),scout:st.scout,side:side?1:0}
   const o={...totals,points,minutes,stats:rows,lineup:team,engine:VERSION,poss:log.poss,zones,attack:cfg.attack,defense:cfg.defense,tactics:{attack:cfg.attack,defense:cfg.defense,name:OFF[cfg.attack].name,defName:DEF[cfg.defense].name,ok:info(cfg.attack,cfg.defense,q,quality((side?A:B).team.slice(0,5),[0,1,2,3,4],side?A:B)).ok},log}
   o.three=rows.reduce((n,s)=>n+s.th,0);o.ta=rows.reduce((n,s)=>n+s.ta,0);o.to=rows.reduce((n,s)=>n+s.to,0);o.orb=rows.reduce((n,s)=>n+s.orb,0);o.fta=rows.reduce((n,s)=>n+s.fta,0)
   o.secondPts=o.second;o.fastPts=o.fast;o.ot=Math.max(0,st.q[0].length-4)
   return o
  }
  function result(){
   if(st.stage!=='end')runTo('end')
   const a=outSide(0),b2=outSide(1)
   if(track.length)a.log.track27=track
   a.log.opp={team:b2.log.team,zones:b2.zones,starts:b2.log.starts,bench:b2.bench,poss:b2.poss,attack:b2.attack,defense:b2.defense}
   b2.log.opp={team:a.log.team,zones:a.zones,starts:a.log.starts,bench:a.bench,poss:a.poss,attack:a.attack,defense:a.defense}
   a.log.analysis=analyse(a,b2);b2.log.analysis=analyse(b2,a)
   a.log.decisions=st.decisions.map(x=>({...x}));b2.log.decisions=a.log.decisions
   for(const o of [a,b2]){o.sim={engine:VERSION,decisions:st.decisions.map(x=>({...x})),scout:st.scout,pace:st.pace,starts:o.log.starts};o.analysis=o.log.analysis}
   return [a,b2]
  }
  return {runTo,decide,result,snapshot,get decisions(){return st.decisions.slice()},get stage(){return st.stage},get cfg(){return A},get opponent(){return B}}
 }
 // 从实际比赛日志生成复盘，不读取任何随机文案。
 function analyse(t,o){
  const z=t.zones,oz=o.zones,tm=t.log.team,om=o.log.team
  const pct=x=>x.a?x.m/x.a:0
  const reasons=[]
  const fg=o=>o.fga?o.fg/o.fga:0
  const diff=(name,av,bv,unit='')=>{if(Math.abs(av-bv)>=1)reasons.push({name,value:av-bv,text:name+(av>bv?'多':'少')+Math.abs(av-bv).toFixed(1)+unit})}
  diff('三分命中',tm.three,om.three,' 个')
  diff('篮板',tm.reb,om.reb,' 个')
  diff('失误',tm.to,om.to,' 次')
  diff('替补得分',t.bench,o.bench,' 分')
  diff('罚球命中',tm.ft,om.ft,' 个')
  if(pct(z.rim)>pct(oz.rim))reasons.push({name:'篮下效率',text:'篮下命中率 '+(pct(z.rim)*100).toFixed(1)+'% 对 '+(pct(oz.rim)*100).toFixed(1)+'%'})
  const qm=t.q.map((n,i)=>n-(o.q[i]||0)),best=qm.length?qm.indexOf(t.pts>=o.pts?Math.max(...qm):Math.min(...qm)):-1
  const top=[...t.stats].sort((x,y)=>y.pts-x.pts).slice(0,3).map(s=>({name:s.card.p.name,pts:s.pts,reb:s.reb,ast:s.ast,usage:s.poss}))
  return {reasons:reasons.slice(0,4),top,quarterMargin:qm,bestQuarter:best,
   fgPct:fg(tm),threePct:pct(z.three),rimPct:pct(z.rim),midPct:pct(z.mid),threeRate:tm.fga?z.three.a/tm.fga:0,
   toRate:t.poss?tm.to/t.poss:0,bench:t.bench,benchMin:t.benchMin,spacing:t.log.starts.space,heavy:t.log.starts.heavy,
   playmakers:t.log.starts.play,bigs:t.log.starts.bigs,conflict:t.log.starts.conflict,noCreator:t.log.starts.noCreator,
   doubleBig:t.log.starts.doubleBig,mismatch:t.log.starts.mismatch,
   ppp:t.poss?t.pts/t.poss:0,oppPpp:o.poss?o.pts/o.poss:0,
   attackName:OFF[t.attack].name,defenseName:DEF[t.defense].name,oppAttackName:OFF[o.attack].name,oppDefenseName:DEF[o.defense].name,
   counter:counter(t.attack,t.defense).value,counterLabel:counter(t.attack,t.defense).label}
 }
 function scout(history,user,opp,seed){
  const list=(history||[]).filter(g=>g&&g.score&&g.score[0]).slice(-3),stats=[],rows=[]
  for(const g of list){const t=g.score[0],arr=t.stats||[];if(!arr.length)continue;const fga=arr.reduce((n,s)=>n+(s.fga||0),0),ta=t.ta||arr.reduce((n,s)=>n+(s.ta||0),0),to=t.to||arr.reduce((n,s)=>n+(s.to||0),0);if(!fga)continue;stats.push({fga,ta,to});rows.push(t)}
  let threeRate=0,toRate=0,topUsage=0,topSlot=0
  if(stats.length){
   const fga=stats.reduce((n,x)=>n+x.fga,0),ta=stats.reduce((n,x)=>n+x.ta,0),to=stats.reduce((n,x)=>n+x.to,0)
   threeRate=ta/fga;toRate=to/fga
   const totals=Array.from({length:10},()=>0)
   for(const t of rows)for(let i=0;i<10;i++)totals[i]+=t.stats?.[i]?.fga||0
   topUsage=Math.max(...totals)/Math.max(1,totals.reduce((a,b)=>a+b,0));topSlot=totals.indexOf(Math.max(...totals))%5
  }
  let defense=0,mark=0,reason=[]
  if(topUsage>=.28){defense=3;mark=topSlot+1;reason.push('对手近三场把 '+((topUsage*100).toFixed(0))+'% 的出手集中在同一位置，采用夹击并重点盯防。')}
  if(threeRate>=.37){defense=5;reason.push('对手三分出手占比 '+((threeRate*100).toFixed(0))+'%，改封锁外线。')}
  if(threeRate<.30&&topUsage<.28){defense=2;reason.push('对手外线产量有限，沉退保护篮筐。')}
  if(toRate>=.14&&!reason.length){defense=3;reason.push('对手失误率偏高，夹击持球人。')}
  if(!reason.length){defense=1;reason.push('没有明显单一弱点，采用无限换防试探。')}
  let attack=0
  const up=opp&&opp.team?teamProfile(opp):null
  if(up){if(up.space>=3)attack=1;else if(up.bigs<=1)attack=2;else attack=0}
  if(user&&user.team){const u=teamProfile(user);if(u.bigs>=2)attack=1;else if(u.space<2)attack=3;else if(u.play>=1)attack=2}
  // 防守方案必须符合本方人员；不符合时退回均衡，而不是让按钮变成无效果。
  if(defense===2&&(!up||up.bigs<1))defense=1
  if(defense===3&&(!up||up.stl<3))defense=2
  if(defense===5&&(!up||up.wings<3))defense=1
  if(defense===6&&(!up||up.blk<3))defense=2
  return {defense,attack,mark,reason,threeRate,topUsage,toRate,topSlot}
 }
 function play(a,b,seed,ctx={}){
  const g=start(a,b,seed,ctx),ds=(ctx.sim?.decisions||[]).slice().sort((x,y)=>({half:1,q3:2,clutch:3}[x.after]||9)-({half:1,q3:2,clutch:3}[y.after]||9))
  let i=0
  for(const stage of ['half','q3','clutch','end']){g.runTo(stage);while(i<ds.length&&ds[i].after===stage){g.decide(ds[i]);i++}}
  g.runTo('end');return g.result()
 }
 function plan(a,b,modern=false){
  const q=rotation(a,modern)[0].q
  const one=k=>{const i=info(a.attack,a.defense,q,q),x=OFF[k],ok=x.need(q),c=counter(k,b.defense);return `<button class="tacticCard ${a.attack===k?'selected':''} ${ok?'':'bad'}" onclick="SeasonUI.update('attack',${k})" aria-pressed="${a.attack===k}"><strong>${x.name}</strong><small>${ok?'可用':'条件不足'}</small><em>${x.benefit}</em><span>代价：${x.cost}</span><i>${c.label}</i></button>`}
  const two=k=>{const x=DEF[k],ok=x.need(q);return `<button class="tacticCard ${a.defense===k?'selected':''} ${ok?'':'bad'}" onclick="SeasonUI.update('defense',${k})" aria-pressed="${a.defense===k}"><strong>${x.name}</strong><small>${ok?'可用':'条件不足'}</small><em>${x.benefit}</em><span>代价：${x.cost}</span><i>${['受制','均势','占优'][1-Math.sign(counter(b.attack,k).value)]}</i></button>`}
  return `<section class="panel simTactics"><div class="split"><h3>战术板 · 对手预案</h3><small>预计对手 · ${OFF[b.attack].name} / ${DEF[b.defense].name}</small></div>
   <div class="tacticGroup"><strong>进攻</strong><div class="tacticGrid">${OFF.map((x,k)=>one(k)).join('')}</div></div>
   <div class="tacticGroup"><strong>防守</strong><div class="tacticGrid">${DEF.map((x,k)=>two(k)).join('')}</div></div>
   <div class="tacticNote"><b>${info(a.attack,a.defense,q,q).name} · ${info(a.attack,a.defense,q,q).defName}</b><span>对方${DEF[b.defense].short} · ${counter(a.attack,b.defense).label}　${info(a.attack,a.defense,q,q).ok?'条件满足':'条件不足，执行会打折'}</span></div>
   <p class="hint">主攻和盯防仍按位置执行；换人后同位置球员接替。条件按当前首发计算，系统会在每次轮换重新计算。</p></section>`
 }
 function report(g){
  const a=g.score?.[0],b=g.score?.[1];if(!a?.log||!b?.log)return ''
  const l=(x,y)=>x&&y?x:y
  const pct=(m,a)=>a?(m/a*100).toFixed(1)+'%':'—'
  const row=(title,x,y)=>`<div class="split stat"><small>${title}</small><b>${x}</b><b>${y}</b></div>`
  const zone=(name,x,y)=>row(name,pct(x.m,x.a)+'（'+x.m+'/'+x.a+'）',pct(y.m,y.a)+'（'+y.m+'/'+y.a+'）')
  const reasons=(log)=>log.analysis?.reasons?.length?log.analysis.reasons.map(r=>r.text).join('；'):'本场没有单一数据项形成明显差距。'
  const scout=st=>st.scout?.reason?.length?st.scout.reason.join(' '):'未形成针对性调整。'
  return `<section class="panel simReport"><div class="split"><h3>回合复盘 · v0.25.1</h3><small>全部来自本场模拟日志</small></div>
   <div class="simScore"><div><small>${l(g.a,'本队')&&'我方'}</small><b>${a.pts}</b></div><div><small>比分</small><strong>${a.q.map((n,i)=>n+'–'+b.q[i]).join('　')}</strong></div><div><small>对手</small><b>${b.pts}</b></div></div>
   <div class="statCompare">${row('战术',a.log.analysis.attackName+' / '+a.log.analysis.defenseName,b.log.analysis.attackName+' / '+b.log.analysis.defenseName)}${row('每回合得分',a.log.analysis.ppp.toFixed(3),b.log.analysis.ppp.toFixed(3))}${row('失误率',pct(a.log.team.to,a.poss),pct(b.log.team.to,b.poss))}${row('三分出手占比',pct(a.zones.three.a,a.fga),pct(b.zones.three.a,b.fga))}${row('替补得分',a.bench+' 分 / '+a.benchMin+' 分钟',b.bench+' 分 / '+b.benchMin+' 分钟')}</div>
   <div class="zoneHead"><strong>投篮区域</strong><small>篮下 / 中距离 / 三分（命中/出手）</small></div>
   <div class="zoneRows">${zone('篮下',a.zones.rim,b.zones.rim)}${zone('中距离',a.zones.mid,b.zones.mid)}${zone('三分',a.zones.three,b.zones.three)}</div>
   <div class="reasonBox"><b>胜负原因</b><p>我方：${reasons(a.log)}</p><p>对手：${reasons(b.log)}</p></div>
   <div class="keyPlayers"><b>关键球员</b><div class="keyGrid"><div>${a.log.analysis.top.map(x=>`<span>${x.name} <strong>${x.pts}</strong> 分 · ${x.reb} 板 · ${x.ast} 助</span>`).join('')}</div><div>${b.log.analysis.top.map(x=>`<span>${x.name} <strong>${x.pts}</strong> 分 · ${x.reb} 板 · ${x.ast} 助</span>`).join('')}</div></div></div>
   <div class="tacticExec"><b>战术执行</b><p>我方 ${a.log.analysis.attackName} / ${a.log.analysis.defenseName}；克制关系 ${a.log.analysis.counter>0?'克制':a.log.analysis.counter<0?'被克制':'均势'}。对手 ${b.log.analysis.attackName} / ${b.log.analysis.defenseName}；克制关系 ${b.log.analysis.counter>0?'克制':b.log.analysis.counter<0?'被克制':'均势'}。</p><small>执行效果直接反映在每回合得分、失误率与投篮区域；条件不足的战术会按代价结算。</small></div>
   <div class="usageBox"><b>球权与空间</b><p>我方首发 ${a.log.starts.heavy} 名高使用率球员、${a.log.starts.space} 名射手、${a.log.starts.play} 名组织者${a.log.starts.noCreator?'，缺少稳定组织点':''}${a.log.starts.doubleBig?'，使用双塔':''}${a.log.starts.conflict?`，球权冲突 ${a.log.starts.conflict.toFixed(3)}`:''}。对手针对：${scout(a.log)}</p><p>对方首发 ${b.log.starts.heavy} 名高使用率球员、${b.log.starts.space} 名射手、${b.log.starts.play} 名组织者${b.log.starts.noCreator?'，缺少稳定组织点':''}。</p></div>
   <small>区域划分、对位和战术效果均为本游戏模拟估算；球员赛季命中率来自已收录的历史赛季数据，缺少逐回合官方追踪数据的位置以模拟补足。</small></section>`
 }
  return {VERSION,ENGINE,MAX_OT,OFF,DEF,info,counter,quality,teamProfile,rotation,scout,start,play,plan,report,analyse,resolveCard,key,_possession:possession}
})();
