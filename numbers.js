'use strict'
const NumbersGame=(()=>{
 const candidates=Draft.people.flatMap(p=>p.seasons.filter(row=>row.kit&&row.box&&row.games>=10&&!row.team.includes('/')&&row.year<=2026).map(row=>({p,row})))
 const bank=new Map(candidates.map(c=>[c.p.id+'@'+c.row.year,c]))
 const key=c=>c.p.id+'@'+c.row.year
 const dateKey=()=>{const d=new Date();return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate()}
 function create(day=0){
  const seed=day?Math.imul(day,0x9e3779b1):crypto.getRandomValues(new Uint32Array(1))[0]
  const rng=Draft.random(seed),used=new Set()
  const questions=[]
  for(const pos of Draft.mix(Draft.positions,rng)){
   const set=candidates.filter(c=>c.p.pos===pos&&!used.has(c.p.id))
   const answer=set[Math.floor(rng()*set.length)]
   used.add(answer.p.id)
   const players=Draft.mix(Draft.people.filter(p=>p.pos===pos&&p!==answer.p&&
    !p.seasons.some(r=>r.year===answer.row.year&&r.kit?.[1]===answer.row.kit[1])),rng)
   const nearby=p=>Math.min(...p.seasons.map(r=>Math.abs(r.year-answer.row.year)))
   players.sort((a,b)=>nearby(a)-nearby(b))
   const options=Draft.mix([answer.p,...players.slice(0,4)],rng).map(p=>p.id)
   questions.push({key:key(answer),options,hints:0,pick:null})
  }
  return {day,questions,round:0}
 }
 const pts=q=>q.pick===bank.get(q.key).p.id?3-q.hints:0
 const score=g=>g.questions.reduce((v,q)=>v+pts(q),0)
 const done=g=>g.questions.every(q=>q.pick!==null)
 const tier=g=>!done(g)||score(g)<10?-1:score(g)===15?1:0
 function validate(items){
  if(!Array.isArray(items))throw Error('球衣挑战存档异常')
  const days=new Set()
  for(const g of items){
   if(!Number.isInteger(g.day)||g.day<20000101||g.day>99991231||days.has(g.day)||!Array.isArray(g.questions)||g.questions.length!==5||!Number.isInteger(g.round)||g.round<0||g.round>5)throw Error('挑战日期或进度异常')
   days.add(g.day)
   g.questions.forEach((q,i)=>{
    const c=bank.get(q.key)
    if(!c||![0,1,2].includes(q.hints)||!Array.isArray(q.options)||q.options.length!==5||new Set(q.options).size!==5||!q.options.includes(c.p.id)||
     q.options.some(id=>!Draft.people.some(p=>p.id===id&&p.pos===c.p.pos))||
     (q.pick!==null&&!q.options.includes(q.pick))||(i<g.round&&q.pick===null)||(i>g.round&&(q.pick!==null||q.hints)))throw Error('挑战题目异常')
   })
  }
 }
 let practice=null,shownDay
 function active(){
  if(practice)return practice
  if(!s)return practice=create()
  const day=dateKey()
  return s.quiz?.find(g=>g.day===day)||create(day)
 }
 function mode(free){
  practice=free?create():null
  launch(6)
 }
 function act(op,idx){
  const g=structuredClone(active()),q=g.questions[g.round]
  if(g.day!==shownDay){launch(6);notify('日期已变更，请重新查看今日题目');return}
  if(!q)return
  if(op==='next'&&q.pick!==null)g.round++
  else if(op==='hint'&&q.pick===null&&q.hints<2)q.hints++
  else if(op==='pick'&&q.pick===null&&Number.isInteger(idx)&&q.options[idx])q.pick=q.options[idx]
  else return
  if(!g.day)practice=g
  else{
   const quiz=[...(s.quiz||[]).filter(x=>x.day!==g.day),g]
   try{s=League.save({...s,quiz})}catch(e){notify(e.message);return}
  }
  const y=window.scrollY
  launch(6)
  if(op==='hint')scrollTo(0,y)
 }
 function banner(){
  const g=s?.quiz?.find(x=>x.day===dateKey())
  return `<div class="quizBanner"><span class="quizMark">#</span><div><b>球衣猜人</b><small>${g&&done(g)?'今日 '+score(g)+' / 15 · 来一局自由练习':s?'每天五题 · 累计 10 分赢卡包':'免建队也能练习 · 建队后挑战每日奖励'}</small></div><button class="primary" onclick="NumbersGame.mode(${!!(g&&done(g))})">${g&&done(g)?'再练一局':g?'继续答题':'开始猜人'} →</button></div>`
 }
 function totals(g){
  const award=tier(g)
  return `<div class="panel quizTotals"><div class="tag">${g.day?'每日挑战':'自由练习'} · 已完成</div><h2>${score(g)} / 15 分</h2><p>答对 ${g.questions.filter(q=>pts(q)).length} 题 · ${g.day?(award<0?'今天未达到 10 分，明天再试。':'获得'+Packs.tiers[award].name+'包，奖励已计入卡包中心。'):'自由练习不计入每日奖励。'}</p>
  ${g.questions.map(q=>{
   const c=bank.get(q.key)
   return `<div class="quizResult">${Kit.mini(c)}<button class="link" onclick="Arena.detail(${c.p.i},${c.row.year})">${c.p.name}<small>${Draft.season(c.row.year)} · ${Kit.badge(c.row)}</small></button><b class="${pts(q)?'positive':'negative'}">+${pts(q)}</b></div>`
  }).join('')}<div class="actions">${g.day&&award>=0?'<button class="primary" onclick="launch(5)">前往卡包中心</button>':''}<button onclick="NumbersGame.mode(true)">再练五题</button>${!s?'<button class="primary" onclick="NumbersGame.mode(false);profile(6)">建队挑战每日奖励</button>':!g.day?'<button onclick="NumbersGame.mode(false)">回到每日挑战</button>':''}</div></div>`
 }
 function view(){
  if(s&&practice?.guest)practice=null
  const g=active();shownDay=g.day
  if(!s)g.guest=true
  if(g.round===5)return totals(g)
  const q=g.questions[g.round],c=bank.get(q.key),r=c.row,m=Exhibition.metrics(c),shown=q.pick!==null
  return `<div class="quizTop"><b>${g.day?'每日挑战':'自由练习'}　${g.round+1} / 5</b><div>${g.questions.map((it,i)=>`<i class="${it.pick!==null?(pts(it)?'hit':'miss'):i===g.round?'here':''}"></i>`).join('')}</div><strong>${score(g)} 分</strong></div>
   <section class="question"><div class="kitStage"><div class="tag">${Draft.season(r.year)}　/　${Draft.cn[Draft.positions.indexOf(c.p.pos)]}</div>
   ${shown?Kit.visual(c.p,r,'answered'):Kit.shirt(r,q.hints<2)}
   <b>${shown?c.p.name:q.hints===2?Kit.badge(r):'号码 '+r.kit[1]+' · 球队未揭晓'}</b></div>
   <div class="panel quizPanel"><div class="split"><h2>${shown?pts(q)?'答对了！':'答案揭晓':'这是谁的球衣？'}</h2><strong class="positive">${shown?'+'+pts(q):'本题 '+(3-q.hints)} 分</strong></div>
   <p>${q.hints||shown?`出战 ${r.games} 场 · 场均 ${m.pts.toFixed(1)} 分、${m.orb.toFixed(1)} 篮板、${m.ast.toFixed(1)} 助攻`:'从五名同位置球员中选一位。每看一条提示，本题少得 1 分。'}</p>
   <div class="quizPicks">${q.options.map((id,i)=>{
    const p=Draft.people.find(x=>x.id===id)
    return `<button class="${!shown?'':id===c.p.id?'rightPick':id===q.pick?'wrongPick':''}" ${shown?'disabled':''} onclick="NumbersGame.act('pick',${i})"><i>${'ABCDE'[i]}</i>${p.name}${shown&&id===c.p.id?'　✓':id===q.pick?'　×':''}</button>`
   }).join('')}</div>
   <div class="actions">${shown?`<button class="primary quizNext" onclick="NumbersGame.act('next')">${g.round===4?'查看成绩':'下一题'} →</button><button class="link" onclick="Arena.detail(${c.p.i},${r.year})">核对赛季 ↗</button>`:q.hints===2?`<small>提示已用完，选出你的答案。</small>`:`<button class="quizHint" onclick="NumbersGame.act('hint')">${q.hints?'揭晓球队':'查看赛季数据'}　−1 分</button>`}</div></div></section>
   <div class="quizFooter"><small>${g.day?'按本机日期更新。10–14 分获新锐包，满分获轮换包，每天限一次。':'自由练习不消耗资金，不发卡包。'}</small>${g.day?'<button class="link" onclick="NumbersGame.mode(true)">切换自由练习</button>':s?'<button class="link" onclick="NumbersGame.mode(false)">回到每日挑战</button>':'<button class="link" onclick="profile(6)">建队挑战每日奖励</button>'}</div>`
 }
 return {view,banner,validate,score,done,tier,create,mode,act,coverage:()=>({players:new Set(candidates.map(c=>c.p.id)).size,seasons:candidates.length,byPos:Draft.positions.map(p=>new Set(candidates.filter(c=>c.p.pos===p).map(c=>c.p.id)).size),ids:Array.from(new Set(candidates.map(c=>c.p.id)))})}
})()

