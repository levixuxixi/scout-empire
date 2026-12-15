'use strict'
const Lab=(()=>{
 const short=c=>c.p.name.split('·').at(-1)
 const slotName=n=>n?Draft.cn[n-1]:'自动'
 const signed=n=>(n>0?'+':'')+n.toFixed(1)
 const first=Tactics.starter
 // 试验场保留旧版 12 号引擎与旧 4 种战术，避免把新战术名称套到旧语义上。
 const atk=Season.atk.slice(0,4),def=Season.def.slice(0,4)
 const options=(values,current,fn)=>values.map((x,i)=>`<button aria-pressed="${i===current}" onclick="${fn(i)}">${x}</button>`).join('')
 function group(side,active,k,lab){
  const labels=[k==='focus'?'自动分配':'常规对位',...first(side).map((c,i)=>`<small>${Draft.positions[i]}</small>${short(c)}`)]
  const action=i=>lab?`Lab.change('${k}',${i})`:`SeasonUI.update('${k}',${i})`
  return `<div class="posButtons">${options(labels,active||0,action)}</div>`
 }
 function read(a,b){
  const five=first(a),p=Season.profile(five),q=Season.profile(first(b)),o=Tactics.shape(p),d=Tactics.shape(q)
  const tips=[]
  if(o.relay)tips.push(short(five[o.shooter])+' 的外线牵制与 '+short(five[o.hub])+' 的前场策应形成配合，夹击时更容易找到空位。')
  if(a.focus){
   const i=a.focus-1
   if(b.mark===a.focus)tips.push('主攻点正被重点盯防，转移球可利用弱侧空位。')
   else if(p.m[i].shots<11)tips.push(short(five[i])+' 平时出手较少，增加球权会抬高失误风险。')
   else tips.push('优先通过'+Draft.cn[i]+'终结，轮换球员上场后继续执行。')
  }
  if(a.attack===3)tips.push(o.screen?'后卫和内线能打出挡拆配合。':'挡拆缺少高助攻持球人或高效终结的内线。')
  if(a.attack===1&&p.space<3)tips.push('外线威胁不足三人，强投三分容易被干扰。')
  if(d.rim>=3)tips.push('对方两名内线的封盖威胁较大，强攻篮下会受干扰。')
  if(d.wing>=4.1)tips.push('对方侧翼协防强，外线出手空间受限。')
  if(a.defense===3&&d.relay)tips.push('对手有前场策应，夹击可能漏掉射手。')
  if(p.fit.crowd)tips.push('多名高出手球员同时在场，球权冲突降低效率。')
  if(!tips.length)tips.push('选择主攻位置可集中球权。重点盯防能限制一个位置，但会让其余位置获得更多空间。')
  return tips
 }
 function explain(){
  popup('对位如何影响比赛',`<p>球权按位置分配。主攻位的终结权重乘 1.8，低用量球员被迫主攻时效率下降、失误增加。替补登场后接过同一任务。</p><p>重点盯防降低目标位置的终结权重和命中率，增加失误，其他位置则更容易获得机会。侧翼协防由分卫、小前锋和大前锋的抢断与盖帽估计。内线护筐参考大前锋和中锋的封盖。</p><p>有高产射手搭配前场策应点时，手递手配合提高终结效率并缓解夹击。射手需模拟场均三分出手至少 5 次、修正命中率至少 35.5%。另一位内线需场均助攻至少 4.5 次、终结量不超过 17。</p><p>高位挡拆需要外线至少 6 次助攻、内线修正两分命中率高于 53% 且两分终结量至少 4。终结量以投篮加 0.44 倍罚球估算。每四分钟根据场上五人重算。</p><small>以上阈值与效果是游戏规则。历史赛季数据用于估算能力，不能代替真实逐回合对位数据。</small>`)
 }
 function plan(a,b){
  return `<section class="panel matchPlan"><div class="split"><h3>对位布置</h3><button class="link" onclick="Lab.explain()">规则说明 ↗</button></div>
   ${b.signal?`<div class="adjustment">系列赛变阵　${b.signal}</div>`:''}
   <div class="planCols"><div><strong>我方主攻</strong><small>球权跟随位置</small>${group(a,a.focus,'focus')}</div>
   <div><strong>重点盯防</strong><small>对手 · ${atk[b.attack]} / ${def[b.defense]}</small>${group(b,a.mark,'mark')}</div></div>
   <p>${read(a,b).slice(0,3).join(' ')}</p></section>`
 }
 function report(g){
  const [a,b]=g.score.map(t=>t.tactics)
  if(!a||!b)return ''
  const max=Math.max(1,...a.slots.concat(b.slots).map(x=>x.points))
  const labels=(t,i)=>[t.focus===i+1?'主攻':'',t.opposingMark===i+1?'被盯防':''].filter(Boolean).join(' · ')
  const line=(t,i)=>{const x=t.slots[i];return `<div><span>${labels(t,i)}</span> ${x.plays} 回合 · ${x.lost} 失误 <b>${x.points} 分</b><i><em style="width:${100*x.points/max}%"></em></i></div>`}
  const delta=a.slots.map((r,i)=>r.points-b.slots[i].points)
  const i=delta.indexOf(g.win?Math.max(...delta):Math.min(...delta))
  const assigned=a.mark?b.slots[a.mark-1]:null
  const stop=assigned?'重点盯防的'+slotName(a.mark)+'在 '+assigned.plays+' 回合内得到 '+assigned.points+' 分，出现 '+assigned.lost+' 次失误。':''
  const note=a.relay?'我方前场策应与射手同场 '+a.relay+' 回合，得到 '+a.relayPoints+' 分。':''
  return `<section class="panel slotReport"><div class="split"><h3>对位复盘</h3><button class="link" onclick="Lab.explain()">统计说明 ↗</button></div>
  <p>${Draft.cn[i]}回合得分${delta[i]>=0?'领先':'落后'} ${Math.abs(delta[i])} 分。${stop}${note}${a.attack===3?'挡拆条件满足 '+a.screen+' 回合。':''}</p>
  <div class="split slotHead"><strong>我方 · ${atk[a.attack]} / ${def[a.defense]}</strong><strong>对方 · ${atk[b.attack]} / ${def[b.defense]}</strong></div>
  ${Draft.cn.map((p,i)=>`<div class="slotBattle">${line(a,i)}<strong>${p}</strong>${line(b,i)}</div>`).join('')}
  <small>每次进攻按最先终结或失误的位置统计，含替补和该回合补篮得分。球员个人得分另按实际得分人计算。</small></section>`
 }
 const tests=[
  {name:'水花与追梦',a:[[0,2016],[1,2016],[98,2022],[15,2016],[20,2021]],b:[[9,2015],[7,2019],[13,2019],[16,2018],[27,2011]],def:3,atk:3,tip:'对手夹击持球人。先将 B 设为基准，再换下格林，观察前场策应对破夹击的影响。'},
  {name:'冲击双塔',a:[[75,2011],[74,2009],[5,2013],[4,2020],[66,2000]],b:[[64,2021],[49,2024],[12,2017],[67,2003],[36,2025]],def:2,atk:2,tip:'对手收缩禁区。试着换上射手、改打外线，再与强攻内线比较。'},
  {name:'球权争夺',a:[[8,2017],[65,2006],[76,2013],[24,2014],[17,2023]],b:[[31,2024],[1,2016],[6,2017],[15,2016],[2,2023]],def:1,atk:1,tip:'多个得分手都需要球权。试试换上低出手球员，把主攻交给一位核心。'}
 ]
 const bench=[[28,2012],[78,2008],[30,2015],[26,2007],[51,2024]]
 const awayBench=[[81,2013],[29,2013],[89,2022],[63,2023],[62,2022]]
 let test,base,home,away,ref,now,batch
 function card([id,year]){
  const p=Draft.people[id],row=p.seasons.find(x=>x.year===year)
  return {p,row,m:Exhibition.metrics({p,row})}
 }
 function lineup(a,b,attack,defense){
  return {team:a.concat(b).map(card),attack,defense,focus:0,mark:0,chem:4,mins:[36,36,36,36,36]}
 }
 function open(i=0){
  if(modal.open)modal.close()
  test=i;const t=tests[i]
  base=lineup(t.a,bench,0,0)
  away=lineup(t.b,awayBench,t.atk,t.def)
  batch=0
  home={...base,team:base.team.slice(),attack:i===0?1:2,defense:i===2?1:2}
  main.innerHTML=`<div class="courtLab"><div class="top"><h1>战术试验场</h1><small class="right">免费 · 不影响存档 · 旧版 12 号引擎</small><button class="link" onclick="launch()">返回大厅</button></div><div class="labScenario">${options(tests.map(x=>x.name),test,n=>'Lab.open('+n+')')}</div><div id="labBody"></div></div>`
  nav.querySelectorAll('.on').forEach(b=>b.classList.remove('on'))
  render(true);scrollTo(0,0)
 }
 function seed(i){
  return Math.imul(1+batch*1000+test*100000+i,0x85ebca6b)>>>0
 }
 function run(cfg){
  const total={wins:0,scored:0,allowed:0,three:0,lost:0,diff:0}
  for(let i=0;i<100;i++){
   const [a,b]=Season.match(cfg,away,seed(i),true,true,12)
   total.wins+=Number(a.pts>b.pts)
   total.scored+=a.pts;total.allowed+=b.pts;total.three+=a.three;total.lost+=a.to
  }
  for(const k of ['scored','allowed','three','lost'])total[k]/=100
  total.diff=total.scored-total.allowed
  return total
 }
 function summary(cfg){
  return atk[cfg.attack]+' · '+def[cfg.defense]+' · '+(reviewLine(cfg)||'自动分配 / 常规对位')
 }
 function rosters(team=0){
  const views=[home,away,base],side=views[team]
  const list=(label,group)=>`<h3>${label}</h3>${group.map(c=>{
   const x=c.m,r=c.row
   const three=r.box[9]?(100*r.box[8]/r.box[9]).toFixed(1)+'%':'—'
   return `<div class="rosterEntry">${Kit.mini(c)}<div><button class="link" onclick="Arena.detail(${c.p.i},${r.year})">${c.p.name} ↗</button> <small>${Draft.season(r.year)} · ${c.p.pos}</small>
    <small>${Draft.role(c)}　${x.pts.toFixed(1)} 分 / ${x.orb.toFixed(1)} 板 / ${x.ast.toFixed(1)} 助</small>
    <small>三分 ${three}　抢断 ${x.stl.toFixed(1)}　盖帽 ${x.blk.toFixed(1)}</small></div></div>`
  }).join('')}`
  popup('阵容对照',`<div class="labScenario">${options(['B 调整后','对手','A 基准'],team,i=>'Lab.rosters('+i+')')}</div><small>下列数据为所选赛季常规赛场均表现。点击球员姓名查阅赛季档案。</small>${list('首发 · 每人 36 分钟',first(side))}${list('替补 · 每人 12 分钟',side.team.slice(5))}`)
  modal.scrollTop=0
 }
 function reviewLine(t){
  if(!t.focus&&!t.mark)return ''
  return [t.focus?'主攻'+slotName(t.focus):'',t.mark?'盯防'+slotName(t.mark):''].filter(Boolean).join(' · ')
 }

 function chart(){
  const diff=now.wins-ref.wins
  return `<section class="panel labResult"><div class="split"><div class="tag">同条件对照　/　100 场</div><button class="link" onclick="Lab.sample()">换一批 ↻</button></div>
   <div class="labWins" aria-live="polite"><b>${now.wins}</b> 胜 <span class="${diff>=0?'positive':'negative'}">${!diff?'持平':(diff>0?'多赢 ':'少赢 ')+Math.abs(diff)+' 场'}</span></div>
   ${[ref,now].map((r,i)=>`<div class="labMeter"><b>${i?'B':'A'}</b><i><em style="width:${r.wins}%"></em></i>${r.wins} 胜</div>`).join('')}
   <div class="compareRows">${[['单场均值','A · 基准','B · 调整后'],...['diff','scored','allowed','three','lost'].map((k,i)=>[['净胜分','得分','失分','三分命中','失误'][i],...([ref,now].map(r=>k==='diff'?signed(r[k]):r[k].toFixed(1)))])].map(r=>`<div>${r.map(x=>'<span>'+x+'</span>').join('')}</div>`).join('')}</div>
   <small>A 阵容　${first(base).map(short).join(' / ')}<br>${summary(base)}</small>
   <div class="actions"><button onclick="Lab.saveBase()">将 B 设为基准</button><button class="primary" onclick="Lab.watch()">看首场复盘 ↓</button></div>
   <small>两套方案使用相同的 100 组回合随机数。固定轮换与磨合，不累计伤病、疲劳或成长。结果仅供游戏内比较。</small></section>`
 }
 function render(reset=false){
  if(reset)ref=run(base)
  now=run(home)
  $('#labBody').innerHTML=`<p class="labTip">${tests[test].tip}</p><button class="compactLab" onclick="document.querySelector('.labResult').scrollIntoView({block:'start'})"><span>A　${ref.wins} 胜</span><b>B　${now.wins} 胜</b><span>查看对照 ↓</span></button><div class="labGrid">
  <section class="panel labSetup"><div class="split"><h3>B　调整首发</h3><button class="link inspectTeam" onclick="Lab.rosters()">双方阵容 ↗</button></div>
  <small>点击球衣交换同位替补</small><div class="swapStarters">${first(home).map((c,i)=>`<button onclick="Lab.swap(${i})" title="${c.p.name} · ${Draft.season(c.row.year)}"><small>${c.p.pos} · ${c.row.year}</small>${Kit.shirt(c.row)}<b>${short(c)}</b><small>⇄ ${short(home.team[i+5])}</small></button>`).join('')}</div>
  <div class="split"><strong>进攻</strong><small>对手 · ${def[away.defense]}</small></div><div class="labModes">${options(atk,home.attack,i=>"Lab.change('attack',"+i+")")}</div>
  <div class="split"><strong>防守</strong><small>对手 · ${atk[away.attack]}</small></div><div class="labModes">${options(def,home.defense,i=>"Lab.change('defense',"+i+")")}</div>
  <strong>我方主攻</strong>${group(home,home.focus,'focus',true)}
  <strong>重点盯防</strong>${group(away,home.mark,'mark',true)}
  <div class="labRead">${read(home,away).join(' ')} <button class="link" onclick="Lab.explain()">规则说明 ↗</button></div>
  </section>${chart()}</div><div id="labReport"></div>`
 }
 function change(k,v){home[k]=v;render()}
 function swap(i){
  const t=home.team
  ;[t[i],t[i+5]]=[t[i+5],t[i]]
  render()
 }
 function saveBase(){base={...home,team:home.team.slice()};ref=now;render();notify('当前方案已设为基准 A')}
 function sample(){batch++;render(true)}
 function watch(){
  const score=Season.match(home,away,seed(0),true,true,12)
  $('#labReport').innerHTML=`<div class="war"><div><div class="tag">B 方案　/　第 1 场</div><h2>${score[0].pts} – ${score[1].pts}</h2></div><button onclick="scrollTo(0,0)">返回调整 ↑</button></div>`+report({score,win:score[0].pts>score[1].pts})
  $('#labReport').scrollIntoView({block:'start'})
 }
 return {rosters,plan,report,explain,open,change,swap,saveBase,sample,watch}
})()
