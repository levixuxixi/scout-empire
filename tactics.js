'use strict'
// Version 12. All effects are simulation assumptions, derived from this
// five-man unit's season rates. Never key a bonus to a player ID or name.
const Tactics=(()=>{
 const clamp=(x,low,high)=>Math.max(low,Math.min(high,x))
 const starter=c=>c.team.slice(0,5).map((p,i)=>c.mins[i]===0?c.team[i+5]:p)
 function shape(p){
  const shooter=p.m.findIndex(x=>x.shots*x.share>=5&&x.three>=.355)
  const hub=p.m.findIndex((x,i)=>i>=3&&x.ast>=4.5&&x.shots<=17&&i!==shooter)
  const wing=p.m.slice(1,4).reduce((a,x)=>a+x.stl+.37*x.blk,0)
  const rim=p.m.slice(3).reduce((a,x)=>a+x.blk,0)
  const roll=p.m.slice(3).some(x=>x.two>.53&&x.shots*(1-x.share)>=4)
  return {shooter,hub,relay:shooter>=0&&hub>=0,wing,rim,screen:p.handler>=6&&roll}
 }
 function prepare(units,cfg){
  for(const side of units)for(const p of side)p.shape=shape(p)
  units.forEach((side,j)=>side.forEach((o,b)=>{
   const d=units[1-j][b],a=cfg[j],opp=cfg[1-j],attack=a.attack,defense=opp.defense
   const handoff=o.shape.relay,spread=o.space>=3
   const wings=clamp((d.shape.wing-3.55)*.012,-.024,.025)
   const protect=clamp((d.shape.rim-2.1)*.011,-.019,.026)
   const shooting=attack===1,paint=attack===2,screen=attack===3,trap=defense===3
   const screenFit=screen?(o.shape.screen?.022:-.021):0
   const press=trap?(handoff||o.fit.link?.024:o.fit.noCreator?.089:.06):0
   o.effects=o.m.map((x,i)=>{
    const y=d.m[i],primary=a.focus===i+1,marked=opp.mark===i+1
    const mismatch=Math.abs(Draft.positions.indexOf(opp.team[d.ids[i]].p.pos)-i)
    const pressure=clamp((y.stl-1)*.015+(i>=3?y.blk*.004:0)-mismatch*.016,-.025,.028)
    const extra=marked?-.061:opp.mark?.014:0
    const overload=primary?(x.shots<11?-.041:marked?-.021:x.shots>=22?-.009:.002):0
    const support=handoff?(trap?.027:.013):0
    const common=extra+overload-pressure+support+screenFit
    const long=common*.81-wings+(shooting?(spread?.016:-.023):0)
    const inside=common-protect+(paint?(o.space<2?-.028:.013):0)
    const risk=press+(marked?.03:opp.mark?-.005:0)+(primary&&x.shots<11?.023:0)
      +pressure*.48+(screen?(o.shape.screen?.003:.029):0)
    o.weights[i]*=(primary?1.8:1)*(marked?.85:1)
    return {long,inside,risk}
   })
   o.total=o.weights.reduce((a,b)=>a+b,0)
  }))
 }
 function stats(a,b){
  return {attack:a.attack,defense:a.defense,focus:a.focus||0,mark:a.mark||0,opposingMark:b.mark||0,
   slots:Array.from({length:5},()=>({plays:0,points:0,lost:0})),relay:0,relayPoints:0,screen:0}
 }
 // The opponent can only read the previous game in this playoff series.
 function adjust(base,last){
  if(!last)return base
  const t=last.score[0]
  const scores=Draft.cn.map((_,i)=>t.points[i]+t.points[i+5])
  const top=Math.max(...scores),slot=scores.indexOf(top)
  const mark=top>=23?slot+1:0
  let defense=base.defense,signal=''
  if(t.three>=11||t.ta>=32){defense=1;signal='上场你投了 '+t.ta+' 记三分，本场对手外扩。'}
  else if(t.to>=15){defense=3;signal='上场你有 '+t.to+' 次失误，对手准备夹击持球人。'}
  else {defense=2;signal='上场你三分出手较少，对手准备收缩禁区。'}
  const p=Season.profile(starter(base))
  const attack=last.defense===2&&p.space>=2?1:last.defense===1?2:last.defense===3&&shape(p).screen?3:base.attack
  if(mark)signal+='你的'+Draft.cn[slot]+'合得 '+top+' 分，本场会被重点盯防。'
  return {...base,attack,defense,mark,signal}
 }
 // Re-seed each possession. A foul on one side cannot shift all subsequent rolls.
 function stream(seed,trip){
  let x=seed^Math.imul(trip+1,0x9e3779b9)
  x=Math.imul(x^(x>>>16),0x7feb352d)
  x=Math.imul(x^(x>>>15),0x846ca68b)
  return Draft.random(x^(x>>>16))
 }
 return {shape,starter,prepare,stats,adjust,stream}
})()
