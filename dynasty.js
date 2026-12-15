'use strict'
const Dynasty=(()=>{
 const names=Season.names.slice(1).concat(['云岭飞鹰','临江潮汐','林城山猫','赤湾鲨鱼','极地雪狐','群岛浪人','沙丘风暴','烟港灯塔','蓝湖水手','绿洲飞驰','西湾巨人','月城彗星','高地雄狮','银海雷鸣'])
 const pos=Draft.positions
 const strength=m=>m.pts+m.orb+1.35*m.ast+m.blk+m.stl
 function seasons(people){return pos.map(p=>people.filter(x=>x.pos===p).flatMap(x=>x.seasons.filter(r=>r.games>=35&&r.box).map(row=>Exhibition.metrics({row}))).sort((a,b)=>strength(b)-strength(a)))}
 function composite(i,ms,name){
  const m={}
  for(const k in ms[0])m[k]=ms.reduce((n,x)=>n+x[k],0)/ms.length
  return {p:{pos:pos[i],name},m}
 }
 function rotation(people){
 const sample=seasons(people)
 const wings=sample.map(rows=>rows.filter(m=>m.shots<18&&m.share>.24&&m.three>.33&&m.shots*m.share>2))
 const reserves=sample.map((rows,i)=>composite(i,rows.filter(m=>m.pts<12),'轮换'+Draft.cn[i]))
 return {sample,wings,reserves}
 }
 const current=rotation(Draft.people),previous=rotation(Draft.previous)
 function build(c){
  // Keep historical data immutable. Only the challenge uses these bonuses.
  const m=Exhibition.metrics(c),[shoot,pass,defend]=c.skills,b=c.stars
  m.two+=.006*shoot+.0017*b
  m.three+=.006*shoot+.0017*b
  m.ast+=.55*pass+.05*b
  m.tov=Math.max(.1,m.tov-.11*pass)
  m.blk+=.14*defend
  m.stl+=.14*defend
  m.stop=.004*defend+.0005*b
  return {...c,m}
 }
 function lineup(s,line,era=current){
  return line.map((k,i)=>{
   if(!k)return era.reserves[i]
   const c=League.card(s,k)
   if(era===previous&&c.p.en==='Yang Hansen')c.row=Draft.previous[c.p.i].seasons[0]
   return build(c)
  })
 }
 function compare(club,option){
  const current=lineup(club,club.dynasty?.line||[0,0,0,0,0])
  const after=current.slice()
  const i=pos.indexOf(option.p.pos)
  after[i]=option
  return {before:Season.profile(current),after:Season.profile(after),starter:current[i]}
 }
 function run(s,config,limit=82){
  League.rotation(s,config)
  if(!config.line.some(Boolean))throw Error('请先设置一名王朝首发')
  const era=config.v>=2?current:previous
  const {sample,wings,reserves}=era
  const rng=Draft.random(config.seed),starters=lineup(s,config.line,era)
  const home=config.v===4?friendly(s,config):{team:[...starters,...reserves],attack:config.attack,defense:config.defense,mins:pos.map(()=>36),chem:6}
  const opponents=names.map((name,index)=>{
   const team=sample.map((rows,i)=>{
    const ms=index%2===0&&(i===1||i===2)&&wings[i].length>=6?wings[i]:rows
    const rank=Math.max(.025,Math.min(.975,(config.v===4?.04+.36*index/28:.065+.45*index/28)+(rng()-.5)*.38))
    const k=Math.floor(rank*(ms.length-6))
    return composite(i,ms.slice(k,k+6),name+Draft.cn[i])
   })
   const a=Season.profile(team)
   // Deeper playoff contenders stagger more creation into the second unit.
   const depth=config.v===4?sample.map((rows,i)=>{
    const k=Math.floor((rows.length-7)*(.22+.36*index/28))
    return composite(i,rows.slice(k,k+7),name+'替补'+Draft.cn[i])
   }):reserves
   return {team:[...team,...depth],attack:a.space>=3?1:a.handler>=6&&a.big>.53?3:0,defense:config.engine===13?Math.floor(rng()*7):Math.floor(rng()*4),mins:[36,36,36,36,36],chem:6}
  })
  const ids=names.map((_,i)=>i)
  const days=Draft.mix([...ids,...ids,...Draft.mix(ids,rng).slice(0,24)],rng)
  // Separate streams prevent adjacent games from replaying the same rolls.
  function gameSeed(index){
   let x=config.seed+Math.imul(index+1,0x9e3779b9)
   x=Math.imul(x^(x>>>16),0x7feb352d)
   x=Math.imul(x^(x>>>15),0x846ca68b)
   return (x^(x>>>16))>>>0
  }
  const prior=new Map()
  const history=(config.phases||[]).map(plan=>({plan,rotation:friendly(s,plan)}))
  const games=days.slice(0,limit).map((id,index)=>{
   const {plan,rotation}=history.find(x=>index<x.plan.end)||{plan:config,rotation:home}
   const rival={...opponents[id]},prev=prior.get(id)
   if(config.v===4&&prev){
    const pts=pos.map((_,i)=>prev.points[i]+prev.points[i+5])
    if(Math.max(...pts)>=25)rival.mark=pts.indexOf(Math.max(...pts))+1
    if(prev.three>=14)rival.defense=1
    else if(prev.fta>=28)rival.defense=2
   }
   const [a,b]=Season.match(rotation,rival,gameSeed(index),true,true,config.engine===13?13:config.v>=3?12:0,{dyn29:config.rules29===1,court27:config.rules29===1,userSide:0,history:[...prior.values()].map(x=>({score:[x],user:true})),noScout:true})
   prior.set(id,a)
   return {id,index,plan,roster:rotation.team,win:a.pts>b.pts,a,b,mark:rival.mark,defense:rival.defense,again:!!prev}
  })
  const wins=games.filter(g=>g.win).length
  return {wins,games,starters,roster:home.team}
 }
 const formText=c=>c.skills.map((v,i)=>v?FormBook.skills[i]+' +'+v:'').filter(Boolean).join(' · ')||'无额外技能'
 const place=c=>['','冠军','亚军','季军'][c.place]||'第 '+c.place+' 名'
 let report=null,filter='ALL',section=0
 const blank=()=>pos.map(()=>0)
 const today=()=>Math.floor((Date.now()+28800000)/86400000)
 function used(){
  const day=today(),q=s?.dynasty?.daily
  let n=q?.day===day?q.count:0
  try{const a=JSON.parse(localStorage.getItem('scout.attempts20'));if(a?.day===day)n=Math.max(n,a.count)}catch{}
  return n
 }
 function makeConfig(t){
  return {v:4,...(!t.live||t.live.rules29===1?{rules29:1}:{}),engine:t.engine??12,line:t.line.slice(),bench:(t.bench||blank()).slice(),mins:(t.mins||pos.map(()=>32)).slice(),attack:t.attack,defense:t.defense,focus:t.focus||0,mark:t.mark||0,seed:Math.imul(today(),0x9e3779b9)>>>0}
 }
 function view(){
  const t=s?.dynasty
  if(!t)return `${PackUI.banner()}<section class="panel crown"><div class="tag">我的球队　/　永久王朝</div><h2>先拿到第一张赛季卡</h2><p>建队后可以免费开一包。完整打完联盟征战，还能带走一名球员。每个位置可以安排一名首发和一名替补，空位由系统补齐。</p><button class="primary" onclick="launch(5)">去卡包中心 →</button></section>`
  const cfg=makeConfig(t.live?t:{...t,engine:13}),cards=League.collection(s).reverse()
  const season=t.live||t.last
  report=section===2&&season?run(s,season,season.end||82):null
  return `<section class="dynasty modernDyn" id="season21" style="--gold29:${Club29.colors[t.look29||0]}"><div class="war"><div><div class="tag">王朝联赛　/　82 场</div><h2>${esc(s.name)}</h2>${Club29.badge(t)}<small>最佳 ${t.best} 胜　·　${cfg.line.filter(Boolean).length} 名首发　·　${cfg.bench.filter(Boolean).length} 名替补</small></div><div class="warinfo"><button class="primary challenge" onclick="Dynasty.confirmPlay()" ${!t.live&&used()>=3?'disabled':''}>${t.live?'本季战报':used()>=3?'今日挑战已用完':'挑战 73 胜 →'}</button><small>今日剩余 ${Math.max(0,3-used())} / 3 次　·　北京时间 0 点刷新</small></div></div>
  ${status21(t)}<div class="switch20">${['我的球队','球员库 · '+cards.length,'赛季数据','王朝年鉴'].map((n,i)=>`<button class="${section===i?'selected':''}" onclick="Dynasty.switchTo(${i})">${n}</button>`).join('')}<button onclick="Dynasty.rules()">规则</button></div>
  ${section===3?Club29.history(t):section===0?rosterView(cfg):section===1?vault(cards,cfg):report?(!t.live&&t.history29?.length?Club29.honors(t.history29[0]):"")+results(season):'<section class="panel">完成首次挑战后，这里会显示十人场均数据和逐场比分。</section>'}</section>`
 }
 function switchTo(i){section=i;filter='ALL';launch(2)}
 function rosterView(cfg){
  const rotation=friendly(s,cfg),a=Season.profile(rotation.team.slice(0,5))
  const attacks=cfg.engine===13?Season.atk:Season.atk.slice(0,4),defenses=cfg.engine===13?Season.def:Season.def.slice(0,4)
  return Club29.court(cfg)+`   <section class="panel"><h3>比赛计划</h3><div class="plans20">${['attack','defense','focus','mark'].map((k,i)=>`<label>${['进攻','防守','主攻位置','重点盯防'][i]}<select onchange="Dynasty.plan('${k}',this.value)">${(i===0?attacks:i===1?defenses:['自动分配',...Draft.cn]).map((v,j)=>`<option value="${j}" ${cfg[k]===j?'selected':''}>${v}</option>`).join('')}</select></label>`).join('')}</div>
   <p>首发有 ${a.space} 个外线威胁　·　${a.fit.link?'传切生效':'传切未激活'}　·　${a.fit.crowd?'球权拥挤':'球权正常'}</p><small>主攻位置会得到更多出手。盯防压低目标效率，也会放空其他位置。</small></section>`
 }
 function origin(c){
 const entry=c.index>0?s.ledger[c.index]:null
 const date=entry?.at??s.packs?.[-1-c.index]?.acquiredAt
 const price=entry?.summary?.kept?.draftPrice
 return (Number.isSafeInteger(date)&&date>0&&date<8640000000000000?new Date(date).toLocaleDateString('zh-CN'):'获得日期未记录')+(Number.isSafeInteger(price)?' · 本局选秀价 '+price/10000+' 万':'')
 }
 function vault(cards,t){
  return `<section class="panel" id="vault"><div class="split"><h3>球员库</h3><select aria-label="筛选位置" onchange="Dynasty.pick(this.value)">${['ALL',...pos].map(k=>`<option value="${k}" ${filter===k?'selected':''}>${k==='ALL'?'全部位置':k}</option>`).join('')}</select></div><p>这里保留所有带出和开包获得的赛季卡。同一人只能上一个赛季版本。</p><div class="vaultGrid">${cards.filter(c=>filter==='ALL'||c.p.pos===filter).map(c=>`<article class="dynCard"><div class="flex">${Kit.mini(c)}<div><strong>${c.p.name}</strong><small>${c.p.pos} · ${Draft.season(c.row.year)} · ${c.row.rating??'—'} · ${t.line.includes(c.index)?'首发':t.bench.includes(c.index)?'替补':'未上场'}</small></div></div><p>${c.pack?c.pack+'包':place(c)+'带出 · 强化 +'+c.stars} · ${formText(c)}</p><small>${origin(c)}</small><button class="bio29" onclick="Club29.bio(${c.index})">生涯与版本对比</button><div class="actions"><button onclick="Dynasty.equip(${c.index})">${t.line.includes(c.index)?'撤下首发':'设为首发'}</button><button onclick="Dynasty.equip(${c.index},true)">${t.bench.includes(c.index)?'撤下替补':'设为替补'}</button><button class="link" onclick="Arena.detail(${c.p.i},${c.row.year})">档案</button></div></article>`).join('')||'这个位置还没有球员。'}</div></section>`
 }
 function choose(i){
  const cards=League.collection(s).filter(c=>c.p.pos===pos[i%5])
  popup(Draft.cn[i%5]+' · '+(i<5?'首发':'替补'),`<p>同一位置的首发与替补可以互换。选择同一人的其他赛季会撤下旧版本。</p>${cards.map(c=>`<button class="slot20" onclick="Dynasty.equip(${c.index},${i>=5},true)">${Kit.mini(c)}<span>${c.p.name}　${Draft.season(c.row.year)} · ${c.row.rating??'—'}<small>${Draft.role(c)} · ${formText(c)}</small></span></button>`).join('')||'<p>此位置暂无球员，可到卡包中心指定位置开包。</p>'}<div class="actions"><button onclick="Dynasty.clearSlot(${i})">使用系统补位</button><button onclick="launch(5)">卡包中心 ↗</button></div>`)
 }
 function clearSlot(i){const t=League.roster(s);t.bench??=blank();t[i<5?'line':'bench'][i%5]=0;save(t,'已改为系统补位')}
 function equip(k,sub=false,keep=false){
  const c=League.card(s,k),i=pos.indexOf(c.p.pos),t=League.roster(s)
  t.bench??=blank()
  const dest=sub?t.bench:t.line,other=sub?t.line:t.bench
  if(other[i]&&League.card(s,other[i]).p.id===c.p.id)other[i]=dest[i]
  dest[i]=dest[i]===k&&!keep?0:k
  save(t,'轮换已更新')
 }
 function minute(i,m){const mins=makeConfig(s.dynasty).mins;mins[i]=m;save({...s.dynasty,mins},'分钟已保存')}
 function samePlan(){
  const t=s.dynasty,l=t.last,c=makeConfig(t)
  return l&&!l.phases&&Object.keys(c).every(k=>JSON.stringify(l[k])===JSON.stringify(c[k]))
 }
 const stops=[20,41,62,82]
 const nextStop=n=>stops.find(x=>x>n)
 function status21(t){
  const c=t.live
  if(!c)return ''
  const left=82-c.end,goal=Packs.goals.find(x=>x>t.best&&x<=left+c.wins)||73,need=goal-c.wins
  return `<section class="progress21"><div class="split"><b>第 ${c.end} / 82 场　·　${c.wins} 胜 ${c.end-c.wins} 负</b><span>${need>left?'本季最多 '+(c.wins+left)+' 胜':need>0?goal+' 胜还差 '+need+' 场':goal+' 胜已达成'}</span></div>
   <div class="track21">${stops.map(k=>`<i class="${c.end>=k?'done':''}">${k}</i>`).join('')}</div>
   <div class="actions"><button class="primary" onclick="Dynasty.play(true)">打到第 ${nextStop(c.end)} 场 →</button>${c.end<62?'<button onclick="Dynasty.finishNow()">直接打完</button>':''}<button onclick="Dynasty.switchTo(${section===2?0:2})">${section===2?'调整阵容与战术':'查看阶段战报'}</button></div>
   <small>进度已保存。调整从第 ${c.end+1} 场生效，继续本季不再扣次数。</small></section>`
 }
 function finishNow(){
  if(!s.dynasty.live)return
  popup('打完剩余赛程？',`<p>余下 ${82-s.dynasty.live.end} 场沿用当前的轮换和战术，跳过后续调整。</p><button class="primary" onclick="Dynasty.play()">确认打完</button>`)
 }
 function confirmPlay(){
  if(s.dynasty.live)return switchTo(2)
  if(used()>=3)return notify('今日名额已用完')
  if(!s.dynasty.line.some(Boolean))return notify('请先设置一名首发')
  popup('选择赛季节奏',`<p>每天 3 次，当前剩 ${3-used()} 次。开赛扣 1 次，继续同一赛季不扣次数。</p>
   <button class="slot20 primary" onclick="Dynasty.play(true)"><span><b>分段执教　/　先打 20 场</b><small>在第 20、41、62 场后看战报，调整战术和轮换。</small></span></button>
   <button class="slot20" onclick="${samePlan()?'Dynasty.switchTo(2)':'Dynasty.play()'}"><span><b>${samePlan()?'查看相同配置的上次战报':'一键模拟 82 场'}</b><small>${samePlan()?'当天相同配置的完整赛季结果已保存，不扣次数。':'使用当前计划打完整季。'}</small></span></button>`)
 }
 function play(step=false){
  const t={...s.dynasty},previous=t.live,count=used();if(!previous){t.engine=13}
  if(!t.line.some(Boolean))return notify('请先设置一名首发')
  if(!previous&&count>=3)return notify('今日名额已用完')
  if(!previous&&!step&&samePlan())return notify('配置未变化，不扣次数')
  const cfg=makeConfig(t),end=step?nextStop(previous?.end||0):82
  if(previous){
   cfg.seed=previous.seed
   const {phases=[],wins,...plan}=previous
   cfg.phases=[...phases,plan]
  }
  const r=run(s,cfg,end),wins=r.wins
  const daily=previous?t.daily:{day:today(),count:count+1}
  const next={...t,daily}
  let msg='已打完 '+end+' 场，可以调整轮换',improved=false
  if(end<82)next.live={...cfg,end,wins}
  else{
   delete next.live
   next.last={...cfg,wins}
   next.attempts++
   Club29.record(next,r)
   improved=wins>t.best||wins===t.best&&!t.peak
   if(improved)next.peak=next.last
   next.best=Math.max(wins,t.best)
   const prizes=Packs.goals.filter(g=>g>t.best&&g<=wins).length
   msg=prizes?'首次达标，解锁 '+prizes+' 个卡包':improved?'刷新最佳战绩':'赛季结束'
  }
  section=2
  save(next,msg,'season21')
  if(s.dynasty!==next)return
  if(!previous)try{localStorage.setItem('scout.attempts20',JSON.stringify(daily))}catch{}
  if(improved)try{Promise.resolve(Board.push()).catch(()=>{})}catch{}
 }
function feedback(){
  const latest=report.games.at(-1),set=report.games.filter(g=>g.plan===latest.plan)
  const allowed=pos.map((_,i)=>set.reduce((n,g)=>n+g.b.points[i]+g.b.points[i+5],0)/set.length)
  const top=allowed.indexOf(Math.max(...allowed))
  const mark=s.dynasty.mark||0
  return `<section class="panel review21"><div class="split"><h3>阶段复盘</h3><small>第 ${set[0].index+1}–${latest.index+1} 场</small></div>
   <p>对方的<b>${Draft.cn[top]}</b>得分最多，首发与替补合计场均 <b>${allowed[top].toFixed(1)}</b> 分。</p>
   ${allowed.map((v,i)=>`<div class="bar21"><span>${pos[i]}</span><div><i style="width:${Math.max(1,100*v/Math.max(...allowed))}%;background:${i===top?'#ff9859':'#6fa8dc'}"></i></div><b>${v.toFixed(1)}</b></div>`).join('')}
   ${s.dynasty.live?`<div class="actions"><button onclick="Dynasty.adjust(${mark===top+1?0:top+1})">${mark===top+1?'恢复常规盯防':'下一段盯防'+Draft.cn[top]}</button><small>已选　${Draft.cn[mark-1]||'常规盯防'}</small></div><small>重点盯防会给其他位置留出空位。下一段对手会变化。</small>`:''}</section>`
 }
 function adjust(mark){
  const y=scrollY
  plan('mark',mark)
  scrollTo(0,y)
 }
 function splitReport(){
  const phases=report.games.filter((g,i,gs)=>!i||gs[i-1].plan!==g.plan)
  return `<div class="segments21">${phases.map(g=>{
   const games=report.games.filter(x=>x.plan===g.plan),n=games.length
   const wins=games.filter(x=>x.win).length
   const mean=side=>(games.reduce((a,x)=>a+x[side].pts,0)/n).toFixed(1)
   const p=g.plan
   const margin=(mean('a')-mean('b')).toFixed(1)
   return `<details><summary>第 ${g.index+1}–${g.index+n} 场　${wins} 胜 ${n-wins} 负　<span>场均净胜 ${margin}</span></summary>
   <p>场均得分 ${mean('a')}　失分 ${mean('b')}<br>${Season.atk[p.attack]} · ${Season.def[p.defense]}　主攻 ${Draft.cn[p.focus-1]||'自动'}　盯防 ${Draft.cn[p.mark-1]||'自动'}</p>
   ${stats20(null,games)}</details>`
  }).join('')}</div>`
 }
 function stats20(one,subset){
  const rows=new Map()
  for(const g of one?[one]:subset||report.games){
   g.roster.forEach((c,i)=>{
    const key=(i<5?g.plan.line[i]:g.plan.bench?.[i-5])||'auto'+i
    if(!rows.has(key))rows.set(key,{c,i,starts:0,lines:[]})
    const row=rows.get(key)
    row.starts+=Number(i<5)
    row.lines.push({min:g.a.minutes[i],pts:g.a.points[i],...g.a.stats[i]})
   })
  }
  return `<div class="box20"><table><thead><tr>${['球员','场次','首发','分钟','得分','篮板','助攻','抢断','盖帽','失误','正负值','命中率'].map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${[...rows.values()].map(({c,i,starts,lines})=>{
   const sum=k=>lines.reduce((a,x)=>a+x[k],0)
   return `<tr><td>${c.row?c.p.name:'系统补位'}<small>${pos[i%5]} · ${c.row?Draft.season(c.row.year):i<5?'首发':'替补'}</small></td><td>${lines.length}</td><td>${starts}</td>${['min','pts','reb','ast','stl','blk','to','pm'].map(k=>`<td class="${k==='pts'?'positive':''}">${(sum(k)/lines.length).toFixed(1)}</td>`).join('')}<td>${sum('fga')?(100*sum('fg')/sum('fga')).toFixed(1)+'%':'—'}</td></tr>`
  }).join('')}</tbody></table></div>`
 }

 function results(last){
  const w=report.wins
  const diff=report.games.reduce((n,g)=>n+g.a.pts-g.b.pts,0)/report.games.length
  const close=report.games.filter(g=>Math.abs(g.a.pts-g.b.pts)<=5)
  return `<section class="panel" id="dynResult"><div class="actions secondary21">${s.dynasty.peak?'<button class="primary" onclick="Duel19.share()">分享最佳阵容</button>':''}<button onclick="launch(7)">排行榜与好友对战 ↗</button></div><div class="split"><div><div class="tag">${last.end?"进行中":"赛季结束"}　/　${Season.atk[last.attack]} · ${Season.def[last.defense]}</div><h2>${w} 胜 ${report.games.length-w} 负</h2></div><b class="positive">${report.games.length-w>9?"已无缘 73 胜":w>=73?'挑战成功':'还差 '+(73-w)+' 胜'}</b></div>
   <p>场均净胜 ${diff.toFixed(1)} 分　·　5 分内比赛 ${close.filter(g=>g.win).length} 胜 ${close.filter(g=>!g.win).length} 负</p>
   <small>按实际出场次数计算场均。展开阶段查看当时的战术和轮换。</small>
   ${splitReport()}${feedback()}<h3>赛季场均 · 含加时</h3>${stats20()}<h3>逐场战绩</h3><div class="winGrid">${report.games.map((g,i)=>`<button class="${g.win?'win':'loss'}" onclick="Dynasty.game(${i})" title="${names[g.id]} · ${g.a.pts} – ${g.b.pts}" aria-label="第 ${i+1} 场 ${g.win?'胜':'负'}">${i+1}</button>`).join('')}</div>
   <small>蓝色为胜，橙色为负。点场次看比分和球员表现。</small></section>`
 }
 function game(i){
  const {id,win,a,b,defense,mark,again}=report.games[i]
  popup('第 '+(i+1)+' 场 · '+names[id],`<h2 class="${win?'positive':'negative'}">${win?'胜':'负'}　${a.pts} – ${b.pts}</h2><p>${a.q.map((n,j)=>n+'–'+b.q[j]).join('　')}</p>
   <p>${again?'再次交手':'首次交手'} · 对方${Season.def[defense]}${mark?' · 重点盯防我方'+Draft.cn[mark-1]:''}</p>
   ${stats20(report.games[i])}`)
 }
 function save(next,msg,anchor){
  const y=scrollY;commit(()=>League.save({...s,dynasty:next}),2,msg);if(!anchor)scrollTo(0,y)
  if(anchor)document.getElementById(anchor)?.scrollIntoView({block:'start'})
 }
 function plan(k,value){save({...s.dynasty,engine:s.dynasty.live?.engine??13,[k]:Number(value)},'战术已保存')}
 function pick(k){section=1;filter=k;launch(2);document.getElementById('vault')?.scrollIntoView({block:'start'})}
 function rules(){
  popup('王朝挑战规则','<p>新版挑战采用错峰轮换与修正后的防守、犯规和空间计算。旧赛季按原规则续赛，跨版本最佳战绩保留。分段执教在第 20、41、62 场后暂停，调整只影响后面的比赛。开赛扣一次，刷新或跨日继续不再扣次数。本机每天可挑战 3 次，北京时间零点更新赛程。同日对阵与随机种子固定，便于比较战术。同一对手再次交手，会针对上次单位置合计 25 分以上的最高得分点调整盯防，并根据三分与罚球调整防守。29 支模拟队按历史赛季混合生成，强队会配备更强的第二阵容。我方空位使用轮换样本均值。</p><p>每位球员只能选一个赛季版本。首发可打 24 至 40 分钟，剩余时间由替补上场，沿用征战中的空间、球权、攻防战术和回合模拟，挑战期间没有伤停、交易或额外成长。</p><p>前四名分别获得 4、3、2、1 级王朝加成，提升投篮、组织与防守。带出的技能也会生效。历史 2K 评分保持原样。重复卡单独收藏，加成不叠加。</p><p>首次达到 41、50、60、73 胜，各送一个对应档位卡包。保留个人最佳胜场和最近一次的逐场记录。</p>')
 }
 function friendly(club,cfg){
  League.rotation(club,cfg)
  return {team:[...lineup(club,cfg.line),...(cfg.bench?lineup(club,cfg.bench):current.reserves)],attack:cfg.attack,defense:cfg.defense,mins:cfg.mins||[36,36,36,36,36],focus:cfg.focus||0,mark:cfg.mark||0,chem:6}
 }
 return {adjust,finishNow,switchReset(){section=s?.dynasty?.live?2:0},switchTo,confirmPlay,clearSlot,minute,choose,friendly,compare,view,play,pick,equip,plan,game,rules,run,clearFilter(){section=0;filter='ALL'}}
})()


