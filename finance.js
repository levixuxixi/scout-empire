'use strict'
const Finance=(()=>{
 const fmt=v=>Number((v/10000).toFixed(4))+' 万'
 const sign=n=>(n>0?'+':'')+fmt(n)
 const tint=n=>n>=0?'positive':'negative'
 const title={won:'达标',lost:'未达标',open:'暂扣中',selected:'下场生效'}
 function info(){
  popup('征战收支规则',`<p>${Economy.rules}</p><p>${Economy.exitRules}</p><p>${Economy.goals}</p><p>局内现金与奖金分开记账。选秀留款在十人签齐后解锁。局内剩余现金加可兑现奖金、返款和名次奖就是带回金额，保底补助另计。</p>`)
 }
 function holdControl(n,cap,value,id,fn){
  const max=Math.floor(Math.min(n,cap)/100000)*100000
  const amount=Math.min(max,Math.max(0,value))
  return `<div class="holdControl"><div class="split"><label for="${id}">留给赛季运营</label><b id="holdLabel">${fmt(amount)}</b></div>
   <input id="${id}" type="range" step="100000" min="0" max="${max}" value="${amount}" oninput="${fn}" ${!max?'disabled':''}>
   <small>签满十人后解锁，可用于交易、恢复和更衣室事件。选秀期间可调整。</small></div>`
 }
 function entry(n,value=0){
  if(!n)return ''
  const grant=League.grantFor(s.cash,n)
  return holdControl(n,n+grant-1000000,value,'hold','Finance.entryChange()')+'<div id="entryRisk"></div>'
 }
 function entryChange(){
  if(!$('#hold'))return
  const n=+$('#amount').value,hold=+$('#hold').value,grant=League.grantFor(s.cash,n)
  mark302(n,hold);$('#holdLabel').textContent=fmt(hold)
  $('#entryRisk').innerHTML=`<section class="risk28"><p id="avg302" aria-live="polite">十人平均可用 ${((n+grant-hold)/100000).toFixed(1)} 万 / 人 · 局外保留 ${fmt(s.cash-n)}</p><strong>${n<=3000000?'低投入 · 保现金':n<=7000000?'均衡 · 留后手':'高投入 · 冲击前八'}</strong><p>${n<=3000000?'先保证十人底薪，集中补强一两个位置。':n<=7000000?'首发与替补共用预算，可留出特训和交易资金。':'追高报价不保证晋级。前五胜共奖 500 万，花满前先看回本压力。'}</p><small>若签满额度，第 5 场返款最多 ${fmt(Economy.refund(5,n-hold))}</small></section><div class="budgetRows"><div><small>选秀可用${grant?'（含补贴）':''}</small><b>${fmt(n+grant-hold)}</b></div><div><small>选秀自付上限</small><b>${fmt(n-hold)}</b></div></div>`
 }
 function draft(d){
  return `<div class="holdStrip"><span>已自付 ${fmt(d.paid)}　·　赛季留款 <b>${fmt(d.hold)}</b></span><button class="link" onclick="Arena.changeHold()">调整留款 ↗</button></div>`
 }
 function terms(e){
  return e.contracts.map(t=>`<div class="termLine"><b>第 ${t.day+1}–${t.day+5} 场 · ${title[t.status]}</b><span>${t.wins} 胜 ${t.games-t.wins} 负　${t.status==='selected'?'尚未扣款':t.status==='open'?'还差 '+(3-t.wins)+' 胜 · 暂扣 100 万':sign(t.delta)}</span></div>`).join('')
 }
 function outlook(w){
  const e=w.economy,day=e.played,push=e.targets.includes(day)
  const schedule=Season.schedule.slice(day,day+5).map(pairs=>{
   const id=pairs[0][1],rank=w.standings.findIndex(r=>r.id===id)+1
   const five=Tactics.starter(w.teams[id])
   const shape=Season.profile(five)
   const ace=five[shape.m.findIndex(m=>m.pts===Math.max(...shape.m.map(v=>v.pts)))]
   const style=shape.space>=3?'外线拉开':shape.blk>=4?'内线护筐':shape.ast>=20?'传切配合':'均衡轮换'
   return {id,rank,style,ace}
  })
  const ahead=schedule.filter(o=>o.rank<=8).length
  const diff=Array.from({length:6},(_,n)=>Economy.reward(e.regular+n)-e.base+
    (push?(n>=3?1:-1)*Economy.goal:0)+Economy.refund(day+5,e.signed)-e.rebate)
  const need=diff.findIndex(n=>n>=0)
  return `<details class="outlook"><summary>后五场有 ${ahead} 支前八球队　·　${need<0?'只靠胜奖难追平':need?'至少赢 '+need+' 场能追平当前撤离金额':'不赢球也能追平'}　<span>展开测算</span></summary>
   <div class="swingChart">${diff.map((n,i)=>`<div><small>${i} 胜</small><b class="${tint(n)}">${sign(n)}</b></div>`).join('')}</div>
   <small>相较现在撤离，多打五场的带回差额。按所选合同与${day===5?'第 10 场后撤离返款':'常规赛结束无返款'}计算，不含后续支出、季后赛、名次奖和保底补助。</small>
   ${schedule.map((o,i)=>`<div class="rivalRow"><b>第 ${day+1+i} 场　${Season.names[o.id]}</b><span>暂列第 ${o.rank} 名 · ${o.style}</span><span>${o.ace.p.name}${o.ace.row?' · '+Draft.season(o.ace.row.year):''}</span></div>`).join('')}
   <small>按当前阵容估算风格，列出各队目前首发中赛季场均得分最高者。伤停和轮换会改变实际出场阵容。</small></details>`
 }

 // 独立情景模拟，参数只读已完成的战绩和当前阵容。
 function forecast28(w){
  const day=w.regular,table=w.standings,teams=w.teams
  const power=teams.map((t,id)=>{
   const r=table.find(x=>x.id===id),q=Season.profile(Tactics.starter(t))
   const bench=Season.profile(t.team.slice(5,10))
   const grade=p=>.16*(p.pts-70)+.24*(p.ast-15)+1.1*(p.space-2)+.6*(p.blk-3)
   const share=t.mins.reduce((x,y)=>x+y,0)/240
   const roster=grade(q)*share+grade(bench)*(1-share)
   return (r.diff+roster*7)/(day+7)
  })
  const rng=Draft.random(0x28ab46),n=600,hist=Array(6).fill(0)
  const odds=(i,j)=>1/(1+Math.exp((power[j]-power[i])/9))
  const future=Season.schedule.slice(day).map(round=>round.map(([i,j])=>[i,j,odds(i,j)]))
  let pass=0
  for(let k=0;k<n;k++){
   const wins=teams.map((_,i)=>table.find(r=>r.id===i).w)
   future.forEach((round,z)=>{
    for(const [i,j,p] of round)wins[rng()<p?i:j]++
    if(z===4)hist[wins[0]-w.economy.regular]++
   })
   const tie=rng()
   if(wins.slice(1).filter(v=>v>wins[0]||v===wins[0]&&rng()<tie).length<8)pass++
  }
  return {pass:pass/n,hist:hist.map(x=>x/n),odds:future.slice(0,5).map(r=>r[0][2])}
 }
 // Compare the next five games against the current checkpoint, before aid.
 function margins304(e){
  return Array.from({length:6},(_,wins)=>{
   const blocks=e.blocks.slice()
   blocks[e.played/5]=wins
   const next=Economy.compute({played:e.played+5,blocks,post:0,finish:0,signed:e.signed,targets:e.targets.slice()})
   return next.bonus+next.rebate-e.bonus-e.rebate
  })
 }
 function ladder304(d,w,diff){
  const e=w.economy,net=w.returning-d.budget
  const threshold=base=>{
   const wins=diff.findIndex(v=>base+v>=0)
   return wins<0?'五战全胜仍不足':wins===0?'无需再赢':'至少 '+wins+' 胜'
  }
  return `<section class="ladder304"><b>再打五场 · ${e.targets.includes(e.played)?'冲刺合同':'普通合同'}</b>
  <div><span>不低于现在撤离<strong>${threshold(0)}</strong></span><span>收回整局本金<strong>${threshold(net)}</strong></span></div>
  <details><summary>看 0 至 5 胜的现金差额</summary>
   <table><thead><tr><th>再赢</th><th>比现在撤离</th><th>本局净额</th></tr></thead><tbody>${diff.map((v,i)=>`<tr><td>${i} 场</td><td class="${tint(v)}">${sign(v)}</td><td class="${tint(net+v)}">${sign(net+v)}</td></tr>`).join('')}</tbody></table>
  </details><small>${e.played===5?'按第 10 场撤离计算，已计入届时返款。':'第 15 场仅作账面比较，晋级后还要打季后赛。'}含所选合同，不计未来支出、补助、名次奖及季后赛收入。</small></section>`
 }

 function window28(d,w){
  const e=w.economy,day=e.played,push=e.targets.includes(day),prediction=forecast28(w)
  // tests/priors28.cjs 从基线样本计算，剔除相同种子的重复底薪阵容。
  const records={5:[[0,262],[7,183],[31,151],[49,111],[48,63],[12,14]],10:[[0,173],[0,116],[0,93],[0,83],[7,94],[27,79],[42,69],[31,37],[26,26],[14,14],[0,0]]}
  const [reached,total]=records[day][e.regular]
  const pct=n=>n<.005?'<1%':n>.995?'>99%':Math.round(n*100)+'%'
  const diff=margins304(e)
  const chance=prediction.hist.reduce((a,v,i)=>a+(diff[i]<0?v:0),0)
  const target=prediction.hist.slice(3).reduce((a,b)=>a+b,0)
  const roster=w.teams[0].team,inj=roster.filter(c=>c.form?.out).length,tired=roster.filter(c=>c.form?.fatigue>=35).length
  return `<section class="risk28"><h3>再打五场 <small>情景估算 · 不含未来支出</small></h3>
   ${ladder304(d,w,diff)}<div class="stats28"><div>少带回现金的概率<b>${pct(chance)}</b></div><div>同战绩进前八<b>${total>=30?Math.round(reached/total*100)+"%":"样本不足"}</b></div><div>五场至少三胜<b>${pct(target)}</b></div></div>
   <small>基线模拟中，前 ${day} 场同为 ${e.regular} 胜的 ${total} 局里有 ${reached} 局晋级。不同预算和策略混合，非个人胜率。</small><p>下一场开打放弃返款 <b>${fmt(e.rebate)}</b>。五场全败比现在少带回 ${fmt(-diff[0])}。局内可用 ${fmt(d.left-w.fees+(w.income||0))}，后续无强制运营费。</p>
   <p>伤停 ${inj} 人 · 疲劳达 35 的球员 ${tired} 人。前八名次奖 ${fmt(Economy.placement(8))} 起，冠军名次奖 ${fmt(Economy.placement(1))}。</p>
   <div class="next28">${prediction.odds.map((p,j)=>'<div><small>第 '+(day+j+1)+' 场</small>'+Season.names[Season.schedule[day+j][0][1]]+'<b>胜 '+pct(p)+'</b></div>').join('')}</div>
   <details><summary>估算方法与限制</summary>本队前八情景估算 ${pct(prediction.pass)}，小样本验证中整体偏高。其余概率也仅供参考。按计划分钟加权首发与替补的得分、组织、射手及封盖作为先验，结合已赛净胜分估计强度。独立模拟剩余赛程 600 次，同胜场随机破平。现金比较截至第 ${day+5} 场，计入所选合同和当时返款，不计季后赛、名次奖、补助和额外消费。阵容变化、伤停恢复与未来战术可能改变结果，概率未经玩家数据校准。</details></section>`
 }
 function report28(d,w){
  const spent=d.paid+w.fees,income=w.bonus+w.prize+(w.income||0)+(w.economy?.rebate||0),net=income-spent
  const best=d.picks.map(c=>{
   let pts=0,reb=0,ast=0,n=0
   for(const g of w.games){
    const i=g.a.findIndex(r=>r.p.id===c.p.id&&r.row?.year===c.row.year)
    const x=g.score[0].stats?.[i]
    if(!x||!g.score[0].minutes[i])continue
    n++;pts+=x.pts;reb+=x.reb;ast+=x.ast
   }
   return {c,pts,reb,ast,n,v:(pts+reb+ast)/c.price}
  }).filter(x=>x.n).sort((a,b)=>b.v-a.v)[0]
  return `<section class="risk28"><h3>${w.finish?'经营结算报告':'当前经营快照'}</h3><div class="stats28"><div>总流入<b>${fmt(income)}</b></div><div>总支出<b>${fmt(spent)}</b></div><div>带入回报率<b>${(net/d.budget*100).toFixed(1)}%</b></div></div>
   <p>净收益 ${sign(net)} · 交易现金流入 ${fmt(w.income||0)} · 自付签约 ${fmt(Economy.salary(d))}。回报率按净收益除以带入，未计保底、球员及卡包价值。</p>
   ${best?`<h4>最佳性价比签约 · ${best.c.p.name}　${Draft.season(best.c.row.year)}</h4><p>报价 ${fmt(best.c.price)} · 出战 ${best.n} 场 · 累计 ${best.pts} 分 / ${best.reb} 篮板 / ${best.ast} 助攻。按本队累计三项之和除以原始报价排序，仅比较选秀签约。</p>`:''}
   ${w.finish?'<details><summary>可带出名单 · 结算时选一人</summary>'+w.teams[0].team.map(c=>c.p.name+' '+Draft.season(c.row.year)).join('　')+'</details>':'<small>现在撤离没有带出卡。完赛后可从最终阵容带走一人。</small>'}</section>`
 }

 function decision(d,w,demo=false){
  const e=w.economy
  if(!e||w.finish||![5,10].includes(e.played))return ''
  const day=e.played,selected=e.targets.includes(day)
  const jump=demo?'Finance':'SeasonUI'
  const now=w.returning,net=now-d.budget,aid=demo?0:Math.max(0,1000000-s.cash-now)
  return `<section class="cashGate"><div class="split gateHead"><div><div class="tag">限时撤离　/　第 ${day} 场后</div>
   <h2>现在撤离能带回 ${fmt(now+aid)}</h2><strong class="${tint(net)}">本局净收益 ${sign(net)}</strong></div>
   <button class="exitGate" onclick="${demo?'Finance.exit()':'SeasonUI.show(3)'}">${demo?'立即撤离':'查看撤离结算'} →</button></div>
   <div class="cashParts"><div>局内余额<b>${fmt(d.left-w.fees+(w.income||0))}</b></div><div>可兑现奖金<b>${fmt(w.bonus)}</b></div><div>限时返款 · ${Economy.rate(day)}%<b>${fmt(e.rebate)}</b></div></div>
   <small>仅按选秀自付签约费 ${fmt(e.signed)} 返款，开赛即失效。${demo?'演练不写入俱乐部。':(aid?'带回金额含保底补助 '+fmt(aid)+'，净收益不含补助。':'')+'早退不带出球员或卡包。'}</small>
   <div class="split contractTitle"><b>继续比赛的合同</b><button class="link" onclick="Finance.info()">规则说明 ↗</button></div>
   <div class="contractPair">${[false,true].map((v,i)=>`<button class="contractChoice" onclick="${jump}.contract(${i})" aria-pressed="${v===selected}" ${v&&w.bonus<Economy.goal?'disabled':''}><strong>${v?'冲刺合同':'普通合同'}${selected===v?'　✓':''}</strong><span>${!v?'保留全部胜奖，后续按胜场拿钱。':w.bonus<Economy.goal?'需有 100 万已获胜奖。':'暂扣 100 万，接下来 5 场拿 3 胜，退回并另奖 100 万。'}</span></button>`).join('')}</div>
   <small>${selected?'下一场开打才扣款。未达标或中途撤离损失 100 万。':'开赛前可切换合同。'}${day===5?' 第 10 场后还有一次 20% 返款机会。':' 这是本局最后一次签约返款。'}</small>
   ${d.risk28?window28(d,w):""}${terms(e)}${outlook(w)}</section>`
 }
 function gameNote(w,idx){
  if(!w.economy)return ''
  const day=idx+1,g=w.games[idx],wins=w.games.slice(0,Math.min(idx,15)).filter(t=>t.win).length
  const award=g.win?(day>15?50:wins<5?100:60):0
  const messages=[]
  const start=w.economy.targets.find(x=>day>x&&day<=x+5)
  if(start){
   const won=w.games.slice(start,day).filter(t=>t.win).length
   const lost=day-start-won
   if(day===start+1)messages.push('冲刺开始，暂扣 100 万')
   if(g.win&&won===3&&lost<3)messages.push('冲刺达标，返还 100 万并加奖 100 万')
   else if(!g.win&&lost===3&&won<3)messages.push('冲刺未达标，暂扣的 100 万不再返还')
   else if(won<3&&lost<3)messages.push('剩 '+(start+5-day)+' 场，还差 '+(3-won)+' 胜')
  }
  if(day===w.games.length&&w.economy.rebate)messages.push('现在撤离可返签约费 '+fmt(w.economy.rebate))
  if(!messages.length)return ''
  return `<div class="termLine"><b>本场胜奖 ${award?'+'+award+' 万':'0'}</b><span>${messages.join(' · ')}</span></div>`
 }
 function forecast(d,w){
  const e=w.economy,step=Economy.reward(e.regular+(w.regular<15?1:0),e.post+(w.regular===15?1:0))-e.base
  const net=w.returning-d.budget
  const t=e.contracts.at(-1)
  const note=t?.status==='open'?'冲刺还差 '+(3-t.wins)+' 胜 · 剩 '+(5-t.games)+' 场':w.regular<10?'第 '+(w.regular<5?5:10)+' 场后可返 '+fmt(Economy.refund(w.regular<5?5:10,e.signed)):w.regular<15?'前八名进入季后赛':'打完季后赛领取名次奖'
  return `<div class="forecast"><strong>下场赢球 +${fmt(step)}</strong><span>现在撤离净收益 ${sign(net)}　·　${note}</span><button class="link" onclick="SeasonUI.show(3)">试算盈亏 ↗</button></div>`
 }
 function ledger(q){
  if(q.v!==4)return ''
  return `<br>胜场基础奖金 ${money(q.bonus-q.adjustment)} · 冲刺结算 ${money(q.adjustment)}<br>限时返款 ${money(q.rebate)} · 名次奖金 ${money(q.prize)}<br>交易收入 ${money(q.income||0)} · 净收益 ${money(q.bonus+q.rebate+q.prize+(q.income||0)-q.spent)}`
 }
 // Sandbox uses the same draft and schedule as a real season. It never saves.
 let x,d,w,budget,seed,ended,history
 function start(n=800,newSeed=true){
  if(modal.open)modal.close()
  if(newSeed||seed===undefined)seed=crypto.getRandomValues(new Uint32Array(1))[0]
  budget=n;ended=false;history=[]
  x={...Draft.fresh(),seed,targets:[]}
  const stake=n*10000
  for(let i=0;i<10;i++){
   const pool=Draft.replay(x,stake)
   const grade=c=>{
    const m=Exhibition.metrics(c)
    return m.pts+1.35*m.ast+.75*m.orb+2*(m.blk+m.stl)-m.tov
     -5*Math.abs(c.price/(pool.room/(10-i))-(i<5?1.4:.9))
   }
   const choice=pool.offers.filter(c=>c.price<=pool.spendable).sort((a,b)=>grade(b)-grade(a))[0]
   x.events.push(['pick',pool.offers.indexOf(choice),-1],['next'])
  }
  d=Draft.replay(x,stake);x.fixtures=[];w=Season.restore(d,x)
  nav.querySelectorAll('.on').forEach(b=>b.classList.remove('on'))
  advance()
 }
 function contract(on){
  if(ended||![5,10].includes(w.regular)||on&&w.bonus<Economy.goal)return
  const expanded=!!document.querySelector('.outlook[open]')
  x.targets=x.targets.filter(t=>t!==w.regular)
  if(on)x.targets.push(w.regular)
  w=Season.restore(d,x);paint()
  if(expanded)document.querySelector('.outlook').open=true
 }
 function advance(){
  if(ended||!w||w.finish)return
  if(w.regular)history.push({day:w.regular,net:w.returning-d.budget})
  const goal=w.regular+5
  const f={...w.cfg,engine:13,life:1,live:1}
  while(x.fixtures.length<goal)x.fixtures.push(f)
  w=Season.restore(d,x)
  while(w.regular===15&&!w.finish){
   x.fixtures.push(f);w=Season.restore(d,x)
  }
  ended=!!w.finish;paint();scrollTo(0,0)
 }
 function exit(){if(!ended){ended=true;paint();scrollTo(0,0)}}
 function paint(){
  const e=w.economy,net=w.returning-d.budget,last=history.at(-1)
  main.innerHTML=`<div class="exitDemo"><div class="top"><h1>撤离挑战</h1><small class="right">免费演练 · 不存档</small><button class="link" onclick="launch()">返回大厅</button></div>
   <div class="split budgetSelect"><div>${[400,600,800,1000].map(n=>`<button aria-pressed="${n===budget}" onclick="Finance.start(${n},false)">${n} 万</button>`).join('')}</div><button class="link" onclick="Finance.start(${budget})">换一局 ↻</button></div>
   <small>切换预算会重开本局，保留相同的抽选顺序。系统代选十人、自动比赛，跳过赛季支出。你的任务是决定什么时候撤离。</small>
   <div class="war"><div><div class="tag">自付签约费 ${fmt(e.signed)}　/　带入 ${budget} 万</div><h2>常规赛 ${e.regular} 胜 ${w.regular-e.regular} 负　·　第 ${w.rank} 名</h2><small>首发　${d.team.slice(0,5).map(c=>c.p.name.split('·').at(-1)).join(' / ')}</small></div>
   <div class="winPath">${w.games.map(g=>`<span class="${g.win?'win':'loss'}" title="${g.label} ${g.score[0].pts}–${g.score[1].pts}">${g.win?'胜':'负'}</span>`).join('')}</div></div>
   ${ended?`<section class="panel cashResult"><div class="tag">${w.finish?'完赛 · 第 '+w.finish+' 名':'提前撤离 · 第 '+e.played+' 场后'}</div>
    <h2 class="${tint(net)}">净收益 ${sign(net)}</h2><p>带回 ${fmt(w.returning)}${last?'　·　比上次窗口撤离'+(net===last.net?'持平':(net>last.net?'多带回 ':'少带回 ')+fmt(Math.abs(net-last.net))):''}</p>
    ${[['剩余现金',d.left],['胜场奖金',e.base],['冲刺调整',e.adjustment],['签约返款',e.rebate],['名次奖',w.prize]].map(([k,v])=>`<div class="split stat"><small>${k}</small><b>${fmt(v)}</b></div>`).join('')}
    ${terms(e)}<div class="actions"><button class="primary" onclick="Finance.start(${budget})">再来一局 →</button><button onclick="Finance.start(${budget},false)">重试同一局</button><button onclick="launch(1)">进入正式征战</button></div></section>`:
    decision(d,w,true)+`<div class="split proceed"><small>${last?'第 5 场撤离的净收益为 '+sign(last.net):'你可以立刻撤离，或选择合同继续。'}</small><button class="primary runBlock" onclick="Finance.advance()">${w.regular===5?'继续打 5 场':'继续到赛季结束'} →</button></div>`}
   <details class="panel demoLog"><summary>逐场比分 · ${w.games.length} 场</summary>${w.games.map(g=>`<div class="split stat"><small>${g.label} · ${Season.names[g.opp]}</small><b class="${g.win?'positive':'negative'}">${g.score[0].pts} – ${g.score[1].pts}</b></div>`).join('')}</details></div>`
 }
 return {report28,forecast28,gameNote,entry,entryChange,holdControl,draft,decision,terms,forecast,info,ledger,start,advance,exit,contract}
})()




