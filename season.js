'use strict';
// One schedule seed per draft. A result can be reconstructed from the rotation
// and tactical choices recorded before each tip-off.
const Season=(()=>{
 const names=['本队','南湾疾风','东港鲸群','山城赤焰','北岸猎鹰','西岭雪豹','海峡领航员','滨江飞鱼','星城雷鸟','岛城海浪','新港灯塔','林海灰狼','大漠飞沙','高原岩羊','金陵飞骑','云城雨燕']
 const atk=['均衡进攻','五外进攻','高位挡拆','低位单打','无球掩护','转换快攻','球星单打','传切进攻'],def=['均衡防守','无限换防','沉退护筐','夹击持球人','联防','封锁外线','保护篮筐']
 const minutes=[24,28,32,36,40],stage=['八强赛','半决赛','季军赛','总决赛']
 const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
 const safe=(v,n)=>Number.isInteger(v)&&v>=0&&v<n
 function assert(x){if(!x)throw Error('赛季配置或赛程无效')}
 const metric=c=>c.m||Exhibition.metrics(c)
 function defaults(d){return {order:d.team.map(c=>d.picks.indexOf(c)),mins:[32,32,32,32,32],attack:d.plan,defense:0}}
 function validate(o){
  assert(o&&Array.isArray(o.order)&&o.order.length===10&&new Set(o.order).size===10&&o.order.every((x,i)=>safe(x,10)&&Math.abs(x%5-i%5)<=1))
  assert(o.mentor==null||safe(o.mentor.id,Draft.people.length)&&safe(o.mentor.skill,3))
  assert(safe(o.focus??0,6)&&safe(o.mark??0,6)&&(o.engine===undefined||o.engine===12||o.engine===13))
  assert(Array.isArray(o.mins)&&o.mins.length===5&&o.mins.every(m=>minutes.includes(m))&&safe(o.attack,8)&&safe(o.defense,7))
 }
 function fit(m,space){
  const heavy=m.filter(x=>x.shots>=18).length
  const passers=m.filter(x=>x.ast>=5).length
  const outlet=x=>x.shots<18&&x.share>.24&&x.three>.33&&x.shots*x.share>2
  // The ball handler cannot be one of their own passing targets.
  const outlets=m.filter(outlet).length-(passers&&!m.some(x=>x.ast>=5&&!outlet(x))?1:0)
  const link=passers>0&&outlets>=2
  const crowd=heavy>=3
  const noCreator=!passers&&m.reduce((n,x)=>n+x.ast,0)<15
  const delta=(link?.018:0)-(crowd?.024*(heavy-2):0)-(noCreator?.016:0)-(space<2?.012:0)
  return {heavy,passers,outlets,link,crowd,noCreator,delta}
 }
 function profile(cards){
  let m=cards.map(metric),sum=k=>m.reduce((s,a)=>s+a[k],0),space=m.filter(x=>x.share>.24&&x.three>.33&&x.shots*x.share>2).length
  const mismatch=cards.reduce((n,c,i)=>n+Math.abs(Draft.positions.indexOf(c.p.pos)-i),0)
  return {m,space,fit:fit(m,space),ast:sum('ast'),reb:sum('orb'),stl:sum('stl'),blk:sum('blk'),pts:sum('pts'),mismatch,
   big:Math.max(...m.slice(3).map(x=>x.two)),handler:Math.max(...m.slice(0,3).map(x=>x.ast)),load:m.filter(x=>x.shots>=20).length}
 }
 function rivals(d,seed,version){
  const random=Draft.random(seed^0x63e129bd)
  let pool=Draft.mix(d.players.filter(p=>!d.used.includes(p.i)),random)
  let groups=Draft.positions.map(v=>pool.filter(p=>p.pos===v))
  // Fill adjacent positions without duplicating any real player.
  if(d.legacy)for(let i=0;i<4;i++)while(groups[i].length>15)groups[i+1].push(groups[i].shift())
  let units=groups.map(g=>Draft.mix(g,random))
  // The draft leaves exactly 15 natural small forwards. Two teams play an
  // extra shooting guard at the wing so free agency can cover all five slots.
  if(version>=6){
   const flex=Draft.mix(Array.from({length:15},(_,i)=>i),Draft.random(seed^0x67431ab))
   for(const j of flex.slice(0,2))if(units[1].length>15)units[2][j]=units[1].pop()
  }
  let bench=Draft.positions.map((pos,i)=>{
   let samples=d.players.filter(p=>p.pos===pos).flatMap(p=>p.seasons.filter(r=>r.box&&r.games>=35&&r.box[0]/r.games<12).map(row=>metric({row})))
   const m={}
   for(let k in samples[0])m[k]=samples.reduce((s,x)=>s+x[k],0)/samples.length
   return {p:{pos,name:'轮换'+Draft.cn[i]},m}
  })
  // 交易中心需要查看对方完整阵容。这里追加不参与原模拟的深度名单，
  // 使用独立随机流，旧存档的十五支球队首发和比分完全不受影响。
  const depthRng=Draft.random((seed^0x2f6e1b3d)>>>0)
  const starterIds=new Set(units.flatMap(g=>g.slice(0,15)).map(p=>p.i))
  const spare=Draft.mix(d.players.filter(p=>!starterIds.has(p.i)&&!d.used.includes(p.i)),depthRng)
  const spareByPos=Draft.positions.map(pos=>spare.filter(p=>p.pos===pos))
  const depthFor=j=>Draft.positions.map((pos,i)=>{
   // 每队保留 4 名深度球员，轮空一个位置，给自由市场留下真实可签球员。
   if(i===j%5)return null
   const p=spareByPos[i][j]
   if(!p)return null
   let rows=p.seasons.filter(r=>r.games>=25)
   if(!rows.length)rows=p.seasons
   return {p,row:rows[Math.floor(depthRng()*rows.length)]}
  }).filter(Boolean)
  return Array.from({length:15},(_,j)=>{
   let team=units.map(g=>{
    let p=g[j],rs=p.seasons.filter(r=>r.games>=25)
    if(!rs.length)rs=p.seasons
    const rate=r=>{const x=metric({row:r});return x.pts+x.ast+x.orb}
    rs=rs.slice().sort((a,b)=>rate(b)-rate(a))
    return {p,row:rs[Math.floor(random()*rs.length*(.48+j*.027))]}
   })
   let a=profile(team)
   return {team:[...team,...bench],depth:depthFor(j),fallback:bench,attack:a.space>=3?1:a.handler>=6&&a.big>.52?3:a.space<2?2:0,defense:Math.floor(random()*4),mins:[36,36,36,36,36],chem:4}
  })
 }
 function lineups(cfg){
  const units=[]
  // 12 blocks of four minutes. Stagger rests and reserve the last block for starters.
  for(let b=0;b<12;b++){
   const ids=cfg.mins.map((min,i)=>min===0?i+5:b===11||((b*5+i*2)%11)>=12-min/4?i:i+5)
   const p=profile(ids.map(i=>cfg.team[i]))
   const weights=p.m.map((x,i)=>Math.max(1,x.shots)**.88*(cfg.attack===1?1+x.share:cfg.attack===2?1.75-x.share:cfg.attack===3&&[0,4].includes(i)?1.4:1))
   const fatigue=ids.map((id,i)=>b>=9?Math.max(0,(id<5?cfg.mins[i]:48-cfg.mins[i])-32)*.005:0)
   units.push({...p,ids,fatigue,weights,total:weights.reduce((a,b)=>a+b)})
  }
  return units
 }
 function match(a,b,seed,live=false,balanced=false,engine=0,ctx={}){
  // v0.25：13 号引擎是独立回合引擎；旧 12 号及以下代码完全保留，保证旧赛程回放一致。
  if(engine===13&&typeof Sim25!=='undefined')return Sim25.play(a,b,seed,{...ctx,balanced})
  const enhanced=engine===12
  let rand=Draft.random(seed),trip=0
  const cfg=[a,b],units=cfg.map(lineups)
  const out=cfg.map(c=>({pts:0,q:[],three:0,ta:0,to:0,orb:0,fta:0,points:c.team.map(()=>0),minutes:c.mins.concat(c.mins.map(x=>48-x))}))
  if(enhanced){
   Tactics.prepare(units,cfg)
   out.forEach((t,j)=>t.tactics=Tactics.stats(cfg[j],cfg[1-j]))
  }
  const track=live?BoxLog.attach(out,seed):null
  for(let q=0;q<4||out[0].pts===out[1].pts;q++){
   assert(q<50)
   if(q>=4)out.forEach((t,j)=>{for(let id of units[j][11].ids)t.minutes[id]+=5})
   for(let k=0;k<(q<4?24:10);k++){
    const block=Math.min(11,3*q+Math.floor(k/8))
    for(let j=0;j<2;j++){
     const o=units[j][block],d=units[1-j][block],t=out[j],attack=cfg[j].attack,defense=cfg[1-j].defense
     if(enhanced)rand=Tactics.stream(seed,trip++)
     let roll=rand()*o.total,i=0
     while(i<4&&(roll-=o.weights[i])>0)i++
     const x=o.m[i],player=o.ids[i],box=track?.(j,o,d,i)
     const fx=o.effects?.[i],slot=t.tactics?.slots[i]
     if(slot){
      slot.plays++
      if(o.shape.relay)t.tactics.relay++
      if(attack===3&&o.shape.screen)t.tactics.screen++
     }
     const add=(n,id=player)=>{
      t.pts+=n;t.points[id]+=n
      // Credit the possession to its initial slot, including second chances.
      if(slot){slot.points+=n;if(o.shape.relay)t.tactics.relayPoints+=n}
     }
     let traps=defense===3
     let risk=.115+.011*(d.stl-5)+.25*(x.tov/(x.shots+2)-.11)-.002*(o.ast-16)+(fx?fx.risk:(traps?.052:0)+(attack===3?.016:0))
     if(rand()<clamp(risk,.06,.28)){t.to++;if(slot)slot.lost++;box?.lost();continue}
     const long=rand()<clamp(x.share+(attack===1?.135:attack===2?-.13:0)+(defense===1?-.075:defense===2?.08:0),0,.86)
     let creation=clamp(.0018*(o.ast-16)+.00065*(o.pts-85),-.046,.032)
     creation+=.003*(cfg[j].chem-3)-.007*o.mismatch+.005*d.mismatch-.009*Math.max(0,o.load-2)-o.fatigue[i]
     if(balanced){
      creation+=o.fit.delta
      if(traps&&!enhanced)creation+=o.fit.noCreator?-.014:o.fit.link?.015:0
     }
     if(live)creation-=d.m[i].stop||0
     if(traps)creation+=enhanced?(o.fit.noCreator?.002:o.ast>=20?.037:.015):o.ast>=20?.053:.016
     if(!enhanced&&attack===3)creation+=o.handler>=6&&o.big>.53?.026:-.015
     let inside=x.two+creation+.013*(o.space-2)-.011*(d.blk-3)+(defense===1?.036:defense===2?-.055:0)
     if(!long&&rand()<clamp(x.draw*.57+(attack===2?.044:0),.05,.34)){
      const start=t.pts;t.fta+=2;for(let f=0;f<2;f++)if(rand()<x.ft)add(1);box?.free(t.pts-start)
      continue
     }
     if(long)t.ta++
     let chance=long?x.three+creation*.68+(attack===1?(o.space>=3?.018:-.038):0)+(defense===1?-.043:defense===2?.04:0):inside+(attack===2&&o.space<2?-.043:0)
     if(fx)chance+=long?fx.long:fx.inside
     const hit=rand()<clamp(chance,.13,.78);box?.shot(long,hit)
     if(hit){if(long)t.three++;add(long?3:2)}
     else if(rand()<clamp(.235+.006*(o.reb-d.reb),.12,.36)){
      t.orb++
      const putback=rand()<.54
      if(putback||live){
       let z=rand()*o.reb,h=0;while(h<4&&(z-=o.m[h].orb)>0)h++
       if(putback)add(2,o.ids[h])
       box?.second(h,putback)
      }
     }else box?.defensive()
    }
   }
   out.forEach(t=>t.q.push(t.pts-t.q.reduce((x,y)=>x+y,0)))
  }
  return out
 }
 function calendar(){
  let a=names.map((_,i)=>i)
  return Array.from({length:15},()=>{
   const day=a.slice(0,8).map((n,i)=>[n,a[15-i]])
   a.splice(1,0,a.pop());return day
  })
 }
 const schedule=calendar()
 const pair=(a,b,round)=>({a,b,round,need:[2,2,1,3][round],w:[0,0],scores:[]})
 // A seller accepts position-for-position packages. Cash compensates for
 // production gaps. No fees are credited to the user for downgrades.
 function tradeValue(c){
   const m=metric(c)
   return m.pts+1.4*m.ast+.87*m.orb+1.9*(m.stl+m.blk)-m.tov+6*m.three
  }
 function solicit(roster,teams,seed,day,standings,book){
  const quotes=[]
  const strength=c=>tradeValue(c)+1.5*FormBook.level(book.get(c))
  const depth=teams.map((t,id)=>id?Math.max(...t.team.slice(0,5).map(strength)):0)
  const wins=teams.map((_,id)=>standings.find(t=>t.id===id).w)
  roster.forEach((from,i)=>{
   if(book.get(from).out)return
   const options=[]
   for(let tid=1;tid<teams.length;tid++){
    const rival=teams[tid].team.slice(0,5)
    const j=rival.findIndex(c=>c.p.pos===from.p.pos)
    if(j<0)continue
    const to=rival[j]
    if(book.get(to).out)continue
    const rng=Draft.random((seed^Math.imul(day*1000+i*32+tid,0x9e3779b1))>>>0)
    const diff=strength(to)-strength(from)
    const winning=wins[tid]/day>=.6
    const core=strength(to)>=depth[tid]-2
    if(winning&&core&&diff>0)continue
    const before=profile(rival)
    rival[j]=from
    const after=profile(rival)
    const helps=after.fit.delta>before.fit.delta||after.space>=2&&before.space<2||
     (before.blk<3&&after.blk-before.blk>=1)
    const rebuilding=wins[tid]/day<=.4
    const ceiling=(winning?7:rebuilding?16:11)+(helps?4:0)+rng()*4
    if(diff>ceiling||diff< -12)continue
    const premium=(core?20:0)+(winning?10:0)+(day===10?10:0)
    const discount=(helps?15:0)+(rebuilding?10:0)
    const price=15+Math.max(-3,diff)*3.5+Math.max(0,diff-8)*1.5+premium-discount+(rng()-.5)*18
    const fee=Math.max(10,5*Math.round(price/5))*10000
    const motive=helps?'对方需要你的球员补阵容短板':winning?'对方在冲击高排位':rebuilding?'对方愿意调整阵容':'对方寻求同位置互换'
    options.push({from,to,i,j,tid,fee,diff,motive,core,record:wins[tid]+' 胜 '+(day-wins[tid])+' 负',order:rng()})
   }
   // At most one comparable swap and one upgrade per outgoing player.
   for(const side of [false,true]){
    const group=options.filter(o=>(o.diff>4)===side)
    if(group.length)quotes.push(group.sort((a,b)=>a.order-b.order)[0])
   }
  })
  return quotes
 }
 function market(roster,teams,seed,day){
  const rng=Draft.random(seed+day*929),list=[]
  const value=tradeValue
  const taken=new Set()
  for(const i of Draft.mix(roster.map((_,k)=>k),rng)){
   const from=roster[i],offers=[]
   for(let tid=1;tid<16;tid++){
    if(taken.has(tid))continue
    teams[tid].team.slice(0,5).forEach((to,j)=>{
     if(to.p.pos!==from.p.pos)return
     const diff=value(to)-value(from)
     const fee=Math.max(10,Math.round((18+Math.max(-8,diff)*3+rng()*16)/5)*5)*10000
     offers.push({from,to,i,j,tid,fee,quality:diff*(diff<0?2:1)+rng()*14-fee/70000})
    })
   }
   if(offers.length){
    const deal=offers.sort((a,b)=>b.quality-a.quality)[0]
    list.push(deal);taken.add(deal.tid)
   }
   if(list.length===4)break
  }
  return list
 }
 const scale={regular:900000,later:400000,playoff:450000,prizes:[550,340,200,140,95]}
 function reward(regularWins,playoffWins){
  return Math.min(regularWins,5)*scale.regular+Math.max(0,regularWins-5)*scale.later+playoffWins*scale.playoff
 }
 function placement(rank){
  return rank>=1&&rank<=8?scale.prizes[Math.min(rank,5)-1]*10000:0
 }
 function restore(d,state){
  const {seed}=state,log=state.fixtures||[],cfg=state.coach||defaults(d)
  validate(cfg);assert(Array.isArray(log)&&log.length<=26)
  let standings=names.map((_,id)=>({id,w:0,diff:0,for:0})),teams=[null,...rivals(d,seed,state.v)]
  let games=[],bracket=[],series=null,rank=0,finish=0,chem=0,previous=[],bonus=0
  let regular=0,fees=0,offers=[],roster=d.picks.slice()
  const book=FormBook.create(seed),care=state.care??[],receipts=[]
  const foApi=typeof FO!=='undefined'?FO:null
  const fo=foApi&&state.fo?.v===foApi.VERSION?state.fo:null
  let extras=[],foIndex=0,foIncome=0,activeFA=[]
  assert(Array.isArray(care)&&care.length<=26)
  let live=false,latest=null,engine=0,life=false,mentor=null
  const choices=state.decisions??[],stories=[]
  assert(Array.isArray(choices)&&choices.length<=6)
  const days=log.some(o=>o.life===1)?Stories.schedule(seed):[]
  let pending=null,chosen=0,storyFees=0
  // v0.24：交易记录按发生场次重放。已经打完的比赛使用旧阵容，绝不会被重算。
  function foKey(c){return c.p.id+'@'+c.row.year}
  function foCard(k){const c=foApi?.resolve(k);assert(c);return c}
  function foApplyPlan(plan){if(plan.error)throw Error(plan.error);roster=plan.roster;extras=plan.extras}
  function foTrade(x){
   const out=x.out||[],inn=x.inn||[]
   foApplyPlan(foApi.rosterPlan(roster,extras,out,inn.map(foCard)))
   const rival=teams[x.tid]
   assert(rival)
   const plan=foApi.aiPlan(rival,inn,out.map(foCard))
   if(plan.error)throw Error(plan.error)
   teams[x.tid]={...rival,team:plan.team,depth:plan.depth,chem:Math.max(0,(rival.chem??4)-2)}
   for(const k of inn)book.get(foCard(k)).learning=2
   if(x.cash>0)fees+=x.cash
   else if(x.cash<0)foIncome-=x.cash
  }
  function foFa(x){
   const card=foCard(x.inn[0])
   if(x.term==='injury'&&x.slot!=null&&x.back){
    const back=foCard(x.back)
    foApplyPlan(foApi.rosterPlan(roster,extras,[x.back],[card]))
    assert(book.get(back).out>0)
    activeFA.push({card,expires:x.day+book.get(back).out,lastDay:x.day,injury:true,back})
   }else{
    const out=x.release?[x.release]:[]
    foApplyPlan(foApi.rosterPlan(roster,extras,out,[card]))
    const slot=roster.findIndex(c=>c&&foKey(c)===foKey(card))
    activeFA.push({card,expires:x.expires??null,slot:slot>=0?slot:null,back:null})
   }
   book.get(card).learning=2
   if(x.cash>0)fees+=x.cash
  }
  function foSwap(x){
   const inCard=foCard(x.inn[0]),outCards=(x.out||[]).map(foCard)
   foApplyPlan(foApi.rosterPlan(roster,extras,x.out||[],[inCard]))
   // 被换下的球员进入储备名单，而不是从阵容里消失。
   for(const c of outCards)if(!extras.some(y=>foKey(y)===foKey(c)))extras.push(c)
   for(const k of x.inn||[])book.get(foCard(k)).learning=2
   const a=activeFA.find(a=>foKey(a.card)===x.inn[0])
   if(a){a.back=foCard(x.out[0]);a.slot=roster.findIndex(c=>c&&foKey(c)===x.inn[0])}
  }
  function foWaive(x){
   foApplyPlan(foApi.rosterPlan(roster,extras,x.out||[],[]))
  }
  function foAiFa(x){
   const rival=teams[x.tid],card=foCard(x.inn[0])
   if(!rival)return
   const depth=[...(rival.depth||[]),card].sort((a,b)=>foApi.value(b)-foApi.value(a)).slice(0,8)
   teams[x.tid]={...rival,depth}
  }
  function foExpire(day){
   for(const a of activeFA.slice().sort((a,b)=>(a.expires??999)-(b.expires??999))){
    if(a.injury&&day>a.lastDay){book.miss(a.back);a.lastDay=day}
    if(a.expires==null||a.expires>day)continue
    const i=roster.findIndex(c=>c&&foKey(c)===foKey(a.card))
    const j=extras.findIndex(c=>foKey(c)===foKey(a.card))
    if(i>=0)roster[i]=null
    else if(j>=0)extras.splice(j,1)
    else{activeFA.splice(activeFA.indexOf(a),1);continue}
    if(i>=0){
     if(a.back){
      const k=extras.findIndex(c=>c&&foKey(c)===foKey(a.back))
      assert(a.injury||k>=0);if(k>=0)extras.splice(k,1)
      roster[i]=a.back
     }
     else{
      let k=extras.findIndex(c=>c.p.pos===Draft.positions[i%5])
      if(k<0)k=extras.findIndex(Boolean)
      if(k>=0)roster[i]=extras.splice(k,1)[0]
      // 没有可补入的储备时，先保留这名球员并让合同记录继续挂起，
      // 避免自由市场短合同到期后把阵容直接变成 9 人。
      else{roster[i]=a.card;continue}
     }
    }
    activeFA.splice(activeFA.indexOf(a),1)
   }
  }
  function foLocks(){return new Set(activeFA.filter(a=>a.expires!=null).flatMap(a=>[a.card,a.back].filter(Boolean).map(foKey)))}
  function verifyOwners(){
   const ids=new Set()
   for(const c of [...roster,...extras,...activeFA.filter(a=>a.injury).map(a=>a.back),...teams.slice(1).flatMap(t=>[...t.team.slice(0,5),...(t.depth||[])])]){
    if(!c?.row)continue
    if(ids.has(c.p.id))throw Error('球员重复归属：'+c.p.name)
    ids.add(c.p.id)
   }
  }
  function foApply(day){
   if(!fo)return
   foExpire(day)
   if(foIndex)verifyOwners()
   while(foIndex<fo.deals.length&&fo.deals[foIndex].day<=day){
    const x=fo.deals[foIndex++],locks=foLocks()
    for(const k of [...(x.out||[]),x.release,x.back])if(k&&locks.has(k))throw Error('替代合同到期前必须保留原球员')
    for(const k of x.inn||[])if(locks.has(k)&&!(x.kind==='swap'&&activeFA.some(a=>!a.back&&foKey(a.card)===k)&&extras.some(c=>foKey(c)===k)))throw Error('该合同暂不能调动')
    if(x.kind==='trade')foTrade(x)
    else if(x.kind==='fa')foFa(x)
    else if(x.kind==='swap')foSwap(x)
    else if(x.kind==='waive')foWaive(x)
    else if(x.kind==='ai-fa')foAiFa(x)
    verifyOwners()
   }
  }
  // Resolve before training, outside trade windows. Replay never trusts a stored reward.
  function between(advance){
   pending=null
   const day=games.length
   if(finish||!life||!days.includes(day))return
   const event=Stories.draw(seed,day,games.at(-1),roster,book,stories,chem,d.risk28)
   const entry=choices[chosen]
   if(!advance&&entry?.day!==day){pending=event;return}
   const record={day,type:event.type,title:event.title,name:event.target.p.name,subject:event.target.p.i}
   if(entry?.day===day){
    assert(entry.type===event.type&&entry.id===event.target.p.i&&(entry.index===-1||safe(entry.index,event.options.length)))
    chosen++
    if(entry.index!==-1){
     const option=event.options[entry.index]
     assert(fees+option.cost<=d.left+foIncome)
     chem=Math.min(6,chem+Stories.apply(event,entry.index,roster,book))
     fees+=option.cost;storyFees+=option.cost
     Object.assign(record,{option:option.title,desc:option.desc,cost:option.cost})
    }
   }
   stories.push(record)
  }
  function careNow(){
   const item=care[receipts.length],day=games.length
   if(!item||finish||item.day!==day||item.after!==deals.length)return
   assert(!pending)
   const c=roster.find(c=>c.p.i===item.id)
   assert(c&&safe(item.kind,5)&&!receipts.some(r=>r.day===day))
   const amount=FormBook.cost[item.kind]
   assert(fees+amount<=d.left+foIncome)
   book.apply(c,item.kind)
   fees+=amount
   receipts.push({day,name:c.p.name,id:c.p.i,kind:item.kind,amount})
  }
  const trades=state.trades||[],deals=[]
  assert(Array.isArray(trades)&&trades.length<=2)
  const bids=state.bids??[],talks=state.talks??[],auction=[],replies=[]
  if(state.bids!==undefined||state.talks!==undefined)Office.checkLog(state)
  const slates=state.v>=5&&log.length>=5?Office.pool(d,teams,seed):null
  let office=null
  function windowAfterGame(){
   office=null
   offers=[]
   if(![5,10].includes(regular))return
   if(!d.modern)offers=market(roster,teams,seed,regular)
   const talk=talks.find(x=>x.day===regular),bid=bids.find(x=>x.day===regular)
   // A later training session must not alter the seller's previous reply.
   const before=talk&&!talk.afterCare?solicit(roster,teams,seed,regular,standings,book):null
   careNow()
   if(d.modern)offers=solicit(roster,teams,seed,regular,standings,book)
   else if(live)offers=offers.filter(o=>!book.get(o.from).out&&!book.get(o.to).out)
   const item=trades[deals.length-auction.filter(x=>x.won).length]
   if(slates&&(log.length===regular||talk||bid)){
    const board=Office.list(slates[regular===5?0:1],teams,seed,regular,standings,tradeValue,profile)
    office={board,reply:null,result:null}
    if(talk){
     assert(typeof talk.afterCare==='boolean'&&(!talk.afterCare||receipts.some(t=>t.day===regular)))
     const reply=Office.negotiate(before||offers,talk,seed)
     replies.push(reply);office.reply=reply
     // A rejected package disappears. Other packages remain available.
     offers=offers.filter(o=>Office.pair(o)!==talk.players)
     if(reply.fee)offers.unshift(reply)
    }
    if(bid){
     const paidCare=receipts.find(t=>t.day===regular)
     assert(typeof bid.afterCare==='boolean'&&(!bid.afterCare||paidCare))
     const priorBudget=d.left-fees+foIncome+(bid.afterCare?0:(paidCare?.amount||0))
     const result=Office.bid(board.find(o=>o.key===bid.key),bid,roster,book,priorBudget)
     auction.push(result);office.result=result
     if(result.won){
      assert((!item||item.day!==regular)&&(!paidCare||bid.afterCare))
      fees+=result.fee
      roster[result.i]=result.to
      deals.push(result);offers=[];office=null
      chem=Math.max(0,chem-2)
      return
     }
     // The winning rival fields this player in its real bench rotation.
     const tid=result.best.tid,rival=teams[tid],next=rival.team.slice()
     next[result.pos+5]=result.to
     teams[tid]={...rival,team:next}
    }
   }
   if(!item||item.day!==regular)return
   assert(safe(item.index,offers.length))
   const deal=offers[item.index]
   if(d.modern&&(talk||item.players))assert(item.players===deal.from.p.id+'-'+deal.to.p.id)
   fees+=deal.fee;assert(fees<=d.left+foIncome)
   const rival=teams[deal.tid],next=rival.team.slice()
   next[deal.j]=deal.from
   teams[deal.tid]={...rival,team:next,chem:2}
   roster[deal.i]=deal.to
   deals.push({...deal,day:regular});offers=[];office=null
   chem=Math.max(0,chem-2)
  }
  function opponentUnit(id,previousGame){
   const base=teams[id]
   const mins=base.team.slice(0,5).map(c=>{
    const f=book.get(c).fatigue
    return f>=48?24:f>=34?28:f>=20?32:36
   })
   const ready=book.ready({...base,mins})
   return previousGame?Tactics.adjust(ready,previousGame):ready
  }
  function responseTo(id){
   if(!series||!series.scores.length||games.at(-1)?.opp!==id)return null
   return games.at(-1)
  }
  function duel(a,b,round,n,fixture){
   const key=(round*100000+n*277+a*31+b)>>>0
   const salt=(seed^Math.imul(key,2654435761))>>>0
   const history=games.filter(g=>g.user)
   const context={court27:state.v===9&&[270,280].includes(state.revision),history,userSide:a===0?0:b===0?1:null,fixture,sim:fixture?.sim,round,n,season:regular}
   if(!live)return match(teams[a],teams[b],salt,false,d.balanced,engine===13?13:0,context)
   const sides=[a,b].map(id=>{
    const base=teams[id]
    if(!id)return book.ready(base,base.rest)
    return opponentUnit(id,engine===12&&(!a||!b)?responseTo(id):null)
   })
   const score=match(...sides,salt,true,d.balanced,engine,context)
   const finals=score.map((t,i)=>t.lineup||sides[i].team)
   const events=finals.map((team,i)=>book.after(team,score[i],salt,i,life,(!i?a:b)===0?mentor:null))
   if(!a||!b)latest={sides,events,score}
   return score
  }
  function record(a,b,score,label,fixture){
   let rev=a!==0,opp=rev?a:b
   if(rev)score=score.slice().reverse()
   const win=score[0].pts>score[1].pts
   const lineupA=score[0].lineup||teams[0].team,lineupB=score[1].lineup||teams[opp].team
   games.push({a:lineupA,b:lineupB,score,win,opp,label,plan:score[0]?.attack??teams[0].attack,defense:score[0]?.defense??teams[0].defense,engine:score[0]?.engine||fixture?.engine||0,user:a===0||b===0,logs:score.map(t=>t.log||null)})
   if(live){
    const g=games.at(-1)
    g.a=lineupA
    g.b=lineupB
    g.events=latest.events[+rev]
    g.story=stories.find(x=>x.day===games.length-1)
    g.actions=receipts.filter(r=>r.day===games.length-1)
   }
   if(win){
    if(!d.balanced)bonus+=label.startsWith('常规')?120000:250000
    else bonus=reward(games.slice(0,15).filter(g=>g.win).length,games.slice(15).filter(g=>g.win).length)
   }
  }
  function runSeries(p,auto){
   do{
    let x=duel(p.a,p.b,20+p.round,p.scores.length),v=x.map(o=>o.pts)
    p.scores.push(v);p.w[+(v[1]>v[0])]++
    if(!auto)record(p.a,p.b,x,stage[p.round]+' G'+p.scores.length)
    if(p.w.includes(p.need)){p.winner=p.w[0]===p.need?p.a:p.b;p.loser=p.winner===p.a?p.b:p.a}
   }while(auto&&p.winner===undefined)
  }
  function advance(){
   series=null
   while(!finish){
    let current=bracket.at(-1)
    series=current.find(p=>(p.a===0||p.b===0)&&p.winner===undefined)
    if(series)return
    for(let p of current)if(p.winner===undefined)runSeries(p,true)
    if(current.length===4){
     const v=current.map(p=>p.winner)
     bracket.push([pair(v[0],v[1],1),pair(v[2],v[3],1)])
    }else if(current[0].round===1){
     bracket.push([pair(current[0].loser,current[1].loser,2),pair(current[0].winner,current[1].winner,3)])
    }else{
     const order=[current[1].winner,current[1].loser,current[0].winner,current[0].loser,...bracket[0].map(p=>p.loser).sort((a,b)=>standings.findIndex(t=>t.id===a)-standings.findIndex(t=>t.id===b))]
     finish=order.includes(0)?order.indexOf(0)+1:rank
    }
   }
  }
  function setup(o){
   const same=o.order.slice(0,5).filter(id=>previous.includes(id)).length
   if(o.rest!=null)assert(roster.some(c=>c.p.i===o.rest&&!book.get(c).out))
   const shock=foApi&&fo?foApi.chemPenalty(fo,games.length):0
   return {focus:o.focus||0,mark:o.mark||0,rest:o.rest,team:o.order.map(id=>roster[id]),attack:o.attack,defense:o.defense,mins:o.mins,chem:previous.length?clamp(chem+same-4-shock,0,6):0}
  }
  for(let o of log){
   assert(!finish);validate(o)
   foApply(games.length)
   between(true)
   careNow()
   assert(o.life===undefined&&!life||o.life===1&&(o.engine===12||o.engine===13))
   life=o.life===1;mentor=o.mentor||null
   assert(o.live===1||(!live&&o.live===undefined&&o.rest==null&&!receipts.length))
   assert(o.engine===undefined||o.live===1&&state.v>=5)
   engine=o.engine||0
   assert(engine!==13||state.v>=5)
   live=o.live===1
   teams[0]=setup(o);chem=teams[0].chem;previous=o.order.slice(0,5)
   if(regular<15){
    for(let [a,b] of schedule[regular]){
     const x=duel(a,b,regular+1,0,o)
     const delta=x[0].pts-x[1].pts
     for(const t of standings)if(t.id===a||t.id===b){
      const home=t.id===a
      t.diff+=home?delta:-delta;t.for+=x[home?0:1].pts
      if(home===(delta>0))t.w++
     }
     if(!a)record(a,b,x,'常规赛 '+(regular+1),o)
    }
    regular++;windowAfterGame()
    standings.sort((a,b)=>b.w-a.w||b.diff-a.diff||b.for-a.for||a.id-b.id)
    rank=standings.findIndex(t=>!t.id)+1
    if(regular===15){
     const v=standings.map(t=>t.id)
     bracket.push([pair(v[0],v[7],0),pair(v[3],v[4],0),pair(v[1],v[6],0),pair(v[2],v[5],0)])
     advance()
    }
   }else{runSeries(series,false);advance()}
  }
  foApply(games.length)
  between(false)
  assert(chosen===choices.length)
  careNow()
  assert(receipts.length===care.length&&deals.length===trades.length+auction.filter(t=>t.won).length&&auction.length===bids.length&&replies.length===talks.length)
  assert(state.targets===undefined||d.finance&&Array.isArray(state.targets))
  const economy=d.finance?Economy.fromGames(d,games,finish,state.targets):null
  if(economy)bonus=economy.bonus
  const prize=economy?economy.prize:d.balanced?placement(finish):!finish?0:finish<=4?[750,500,350,220][finish-1]*10000:finish<=8?1000000:0
  const opponent=finish?null:series?series.a||series.b:schedule[regular][0][1]
  teams[0]=book.ready(setup(cfg),cfg.rest)
  if(opponent!==null)teams[opponent]=state.v>=5?opponentUnit(opponent,responseTo(opponent)):book.ready(teams[opponent])
  if(d.balanced)for(const o of offers){
   const preview=setup({...cfg,rest:null})
   preview.team[cfg.order.indexOf(o.i)]=o.to
   o.preview=book.ready(preview)
  }
  if(office&&!office.result)for(const o of office.board){
   o.options=[]
   roster.forEach((from,i)=>{
    if(from.p.pos!==o.to.p.pos||book.get(from).out)return
    const test=setup({...cfg,rest:null}),slot=cfg.order.indexOf(i)
    test.team[slot]=o.to
    o.options.push({i,from,to:o.to,slot,preview:book.ready(test)})
   })
   o.options.sort((a,b)=>b.slot-a.slot)
  }
  const careFees=receipts.reduce((sum,r)=>sum+r.amount,0)
  return {activatable:activeFA.filter(a=>a.expires!=null&&!a.back).map(a=>foKey(a.card)),locks:[...foLocks()],economy,pending,stories,storyFees,office,auction,replies,receipts,careFees,offers,deals,fees,income:foIncome,extras,fo,book,cfg,teams,games,regular,standings,rank,finish,series,opponent,bracket,prize,bonus,returning:d.left-fees+bonus+prize+(economy?.rebate||0)+foIncome}
 }
 return {scale,reward,placement,restore,validate,profile,match,def,atk,minutes,names,schedule,stage}
})();




