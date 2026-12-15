'use strict'
const SeasonUI=(()=>{
 let d,state,w,tab=0,idx=0,move=-1,shopping=-1,key=null
 const team=id=>id===0?esc(s.name):Season.names[id],cash=n=>n%10000===0?n/10000+' 万':money(n)
 const btn=(label,fn,cls='')=>`<button class="${cls}" onclick="SeasonUI.${fn}">${label}</button>`
 const me=()=>w.standings.find(t=>!t.id)
 const short=c=>c.p.name.split('·').at(-1)
 function open(draft,save){
  drill=false;d=draft;state=save;shopping=-1;key=null;w=Season.restore(d,state)
  pane=w.finish?"rival":defaultPane();tab=w.finish?3:0;move=-1;idx=w.games.length-1;render()
 }
 function saveGame(next){
  try{
   const result=Season.restore(d,next)
   if(!drill)s=League.save({...s,run:{...s.run,draft:next}})
   state=next;w=result;return true
  }catch(e){notify(e.message);return false}
 }
 function update(k,v){
  let o=structuredClone(w.cfg)
  o[k]=v
  saveGame({...state,coach:o});render(true)
 }
 function minute(i,n){
  const mins=w.cfg.mins.slice();mins[i]=Number(n);update('mins',mins)
 }
 function exchange(i){
  if(move===-1){move=i;return render(true)}
  let j=move;move=-1
  if(j===i)return render(true)
  const order=w.cfg.order.slice()
  ;[order[i],order[j]]=[order[j],order[i]]
  try{Season.validate({...w.cfg,order})}catch{notify('每名球员只能打原位置或相邻位置');return render(true)}
  update('order',order)
 }
 function keyGame(){
  if(typeof Sim25==='undefined')return notify('新版模拟引擎未加载')
  if(w.finish||w.pending||w.series||w.regular>=15)return notify('当前阶段不能进入关键比赛模式')
  const opp=w.opponent
  if(opp==null)return notify('下一场对手尚未确定')
  const round=w.regular+1,keySeed=((round*100000+opp)>>>0),salt=(state.seed^Math.imul(keySeed,2654435761))>>>0
  const game=Sim25.start(w.teams[0],w.teams[opp],salt,{court27:state.v===9&&[270,280].includes(state.revision),userSide:0,history:w.games.filter(g=>g.user),fixture:{engine:13}})
  game.runTo('half')
  key={game,opp,round,stage:'half',coach:{attack:w.cfg.attack,defense:w.cfg.defense,focus:w.cfg.focus||0,mark:w.cfg.mark||0},team:w.teams[0].team.slice(),mins:w.cfg.mins.slice(),snap:game.snapshot()}
  render()
 }
 function keySet(k,v){
  if(!key)return
  key.coach[k]=Number(v)||0
  render(true)
 }
 function keySwap(i){
  if(!key||key.stage==='end')return
  ;[key.team[i],key.team[i+5]]=[key.team[i+5],key.team[i]]
  render(true)
 }
 function keyContinue(){
  if(!key||key.stage==='end')return
  const d={...key.coach,team:key.team.map(c=>Sim25.key(c)),mins:key.mins.slice()}
  try{key.game.decide(d)}catch(e){return notify(e.message)}
  if(key.stage==='half'){key.game.runTo('q3');key.stage='q3'}
  else if(key.stage==='q3'){key.game.runTo('clutch');key.stage='clutch'}
  else{key.game.runTo('end');key.stage='end'}
  key.snap=key.game.snapshot()
  render()
 }
 function keyFinish(){
  if(!key||key.stage!=='end')return
  const fixture={...w.cfg,rest:w.cfg.rest,live:1,engine:13,life:1,sim:{decisions:key.game.decisions}}
  const next={...state,coach:{...w.cfg},fixtures:[...(state.fixtures||[]),fixture]}
  const ok=saveGame(next)
  if(!ok)return
  key=null;idx=w.games.length-1;tab=2;render()
 }
 function keyCancel(){
  if(!key)return
  key=null;render()
 }
 function keyView(){
  const s=key.snap,st=key.stage,label=st==='half'?'半场':st==='q3'?'第三节结束':st==='clutch'?'最后 6 分钟':'终场'
  const score=`${s.score[0]} : ${s.score[1]}`
  const stageBtn=st==='end'?btn('保存赛果并复盘 →','keyFinish()','primary'):btn(st==='half'?'进入第三节 →':st==='q3'?'进入第四节 →':'进入最后 6 分钟 →','keyContinue()','primary')
  const lineup=Draft.cn.map((n,i)=>`<div class="keyPair"><div><small>${n} · 首发</small><b>${key.team[i].p.name}</b></div><button class="link" onclick="SeasonUI.keySwap(${i})">换 ${key.team[i+5].p.name} ↕</button><div><small>替补</small><b>${key.team[i+5].p.name}</b></div></div>`).join('')
  const choices=(values,active,k)=>values.map((x,i)=>`<button class="${active===i?'selected':''}" onclick="SeasonUI.keySet('${k}',${i})">${x}</button>`).join('')
  return `<section class="season keyGame"><div class="split seasonHead"><div><div class="tag">关键比赛模式 · 第 ${key.round} 场</div><h2>对阵 ${team(key.opp)}</h2><small>${label} · 当前 ${score}</small></div><div>${btn('退出关键比赛','keyCancel()','link')}</div></div>
   <div class="keyScore"><div><small>我方</small><b>${s.score[0]}</b></div><div><small>节比分</small><strong>${s.q[0].map((n,i)=>n+'–'+s.q[1][i]).join('　')}</strong></div><div><small>对手</small><b>${s.score[1]}</b></div></div>
   ${st==='end'?`<section class="panel"><h3>比赛结束</h3><p>比赛已经按实际发生的回合结算，继续调整不会重新随机。保存后进入正式赛程复盘。</p>${stageBtn}</section>`:`<section class="panel keyCoach"><div class="split"><h3>${label}调整</h3><small>调整只影响尚未发生的回合</small></div>
    <div class="keyBlock"><strong>进攻战术</strong><div class="keyChoices">${choices(Season.atk,key.coach.attack,'attack')}</div></div>
    <div class="keyBlock"><strong>防守战术</strong><div class="keyChoices">${choices(Season.def,key.coach.defense,'defense')}</div></div>
    <div class="keyBlock"><strong>主攻点</strong><div class="keyChoices">${choices(['自动',...Draft.cn],key.coach.focus,'focus')}</div></div>
    <div class="keyBlock"><strong>重点盯防</strong><div class="keyChoices">${choices(['自动',...Draft.cn],key.coach.mark,'mark')}</div></div>
    <div class="keyBlock"><strong>阵容调整</strong><small>点“换”调整同位置首发/替补；已发生回合不会改变。</small>${lineup}</div>
    <div class="split keyActions"><small>${s.leaders[0]?.map(x=>x.name+' '+x.pts+' 分').join(' / ')||''}</small>${stageBtn}</div></section>`}
   <small>关键比赛使用与快速模拟相同的随机种子和回合日志；你只决定暂停后的战术与轮换。</small></section>`
 }
 function play(n=1){
  if(w.finish||tab!==0)return
  if(w.pending&&pane!=='story'){openPane('story');return}
  const fixtures=(state.fixtures||[]).slice()
  let count=w.series?1:Math.min(n,5-w.regular%5)
  const start=fixtures.length
  if(state.v>=5){
   const next=Stories.schedule(state.seed).find(day=>day>start)
   if(next)count=Math.min(count,next-start)
  }
  const coach={...w.cfg,rest:null}
  for(let j=0;j<count;j++)fixtures.push({...w.cfg,rest:j===0?w.cfg.rest:null,live:1,engine:state.v>=5?13:undefined,life:state.v>=5?1:undefined})
  if(count>1){
   const test=Season.restore(d,{...state,coach,fixtures})
   const stop=test.games.findIndex((g,i)=>i>=start&&g.events?.some(e=>e.kind==='injury'||e.kind==='tired'))
   if(stop>=start&&stop+1<fixtures.length){
    fixtures.length=stop+1
    notify('连打已暂停，请检查球员状态')
   }
  }
  if(!saveGame({...state,coach,fixtures}))return
  idx=w.games.length-1;move=-1;shopping=-1;tab=2;render()
 }
 function show(t,i){
  if(t===0)pane=defaultPane();tab=t;move=-1
  if(i!==undefined)idx=i
  render()
 }
function tradeCenter(){launch(8)}
 function render(stay=false){
  if(drill){main.innerHTML=drill==='room'?roomView():trialView();if(!stay)scrollTo(0,0);return}
  if(key){main.innerHTML=keyView();if(!stay)scrollTo(0,0);return}
  let record=me(),fin=w.finish
  const tabs=['赛前布置',w.regular===15?'排名与对阵':'联赛排名','比赛回顾','撤离结算','球员管理']
  main.innerHTML=`<div class="season">
   <div class="split seasonHead"><div><strong>${team(0)}</strong>　<small>${s.run.ranked?'正式征战':'旧版免费试赛'}</small></div><div>${btn('交易中心','tradeCenter()','link')} ${btn('赛制说明','rules()','link')} <button class="link" onclick="launch()">保存回大厅</button></div></div>
   <div class="scoreline"><div><small>常规赛战绩</small><b>${record.w} 胜 ${w.regular-record.w} 负</b></div><div><small>常规赛排名</small><b>${w.rank?'第 '+w.rank+' 名':'尚未开赛'}</b></div><div><small>局内余额</small><b>${cash(d.left-w.fees)}</b></div><div><small>${s.run.ranked?'已获奖金':'模拟奖金'}</small><b class="positive">${cash(w.bonus+w.prize)}</b></div></div>
   <div class="seasonTabs">${(fin?[4,1,2,3]:[0,1,2,3]).map(i=>i===0&&fin||i===2&&!w.games.length?'':btn(tabs[i],'show('+i+')',tab===i?'selected':'')).join('')}</div>
   ${[prepare,table,recap,balance,manage][tab]()}
   </div>`
  if(tab===3)predict()
  if(!stay)scrollTo(0,0)
 }
 function tradePreview(deal){
  if(!d.balanced||!deal.preview)return ''
  const left=w.teams[0],right=deal.preview
  const slot=right.team.findIndex(c=>c.p.i===deal.to.p.i)
  // Compare the incoming and outgoing players in the same unit, even for a bench signing.
  const unit=t=>{
   const five=starting(right)
   five[slot%5]=t.team[slot]
   return Season.profile(five)
  }
  const before=unit(left),after=unit(right)
  const gap=d.paid+w.fees+deal.fee-w.bonus
  const line=(title,a,b)=>`<div class="split stat"><small>${title}</small><b>${a}　→　${b}</b></div>`
  const pair=f=>f.link?'生效':'未生效'
  const bench=!starting(right).some(c=>c.p.i===deal.to.p.i)
  return `<div class="tradePreview"><strong>${bench?'换入替补':'换入首发'} · ${Draft.role(deal.to)}</strong>
   <small>${bench?"替补上场，搭配其余四名首发":"按换人后的首发搭配比较"} · 取消轮休</small>
   ${line('传切配合',pair(before.fit),pair(after.fit))}
   ${line('高出手球员',before.fit.heavy+' 人',after.fit.heavy+' 人')}
   ${line('外线威胁',before.space+' 人',after.space+' 人')}
   ${line('场均助攻',before.ast.toFixed(1),after.ast.toFixed(1))}
   ${line('场均盖帽',before.blk.toFixed(1),after.blk.toFixed(1))}
   <p class="positive">${w.economy?'按继续比赛估算，':''}${gap>0?'换人后回本还差 '+cash(gap):'换人后盈余  '+cash(-gap)}</p></div>`
 }
 function trade(index){
  const deal=w.offers[index]
  if(!deal||deal.fee>d.left-w.fees)return
  popup('确认交易？',`<p>送出 ${deal.from.p.name}，从${team(deal.tid)}换入 ${deal.to.p.name}（${Draft.season(deal.to.row.year)}），支付 ${cash(deal.fee)}。</p>${tradePreview(deal)}<p>交易将关闭窗口，磨合最多下降两级，并清除本场轮休设置。局内资金还剩 ${cash(d.left-w.fees-deal.fee)}。</p>${btn('确认交换','accept('+index+')','primary accept')}`)
 }
 function accept(index){
  const deal=w.offers[index],trades=[...(state.trades||[]),{day:w.regular,index,players:deal.from.p.id+'-'+deal.to.p.id}]
  if(saveGame({...state,trades,coach:{...w.cfg,rest:null}})){
   move=-1;modal.close();render(true);if(drill)scrollTo(0,0);notify('交易完成，新球员已进入轮换')
  }
 }
 function shop(i){
  shopping=Number(i)
  const node=document.getElementById('shop')
  if(node){
   const box=document.createElement('div');box.innerHTML=market()
   node.replaceWith(box.querySelector('#shop'))
  }
 }
 function market(){
  if(w.fo)return `<section class="panel window"><div class="split"><div><h3>交易与自由市场已独立</h3><small>主动交易、收到的报价、自由市场竞价和交易记录都移到交易中心，不再占用赛前布置。</small></div><button class="primary" onclick="launch(8)">打开交易中心 →</button></div><p>交易在下一场比赛前生效，已经结束的比赛不会重算。每个比赛日之间都可以谈判，截止日后关闭交易。</p></section>`
  if(!w.offers.length)return freeMarket()
  const person=c=>`<button class="link" onclick="Arena.detail(${c.p.i},${c.row.year})">${c.p.name} ↗</button><small>${c.row.year} · ${c.p.pos} · 2K ${c.row.rating??'—'}</small>`
  if(d.modern){
   const affordable=o=>o.fee<=d.left-w.fees
   const flexible=w.office&&!w.office.reply&&w.offers.find(o=>o.fee>=150000&&affordable(o))
   const initial=w.offers.find(o=>o.asked)||flexible||w.offers.find(affordable)||w.offers[0]
   const selected=w.offers.some(o=>o.i===shopping)?shopping:initial.i
   const choices=w.teams[0].team.map((c,k)=>{
    const id=w.cfg.order[k],n=w.offers.filter(o=>o.i===id).length
    return `<option value="${id}" ${selected===id?'selected':''} ${n?'':'disabled'}>${k<5?'首发':'替补'} · ${c.p.name}　${c.form?.out?'伤停':n+' 份报价'}</option>`
   }).join('')
   return freeMarket()+`<details class="panel window" id="shop" open><summary>主动询价 · 第 ${w.regular} 场后</summary>
    <div class="shopHead"><label>想送出谁？<select onchange="SeasonUI.shop(this.value)" aria-label="选择送出球员">${choices}</select></label><small>剩余 ${cash(d.left-w.fees)}　·　本窗口限成交一次</small></div>
    ${w.offers.map((o,i)=>o.i!==selected?'':`<div class="offer"><div><small>送出 · ${Draft.role(o.from)}</small>${person(o.from)}</div><div><small>${team(o.tid)} · ${o.record}${o.asked?' · 已谈判':''}</small>${person(o.to)}<small>${Draft.role(o.to)}</small></div><div class="tradeBtns">${affordable(o)?btn(cash(o.fee)+' 交易','trade('+i+')','trade'):'<small>'+cash(o.fee)+' · 余额不足</small>'}${haggleButton(o,i)}</div><small class="reason">${o.motive}${o.core?' · 核心溢价':''}${w.regular===10?' · 截止日加价':''}</small></div>`).join('')}
    <small>点姓名查看档案，点交易预览换人效果。开打下一场即关闭窗口，询价免费。</small></details>`
  }
  return `<details class="panel window" open><summary>交易窗口 · 第 ${w.regular} 场后</summary><p class="hint">限换一次，下一场开打后关闭。点击姓名对比赛季数据。费用从预算余额支付，胜场奖金将在撤离时到账。</p>
  ${w.offers.map((o,i)=>`<div class="offer"><div><small>送出</small>${person(o.from)}</div><div><small>从${team(o.tid)}换入</small>${person(o.to)}</div>${o.fee<=d.left-w.fees?btn(cash(o.fee)+' 交易','trade('+i+')','trade'): '<small>'+cash(o.fee)+' · 余额不足</small>'}</div>`).join('')}</details>`
 }
 function fitView(a){
  const f=a.fit
  const items=[
   [f.link?'传切配合生效':'传切配合',f.passers+' 人组织 · '+f.outlets+' 人接应',f.link?'positive':''],
   [f.crowd?'球权拥挤':'球权分配',f.heavy+' 人高出手',f.crowd?'negative':''],
   [f.noCreator?'缺少组织':'出球能力',a.ast.toFixed(1)+' 次助攻',f.noCreator?'negative':'']
  ]
  return `<div class="fitView">${items.map(([title,n,cls])=>`<div><b class="${cls}">${title}</b><small>${n}</small></div>`).join('')}</div>
   <details class="fitHelp"><summary>怎样搭配首发和替补？</summary><p>场上有人场均至少 5 助攻，同时有另外两名出手负担较低的外线威胁，传切配合会提高命中率。三人以上高出手会降低效率。没有组织点且总助攻不到 15 次时，出球也会受限。</p><p>投篮次数加上罚球次数的 44% 达到场均 18 次，算高出手。每次轮换都会重新计算搭配。试试让一名主攻手带替补。</p></details>`
 }
 function contract(on){
  if(!w.economy||drill||![5,10].includes(w.games.length)||on&&w.bonus<Economy.goal)return
  const targets=(state.targets||[]).filter(n=>n!==w.regular)
  if(on)targets.push(w.regular)
  const expanded=!!document.querySelector('.outlook[open]')
  if(saveGame({...state,targets})){
   render(true)
   if(expanded)document.querySelector('.outlook').open=true
  }
 }
 function forecast(){
  if(!d.balanced||w.finish||!s.run.ranked)return ''
  if(w.economy)return Finance.forecast(d,w)
  const gap=d.paid+w.fees-w.bonus, wins=me().w, left=15-w.regular
  let count=0
  while(count<=left&&Season.reward(wins+count,0)-Season.reward(wins,0)<gap)count++
  const next=w.regular<15?(wins<5?90:40):45
  const hint=gap<=0?'已回本 · 盈余 '+cash(-gap):count<=left?'再赢 '+count+' 场常规赛可回本':w.regular<15?'仅靠常规赛胜奖无法回本':'季后赛胜奖与名次奖可填补差额'
  return `<div class="forecast"><strong>下场赢球 +${next} 万</strong><span>${gap>0?'回本还差 '+cash(gap)+'　·　':''}${hint}</span>${btn('试算盈亏 ↗','show(3)','link')}</div>`
 }
 let pane='rival'
 function defaultPane(){return w.pending?'story':w.economy?.rebate?'cash':!w.fo&&(w.office||w.offers.length)?'market':'rival'}
 function openPane(k){pane=k;move=-1;render(true);document.querySelector('.prep20')?.scrollIntoView({block:'nearest'})}
 function scouting(v,lines){
  const cards=starting(v)
  return `<section class="panel"><div class="split"><h3>对方首发</h3><small>${Season.atk[v.attack]} · ${Season.def[v.defense]}</small></div>
  <div class="scouts20">${cards.map((c,i)=>{
    const m=c.m||Exhibition.metrics(c)
    return `<button ${c.row?`onclick="Arena.detail(${c.p.i},${c.row.year})"`:'disabled'}><div class="split"><small>${Draft.positions[i]}</small><strong>${c.row?.rating??'—'}</strong></div>
    ${c.row?Kit.visual(c.p,c.row,'rival20'):''}<b>${c.p.name}${c.row?' ↗':''}</b><small>${c.row?Draft.season(c.row.year)+' · '+Kit.badge(c.row):'系统轮换'}</small>
    <small>${m.pts.toFixed(1)} 分 · ${m.orb.toFixed(1)} 板 · ${m.ast.toFixed(1)} 助</small></button>`
  }).join('')}</div><p class="advice">${lines.join('')}</p>
  <details><summary>对方替补与出场时间</summary>${v.team.slice(5).map((c,i)=>`<div class="split stat"><span>${Draft.positions[i]} · ${c.p.name}　${c.row?Draft.season(c.row.year):'系统模拟'}</span><b>${48-v.mins[i]} 分</b></div>`).join('')}</details></section>`
 }
 function prepTabs(u){
  const items=[['rival','对手'],['plan','战术'],['rotate','轮换'],['care','状态'],...(w.pending||recent()?[['story',w.pending?'事件 •':'事件']]:[]),...(w.fo?[['center','交易中心']]:w.office||w.offers.length?[['market','交易 •']]:[]),['cash',w.economy?.rebate?'撤离 •':'收益']]
  if(!items.some(([k])=>k===pane))pane='rival'
  const risk=u.team.filter(c=>c.form.out||c.form.cold||c.form.fatigue>=70)
  return `<div class="prep20"><div class="switch20">${items.map(([k,label])=>btn(label+(k==='care'&&risk.length?' '+risk.length:''),"openPane('"+k+"')",pane===k?'selected':'')).join('')}</div>${pane!=='story'&&w.pending?btn(w.pending.target.p.name+' · '+w.pending.title+'　处理事件 ↗',"openPane('story')",'urgent20'):''}</div>`
 }


 function scout303(u,a){
  if(![270,280].includes(state.revision)||pane!=='rival')return ''
  const five=starting(u),opts=[]
  for(let i=0;i<5;i++){
   const sub=u.team[i+5]
   if(!sub||sub===five[i]||sub.form?.out||sub.p.pos!==Draft.positions[i])continue
   const trial=five.slice();trial[i]=sub
   const b=Season.profile(trial)
   const changes=[['射手',b.space-a.space,1],['助攻',b.ast-a.ast,2],['篮板',b.reb-a.reb,2]]
   const best=changes.filter(x=>x[1]>=x[2]).sort((x,y)=>y[1]/y[2]-x[1]/x[2])[0]
   if(best)opts.push({i,sub,changes,best,weight:best[1]/best[2]+(a.space<2&&b.space>a.space?5:0)})
  }
  const top=opts.sort((x,y)=>y.weight-x.weight)[0]
  const detail=top?`<p>想补${top.best[0]}？试试让 ${top.sub.p.name} 替下 ${five[top.i].p.name}。</p><small>首发变化　${top.changes.map(([k,v])=>k+' '+(v>0?'+':'')+(Math.abs(v)<.05?'0':+v.toFixed(1))).join('　')}</small>`:'<p>同位置替补没有明显单项提升，先看体能和对位再换人。</p>'
  return `<section class="coach303"><strong>阵容诊断 · 首发 ${a.space} 名射手</strong>${detail}<details><summary>查看比较依据</summary>沿用赛季引擎的射手标准。助攻、篮板比较首发五人的赛季场均值之和，不预测比赛结果。仅列可出场的同位置替补，优先补足两名射手，其次看增加一名射手或至少两次助攻、两个篮板。</details>${btn('调整轮换','openPane(\'rotate\')')}</section>`
 }
 function recap303(g){
  const [a,b]=g.score
  if(!a.stats?.length||!b.stats?.length)return ''
  const parts=t=>['fg','th','ft'].map(key=>t.stats.reduce((n,r)=>n+r[key],0))
  const split=t=>{const [fg,th,ft]=parts(t);return [(fg-th)*2,th*3,ft]}
  const x=split(a),y=split(b),sum=l=>l.reduce((m,n)=>m+n,0)
  if(sum(x)!==a.pts||sum(y)!==b.pts)return ''
  const diff=x.map((v,i)=>v-y[i]),edge=diff.indexOf(g.win?Math.max(...diff):Math.min(...diff))
  const names=['两分球','三分球','罚球'],note=['先看两分出手和命中率，再决定是否加强内线。','先比较三分出手和命中率，区分机会少和手感差。','先对比罚球次数，再看罚球命中率。'][edge]
  const attempts=t=>t.stats.reduce((s,r)=>s+[r.fga-r.ta,r.ta,r.fta][edge],0)
  const ours=attempts(a),theirs=attempts(b)
  const hit=(t,n)=>n?Math.round(t[edge]/[2,3,1][edge]/n*100)+'%':'无出手'
  const context=[ours,theirs].every(Number.isFinite)?`<p>${names[edge]}出手 ${ours} : ${theirs}　命中率 ${hit(x,ours)} : ${hit(y,theirs)}</p>`:''
  const tip=g.win?'复盘优势时，留意对手下一场的防守特点。':[
   ours<theirs?'两分出手落后，试试让内线得到更多终结机会。':'两分出手不少，检查禁区是否拥挤，尝试增加射手。',
   ours<theirs?'三分机会偏少，可在轮换中补一名外线射手。':'三分出手不少，先看主投手的效率，别急着增加出手。',
   ours<theirs?'罚球机会偏少，可尝试增加持球突破。':'罚球机会不少，先检查罚丢了几球，单场波动不必急着换人。'
  ][edge]

  const rank=a.stats.map((r,i)=>({i,v:a.points[i]+r.reb+r.ast+r.stl+r.blk-r.to})).filter(o=>a.minutes[o.i]>0).sort((l,r)=>r.v-l.v)
  const line=({i})=>g.a[i].p.name+'　'+a.points[i]+' 分 '+a.stats[i].reb+' 板 '+a.stats[i].ast+' 助 · '+a.minutes[i]+' 分钟'
  const other=rank.find(o=>o.i>=5&&o.i!==rank[0].i)
  return `<section class="coach303" data-margin="${sum(diff)}"><strong>分差拆解 · ${names[edge]}净${g.win?'胜':'负'} ${Math.abs(diff[edge])} 分</strong>
  <div class="parts303">${names.map((t,i)=>`<div>${t}得分<b>${x[i]} : ${y[i]}</b>${diff[i]>0?'+':''}${diff[i]}</div>`).join('')}</div>
  ${context}<p>${context?tip:note}</p><small>本场亮点　${line(rank[0])}${other?'<br>替补席　'+line(other):''}</small></section>`
 }

 function prepare(){
  const r=w.opponent,f=w.series,u=w.teams[0],v=w.teams[r],a=Season.profile(starting(u)),b=Season.profile(starting(v))
  let label=f?Season.stage[f.round]+' · '+(2*f.need-1)+' 局 '+f.need+' 胜　系列赛 '+f.w[Number(f.a!==0)]+' – '+f.w[Number(f.a===0)]:'常规赛　'+(w.regular+1)+' / 15'
  let lines=[b.space>=3?'对方至少三名先发能拉开空间，封锁外线可压低三分命中，但会让出突破路线。':b.handler>=6?'对方有高助攻后卫，夹击可能给其他人留出空位。':'对手先发远投威胁有限，可以尝试沉退护筐。']
  if(a.space<2)lines.push('我方射手不足，禁区会拥堵。')
  if(d.balanced?a.fit.crowd:a.load>2)lines.push('至少三名首发习惯大量出手，球权分配会影响效率。')
  if(a.mismatch)lines.push('首发有 '+a.mismatch+' 人跨位置出场，攻防配合会打折扣。')
  if(u.attack===3&&state.v<5)lines.push((a.handler>=6&&a.big>.53)?'持球组织和内线终结达到挡拆加成条件。':'高位挡拆需要场均 6 助攻的外线和两分命中率超过 53% 的内线，旧版还要求内线有足够出手。')
  const head=`<div class="war"><div><div class="tag">${label}</div><h2>迎战${team(r)}</h2><small>${Season.atk[v.attack]} · ${Season.def[v.defense]}　/　磨合 ${u.chem} 级</small></div>
   <div class="warinfo">${btn(w.pending?(pane==='story'?'跳过事件并开打 →':'先看事件 →'):w.economy?.rebate?'放弃返款并开打 →':'开打本场 →','play()','primary next')}${!w.pending&&!f&&w.regular<15?btn('关键比赛模式','keyGame()','fast'):''}${!w.pending&&!f&&w.regular%5!==4?btn(w.economy?.rebate?'放弃返款并连打':'连打至下一节点','play(5)','fast'):''}</div></div>
   ${prepTabs(u)}${scout303(u,a)}`
   if(pane==='story')return head+storyPanel()
   if(pane==='care')return head+alerts(u,v).replace(/<button[^>]*>管理球员 →<\/button>/,'')+trainingLine()+manage()
   if(pane==='market')return head+market()
   if(pane==='center')return head+market()
   if(pane==='cash')return head+Finance.decision(d,w)+forecast()+btn('查看完整结算','show(3)')
   if(pane==='rival')return head+scouting(v,lines)
   if(pane==='rotate')return head+([270,280].includes(state.revision)?Court27.preview(u):'')+`<section class="panel"><div class="split"><h3>轮换安排</h3><small>磨合 ${u.chem} / 6</small></div>
   <p class="hint">${move===-1?'依次点击两名球员换位，可兼任相邻位置。点击中间的时间调整首发出场分钟。伤停或轮休由同位置球员顶替。':'已选 '+u.team[move].p.name+'，请选择交换对象，或再点一次取消。'}</p>
   <div class="rotation labels"><small>首发</small><small>分钟</small><small>替补</small></div>
   ${Draft.cn.map((n,i)=>`<div class="rotation">${slot(i)}<div><b>${n}</b><select aria-label="${n}首发分钟" ${[0,48].includes(u.mins[i])?'disabled':''} onchange="SeasonUI.minute(${i},this.value)">${[...new Set([...Season.minutes,u.mins[i]])].map(v=>`<option ${v===u.mins[i]?'selected':''}>${v}</option>`).join('')}</select></div>${slot(i+5)}</div>`).join('')}
   <div class="split"><small>超过 32 分钟会影响末节手感。</small>${btn('查看球员','roster()','link')}</div></section>`
   return head+([270,280].includes(state.revision)?Court27.preview(u):"")+(state.v>=5&&typeof Sim25!=='undefined'?Sim25.plan(u,v,[270,280].includes(state.revision)):Lab.plan(u,v))+`<section class="panel"><h3>阵容数据</h3><small>对手　${Season.atk[v.attack]} · ${Season.def[v.defense]}</small>
   ${[['外线威胁',a.space,b.space],['场均助攻',a.ast.toFixed(1),b.ast.toFixed(1)],['场均盖帽',a.blk.toFixed(1),b.blk.toFixed(1)],['场均篮板',a.reb.toFixed(1),b.reb.toFixed(1)]].map(([n,x,y])=>`<div class="split stat"><small>${n}</small><b>${x}　<span style="color:#929da3">对</span>　${y}</b></div>`).join('')}
   ${d.balanced?fitView(a):''}<small>左为本队，右为对手。按实际首发计算，包含本局状态修正。</small><p class="advice">${lines.join('')}</p></section>`
 }
 function slot(i){
  const c=w.teams[0].team[i],at=Draft.positions[i%5]
  return btn(`${Kit.mini(c,'mini')}<span><strong>${c.p.name}</strong><small class="${at===c.p.pos?'':'negative'}">${c.p.pos} · ${c.row.year} · ${i<5?w.teams[0].mins[i]:48-w.teams[0].mins[i-5]} 分</small>${d.balanced?`<small>${Draft.role(c)}</small>`:''}${badge(c.form)}</span>`,'exchange('+i+')','playerbtn '+(move===i?'selected':''))
 }
 function roster(){
  popup('本队历史档案',w.teams[0].team.map(c=>`<div class="split stat"><button class="link" onclick="Arena.detail(${c.p.i},${c.row.year})">${c.p.name} ↗</button><small>${Draft.season(c.row.year)} · 2K ${c.row.rating??'—'}</small></div>`).join(''))
 }
 function table(){
  return `<div class="coachgrid"><section class="panel"><h3>常规赛排名</h3><small>按胜场、净胜分、总得分、签位排序。前八晋级。</small>
   <div class="rankrow"><small>排名</small><small>球队</small><small>胜</small><small>负</small><small>净胜分</small></div>
   ${w.standings.map((t,i)=>`<div class="rankrow ${!t.id?'mine':''}" style="${i===7?'border-bottom:2px dashed #9eb96d':''}"><b>${i+1}</b><span>${team(t.id)}</span><span>${t.w}</span><span>${w.regular-t.w}</span><span>${t.diff>0?'+':''}${t.diff}</span></div>`).join('')}</section>
   <section class="panel"><h3>${w.bracket.length?'季后赛对阵':'本队赛程'}</h3>
   ${w.bracket.length?w.bracket.flat().map(p=>`<div class="pair"><small>${Season.stage[p.round]} · ${p.winner===undefined?'未结束':team(p.winner)+'胜'}</small><div class="split"><b>${team(p.a)}</b><strong>${p.w.join(' – ')}</strong><b>${team(p.b)}</b></div></div>`).join(''):Season.schedule.map((l,i)=>`<div class="split stat"><span>${i+1}　${team(l[0][1])}</span>${i<w.games.length?btn(w.games[i].score.map(t=>t.pts).join(' – '),'show(2,'+i+')','link'):'<small>未开赛</small>'}</div>`).join('')}
   </section></div>`
 }
 function recap(){
  const g=w.games[idx],[a,b]=g.score,best=a.points.indexOf(Math.max(...a.points))
  return `<div class="war"><div><div class="tag">${g.label}　·　对阵${team(g.opp)}</div><h2>${g.win?'胜':'负'}　${a.pts} : ${b.pts}</h2><small>${Season.atk[g.plan]} · ${Season.def[g.defense]}　${g.a[best].p.name}得到全队最高 ${a.points[best]} 分</small></div>
   <div class="warinfo">${btn(w.finish?'赛季结算 →':w.pending?'处理更衣室事件 →':w.economy&&w.office?'撤离或继续 →':w.office?'进入补强窗口 →':w.offers.length?'查看交易报价 →':'下一场布置 →','show('+(w.finish?3:0)+')','primary next')}<small>${w.finish?'最终第 '+w.finish+' 名':w.series?'下一场 · '+Season.stage[w.series.round]:'下个对手 · '+team(w.opponent)}</small></div></div>
   ${Finance.gameNote(w,idx)}${w.pending&&idx===w.games.length-1?`<div class="storyFlash"><strong>更衣室 · ${w.pending.title}</strong>　${w.pending.target.p.name}　<small>等待你的决定</small></div>`:''}
   <div class="panel"><div class="games">${w.games.map((x,i)=>btn((i+1)+' '+(x.win?'胜':'负'),'show(2,'+i+')',(x.win?'positive':'negative')+(i===idx?' selected':''))).join('')}</div>
   <div class="split stat"><small>单节比分</small><strong>${a.q.map((n,i)=>n+'–'+b.q[i]).join('　')}</strong></div>
   ${[['三分中 / 投',x=>x.three+' / '+x.ta],['罚球次数',x=>x.fta],['前场篮板',x=>x.orb],['失误',x=>x.to]].map(([t,f])=>`<div class="split stat"><b>${f(a)}</b><small>${t}</small><b>${f(b)}</b></div>`).join('')}</div>
   ${recap303(g)}${g.events?gameReport(g):`<div class="boxscores">${[g.a,g.b].map((list,j)=>`<section class="panel"><div class="split"><b>${j?team(g.opp):team(0)}</b><small>分钟 / 得分</small></div>${list.map((c,i)=>`<div class="split stat">${c.row?`<button class="link" onclick="Arena.detail(${c.p.i},${c.row.year})">${c.p.name} · ${c.row.year}</button>`:'<small>'+c.p.name+'（模拟）</small>'}<strong>${g.score[j].minutes[i]} / ${g.score[j].points[i]}</strong></div>`).join('')}</section>`).join('')}</div>`}`
 }
 function projections(){
  if(!d.balanced||w.finish||!s.run.ranked)return ''
  const won=me().w, spend=d.paid+w.fees
  const already=w.games.slice(15).filter(g=>g.win).length
  const round=w.series?.round
  const scenarios=[['未进季后赛',9,[0]],['八强出局',5,[0,1]],['第四名',4,[2,3]],['季军',3,[3,4]],['亚军',2,[4,5,6]],['冠军',1,[7]]]
   .filter(([,rank])=>round==null||round===0&&rank<=8||round>0&&(round===1?rank<=4:round===2?rank===3||rank===4:rank<=2))
  const base=Math.min(15,Math.max(won,Math.min(9,won+15-w.regular)))
  return `<div class="panel forecastPanel"><h3>完赛盈亏试算</h3>
   <label>常规赛假设赢 <b id="predictionWins">${base}</b> 场
    <input type="range" id="prediction" aria-label="假设常规赛胜场" min="${won}" max="${won+15-w.regular}" value="${base}" ${w.regular===15?'disabled':''} oninput="SeasonUI.predict(this.value)">
   </label><div id="projectionRows">${scenarios.map(([label,rank,options])=>{
    const possible=options.filter(n=>n>=already&&(round!==2||n===already+(rank===3?1:0)))
    return `<div class="split stat"><small>${label}</small><b data-min="${Math.min(...possible)}" data-max="${Math.max(...possible)}" data-prize="${w.economy?Economy.placement(rank):Season.placement(rank)}"></b></div>`
   }).join('')}</div><small>按目前自付支出 ${cash(spend)}、交易收入 ${cash(w.income||0)} 计算。区间取决于季后赛胜场，不含保底补助和后续开销。按不同赛季结果分别试算，不预测排名。${w.economy?'已计入所选冲刺合同，后续窗口默认普通合同。完赛不含提前撤离返款。':''}</small></div>`
 }
 function predict(value){
  const slider=document.getElementById('prediction')
  if(!slider)return
  const wins=Number(value??slider.value)
  document.getElementById('predictionWins').textContent=wins
  for(const el of document.querySelectorAll('#projectionRows b')){
   const calc=n=>Season.reward(wins,+n)+Number(el.dataset.prize)+(w.income||0)-d.paid-w.fees
   const range=w.economy?Economy.range(w.economy,wins):null
   const net=(v,n)=>v+Economy.reward(0,+n)+Number(el.dataset.prize)+(w.income||0)-d.paid-w.fees
   const a=range?net(range[0],el.dataset.min):calc(el.dataset.min),b=range?net(range[1],el.dataset.max):calc(el.dataset.max)
   const fmt=n=>(n>0?'+':'')+cash(n)
   el.textContent=a===b?fmt(a):fmt(a)+' 至 '+fmt(b)
   el.className=a>=0?'positive':b<0?'negative':''
  }
 }
 function accounting(){
  const {value,summary}=League.payout(s),earned=w?.bonus||0,prize=w?.prize||0
  const spend=d.picks.reduce((v,c)=>v+c.price,0)
  const fo=w.fo?.deals||[]
  const foOut=fo.reduce((a,x)=>a+(x.cash>0?x.cash:0),0),foIn=fo.reduce((a,x)=>a+(x.cash<0?-x.cash:0),0)
  const marketRows=w.fo?[['交易与自由市场支出',-foOut],...(foIn?[['交易现金收入',foIn]]:[])]:[['自由市场签约',-w.auction.reduce((a,r)=>a+(r.won?r.fee:0),0)],['交易费用',-w.deals.reduce((a,r)=>a+(r.free?0:r.fee),0)]]
  return `<div class="panel">${[['带入资金',d.budget],['签约支出',-spend],...(d.grant?[['已抵扣签约补贴',d.grant-d.credit]]:[]),['调查和刷新',spend-(d.grant-d.credit)-d.paid],...marketRows,['特训与恢复',-w.careFees],['更衣室事件',-w.storyFees],...(w.economy?[['胜场基础奖金',w.economy.base],['冲刺调整（含暂扣）',w.economy.adjustment],['限时签约返款',w.economy.rebate]]:[['胜场奖金',earned]]),['名次奖金',prize],['保底补助',summary?.aid||0]].map(([k,v])=>`<div class="split stat"><small>${k}</small><b>${money(v)}</b></div>`).join('')}<div class="split entry"><strong>实际带回</strong><b class="positive">${money(value)}</b></div></div>`
 }
 function balance(){
  const net=w.bonus+w.prize+(w.economy?.rebate||0)+(w.income||0)-d.paid-w.fees
  return `<div class="war"><div><div class="tag">${w.finish?'赛季结束':'提前撤离预览'}</div><h2>${w.finish===1?'夺得总冠军！':w.finish?'联赛第 '+w.finish+' 名':!w.regular?'尚未开赛':'暂列第 '+w.rank+' 名'}</h2>
   <small>${w.finish?'冠军 · '+team(w.bracket.at(-1)[1].winner):w.economy?.rebate?'本次可返签约费 '+cash(w.economy.rebate):'提前撤离不会获得名次奖'}　·　猜中 ${d.hits} / ${d.guesses}</small></div><div class="warinfo"><b>${s.run.ranked?'净收益 '+money(net):'旧版全额退款'}</b>${btn(w.finish&&s.run.ranked?'选择带出球员 →':'确认撤离 →','settle()','primary')}</div></div>${w.finish&&s.run.ranked?`<div class="prizeNotice">完赛奖励　<b>带出一人 + ${Packs.tiers[Packs.forRank(w.finish)].name}包 × 1</b>　结算后前往卡包中心三选一</div>`:''}${d.risk28?Finance.report28(d,w):""}${accounting()}${w.economy?Finance.terms(w.economy):''}${projections()}
   ${w.stories.map(t=>`<p>第 ${t.day} 场后　${storyLine(t)}</p>`).join('')}
   ${w.deals.map(t=>`<p>第 ${t.day} 场后　${t.free?'自由签约':'交易'} · ${t.from.p.name} → ${t.to.p.name}　·　${cash(t.fee)}</p>`).join('')}
   ${(w.fo?.deals||[]).filter(x=>x.kind==='trade'||x.kind==='fa').map(x=>{
    const inn=(x.inn||[]).map(k=>FO.resolve(k)).filter(Boolean).map(c=>c.p.name).join(' + ')
    const out=(x.out||[]).map(k=>FO.resolve(k)).filter(Boolean).map(c=>c.p.name).join(' + ')
    const who=x.kind==='fa'?'自由市场':team(x.tid)
    return `<p>第 ${x.day} 场后　${who} · ${x.kind==='fa'?(x.term==='short'?'短合同':x.term==='vet'?'老将底薪':x.term==='injury'?'伤病替代':'正式签约'):'交易'}　${out?out+' → ':''}${inn}${x.cash?`　·　${cash(Math.abs(x.cash))}${x.cash<0?' 收入':' 支出'}`:''}</p>`
   }).join('')}
   ${w.auction.filter(t=>!t.won).map(t=>`<p>第 ${t.day} 场后　${team(t.best.tid)} 以 ${cash(t.best.amount)} 签下 ${t.to.p.name}，本队竞价未扣款。</p>`).join('')}
   <p class="advice">${s.run.ranked?'净收益不含保底补助。':'旧版试赛中收支只作演示，不改变余额。'}${s.run.ranked?'完整打完一季可带出一名球员及其技能，另获名次卡包。提前撤离没有球员或卡包。':'旧版试赛不带出球员。'}</p>`
 }
 function settle(){
  const {value,summary}=League.payout(s)
  if(summary?.finish){
   const final=Draft.replay(s.run.draft,s.run.budget)
   const list=Season.restore(final,s.run.draft).teams[0].team
   popup('带出一张赛季卡',`<p>第 ${summary.finish} 名 · 王朝加成 +${League.stars(summary.finish)}。另获一包${Packs.tiers[Packs.forRank(summary.finish)].name}赛季卡。带回 ${money(value)}，结算后余额 ${money(s.cash+value)}。技能保留，伤停、疲劳和火热状态清除。</p>
    <div class="extract">${list.map((c,i)=>{
     const occupied=s.dynasty?.line[Draft.positions.indexOf(c.p.pos)]
     const skills=c.form.skills.map((v,k)=>v?FormBook.skills[k]+' +'+v:'').filter(Boolean).join(' · ')
     return `<button data-id="${c.p.id}" aria-pressed="false"><small>${i<5?'首发':'替补'} · ${c.p.pos}　${Draft.season(c.row.year)}</small><b>${c.p.name}</b><small>2K ${c.row.rating??'—'} · ${Draft.role(c)}</small><small class="positive">${skills||'无额外技能'}</small><small>${occupied?'同位已有 '+League.card(s,occupied).p.name:'带出后自动首发'}</small></button>`
    }).join('')}</div>
    <div class="takeBar"><button id="settle" class="primary" disabled>请先选择一名球员</button></div>`)
   const buttons=[...modal.querySelectorAll('.extract button')]
   buttons.forEach((b,i)=>b.onclick=()=>{
    buttons.forEach(t=>t.setAttribute('aria-pressed',t===b?'true':'false'))
    const confirm=$('#settle')
    confirm.disabled=false
    confirm.textContent='带出 '+list[i].p.name+' 并结算'
    confirm.onclick=()=>commit(()=>{
     const next=League.settle(s,b.dataset.id)
     Dynasty.clearFilter()
     return next
    },2,'已收入永久王朝')
   })
   return
  }
  popup('确认结束本局？',`<p>${summary?(summary.finish?'联赛第 '+summary.finish+' 名。':'中途撤离无名次奖金。')+'本局支出 '+money(summary.spent)+'，可兑现奖金 '+money(summary.prize+summary.bonus)+'。'+(summary.v===4?'限时返款 '+money(summary.rebate)+'，净收益 '+money(summary.prize+summary.bonus+summary.rebate-summary.spent)+'。提前撤离不带出球员和卡包。':'')+(summary.aid?'保底补助 '+money(summary.aid)+'。':''):'旧版试赛全额退款。'}</p><p>带回 ${money(value)}，俱乐部余额将为 ${money(s.cash+value)}。阵容和本局比赛记录会清空，收支明细会保留。</p><button id="settle" class="primary">结束并带回 ${money(value)}</button>`)
  $('#settle').onclick=()=>commit(()=>League.settle(s),3,'结算完成')
 }
 function rules(){
  popup('联盟征战规则','<p>v0.25 使用 13 号回合引擎：每次进攻按场上五人分配终结者，结算区域命中、失误、助攻、篮板、二次进攻、犯规和体力；比分不是总评分加随机数。旧版 12 号引擎比赛只用于历史回放。</p><p>主攻和盯防按场上位置执行，换人后由同位置球员接替。主攻增加终结机会，低出手球员强打更易失误。盯防限制一个位置，协防会给其他位置留出机会。系列赛从第二场起，对手会参考上一场调整。所有对位规则为游戏模拟。<\/p><p>进入「球员管理」安排轮休、特训和恢复。伤停或轮休时同位搭档打满 48 分钟。连打遇到更衣室事件、新伤停或疲劳升到 70 时暂停。随机事件属于游戏模拟。</p><p>16 支球队单循环，前八晋级。八强和半决赛三局两胜，决赛五局三胜，季军单场决胜。八强出局按常规赛排位决定第 5 至 8 名。</p><p>每节回合数随节奏和阵容在 88–100 回合之间波动，加时继续按回合结算。10 人轮换，首发可设 24 至 40 分钟。首发五人不变磨合加一，更换两人及以上会降低磨合。角色错位、高使用率球员扎堆和长时间出场都会影响效率。</p><p>进攻战术共 8 种：均衡、五外、高位挡拆、低位单打、无球掩护、转换快攻、球星单打、传切；防守战术共 7 种：均衡、无限换防、沉退、夹击、联防、封锁外线、保护篮筐。每种战术都有适用条件、收益、代价和克制关系。关键比赛模式可在半场、第三节结束和最后 6 分钟调整战术、主攻、盯防和同位置轮换。</p><p>对手首发从其余球员中分配，初始替补采用同位置低于场均 12 分、出场至少 35 场的历史样本均值。对手竞价赢得的球员会进入对应位置的替补轮换。无完整数据的简表球员使用部分模拟参数。</p><p>'+(d.finance?Economy.rules+Economy.exitRules+Economy.goals:d.balanced?'常规赛前五胜每胜 90 万，此后每胜 40 万，季后赛每胜 45 万。':'常规赛每胜 12 万，季后赛每胜 25 万。')+'第 5 和 10 场后各可补强一次。'+(state.v>=5?'同窗口自由签约和交易只能成交一笔。密封竞价一次，同价对手优先，失败不扣款。还价一次，过低可能被撤回。裁员不退钱。':'')+'新版可按送出球员询价，伤停球员不能交易。新赛季有两支对手会用分卫客串小前锋。对方会参考战绩、阵容需求和球员价值，第二个窗口收取截止日溢价。'+(d.finance?'':'冠军、亚军、季军、第四、其余八强各得 '+(d.balanced?'550、340、200、140、95':'750、500、350、220、100')+' 万。中途退出没有名次奖。')+'旧版试赛结算按原规则全额退款。</p>')
 }
 function starting(t){return t.team.slice(0,5).map((c,i)=>t.mins[i]?c:t.team[i+5])}
 function badge(f){
  if(!f)return ''
  let lvl=FormBook.level(f)
  return `<small class="formTag ${f.out||f.cold||f.ease||f.fatigue>=70?'negative':f.hot||lvl?'positive':''}">${f.out?'伤停 '+f.out+' 场':f.rest?'轮休':(f.ease?'复出 · ':f.cold?'低迷 · ':f.hot?'火热 · ':'')+'疲劳 '+f.fatigue}${lvl?'　+'+lvl:''}</small>`
 }
 function alerts(u,v){
  let risk=u.team.filter(c=>c.form.out||c.form.rest||c.form.cold||c.form.ease||c.form.fatigue>=70)
  const a=risk.length?risk.map(c=>short(c)+(c.form.out?'伤停 '+c.form.out+' 场':c.form.rest?'本场轮休':c.form.ease?'复出适应':c.form.cold?'手感低迷':'疲劳 '+c.form.fatigue)).join('　'):'全员可用 · 赛前可安排一次特训或恢复'
  const b=v.team.filter(c=>c.form?.out).map(c=>'对方'+short(c)+'伤停').join(' ')
  return `<div class="statusStrip"><div><b class="${risk.length?'negative':''}">${a}</b><small>${b||'球员状态会随比赛变化，费用从局内余额扣除。'}</small></div>${btn('管理球员 →','show(4)','manageButton')}</div>`
 }
 function events(list){
  return list.map(e=>`<div class="event ${e.kind}"><span>${{return:'复出',injury:'伤停',rest:'轮休',growth:'成长',tired:'负荷',hot:'火热',care:'管理',cold:'低迷',mentor:'培养',chance:'机会',decision:'决定'}[e.kind]}</span>${e.text}</div>`).join('')
 }
 function gameEvents(g){
  return events([...(g.story?[{kind:'decision',text:storyLine(g.story)}]:[]),...(g.actions||[]).map(a=>({kind:'care',text:a.name+' · '+FormBook.names[a.kind]+'　−'+cash(a.amount)})),...(g.events||[])])
 }
 function manage(){
  let list=w.teams[0].team,done=w.receipts.find(r=>r.day===w.games.length)
  const news=w.games.map(g=>({title:g.label,items:gameEvents(g)})).filter(g=>g.items).reverse()
  return `<section class="staff"><div class="split"><h3>球员状态 · 本局模拟</h3>${btn('成长与伤停说明','how()','link')}</div>
   <div class="split"><p>${w.finish?'赛季已结束，以下为最终状态。':done?done.name+' 已完成'+FormBook.names[done.kind]+'，本场付费名额已用。':'每场可安排一次付费项目，另可免费轮休一人。点球员查看详情。'}</p>${w.finish?'':btn('返回赛前布置','show(0)','primary')}</div>
   ${trainingLine()}<div class="rosterGrid">${list.map((c,i)=>{
    const f=c.form,lvl=FormBook.level(f)
    return btn(`<div class="split"><b>${c.p.name}</b><small>${i<5?'首发':'替补'} · ${Draft.cn[i%5]}</small></div>
     <div class="split"><small>${Draft.season(c.row.year)} · 2K ${c.row.rating??'—'}</small><strong>${condition(f)}　成长 +${lvl}</strong></div>
     <div class="fatbar"><span style="width:${f.fatigue}%;background:${f.fatigue>=70?'#ff8658':f.fatigue>35?'#e9c565':'#b9f950'}"></span></div>
     <div class="split"><small>疲劳 ${f.fatigue} / 100</small><small>${lvl===3?'成长已满':'实战经验 '+f.xp+' / 100'}　↗</small></div>`,'managePlayer('+i+')','healthCard')
   }).join('')}</div>
   ${averages()}<h3>更衣室动态</h3>${news.map(g=>`<div class="logline"><small>${g.title}</small>${g.items}</div>`).join('')||'<small>赛后会在这里记录伤停、成长和手感变化。</small>'}</section>`
 }
 function rest(i){
  const id=w.teams[0].team[i].p.i
  modal.close();update('rest',w.cfg.rest===id?null:id)
 }
 function managePlayer(i){
  const c=w.teams[0].team[i],f=c.form,lvl=FormBook.level(f)
  const paired=w.teams[0].team[(i+5)%10],done=w.receipts.some(r=>r.day===w.games.length)
  let options=[]
  if(!f.trained&&!f.out&&lvl<3)options.push(0,1,2)
  if(f.out&&!f.readyReturn)options.push(3)
  if(f.fatigue>0&&!f.out)options.push(4)
  popup(c.p.name,`<p>${Draft.season(c.row.year)} · 历史评分 ${c.row.rating??'—'} · 局内成长 +${lvl}</p>
   <div class="skillset">${FormBook.skills.map((s,j)=>`<span>${s} +${f.skills[j]}</span>`).join('')}</div>
   <p>疲劳 ${f.fatigue} / 100　·　${lvl===3?'成长已满':'实战经验 '+f.xp+' / 100'}<br>${condition(f)}</p>${growthPlan(i)}
   ${w.finish?'':`<div class="stack">
    ${f.out||paired.form.out?'<small>同位置有伤员，健康球员需顶替出场。</small>':btn(f.rest?'取消轮休':'本场轮休 · 免费','rest('+i+')','restBtn')}
    ${!f.out&&!paired.form.out?'<small>轮休可减 40 点疲劳，由'+paired.p.name+'打满 48 分钟。改选会替换原轮休安排。</small>':''}
    ${w.pending?'<small>请先决定是否干预更衣室事件，再安排付费项目。</small>':done?'<small>本场付费项目已使用。</small>':options.map(k=>FormBook.cost[k]<=d.left-w.fees?btn(FormBook.names[k]+' · '+cash(FormBook.cost[k]),'confirmCare('+i+','+k+')','careBtn'):'<small>'+FormBook.names[k]+' · '+cash(FormBook.cost[k])+'，余额不足</small>').join('')}
    ${f.trained?'<small>已用过本局特训。</small>':''}
   </div>`}
   <div class="actions"><button class="link" onclick="Arena.detail(${c.p.i},${c.row.year})">查看历史档案 ↗</button></div>`)
 }
 function confirmCare(i,k){
  const c=w.teams[0].team[i]
  const desc=['两分和三分基础命中率各提高 1.9 个百分点，罚球提高 1.2 个百分点。','提升组织能力，减少失误倾向。','提高抢断与盖帽能力，压低对位人的命中率。','伤停缩短 1 场。','疲劳降低 35 点，最低为 0。']
  popup(FormBook.names[k],`<p>${c.p.name} · ${desc[k]}</p><p>支付 ${cash(FormBook.cost[k])}，剩余 ${cash(d.left-w.fees-FormBook.cost[k])}。本场不能再用其他付费项目，效果随球员走，交易不退款。</p>${btn('确认支付','care('+i+','+k+')','primary pay')}`)
 }
 function care(i,kind){
  const item={kind,day:w.games.length,id:w.teams[0].team[i].p.i,after:w.deals.length}
  if(saveGame({...state,care:[...(state.care||[]),item]})){modal.close();render(true);notify(FormBook.names[kind]+'已生效')}
 }
 function how(){
  popup('状态如何影响比赛',`<p>此处全部为游戏内模拟。每场按实际分钟更新疲劳，28 分钟为平衡点，轮休或伤停减 40 点。超过 35 开始影响投篮、防守与失误，达到 70 提醒。时间越长、疲劳越高，受伤概率越大。</p><p>随机伤停 1–2 场，同位队友自动顶替。每队最多一名伤员，伤停期间不参与交易。新赛季常规赛有四次更衣室事件。连打会在事件日暂停，开打下一场即视为不干预。每次决定只结算一次，付费选项不占用常规管理名额。</p><p>新版伤员正常复出后有一场适应期，投篮降低 2.5 个百分点，超过 28 分钟会增加再次伤停风险。至少 8 投且命中率不超过 25% 时可能低迷两场，投篮降低 3.8 个百分点。得分至少 10 分、至少 4 投且命中率达 50% 时可能出现火热状态，两场内两分和三分基础命中率各加 4.5 个百分点。</p><p>出场时间、得分、篮板和助攻累积经验。满 100 按该场表现提升投射、组织或防守。每人每局最多一次付费特训，连同实战成长上限为 +3。可指定一人重点培养。上场至少 16 分钟多得 4 经验，突破按培养方向加点。不改写历史 2K 评分。</p><p>每场只能支付一次训练或恢复费用，另可安排一名球员轮休。电脑球队的真实球员也会出现伤病、疲劳和成长，合成替补没有个人状态。</p>`)
 }
 function averages(){
  const records=new Map()
  const current=new Set(w.teams[0].team.map(c=>c.p.i))
  for(const g of w.games){
   const t=g.score[0]
   if(!t.stats)continue
   g.a.forEach((c,i)=>{
    if(!t.minutes[i])return
    if(!records.has(c.p.i))records.set(c.p.i,{c,gp:0,min:0,pts:0,reb:0,ast:0,stl:0,blk:0,to:0,fg:0,fga:0,th:0,ta:0,pm:0})
    const v=records.get(c.p.i)
    v.gp++;v.min+=t.minutes[i];v.pts+=t.points[i]
    for(const k of ['reb','ast','stl','blk','to','fg','fga','th','ta','pm'])v[k]+=t.stats[i][k]
   })
  }
  const rows=Array.from(records.values()).sort((a,b)=>b.pts/b.gp-a.pts/a.gp)
  if(!rows.length)return ''
  const rate=(a,b)=>b?(100*a/b).toFixed(1)+'%':'—'
  return `<section class="panel boxdetail"><h3>本季场均 · 本队</h3><small>只计本赛季实际出场的比赛，含季后赛。离队球员保留在本队的记录。</small>
  <div class="statScroller"><table><thead><tr>${['球员','场次','分钟','得分','篮板','助攻','抢断','盖帽','失误','投篮','三分','正负值'].map(h=>'<th>'+h+'</th>').join('')}</tr></thead>
  <tbody>${rows.map(v=>`<tr><th>${v.c.p.name}${current.has(v.c.p.i)?'':' · 已交易'}</th><td>${v.gp}</td>
  ${['min','pts','reb','ast','stl','blk','to'].map(k=>'<td>'+(v[k]/v.gp).toFixed(1)+'</td>').join('')}
  <td>${rate(v.fg,v.fga)}</td><td>${rate(v.th,v.ta)}</td><td>${(v.pm/v.gp).toFixed(1)}</td></tr>`).join('')}</tbody></table></div></section>`
 }
 function margins(g){
  const split=g.score.map(t=>[2*t.stats.reduce((n,r)=>n+r.fg-r.th,0),3*t.three,t.stats.reduce((n,r)=>n+r.ft,0)])
  const delta=split[0].map((n,i)=>n-split[1][i])
  const q=g.score[0].q.map((n,i)=>n-g.score[1].q[i])
  const k=q.indexOf(g.win?Math.max(...q):Math.min(...q))
  const plus=n=>n>0?'+'+n:String(n)
  const bench=g.score.map(t=>t.points.slice(5).reduce((a,b)=>a+b,0))
  return `<div class="panel breakdown"><div class="split"><h3>本队得分差</h3><small>替补得分 ${bench[0]} – ${bench[1]}</small></div>
  <div class="marginGrid">${delta.map((n,i)=>`<div><small>${['两分球','三分球','罚球'][i]}</small><b class="${n>0?'positive':n<0?'negative':''}">${plus(n)}</b><div><span style="width:${Math.min(50,Math.abs(n)*1.5)}%;${n>0?'left:50%;background:#b9f950':'right:50%;background:#ff9166'}"></span></div></div>`).join('')}</div>
  <small>${k<4?'第 '+(k+1)+' 节':'加时第 '+(k-3)+' 节'}本队净${q[k]>0?'胜':'负'} ${Math.abs(q[k])} 分。全场各项得分差相加为 ${plus(delta.reduce((a,b)=>a+b))} 分。</small></div>`
 }
 function gameReport(g){
  const feed=gameEvents(g),deep=g.score[0]?.log&&typeof Sim25!=='undefined'?Sim25.report(g):Lab.report(g)
  return `${Court27.game(g)}${deep}${margins(g)}${feed?`<section class="panel formNews"><div class="split"><h3>本场动态</h3>${btn('球员管理','show(4)','link')}</div>${feed}</section>`:''}
  ${[g.a,g.b].map((list,j)=>{
   const t=g.score[j]
   return `<section class="panel boxdetail"><h3>${j?team(g.opp):team(0)} · 技术统计</h3>
    <div class="statScroller"><table><thead><tr>${['球员','分钟','得分','篮板','助攻','抢断','盖帽','失误','投篮','三分','罚球','正负值'].map(h=>'<th>'+h+'</th>').join('')}</tr></thead>
    <tbody>${list.map((c,i)=>{
     const line=t.stats[i],f=c.form
     return `<tr><th>${c.row?`<button class="link" onclick="Arena.detail(${c.p.i},${c.row.year})">${c.p.name}</button>`:c.p.name+'（模拟）'}${f?badge(f):''}</th>
      ${[t.minutes[i],t.points[i],line.reb,line.ast,line.stl,line.blk,line.to,line.fg+'/'+line.fga,line.th+'/'+line.ta,line.ft+'/'+line.fta,(line.pm>0?'+':'')+line.pm].map(n=>'<td>'+n+'</td>').join('')}</tr>`
    }).join('')}</tbody></table></div><small>状态显示开赛时的数值。投篮列为命中 / 出手。技术统计来自模拟回合。</small></section>`
  }).join('')}`
 }

 let drill=false
 function demo(room=false){
  if(modal.open)modal.close()
  drill=room?'room':true;shopping=move=-1
  state=Draft.fresh()
  for(let i=0;i<10;i++){
   const pool=Draft.replay(state,10000000).offers
   const best=pool.filter(c=>c.price<=(i<5?900000:500000)).sort((a,b)=>b.price-a.price)[0]
   state.events.push(['pick',pool.indexOf(best),-1],['next'])
  }
  d=Draft.replay(state,10000000)
  w=Season.restore(d,state)
  if(room)roomStep(true)
  else simulate(5)
 }
 function simulate(n){
  if(!drill||w.regular+n>15)return
  const fixtures=[...(state.fixtures||[]),...Array.from({length:n},()=>({...w.cfg,live:1,engine:13}))]
  if(saveGame({...state,fixtures})){shopping=-1;render()}
 }
 function trialView(){
  const g=w.games.at(-1),last=w.deals.at(-1),newId=last?g.a.findIndex(c=>c.p.i===last.to.p.i):-1
  const score=`第 ${w.regular} 场　${g.score[0].pts} – ${g.score[1].pts}　${g.win?'胜':'负'}${newId<0?'':'　·　'+short(last.to)+' 出战 '+g.score[0].minutes[newId]+' 分钟，得 '+g.score[0].points[newId]+' 分'}`
  return `<section class="season practiceDesk"><div class="split"><div class="tag">免费演练　/　独立阵容</div><button class="link" onclick="launch()">返回大厅</button></div>
   <div class="war"><div><h2>补强演练</h2><small>系统代选十人。可以竞价或还价，成交后可试打一场。演练不保存，不动用俱乐部资金。</small></div>
    <div class="warinfo"><small>局内余额</small><strong>${cash(d.left-w.fees)}</strong></div></div>
   <div class="split drillActions"><small>${score}</small><div>${btn('换一组','demo()')} ${w.regular<15?btn(w.office?(w.regular===5?'跳过本窗 →':'跳过并打完 →'):w.regular%5===0?'试打一场 →':w.regular<10?'进入下一窗口 →':'打完常规赛 →','simulate('+(w.office||w.regular%5!==0?5-w.regular%5:1)+')','primary tryNext'):''}</div></div>
   ${market()}<div class="panel demoTeam"><h3>本队轮换</h3>${Draft.cn.map((p,i)=>`<div class="split stat"><strong>${p}</strong>${[i,i+5].map(k=>`<div><small>${k<5?'首发':'替补'} · ${Draft.role(w.teams[0].team[k])}</small>${personLink(w.teams[0].team[k])}</div>`).join('')}</div>`).join('')}</div></section>`
 }
 const personLink=c=>`<button class="link" onclick="Arena.detail(${c.p.i},${c.row.year})">${c.p.name} ↗</button>`
 const available=()=>d.left-w.fees+(w.income||0)
 function receipt(r){
  return `<div class="dealNote"><strong>${r.won?'竞价成功':'竞价落败'} · ${r.to.p.name}</strong>　我方 ${cash(r.fee)}　/　${team(r.best.tid)} ${cash(r.best.amount)}<small>${r.won?'已裁掉 '+r.from.p.name+'，本窗口已关闭。':(r.fee===r.best.amount?'同价由对方优先。':'')+'未扣款。对方已将他加入轮换，本窗口竞价次数用完。'}</small></div>`
 }
 function response(r){
  return `<div class="dealNote"><strong>${team(r.tid)} · ${r.to.p.name}</strong>　原价 ${cash(r.asked)}　/　还价 ${cash(r.amount)}<small>${!r.fee?'对方拒绝并撤回了这笔交易。可以考虑其他报价。':r.fee===r.amount?'对方接受还价，请确认交易。':r.fee===r.asked?'对方坚持原价，仍可按原价成交。':'对方回价 '+cash(r.fee)+'，确认后才会成交。'}</small></div>`
 }
 function freeMarket(){
  if(!w.office){
   const deal=w.deals.find(x=>x.day===w.games.length)
   if(!deal)return ''
   return deal.free?receipt(deal):`<div class="dealNote"><strong>交易完成 · ${deal.to.p.name}</strong>　送出 ${deal.from.p.name}　·　支付 ${cash(deal.fee)}${deal.asked?'，节省 '+cash(deal.asked-deal.fee):''}<small>本窗口已关闭，磨合最多下降两级。</small></div>`
  }
  const {board,result,reply}=w.office
  return `<section class="panel signing"><div class="split"><div><div class="tag">${w.regular===5?'第一个窗口':'交易截止日'}　/　第 ${w.regular} 场后</div><h2>自由市场</h2></div><div class="bidCash"><small>可用余额</small><b>${cash(available())}</b></div></div>
  <p>签自由球员和下方交易二选一。每窗可竞价一次、还价一次，开打下一场后关闭。 ${w.offers.length?`<button class="link toShop" onclick="document.getElementById('shop').scrollIntoView({block:'start'})">去谈交易 ↓</button>`:''}</p>
  ${result?receipt(result):`<div class="agentGrid">${board.map((o,i)=>{
   const c=o.to,m=Exhibition.metrics(c)
   return `<article><div class="agentArt">${Kit.visual(c.p,c.row,'agentVisual')}<b>${c.p.pos}</b><span>${Draft.season(c.row.year)}</span></div>
    <div class="agentInfo">${personLink(c)}<small>${Draft.role(c)} · 2K ${c.row.rating??'—'}</small>
    <div class="agentStats">${['pts','orb','ast'].map((k,j)=>`<b>${m[k].toFixed(1)} <small>${['分','板','助'][j]}</small></b>`).join('')}</div>
    <div class="split"><small>${o.rivals.length} 队竞价</small><strong>${cash(o.floor)} 起</strong></div>
    ${!o.options.length?'<small>没有可裁的同位置球员</small>':available()<o.floor?'<small>余额不足</small>':btn('查看竞价 →','bidDialog('+i+')','bidOpen')}</div></article>`
   }).join('')}</div><small>起价与报价均为游戏内模拟。只在胜出后付款，输掉竞价仍可交易。胜场奖金在撤离后到账。</small>`}
   ${reply?response(reply):''}</section>`
 }
 function priceBar(low,high,amount){
  const cap=Math.floor(high/Office.step)*Office.step
  return `<label class="priceBox"><span class="split">我的报价 <b id="myPrice">${cash(amount)}</b></span><input type="range" aria-label="报价金额" id="quoteAmount" min="${low}" max="${cap}" step="50000" value="${amount}" oninput="SeasonUI.refreshQuote()"><small class="split"><span>${cash(low)}</span><span>每档 5 万</span><span>${cash(cap)}</span></small></label>`
 }
 function bidDialog(i){
  const o=w.office?.board[i]
  if(!o||w.office.result||available()<o.floor||!o.options.length)return
  const max=Math.min(o.cap,Math.floor(available()/Office.step)*Office.step)
  popup('密封竞价',`<div id="bidTarget" data-index="${i}"><h3>${o.to.p.name} · ${Draft.season(o.to.row.year)}</h3>
  <small>参考身价 ${cash(o.base)}　·　${o.rivals.length} 支球队参与，补短板与冲排名时更肯出价</small>
  <div class="bidTeams">${o.rivals.map(v=>`<div class="split"><strong>${team(v.tid)}</strong><small>${v.push?'冲击排名 · ':''}${v.need}</small></div>`).join('')}</div>
  <label>胜出后裁掉谁？<select id="release" onchange="SeasonUI.refreshQuote()">${o.options.map((x,k)=>`<option value="${k}">${x.slot<5?'首发':'替补'} · ${x.from.p.name} · 2K ${x.from.row.rating??'—'}</option>`).join('')}</select></label>
  ${priceBar(o.floor,max,Math.min(o.base,max))}<div id="quotePreview"></div>
  <p>仅限一次，须高于对手。急需补位的强队可能超出你的报价上限。胜出立即签约，裁员不退款，磨合最多降两级并取消轮休。落败不扣钱。</p>${btn('提交密封报价','bid('+i+')','primary submitBid')}</div>`)
  refreshQuote()
  modal.scrollTop=0
 }
 function refreshQuote(){
  const fee=+$('#quoteAmount').value
  $('#myPrice').textContent=cash(fee)
  const target=$('#bidTarget')
  if(target){
   const pick=w.office.board[+target.dataset.index].options[+$('#release').value]
   $('#quotePreview').innerHTML=`<small>签下后余额 ${cash(available()-fee)} · ${Draft.role(pick.from)} → ${Draft.role(pick.to)}</small>`+tradePreview({...pick,fee})
  }
 }
 function bid(i){
  if(!w.office||w.office.result||!$('#bidTarget'))return
  const o=w.office.board[i],pick=o.options[+$('#release').value]
  const entry={key:o.key,slot:pick.i,release:pick.from.p.id,amount:+$('#quoteAmount').value,day:w.regular,afterCare:w.receipts.some(r=>r.day===w.regular)}
  const won=entry.amount>o.best.amount
  const next={...state,bids:[...(state.bids||[]),entry]}
  if(won)next.coach={...w.cfg,rest:null}
  if(saveGame(next)){
   modal.close();move=-1;render(true)
   $('.dealNote')?.scrollIntoView({block:'center'})
   notify(won?'签约成功，已进入轮换':'对方赢得竞价，资金未扣除')
  }
 }
 const lower=o=>Math.max(100000,Math.round(o.fee/100000)*50000)
 function haggle(i){
  const o=w.offers[i]
  if(!w.office||w.office.reply||!o||o.fee<150000||available()<lower(o))return
  const top=Math.min(o.fee-50000,Math.floor(available()/50000)*50000)
  popup('向'+team(o.tid)+'还价',`<h3>${o.from.p.name} → ${o.to.p.name}</h3><p>对方要价 ${cash(o.fee)}　·　${o.motive}${o.core?'，涉及球队核心':''}。</p>
   ${priceBar(lower(o),top,Math.min(top,Math.round(o.fee*.8/50000)*50000))}
   <p>本窗口只能还价一次。对方可能接受、回价或撤回交易。收到回复后由你决定是否成交。</p>${btn('发出还价','counter('+i+')','primary sendCounter')}`)
 }
 function counter(i){
  if(!w.office||w.office.reply||!$('#quoteAmount'))return
  const o=w.offers[i]
  const entry={day:w.regular,players:Office.pair(o),amount:+$('#quoteAmount').value,afterCare:w.receipts.some(r=>r.day===w.regular)}
  if(saveGame({...state,talks:[...(state.talks||[]),entry]})){
   shopping=o.i;modal.close();render(true)
   $('.signing .dealNote:last-child')?.scrollIntoView({block:'center'})
  }
 }
 function haggleButton(o,i){
  if(!w.office||w.office.reply)return ''
  if(o.fee<150000)return '<small>已是底价</small>'
  if(available()<lower(o))return '<small>低于还价下限</small>'
  return btn('还价','haggle('+i+')','haggle')
 }


 const recent=()=>w.stories.find(r=>r.day===w.games.length)
 const trained=c=>w.cfg.mentor?.id===c.p.i&&FormBook.level(c.form)<3
 const minutesOf=i=>i<5?w.teams[0].mins[i]:48-w.teams[0].mins[i-5]
 function condition(f){
  if(f.out)return (f.injury?f.injury+' · ':'')+'伤停 '+f.out+' 场'
  if(f.rest)return '轮休'
  return [f.ease?'复出适应':'',f.cold?'低迷 '+f.cold+' 场':f.hot?'火热 '+f.hot+' 场':''].filter(Boolean).join(' · ')||'正常'
 }
 function storyLine(r){
  return r.title+' · '+r.name+'　'+(r.option||'未干预')+(r.cost?'　−'+cash(r.cost):'')
 }
 function storyPanel(){
  const item=w.pending,r=recent()
  if(!item){
   if(!r)return ''
   const i=w.teams[0].team.findIndex(c=>c.p.i===r.subject);if(i<0)return '<p>事件球员已离队。</p>'
   const f=w.teams[0].team[i].form
   return `<div class="decisionDone"><div><b>${storyLine(r)}</b><small>${r.desc||'按原计划备战。'}${f.bonus?' 目前安排 '+minutesOf(i)+' 分钟。':''}</small></div>${btn('查看球员','managePlayer('+i+')','link')}</div>`
  }
  const c=item.target,i=w.teams[0].team.findIndex(t=>t.p.i===c.p.i),f=w.teams[0].team[i].form
  return `<section class="storyBox"><div class="storyHead"><div class="storyPlayer">${Kit.visual(c.p,c.row,'eventArt')}</div><div>
   <div class="tag">更衣室　/　第 ${item.day} 场后</div><h2>${item.title}</h2><strong>${c.p.name}</strong> <small>${c.p.pos} · ${Draft.season(c.row.year)}</small>
   <p>${item.text}</p><small>疲劳 ${f.fatigue} / 100　·　${condition(f)}　·　下场预计 ${minutesOf(i)} 分钟</small></div></div>
   <div class="decisionGrid">${item.options.map((o,j)=>`<button class="choiceCard" onclick="SeasonUI.choose(${j})" ${o.cost>available()?'disabled':''}>
    <b>${o.title}</b><span>${o.desc}</span><strong>${o.cost?cash(o.cost):'免费'}　${o.cost>available()?'余额不足':'→'}</strong></button>`).join('')}</div>
   <div class="split"><small>局内余额 ${cash(available())} · 开赛后事件失效</small>${btn('不干预','choose(-1)','link skipDecision')}</div></section>`
 }
 function choose(index){
  const item=w.pending,o=item?.options[index]
  if(!item||index!==-1&&(!o||o.cost>available()))return
  if(!o?.cost)return decide(index)
  popup(o.title,`<p>${item.target.p.name} · ${o.desc}</p><p>从本局余额扣除 ${cash(o.cost)}，剩余 ${cash(available()-o.cost)}。不占用本场特训或恢复名额。</p>${btn('确认支付','decide('+index+')','primary payDecision')}`)
 }
 function decide(index){
  if(!w.pending)return
  const {target,type,day}=w.pending
  const entry={id:target.p.i,type,day,index}
  if(saveGame({...state,decisions:[...(state.decisions||[]),entry]})){
   if(modal.open)modal.close()
   render(true)
   $('.decisionDone')?.scrollIntoView({block:'center'})
   notify(index===-1?'已选择不干预':'已执行更衣室决定')
  }
 }
 function develop(i,skill){
  const c=w.teams[0].team[i]
  if(w.finish||!c||FormBook.level(c.form)>=3)return
  const mentor=skill===-1?null:{id:c.p.i,skill}
  modal.close()
  update('mentor',mentor)
  notify(mentor?c.p.name+' · 重点培养'+FormBook.skills[skill]:'已恢复自动成长')
 }
 function growthPlan(i){
  if(state.v<5||w.finish)return ''
  const c=w.teams[0].team[i],f=c.form,n=minutesOf(i)
  const status=f.out?'本场伤停':f.rest?'本场轮休':'预计 '+n+' 分钟 · 模拟伤停概率约 '+(FormBook.risk(f,n)*100).toFixed(1)+'%'
  return `<div class="development"><strong>${status}</strong>
   ${f.readyReturn?'<small>按计划休整中，复出时免除适应期。</small>':''}
   ${f.ease?'<small>复出适应期，投篮受影响。超过 28 分钟，再次伤停风险增加。</small>':''}
   ${f.bonus?`<small>事件目标 · 出场至少 ${f.bonus.min} 分钟，额外经验 +${f.bonus.xp}</small>`:''}
   ${FormBook.level(f)<3?`<div class="split"><b>重点培养</b>${trained(c)?btn('取消','develop('+i+',-1)','link'):''}</div>
    <div class="devSkills">${FormBook.skills.map((s,k)=>`<button aria-pressed="${trained(c)&&w.cfg.mentor.skill===k}" onclick="SeasonUI.develop(${i},${k})">${s}</button>`).join('')}</div>
    <small>全队限一人，免费。出场至少 16 分钟时，经验 +4，突破优先提升所选技能。可随时改选。</small>`:''}</div>`
 }
 function trainingLine(){
  const i=w.teams[0].team.findIndex(trained)
  if(i<0||w.finish)return ''
  const c=w.teams[0].team[i],n=minutesOf(i)
  return `<div class="trainingLine"><strong>${c.p.name} · ${FormBook.skills[w.cfg.mentor.skill]}培养</strong><small>预计 ${n} 分钟　${n>=16?'满足 16 分钟目标':'不足 16 分钟，无法获得培养加成'}</small></div>`
 }
 function roomStep(fast=false){
  if(drill!=='room'||w.pending||w.games.length>=15)return
  const next=Stories.schedule(state.seed).find(day=>day>w.games.length&&day<15)
  const count=fast?(next||15)-w.games.length:1
  const fixtures=[...(state.fixtures||[]),...Array.from({length:count},(_,i)=>({...w.cfg,rest:i?null:w.cfg.rest,engine:13,live:1,life:1}))]
  if(saveGame({...state,fixtures,coach:{...w.cfg,rest:null}}))render()
 }
 function roomView(){
  const g=w.games.at(-1),r=recent(),day=w.games.length,team=w.teams[0].team
  const key=w.pending?.target.p.i??r?.subject??g.story?.subject
  const i=team.findIndex(c=>c.p.i===key)
  const last=g.story,who=last?g.a.findIndex(c=>c.p.i===last.subject):-1
  return `<section class="season roomDemo"><div class="split"><div class="tag">免费演练　/　独立模拟</div><button class="link" onclick="launch()">返回大厅</button></div>
   <div class="split roomTitle"><h1>更衣室演练</h1>${btn('换一队 ↻','demo(true)')}</div>
   <small>系统代选并快进到事件日。决定处理方式，调整出场时间，试打一场看结果。演练不保存，不动用俱乐部资金。</small>
   ${storyPanel()}
   ${!w.pending?`<div class="roomScore"><div><small>常规赛 ${day} / 15　·　${g.win?'胜':'负'}　对阵${Season.names[g.opp]}</small>
   <h2>${g.score[0].pts} – ${g.score[1].pts}</h2>
   ${who>=0?`<strong>${last.name} · 出场 ${g.score[0].minutes[who]} 分钟，得到 ${g.score[0].points[who]} 分</strong>`:''}
   ${gameEvents(g)||'<small>本场没有新的状态变化。</small>'}</div>
   <div class="actions">${day<15?btn('试打一场 →','roomStep()','primary runRoom')+(day<14?btn('快进至下次事件','roomStep(true)','skipRoom'):''):btn('重新演练','demo(true)','primary')}</div></div>`:''}
   ${day<15?`<div class="panel roomLineup"><div class="split"><h3>本队轮换</h3>${btn('成长与伤停说明','how()','link')}</div>
    <small>点姓名安排重点培养、轮休或恢复。中间数字为首发分钟数。余额 ${cash(available())} · 磨合 ${w.teams[0].chem} / 6</small>${trainingLine()}
    ${Draft.cn.map((s,k)=>{
     const n=w.teams[0].mins[k]
     const tile=j=>`<button class="${j===i?'subject':''}" onclick="SeasonUI.managePlayer(${j})"><small>${j<5?'首发':'替补'} · ${minutesOf(j)} 分钟</small><b>${team[j].p.name}</b>${badge(team[j].form)}<small>经验 ${team[j].form.xp} / 100</small></button>`
     return `<div class="roomPair">${tile(k)}<label>${s}<select aria-label="${s}首发分钟" onchange="SeasonUI.minute(${k},this.value)" ${[48,0].includes(n)?'disabled':''}>${[...new Set([...Season.minutes,n])].map(v=>`<option ${v===n?'selected':''}>${v}</option>`).join('')}</select></label>${tile(k+5)}</div>`
    }).join('')}</div>`:''}
    ${w.stories.length?`<div class="panel roomLog"><h3>决定记录</h3>${w.stories.map(t=>`<p>第 ${t.day} 场后 · ${storyLine(t)}</p>`).join('')}</div>`:''}
   </section>`
 }


 return {openPane,contract,choose,decide,develop,roomStep,demo,simulate,refreshQuote,bidDialog,bid,haggle,counter,shop,predict,managePlayer,confirmCare,care,rest,how,trade,accept,open,update,minute,exchange,play,show,settle,rules,roster,tradeCenter,keyGame,keySet,keySwap,keyContinue,keyFinish,keyCancel}
})();




