'use strict'
// Event dates, subjects and effects are reconstructed from the game log.
// The save contains only the choice. Prices and rewards never come from it.
const Stories=(()=>{
 function schedule(seed){
  const r=Draft.random(seed^0x9c3c5297)
  return [2+Math.floor(r()*3),6+Math.floor(r()*3),11+Math.floor(r()*2),14,16,19]
 }
 function draw(seed,day,g,roster,book,history,chem,modern=false){
  const rng=Draft.random(seed^Math.imul(day+7,0x5bd1e995))
  const get=c=>book.get(c),used=new Set(history.slice(-2).map(h=>h.type))
  const pick=a=>a[Math.floor(rng()*a.length)]
  const active=roster.filter(c=>!get(c).out)
  const most=(list,score)=>list.reduce((a,b)=>score(a)>=score(b)?a:b)
  const lead=most(active,c=>g.score[0].points[g.a.findIndex(x=>x.p.i===c.p.i)]||0)
  const injured=roster.find(c=>get(c).out)
  const cold=active.find(c=>get(c).cold)
  const tired=most(active,c=>get(c).fatigue)
  const prospect=pick(active.filter(c=>FormBook.level(get(c))<3&&g.a.slice(5).some(p=>p.p.i===c.p.i)))
  const make=(type,title,target,text,options)=>({type,title,day,target,text,options})
  const opt=(title,desc,effect,cost=0)=>({title,desc,effect,cost})
  const choices=[]
  if(injured&&!used.has('recovery')){
   const x=get(injured)
   return make('recovery','复出时间表',injured,'预计还要缺席 '+x.out+' 场。替补正在顶班，提前归队也要重新适应比赛。',[
    opt('提前归队','伤停缩短 1 场，复出适应期仍保留。',{heal:1},160000),
    opt('按计划休整','不再加速康复。缺席场数不变，复出时免除适应期惩罚。',{clear:true})
   ])
  }
  if(cold&&!used.has('slump')&&(!modern||rng()<.28))return make('slump','手感冰点',cold,'出手失准后，他的投篮状态正在下滑。你想让他加练，还是留出休息时间？',[
   opt('留馆加练','立即解除低迷，疲劳 +12。',{settle:true,load:12}),
   opt('单独复盘','解除低迷，疲劳降低 10 点。',{settle:true,load:-10},120000),
   opt('减量调整','保留低迷状态，疲劳降低 25 点。',{load:-25})
  ])
  if(get(tired).fatigue>=20)choices.push(make('load','连续作战',tired,'这位球员的疲劳已经达到 '+get(tired).fatigue+'。下场之前，球队只有一个完整的休整时段。',[
   opt('单独减负','他的疲劳降低 30 点。',{load:-30}),
   opt('全队休整','每名队员疲劳降低 18 点。',{teamLoad:-18},180000)
  ]))
  if(prospect)choices.push(make('trust','替补争取机会',prospect,'他想进主力轮换。你可以给他一次证明自己的机会，也可以让他继续跟队学习。',[
   opt('承诺更多时间','下场至少出战 24 分钟，额外获得 40 经验。未兑现则没有额外经验。',{min:24,xp:40}),
   opt('稳步培养','下场只要登场，额外获得 15 经验。',{min:1,xp:15})
  ]))
  if(!get(lead).cold&&get(lead).hot!==2)choices.push(make('streak',g.win?'趁热打铁':'扛起进攻',lead,'他是上场得分最高的可用球员。教练组在考虑要不要把下一场的进攻交给他。',[
   opt('保持进攻节奏','进入或刷新 2 场火热状态，疲劳 +16。',{hot:2,load:16}),
   opt('恢复优先','疲劳降低 22 点，现有手感不变。',{load:-22})
  ]))
  if(chem<5)choices.push(make('film',g.win?'巩固胜局':'输球后的复盘',lead,'本场结束时的磨合为 '+chem+' / 6。教练组可以安排集体演练，也可以付费做录像分析。',[
   opt('全队合练','磨合 +2，上限 6。全队疲劳 +7。',{chem:2,teamLoad:7}),
   opt('专项分析','全队磨合 +1，疲劳不变。',{chem:1},100000)
  ]))
  if(prospect)choices.push(make('camp','额外训练名额',prospect,'教练组有一个额外训练名额。强化训练收获更大，但会消耗体能。',[
   opt('强化训练','疲劳 +18，下场登场额外获得 30 经验。',{min:1,xp:30,load:18}),
   opt('录像课','疲劳不变，下场登场额外获得 12 经验。',{min:1,xp:12})
  ]))
  if(modern&&g.score[0].stats){
   const [a,b]=g.score,rows=active.map(c=>{
    const i=g.a.findIndex(x=>x.p.id===c.p.id&&x.row?.year===c.row?.year)
    return i<0||!a.minutes[i]?null:{c,i,m:a.minutes[i],...a.stats[i]}
   }).filter(Boolean)
   const add=(type,title,who,text,pair)=>{
    if(!who||used.has(type))return
    const c=who.c,x=get(c)
    const rest=opt('减少训练量','疲劳降低 18 点。',{load:-18})
    const lesson=opt('一对一复盘','下场登场加 18 经验，疲劳 +6。',{xp:18,min:1,load:6})
    const team=opt('集体走位','磨合 +1（最高 6），全队疲劳 +5。',{chem:1,teamLoad:5})
    const lab=opt('对手录像课','全队磨合 +1（最高 6），目标球员疲劳降低 10。',{chem:1,load:-10},90000)
    const role=opt('增加轮换任务','下场打满 24 分钟可加 38 经验，疲劳 +4。',{xp:38,min:24,load:4})
    const hot=opt('加练手感','火热 1 场，疲劳 +13。',{hot:1,load:13})
    const reset=opt('恢复小组','全队疲劳降低 12 点。',{teamLoad:-12},120000)
    const mentor=opt('安排专项指导','下场至少打 16 分钟加 32 经验。',{min:16,xp:32},80000)
    const pairs=[[hot,rest],[lesson,lab],[role,mentor],[team,reset],[rest,mentor],[hot,lab],[role,reset],[lesson,team]]
    const options=pairs[pair].filter(o=>!(o.effect.chem&&chem>=6)&&!(o===rest&&!x.fatigue)&&!(o===hot&&x.hot)&&!(o.effect.xp&&FormBook.level(x)>=3))
    if(options.length<2)return
    choices.push(make(type,title,c,'上场'+text+'。'+(pair===2||pair===6?'增加任务后要自行安排分钟。':'请选择下场备战方案。'),options))
   }
   const find=f=>rows.find(f),core=find(t=>t.i<5),bench=find(t=>t.i>=5)
   add('deep','外线连中',find(t=>t.th>=3),'单人至少命中 3 记三分',0)
   add('dry','外围失准',find(t=>t.ta>=4&&t.th<=1),'至少出手 4 记三分，最多命中 1 球',1)
   add('rim','篮下突破口',find(t=>t.rimM>=4),'篮下至少进了 4 球',5)
   add('play','第二发起点',find(t=>t.i!==0&&t.ast>=4),'首发控卫之外有人送出至少 4 次助攻',7)
   add('lost','处理球压力',find(t=>t.to>=3),'个人至少 3 次失误',1)
   add('glass','二次进攻机会',find(t=>t.orb>=2),'个人拿下至少 2 个前场篮板',2)
   add('anchor','协防支柱',find(t=>t.blk>=2),'个人至少 2 次封盖',4)
   add('hands','领防任务',find(t=>t.stl>=2),'个人至少 2 次抢断',6)
   add('fouls','犯规压力',find(t=>t.pf>=3),'个人至少 3 次犯规',1)
   add('stripe','罚球失分',find(t=>t.fta-t.ft>=2),'个人罚丢至少 2 球',7)
   add('drive','冲击防线',find(t=>t.fta>=6),'个人获得至少 6 次罚球',0)
   add('reserve','替补得分点',find(t=>t.i>=5&&t.pts>=9),'替补席有人拿下至少 9 分',2)
   add('quiet','替补融入',find(t=>t.i>=5&&t.m>=12&&t.fga<=2),'替补打了至少 12 分钟却只出手至多 2 次',6)
   add('share','球权再分配',rows.filter(t=>t.fga>=14).length>=2&&find(t=>t.fga>=14),'至少两人各出手 14 次以上',3)
   add('burden','进攻过载',find(t=>t.fga>=19),'个人出手至少 19 次',4)
   add('overtime','加时消耗',a.q.length>4&&core,'经历加时赛',3)
   add('close','最后一攻复盘',Math.abs(a.pts-b.pts)<=3&&core,'双方分差只有 '+Math.abs(a.pts-b.pts)+' 分',1)
   add('collapse','末节防守漏人风险',a.q[3]<=b.q[3]-7&&core,'第四节净负 '+(b.q[3]-a.q[3])+' 分',3)
   add('outside','追防射手',b.three>=10&&core,'对手投进 '+b.three+' 记三分',1)
   add('boxout','卡位训练',b.orb>=a.orb+4&&core,'前场篮板少抢 '+(b.orb-a.orb)+' 个',7)
   add('unit','第二阵容承压',a.bench+8<=b.bench&&bench,'替补得分落后 '+(b.bench-a.bench)+' 分',2)
   add('run','快攻配合',a.fast>=10&&core,'全队快攻得到 '+a.fast+' 分',3)
   add('passing','传导默契',a.ast>=22&&find(t=>t.ast>=3),'全队送出 '+a.ast+' 次助攻',5)
   add('rest','长时间作战',find(t=>t.m>=36),'个人出场至少 36 分钟',4)
  }

  if(!choices.length)choices.push(make('load','轮换休整',tired,'下场之前还有一个空档，决定怎样分配休整时间。',[
   opt('单独恢复','他的疲劳降低 20 点。',{load:-20}),
   opt('集体放松','每名队员疲劳降低 10 点。',{teamLoad:-10})
  ]))
  const fresh=choices.filter(x=>!used.has(x.type))
  return pick(fresh.length?fresh:choices)
 }
 function apply(event,index,roster,book){
  const option=event.options[index],fx=option.effect,c=event.target,x=book.get(c)
  const load=(f,n)=>{f.fatigue=Math.min(100,Math.max(0,f.fatigue+n))}
  if(fx.load)load(x,fx.load)
  if(fx.teamLoad)roster.forEach(p=>load(book.get(p),fx.teamLoad))
  if(fx.heal)book.apply(c,3)
  if(fx.clear){x.readyReturn=true;x.ease=0}
  if(fx.settle)x.cold=0
  if(fx.hot){x.cold=0;x.hot=fx.hot}
  if(fx.xp)x.bonus={min:fx.min,xp:fx.xp}
  return fx.chem||0
 }
 return {schedule,draw,apply}
})()
