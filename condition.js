'use strict'
// All changes are simulated season state. Never write them to the historical cards.
const FormBook=(()=>{
 const skills=['投射','组织','防守'],cost=[180000,180000,180000,250000,100000]
 const names=[...skills.map(s=>s+'特训'),'伤病康复','体能恢复']
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
 const level=x=>x.skills.reduce((a,b)=>a+b,0)
 function risk(f,n){
  if(!n||f.out)return 0
  const fatigue=clamp(f.fatigue+Math.round((n-28)*1.18),0,100)
  return n/32*(.011+.045*(fatigue/100)**2+.012*(n>=40)+(f.ease&&n>28?.042:0))
 }
 function create(seed){
  const records=new Map()
  function get(c){
   if(!records.has(c.p.i))records.set(c.p.i,{fatigue:0,out:0,hot:0,xp:0,skills:[0,0,0],trained:false,played:0})
   return records.get(c.p.i)
  }
  const snapshot=x=>({...x,skills:x.skills.slice()})
  function returnToPlay(x){
   if(x.injury)x.ease=x.readyReturn?0:1
   x.readyReturn=false;x.injury=''
  }
  function apply(c,kind){
   const x=get(c)
   if(kind<3){
    if(x.out||x.trained||level(x)>=3)throw Error('该球员本赛季不能继续特训')
    x.skills[kind]++;x.trained=true
   }else if(kind===3&&x.out&&!x.readyReturn){if(!--x.out)returnToPlay(x)}
   else if(kind===4&&x.fatigue>0&&!x.out)x.fatigue=Math.max(0,x.fatigue-35)
   else throw Error('球员当前无需此项服务')
  }
  function adjust(c,rest){
   if(!c.row)return c
   const x=snapshot(get(c)),m=Exhibition.metrics(c)
   const [shoot,pass,guard]=x.skills
   const tired=Math.max(0,x.fatigue-35)/65
   let delta=.019*shoot+(x.hot?.045:0)-(x.cold?.038:0)-(x.ease?.025:0)-.065*tired
   // 新援融入：交易后的前两场有轻微战术磨合惩罚，随后自然消失。
   if(x.learning)delta-=.012
   m.two=clamp(m.two+delta,.12,.88)
   m.three=clamp(m.three+delta,.08,.65)
   m.ft=clamp(m.ft+.012*shoot,.25,.98)
   m.ast+=pass*1.35
   m.tov=Math.max(.1,m.tov-.32*pass+.65*tired)
   m.stl+=guard*.5;m.blk+=guard*.45
   m.stop=.012*guard-.014*tired
   return {...c,m,form:{...x,rest:rest===c.p.i}}
  }
  function ready(cfg,rest){
   const team=cfg.team.map(c=>adjust(c,rest))
   const unavailable=c=>c.form?.out||c.form?.rest
   const mins=cfg.mins.map((n,i)=>{
    if(unavailable(team[i])&&unavailable(team[i+5]))throw Error('同一位置不能同时缺少两名球员')
    return unavailable(team[i])?0:unavailable(team[i+5])?48:n
   })
   return {...cfg,team,mins}
  }
  function after(team,t,matchSeed,side,modern=false,mentor=null){
   const rng=Draft.random((matchSeed^0xbcae743^Math.imul(side,673847))>>>0)
   let events=[],active=[],atRisk=[]
   const push=(kind,c,msg)=>events.push({kind,id:c.p.i,text:c.p.name+' · '+msg})
   for(let i=0;i<team.length;i++){
    const c=team[i];if(!c.row)continue
    const x=get(c),n=t.minutes[i]
    if(x.learning)x.learning--
    const caution=modern?risk(x,n):0,bonus=x.bonus
    if(bonus)delete x.bonus
    if(x.hot)x.hot--
    if(x.cold)x.cold--
    if(x.ease)x.ease--
    if(!n){
     if(bonus)push('chance',c,'未登场，未获得事件经验')
     x.fatigue=Math.max(0,x.fatigue-40)
     if(x.out){
      if(!--x.out){returnToPlay(x);push('return',c,x.ease?'结束伤停，下场进入复出适应期':'伤停结束，下场可用')}
     }else push('rest',c,'轮休一场，疲劳降至 '+x.fatigue)
     continue
    }
    x.played++
    const before=x.fatigue
    x.fatigue=clamp(before+Math.round((n-28)*1.18),0,100)
    const stats=t.stats[i]
    const training=modern&&mentor?.id===c.p.i&&n>=16
    if(modern&&!c.form?.cold&&stats.fga>=8&&stats.fg/stats.fga<=.25&&!x.hot&&!x.cold){
     x.cold=2;push('cold',c,'本场 '+stats.fga+' 投 '+stats.fg+' 中，接下来两场手感低迷')
    }
    if(level(x)<3){
     if(bonus){
      if(n>=bonus.min){x.xp+=bonus.xp;push('chance',c,'出场 '+n+' 分钟，事件经验 +'+bonus.xp)}
      else push('chance',c,'仅出场 '+n+' 分钟，未达到 '+bonus.min+' 分钟目标')
     }
     if(training){x.xp+=4;push('mentor',c,'重点培养 · '+skills[mentor.skill]+'，经验 +4')}
     x.xp+=Math.round(n/4)+Math.min(8,Math.floor((t.points[i]+stats.ast*2+stats.reb)/5))
     if(x.xp>=100){
      const values=[t.points[i]/16,stats.ast/5,(stats.stl+stats.blk+stats.reb*.2)/3]
      const k=training?mentor.skill:values.indexOf(Math.max(...values))
      x.skills[k]++;x.xp-=100
      push('growth',c,'实战突破，'+skills[k]+' +1')
     }
    }
    if(before<70&&x.fatigue>=70)push('tired',c,'疲劳达到 '+x.fatigue+'，建议减少上场时间')
    active.push(c)
    const hazard=modern?caution:n/32*(.011+.045*(x.fatigue/100)**2+.012*(n>=40))
    if(rng()<hazard)atRisk.push(c)
   }
   // At most one forced absence per team. The paired reserve always covers it.
   const injury=modern&&atRisk.length>1?atRisk[Math.floor(rng()*atRisk.length)]:atRisk[0]
   if(injury&&!team.some(c=>c.row&&get(c).out)){
    const x=get(injury)
    x.out=rng()<.35?2:1
    if(modern){
     x.injury=x.out===2?'肌肉拉伤':'轻微扭伤'
     x.hot=0;x.cold=0
    }
    push('injury',injury,(x.injury?x.injury+'，':'')+'伤停 '+x.out+' 场，同位置搭档将顶替')
   }
   if(rng()<.32){
    const choices=active.filter(c=>{
     const i=team.indexOf(c),line=t.stats[i]
     return !get(c).out&&t.points[i]>=10&&(!modern||!get(c).cold&&line.fga>=4&&line.fg/line.fga>=.5)
    })
    if(choices.length){
     const c=choices[Math.floor(rng()*choices.length)]
     get(c).hot=2;push('hot',c,'进入火热状态，接下来两场投篮加强')
    }
   }
   return events
  }
  return {get,apply,ready,after,miss(c){const x=get(c);if(x.out>0&&!--x.out)returnToPlay(x)}}
 }
 return {create,level,skills,cost,names,risk}
})()