const Court27=(()=>{
 const period=n=>n<4?'第 '+(n+1)+' 节':'加时 '+(n-3)
 const signed=n=>n>0?'+'+n:String(n)
 function preview(u){
  const units=Sim25.rotation(u,true),mins=f=>4*units.filter(x=>f(x.q)).length
  const risk=mins(q=>q.noCreator||q.benchNoCreator),crowd=mins(q=>q.heavy>=3),space=mins(q=>q.space>=3)
  const fit=mins(q=>Sim25.OFF[u.attack].need(q))
  return `<section class="court27"><h3>轮换推演　<small>常规时间 · 每格 4 分钟</small></h3>
  <div class="tiles27">${[['战术条件满足',fit],['至少三名射手',space],['组织不足',risk],['三人以上高出手',crowd]].map(([t,v])=>'<div>'+t+'<b>'+v+' 分钟</b></div>').join('')}</div>
  <div class="segments27">${units.map((x,i)=>'<span class="'+(Sim25.OFF[u.attack].need(x.q)?'fit27':'gap27')+'" title="'+period(Math.floor(i/3))+' · '+x.cards.map(c=>c.p.name).join('、')+'">'+x.q.space+'</span>').join('')}</div>
  <small>格内为射手数，橙色斜纹表示进攻条件不足。按当前计划推演，不含临场调整。</small>
  <p>${risk?'有时段缺少组织。试试让替补控卫承担更多串联，或调整主控分钟。':crowd?'多人同时需要球权，试试把一名主攻手放进第二阵容。':fit<48?'部分轮换不适合当前进攻。调整替补搭配，或切换战术后比较。':'当前各时段均达到进攻要求，可再对照对手防守。'}</p>
  <details><summary>查看 12 段场上阵容</summary>${units.map((x,i)=>'<p>'+i*4+'–'+(i+1)*4+' 分钟　'+x.cards.map(c=>c.p.name).join(' / ')+'</p>').join('')}</details></section>`
 }
 let log=[],timer
 function describe(e){
  const [q,s,n,name,kind,zone,x,y]=e,d=s?y-x:x-y
  const play=kind==='ft'?'罚球':kind==='putback'?'补篮':kind==='and1'?'打成投篮犯规并命中':zone==='three'?'三分':zone==='rim'?'篮下':'中投'
  return period(q)+' · '+(s?'对手':'我方')+'　'+name+' '+play+' +'+n+(d===0?'　追平':d>0&&d<n?'　反超':'')
 }
 function game(g){
  clearInterval(timer);timer=null
  const [a,b]=g.score
  log=a.log?.track27||b.log?.track27?.map(([q,s,n,p,k,z,x,y])=>[q,1-s,n,p,k,z,y,x])||[]
  if(!log.length)return ''
  const points=log.map(e=>e[6]-e[7]),peak=Math.max(4,...points.map(Math.abs))
  const path='M0 50 '+points.map((d,i)=>'L'+(i+1)*600/log.length+' '+(50-44*d/peak)).join(' ')
  const diff=[['两分',2*(a.fg-a.three-b.fg+b.three)],['三分',3*(a.three-b.three)],['罚球',a.ft-b.ft]]
  const key=log.filter(e=>e[0]>=3&&Math.abs(e[6]-e[7])<=3).slice(-4)
  const pivot=diff.slice().sort((l,r)=>Math.abs(r[1])-Math.abs(l[1]))[0]
  return `<section class="court27"><h3>比赛走势　<small>按得分回合排列 · 上方为我方领先</small></h3>
   <div class="score27"><strong id="num27">${a.pts} – ${b.pts}</strong><span id="note27">终场 · 最大领先 ${Math.max(0,...points)} 分 · 最多落后 ${Math.max(0,...points.map(v=>-v))} 分</span></div>
   <svg viewBox="0 0 600 100" preserveAspectRatio="none" aria-label="本队分差曲线"><path d="M0 50H600" stroke="#7792ad" stroke-dasharray="4 4"/>${a.q.map((_,i)=>'<path d="M'+log.filter(e=>e[0]<i).length*600/log.length+' 0v100" stroke="#38516a"/>').join('')}<path d="${path}" fill="none" stroke="#ffab62" stroke-width="2.4"/><path id="cursor27" d="M598 0v100" stroke="white" stroke-width="2"/></svg>
   <input id="seek27" aria-label="定位得分回合" type="range" min="0" max="${log.length}" value="${log.length}" oninput="Court27.seek(+this.value)">
   <div class="actions"><button id="play27" onclick="Court27.play()">回放得分</button><button onclick="Court27.seek(${log.length})">跳至终场</button>${a.q.map((n,i)=>'<button onclick="Court27.seek('+log.filter(e=>e[0]<=i).length+')">'+period(i)+' '+n+'–'+b.q[i]+'</button>').join('')}</div>
   <h4>净分拆解 · ${pivot[0]}得分差 ${signed(pivot[1])}</h4>
   <div class="tiles27">${diff.concat([['全场',a.pts-b.pts]]).map(([t,v])=>'<div>'+t+'<b>'+signed(v)+'</b></div>').join('')}</div>
   <p>前场篮板 ${a.orb}–${b.orb}　失误 ${a.to}–${b.to}　替补得分 ${a.bench}–${b.bench}</p>
   ${key.length?'<details open><summary>末节及加时 · 分差三分内的最后几次得分</summary>'+key.map(e=>'<p>'+e[6]+'–'+e[7]+'　'+describe(e)+'</p>').join('')+'</details>':''}</section>`
 }
 function seek(i,auto=false){
  const input=document.getElementById('seek27')
  if(!input){clearInterval(timer);timer=null;return}
  const e=log[i-1]
  input.value=i
  document.getElementById('num27').textContent=e?e[6]+' – '+e[7]:'0 – 0'
  document.getElementById('note27').textContent=e?describe(e)+(i===log.length?' · 终场':''):'比赛开始'
  document.getElementById('cursor27').setAttribute('d','M'+(2+596*i/log.length)+' 0v100')
  if(!auto||i>=log.length){clearInterval(timer);timer=null;document.getElementById('play27').textContent=i===log.length?'重新回放':'继续播放'}
 }
 function play(){
  let i=+document.getElementById('seek27').value
  if(timer)return seek(i)
  if(i===log.length)i=0
  seek(i,true)
  document.getElementById('play27').textContent='暂停'
  timer=setInterval(()=>seek(++i,true),380)
 }
 return {game,preview,seek,play}
})()