// Extra box-score attributions use an independent random stream so they never
// change the result of a shot. Assists are only credited on made field goals.
const BoxLog=(()=>{
 function attach(out,seed){
  const rng=Draft.random((seed^0x3968d3e1)>>>0)
  for(const t of out)t.stats=t.points.map(()=>({fg:0,fga:0,th:0,ta:0,ft:0,fta:0,reb:0,ast:0,stl:0,blk:0,to:0,pm:0}))
  function choose(side,k,skip=-1){
   let total=0
   for(let i=0;i<5;i++)if(i!==skip)total+=side.m[i][k]+.03
   let r=total*rng()
   for(let i=0;i<5;i++)if(i!==skip&&(r-=side.m[i][k]+.03)<=0)return side.ids[i]
   return side.ids[skip===4?0:4]
  }
  function possession(j,o,d,i){
   const t=out[j],a=t.stats,b=out[1-j].stats,x=a[o.ids[i]]
   function points(n){
    for(let k of o.ids)a[k].pm+=n
    for(let k of d.ids)b[k].pm-=n
   }
   return {
    lost(){x.to++;if(rng()<Math.min(.84,d.stl/9))b[choose(d,'stl')].stl++},
    free(n){x.fta+=2;x.ft+=n;points(n)},
    shot(long,hit){
     x.fga++;if(long)x.ta++
     if(hit){
      x.fg++;if(long)x.th++
      points(long?3:2)
      if(rng()<Math.min(.85,.33+o.ast*.015+(long?.06:0)))a[choose(o,'ast',i)].ast++
     }else if(rng()<Math.min(.36,d.blk*(long?.008:.028)))b[choose(d,'blk')].blk++
    },
    defensive(){b[choose(d,'orb')].reb++},
    second(k,hit){
     let y=a[o.ids[k]];y.reb++;y.fga++
     if(hit){y.fg++;points(2)}
     else b[choose(d,'orb')].reb++
    }
   }
  }
  return possession
 }
 return {attach}
})()
