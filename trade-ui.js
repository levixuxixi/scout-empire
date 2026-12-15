'use strict'
// v0.24 独立交易中心界面。所有按钮都写入交易记录，并在下一场比赛前生效。
const TradeUI=(()=>{
 let tab='trade',tid=1,give=[],get=[],cash=0,cashMode='pay',tpeUse=0,msg=null
 const T=(k)=>k==='trade'?'交易谈判':k==='fa'?'自由市场':k==='inbox'?'收到的报价':'交易记录'
 const money=n=>(n<0?'−$':'$')+Math.abs(Math.round(n)).toLocaleString('en-US')
 const cashText=n=>n%10000===0?(n/10000)+' 万':money(n)
 const arc={contender:'争冠',fringe:'季后赛边缘',rebuild:'重建'}
 const termName={full:'正式合同',short:'短合同 · 3 场',vet:'老将底薪',injury:'伤病替代'}
 function load(){
  if(!s)return {error:'save'}
  if(!s.run)return {error:'run'}
  const draft=s.run.draft
  if(!draft)return {error:'draft'}
  try{
   const d=Draft.replay(draft,s.run.budget)
   if(d.round!==10)return {error:'draft',d}
   const w=Season.restore(d,draft)
   const fo=draft.fo&&draft.fo.v===FO.VERSION?draft.fo:{v:FO.VERSION,seq:0,deals:[],tpe:0,rejects:[]}
   return {d,w,fo,draft}
  }catch(e){return {error:'broken',message:e.message}}
 }
 function paint(){main.innerHTML=view()}
 function refresh(){launch(8)}
 function season(){
  const c=load()
  if(c.error)return notify('当前没有可进入的赛季')
  launch(1)
  SeasonUI.open(c.d,s.run.draft)
 }
 function team(id){return id===0?esc(s.name):Season.names[id]}
 function seasonOf(c){return Draft.season(c.row.year)}
 function pips(n,max=5){return `<span class="foPips" aria-label="估值 ${n}">${Array.from({length:max},(_,i)=>`<i class="${i<Math.round(n/25)?'on':''}"></i>`).join('')}</span>`}

 function header(c){
  const {d,w,fo}=c,rec=w.standings.find(t=>!t.id)
  const left=FO.available(d,w,fo)
  const deadline=w.regular>=15
  return `<div class="foHero"><div><div class="tag">交易中心　/　总经理办公室</div><h2>把阵容变成你的方案</h2>
   <small>第 ${w.regular} 场后　·　${deadline?'交易已截止，仍可处理自由市场':'下一次开赛前生效'}　·　已结束比赛不会重算</small></div>
   <div class="foHeroStats"><div><small>赛季预算</small><b>${money(left)}</b></div><div><small>交易特例</small><b>${money(FO.tpeBalance(fo))}</b></div><div><small>本队名单</small><b>${w.teams[0].team.length+(w.extras||[]).length} 人</b></div><div><small>磨合</small><b>${w.teams[0].chem??0} / 6</b></div></div>
   <div class="foHeroActions"><button onclick="TradeUI.season()">回到赛季 →</button><button class="link" onclick="launch()">返回大厅</button></div></div>
   ${deadline?'<div class="foNotice">常规赛已结束，交易窗口关闭。自由市场仍可签人，但不能改变已经打完的比赛。</div>':''}`
 }
 function tabs(c){
  const {d,w,fo}=c
  const inbox=FO.incoming(d,w,fo,d.seed).filter(o=>!(fo.rejects||[]).includes(o.id))
  return `<div class="foTabs">${['trade','fa','inbox','log'].map(k=>`<button class="${tab===k?'selected':''}" onclick="TradeUI.tab('${k}')">${T(k)}${k==='inbox'&&inbox.length?' · '+inbox.length:''}${k==='fa'?' · '+FO.freeAgents(d,w,fo,d.seed).length:''}</button>`).join('')}</div>`
 }
 function view(){
  const c=load()
  if(c.error==='save')return `<section class="panel"><h2>还没有俱乐部</h2><p>先建队，再进入交易中心。</p><button class="primary" onclick="profile(0)">创建俱乐部 →</button></section>`
  if(c.error==='run')return `<section class="panel"><h2>还没有进行中的赛季</h2><p>交易中心只在联盟征战期间开放。先带入资金并完成选秀。</p><button class="primary" onclick="launch(1)">去选秀 →</button></section>`
  if(c.error==='draft')return `<section class="panel"><h2>选秀还没完成</h2><p>签满 10 人后才能开启交易谈判。</p><button class="primary" onclick="launch(1)">回到选秀 →</button></section>`
  if(c.error)return `<section class="panel"><h2>交易中心暂时无法读取</h2><p>${esc(c.message||'存档异常')}</p><button onclick="launch(7)">打开资金与存档</button></section>`
  const {w}=c
  if(w.finish)return `${header(c)}<section class="panel"><h2>赛季已经结束</h2><p>交易记录会保留在收支明细里。下一局重新开始。</p><button class="primary" onclick="launch(1)">去结算 →</button></section>`
  return `${header(c)}${tabs(c)}<div class="foBody">${tab==='trade'?tradeTab(c):tab==='fa'?faTab(c):tab==='inbox'?inboxTab(c):logTab(c)}</div>`
 }

 // ---------- 交易谈判 ----------
 function teamList(c){
  const {w,fo}=c
  return `<aside class="foTeams"><div class="split"><h3>联盟球队</h3><small>交易意愿 · 滑动选择</small></div>${w.teams.slice(1).map((t,i)=>{
   const id=i+1,p=FO.teamProfile(id,w),deals=FO.dealsWith(fo,id)
   return `<button class="foTeam ${id===tid?'selected':''}" onclick="TradeUI.team(${id})">
    <span class="foRank">${p.rank}</span><span class="foTeamName"><b>${Season.names[id]}</b><small>${p.archName} · ${p.rec.w} 胜 ${p.day-p.rec.w} 负${deals?' · 已交易 '+deals+' 次':''}</small><span class="foBar"><i style="width:${p.willing}%"></i></span></span>
    <span class="foNeed">${p.needNames.slice(0,2).join(' · ')||'阵容均衡'}</span></button>`
  }).join('')}</aside>`
 }
 function playerRow(c,side){
  const prof=c.prof,book=c.w.book
  const out=FO.injury(c.card,book)
  const tag=side==='get'?FO.untouchableOf(prof,c.card):null
  const selected=(side==='get'?get:give).includes(FO.key(c.card))
  return `<button class="foPlayer ${selected?'selected':''}" onclick="TradeUI.${side==='get'?'pickGet':'pickGive'}('${FO.key(c.card)}')" aria-pressed="${selected}">
   <span class="foPos ${c.card.p.pos}">${c.card.p.pos}</span>
   <span class="foPName"><b>${c.card.p.name}</b><small>${seasonOf(c.card)} · 2K ${c.card.row.rating??'—'} · ${Draft.role(c.card)}</small>
    <small>${out?'伤停 '+out+' 场':''}${out&&tag?' · ':''}${tag||''}${!out&&!tag?'可交易':''}</small></span>
   <span class="foVal"><b>${FO.value(c.card)}</b><small>估值</small></span></button>`
 }
 function rivalPanel(c){
  const {w}=c,prof=FO.teamProfile(tid,w),unit=prof.t
  const rows=Draft.positions.map((pos,i)=>{
   const list=[unit.team[i],...(unit.depth||[]).filter(c=>c?.row&&c.p.pos===pos)].filter(c=>c?.row).sort((a,b)=>FO.value(b)-FO.value(a))
   const bench=unit.team[i+5]
   return `<div class="foPosGroup"><div class="split"><b>${pos} · ${Draft.cn[i]}</b><small>${list.length} 名可交易</small></div>
    ${list.map(card=>playerRow({...c,prof,card},'get')).join('')}
    ${bench&&!bench.row?`<div class="foSys">${bench.p.name} · 系统轮换（不可交易）</div>`:''}</div>`
  }).join('')
  return `<section class="panel foRival"><div class="split"><div><div class="tag">${prof.archName}　/　第 ${prof.rank} 名</div><h3>${team(tid)}</h3><small>${prof.rec.w} 胜 ${prof.day-prof.rec.w} 负 · 交易意愿 ${prof.willing} / 100 · 已交易 ${FO.dealsWith(c.fo,tid)} 次</small></div>
   <div class="foNeedBox"><small>位置需求</small><b>${prof.needNames.join(' · ')||'阵容均衡'}</b></div></div>
   <div class="foMeter"><span style="width:${prof.willing}%"></span></div>
   <p class="foHint">${prof.arch==='contender'?'争冠球队看重即战力和首发强度，通常不愿接手长期伤停或明显降级。':prof.arch==='rebuild'?'重建球队更愿意讨论年轻版本、到期筹码和现金，但不会无条件接手老将。':'季后赛边缘球队会补位置短板，也会计算交易后的首发变化。'}</p>
   ${rows}</section>`
 }
 function myPanel(c){
  const {w,fo}=c
  const dressed=w.teams[0].team,extras=w.extras||[]
  const group=Draft.positions.map((pos,i)=>{
   const a=dressed[i],b=dressed[i+5]
   return `<div class="foMyPos"><small>${pos}</small>${[a,b].filter(Boolean).map(card=>myRow(card,c)).join('')}</div>`
  }).join('')
  return `<section class="panel foMine"><div class="split"><h3>我的阵容</h3><small>点击送出 1–2 人</small></div>
   <div class="foMyGrid">${group}</div>
   ${extras.length?`<div class="foExtras"><div class="split"><b>储备 / 未激活</b><small>${extras.length} 人</small></div>${extras.map(card=>`<div class="foExtraRow">${myRow(card,c,true)}<button class="link" onclick="TradeUI.swapDialog('${FO.key(card)}')">激活</button><button class="link" onclick="TradeUI.waive('${FO.key(card)}')">裁掉</button></div>`).join('')}</div>`:''}
   <small>轮换仍为每位置 2 人，共 10 人；储备最多 3 人。伤停球员可以交易，但对方会折价。</small></section>`
 }
 function myRow(card,c,extra=false){
  const selected=give.includes(FO.key(card)),out=FO.injury(card,c.w.book),learn=c.w.book.get(card).learning
  return `<div class="foMyRow ${selected?'selected':''}"><button class="foPick" onclick="TradeUI.pickGive('${FO.key(card)}')" aria-pressed="${selected}"><span class="foPos ${card.p.pos}">${card.p.pos}</span><span><b>${card.p.name}</b><small>${seasonOf(card)} · 2K ${card.row.rating??'—'} · 估值 ${FO.value(card)}</small><small>${out?'伤停 '+out+' 场':learn?'新援融入 '+learn+' 场':'健康'}</small></span></button>${extra?'':`<button class="link" onclick="TradeUI.swapDialog('${FO.key(card)}',true)">下放</button>`}</div>`
 }
 function selectedCards(c){
  const {w}=c
  const all=[...w.teams[0].team,...(w.extras||[])]
  const gv=give.map(k=>all.find(x=>FO.key(x)===k)).filter(Boolean)
  const gg=get.map(k=>FO.resolve(k)).filter(Boolean)
  return {gv,gg}
 }
 function price305(left,regular,wins){
  const pay=cashMode==='pay'?cash:-cash
  if(pay>left)return '现金不足，请降低报价。'
  let need=0
  while(need<15-regular&&Economy.reward(wins+need)-Economy.reward(wins)<pay)need++
  const hint=pay<=0?'':Economy.reward(wins+need)-Economy.reward(wins)<pay?'剩余常规赛全胜的新增胜奖也不够覆盖现金。':'按目前胜奖档位，再赢 '+need+' 场常规赛的新增胜奖可覆盖现金。'
  return '按当前报价，成交后余额 '+money(left-pay)+'。'+hint
 }
 function swap305(out,inn){
  if(out.length!==1||inn.length!==1)return ''
  const a=out[0].row,b=inn[0].row
  if(!a?.box||!b?.box||!a.games||!b.games)return ''
  const parts=['得分','篮板','助攻'].map((name,i)=>{
   const v=+(b.box[i]/b.games-a.box[i]/a.games).toFixed(1)
   return name+' '+(v>0?'+':'')+v
  })
  return '<small>换入减送出 · 赛季场均变化<br>'+parts.join('　')+'<br>未校正出场时间，不代表交易后表现。</small>'
 }

 function builder(c){
  const {d,w,fo}=c
  const {gv,gg}=selectedCards(c)
  const left=FO.available(d,w,fo)
  const wins305=w.games.slice(0,15).filter(x=>x.win).length;const offerCash=cashMode==='pay'?cash:-cash
  const cashMax=Math.min(FO.CASH_MAX,Math.max(0,left))
  const can=w.regular<15&&(give.length||get.length)
  return `<section class="panel foBuilder"><div class="split"><h3>报价单</h3><small>${give.length} 换 ${get.length}${cash?' + 现金':''}${tpeUse?' + 特例':''}</small></div>
   <div class="foOfferLines"><div><small>送出</small><b>${gv.map(x=>x.p.name).join(' + ')||'—'}</b></div><div><small>换回</small><b>${gg.map(x=>x.p.name).join(' + ')||'—'}</b></div></div>
   <div class="assist305"><div id="price305" aria-live="polite" data-left="${left}" data-day="${w.regular}" data-wins="${wins305}">${price305(left,w.regular,wins305)}</div>${swap305(gv,gg)}</div><div class="foCashMode"><button class="${cashMode==='pay'?'selected':''}" onclick="TradeUI.mode('pay')">我付现金</button><button class="${cashMode==='receive'?'selected':''}" onclick="TradeUI.mode('receive')">对方付现金</button></div>
   <label class="foRange"><span class="split"><span>现金</span><b id="cashLabel">${money(cash)}</b></span><input id="cashRange" type="range" min="0" max="${cashMode==='pay'?cashMax:FO.CASH_MAX}" step="100000" value="${Math.min(cash,cashMode==='pay'?cashMax:FO.CASH_MAX)}" oninput="TradeUI.setCash(this.value)"><small class="split"><span>$0</span><span>${cashMode==='pay'?'可用 '+money(cashMax):'上限 '+money(FO.CASH_MAX)}</span></small></label>
   ${fo.tpe>0?`<label class="foRange"><span class="split"><span>交易特例</span><b id="tpeLabel">${money(tpeUse)}</b></span><input type="range" min="0" max="${FO.tpeBalance(fo)}" step="100000" value="${tpeUse}" oninput="TradeUI.setTpe(this.value)"><small>本赛季有效，不能提现；按 80% 计入对方估值。</small></label>`:'<small>交易特例：送出更高价值筹码后产生，可在后续报价中抵现金。</small>'}
   <div id="planPreview">${planPreview(c)}</div>
   <div class="actions"><button class="primary" onclick="TradeUI.submit()" ${can?'':'disabled'}>提交报价 →</button><button class="link" onclick="TradeUI.clearOffer()">清空</button></div>
   ${msg?`<div class="foMsg ${msg.status}"><b>${msg.status==='accept'?'对方接受':msg.status==='counter'?'对方反报价':'对方拒绝'}</b><p>${esc(msg.reason||'')}</p>${msg.detail?.fillers?.length?`<p>为符合人数规则，对方会自动补入：${msg.detail.fillers.join('、')}。</p>`:''}${msg.status==='counter'?`<div class="foCounter">他们还价：${(msg.counter.give||[]).map(k=>FO.resolve(k)?.p.name).filter(Boolean).join(' + ')||'无'} 换 ${(msg.counter.get||[]).map(k=>FO.resolve(k)?.p.name).filter(Boolean).join(' + ')||'无'}${msg.counter.cash?` · ${money(Math.abs(msg.counter.cash))}${msg.counter.cash<0?' 对方付':' 我付'}`:''}${msg.counter.tpe?` · 特例 ${money(msg.counter.tpe)}`:''}</div><div class="actions"><button class="primary" onclick="TradeUI.acceptCounter()">填入反报价</button><button onclick="TradeUI.adjustCounter()">调整报价</button><button class="link" onclick="TradeUI.cancel()">终止谈判</button></div>`:''}</div>`:''}
   </section>`
 }
 function planPreview(c){
  const {w}=c
  if(!give.length&&!get.length)return '<small class="foHint">选择送出和目标球员后，这里会检查双方人数与位置规则。</small>'
  const gv=get.map(k=>FO.resolve(k)).filter(Boolean),ov=give.map(k=>{const all=[...w.teams[0].team,...(w.extras||[])];return all.find(x=>FO.key(x)===k)}).filter(Boolean)
  const my=FO.rosterPlan(w.teams[0].team,w.extras||[],give,gv)
  const ai=FO.aiPlan(FO.teamProfile(tid,w).t,get,ov)
  const vout=ov.reduce((s,x)=>s+FO.value(x),0),vin=gv.reduce((s,x)=>s+FO.value(x),0)
  return `<div class="foPlan"><div><small>本队交易后</small><b class="${my.error?'negative':'positive'}">${my.error||(10+(my.extras?.length||0))+' 人 · 位置合规'}</b></div><div><small>对方交易后</small><b class="${ai.error?'negative':'positive'}">${ai.error||'阵容合规'}</b></div><div><small>估值对比</small><b>${Math.round(vout*10)/10} → ${Math.round(vin*10)/10}</b></div></div>`
 }
 function tradeTab(c){
  return `<div class="foTradeGrid">${teamList(c)}<div class="foTradeMain">${rivalPanel(c)}${myPanel(c)}${builder(c)}</div></div>`
 }
 function submit(){
  const c=load();if(c.error)return
  const {d,w,fo}=c
  if(w.regular>=15)return notify('交易窗口已关闭')
  if(!give.length&&!get.length)return notify('请至少选择一名球员')
  const offer={tid,give:give.slice(),get:get.slice(),cash:cashMode==='pay'?cash:-cash,tpe:tpeUse}
  let r
  try{r=FO.evaluate(d,w,offer,fo)}catch(e){return notify(e.message)}
  if(r.status==='accept'){
   commit({kind:'trade',day:w.regular,tid,out:give.slice(),inn:(r.finalGet||get).slice(),cash:offer.cash,tpe:offer.tpe},r.tpeGain||0,'交易完成')
   return
  }
  msg={status:r.status,reason:r.reason,counter:r.counter}
  paint()
 }
 function acceptCounter(){
  if(!msg?.counter)return
  const x=msg.counter
  give=(x.give||[]).slice();get=(x.get||[]).slice()
  cash=Math.abs(x.cash||0);cashMode=(x.cash||0)<0?'receive':'pay';tpeUse=x.tpe||0
  msg=null;paint();notify('已填入反报价，可再次提交')
 }
 function adjustCounter(){if(msg?.counter){const x=msg.counter;give=(x.give||[]).slice();get=(x.get||[]).slice();cash=Math.abs(x.cash||0);cashMode=(x.cash||0)<0?'receive':'pay';tpeUse=x.tpe||0}msg=null;paint()}
 function cancel(){msg=null;paint()}
 function clearOffer(){give=[];get=[];cash=0;tpeUse=0;msg=null;paint()}
 function selectTeam(id){tid=id;give=[];get=[];cash=0;tpeUse=0;msg=null;paint()}
 function pickGet(k){
  if(get.includes(k))get=get.filter(x=>x!==k)
  else{if(get.length>=2)return notify('一笔交易最多选择两名目标球员');get.push(k)}
  msg=null;paint()
 }
 function pickGive(k){
  if(give.includes(k))give=give.filter(x=>x!==k)
  else{if(give.length>=2)return notify('一笔交易最多送出两名球员');give.push(k)}
  msg=null;paint()
 }
 function mode(m){cashMode=m;cash=0;paint()}
 function setCash(v){cash=Math.max(0,Number(v)||0);const el=document.getElementById('cashLabel');if(el)el.textContent=money(cash);const p=document.getElementById("price305");if(p)p.textContent=price305(+p.dataset.left,+p.dataset.day,+p.dataset.wins)}
 function setTpe(v){tpeUse=Math.max(0,Number(v)||0);const el=document.getElementById('tpeLabel');if(el)el.textContent=money(tpeUse)}
 function tabTo(k){tab=k;msg=null;paint();scrollTo(0,0)}

 // ---------- 自由市场 ----------
 function faTab(c){
  const {d,w,fo}=c
  const list=FO.freeAgents(d,w,fo,d.seed)
  if(w.regular>=15)return '<section class="panel"><h3>自由市场已关闭</h3><p>常规赛结束后不再签约。</p></section>'
  return `<section class="panel"><div class="split"><div><div class="tag">自由市场　/　第 ${w.regular} 场后</div><h3>补一个真正能用的人</h3><small>正式合同会被其他球队竞价；短合同、老将底薪和伤病替代不参与密封竞价。所有签约在下一场前生效。</small></div><div class="foBudget"><small>赛季预算</small><b>${money(FO.available(d,w,fo))}</b></div></div>
   <div class="foFaGrid">${list.map((fa,i)=>{
    const out=FO.injury(fa.c,w.book),learn=w.book.get(fa.c).learning
    return `<article class="foFaCard"><div class="split"><span class="foPos ${fa.pos}">${fa.pos}</span><small>${seasonOf(fa.c)} · 2K ${fa.c.row.rating??'—'}</small></div><h3>${fa.c.p.name}</h3><small>${Draft.role(fa.c)} · 估值 ${fa.v}${out?' · 伤停 '+out+' 场':learn?' · 新援':''}</small><div class="foFaStats"><span>${FO.metrics(fa.c).pts.toFixed(1)} 分</span><span>${FO.metrics(fa.c).orb.toFixed(1)} 板</span><span>${FO.metrics(fa.c).ast.toFixed(1)} 助</span></div><div class="split"><small>${fa.rivals.length} 队关注</small><b>${money(fa.ask)} 起</b></div><div class="foFaBtns"><button onclick="TradeUI.faDialog(${i},'full')" ${FO.available(d,w,fo)<fa.floor?'disabled':''}>正式签约</button><button onclick="TradeUI.faDialog(${i},'short')">短合同</button>${fa.vet?`<button onclick="TradeUI.faDialog(${i},'vet')">老将底薪</button>`:''}${w.teams[0].team.some(x=>x.p.pos===fa.pos&&FO.injury(x,w.book)>0)?`<button onclick="TradeUI.faDialog(${i},'injury')">伤病替代</button>`:''}</div></article>`
   }).join('')}</div></section>`
 }
 function faDialog(i,term){
  const c=load();if(c.error)return
  const {d,w,fo}=c,list=FO.freeAgents(d,w,fo,d.seed),fa=list[i]
  if(!fa)return
  const fee=term==='vet'?100000:term==='short'?fa.short:term==='injury'?fa.injury:Math.max(fa.floor,Math.min(fa.cap,FO.available(d,w,fo)))
  const full=term==='full'
  const release=w.teams[0].team.length+(w.extras||[]).length>=FO.ROSTER_MAX
  popup('签约 '+fa.c.p.name,`<p>${seasonOf(fa.c)} · ${fa.pos} · 2K ${fa.c.row.rating??'—'} · 估值 ${fa.v}</p>
   <p>${termName[term]}：${term==='short'?'3 场后自动离队，适合临时补位。':term==='vet'?'最低价，只适用于估值较低或年龄偏大的球员。':term==='injury'?'同位置有人伤停时使用，伤停球员回归后自动结束。':'签约后进入本队储备名单，可随时激活。'}</p>
   ${full?`<label>报价 <b id="faBidLabel">${money(fee)}</b><input id="faBid" type="range" min="${fa.floor}" max="${Math.min(fa.cap,FO.available(d,w,fo))}" step="100000" value="${fee}" oninput="document.getElementById('faBidLabel').textContent=TradeUI.money(this.value)"></label><small>${fa.rivals.length} 支球队关注，报价保密，出价须高于所有对手。</small>`:`<div class="notice">费用 ${money(fee)}，不参与竞价。</div>`}
   ${release?`<label>名单已满，先裁掉谁？<select id="faRelease"><option value="">不裁人（签约会失败）</option>${[...w.teams[0].team,...(w.extras||[])].map(x=>`<option value="${FO.key(x)}">${x.p.name} · ${seasonOf(x)} · 估值 ${FO.value(x)}</option>`).join('')}</select></label>`:''}
   <div class="actions"><button class="primary" onclick="TradeUI.signFA(${i},'${term}',${fee})">确认签约</button><button class="link" onclick="modal.close()">取消</button></div>`)
 }
 function signFA(i,term,fee){
  const c=load();if(c.error)return
  const {d,w,fo}=c,fa=FO.freeAgents(d,w,fo,d.seed)[i]
  if(!fa)return
  const release=document.getElementById('faRelease')?.value||null
  const amount=term==='full'?Number(document.getElementById('faBid')?.value||fee):fee
  let r
  try{r=FO.signFA(d,w,fo,{term,amount,release},fa)}catch(e){return notify(e.message)}
  if(modal.open)modal.close()
  if(r.won)commit({...r.deal,day:w.regular,cash:r.fee,at:Date.now()},0,'签约完成')
  else commit({kind:'ai-fa',day:w.regular,tid:fa.best.tid,inn:[fa.key],cash:0,at:Date.now()},0,team(fa.best.tid)+' 签下了他')
 }

 // ---------- 收到的报价 ----------
 function inboxTab(c){
  const {d,w,fo}=c
  if(w.regular>=15)return '<section class="panel"><h3>报价已停止</h3><p>常规赛结束后不再收到新的交易报价。</p></section>'
  const list=FO.incoming(d,w,fo,d.seed).filter(o=>!(fo.rejects||[]).includes(o.id))
  return `<section class="panel"><div class="split"><h3>收到的报价</h3><small>每天最多两笔 · 拒绝后本日不再出现</small></div>
   ${list.length?list.map((o,i)=>{
    const want=FO.resolve(o.want[0]),gain=FO.resolve(o.give[0])
    return `<article class="foInbox"><div class="split"><div><div class="tag">${Season.names[o.tid]} · ${FO.teamProfile(o.tid,w).archName}</div><h3>${want?.p.name} → ${gain?.p.name}</h3><small>${o.reason}${o.cash?` · 对方${o.cash<0?'付':'要'} ${money(Math.abs(o.cash))}`:''}</small></div><div class="foInboxBtns"><button class="primary" onclick="TradeUI.takeInbox(${i})">接受</button><button onclick="TradeUI.counterInbox(${i})">还价</button><button class="link" onclick="TradeUI.rejectInbox('${o.id}')">拒绝</button></div></div><div class="foInboxLine"><span>你送出 ${want?.p.name}（估值 ${want?FO.value(want):'—'}）</span><span>你得到 ${gain?.p.name}（估值 ${gain?FO.value(gain):'—'}）</span></div></article>`
   }).join(''):'<p>本日没有新的报价。继续比赛，其他球队会根据你的阵容和战绩重新评估。</p>'}</section>`
 }
 function takeInbox(i){
  const c=load();if(c.error)return
  const {d,w,fo}=c,o=FO.incoming(d,w,fo,d.seed).filter(x=>!(fo.rejects||[]).includes(x.id))[i]
  if(!o)return
  if(o.cash>0&&o.cash>FO.available(d,w,fo))return notify('接受这笔报价需要 '+money(o.cash)+' 现金，超过本赛季可用预算')
  const result=FO.evaluate(d,w,{tid:o.tid,give:o.want,get:o.give,cash:o.cash,tpe:0},fo)
  if(result.status!=='accept')return notify(result.reason||'报价已失效')
  commit({kind:'trade',day:w.regular,tid:o.tid,out:o.want,inn:result.finalGet,cash:o.cash,tpe:0},result.tpeGain||0,'交易完成')
 }
 function counterInbox(i){
  const c=load();if(c.error)return
  const {d,w,fo}=c,o=FO.incoming(d,w,fo,d.seed).filter(x=>!(fo.rejects||[]).includes(x.id))[i]
  if(!o)return
  tab='trade';tid=o.tid;give=o.want;get=o.give;cash=Math.abs(o.cash);cashMode=o.cash<0?'receive':'pay';tpeUse=0;msg=null;paint();scrollTo(0,0);notify('已填入报价，可追加现金、更换筹码或直接提交')
 }
 function rejectInbox(id){
  const c=load();if(c.error)return
  const {fo}=c
  const next={...fo,rejects:[...(fo.rejects||[]),id].slice(-12)}
  saveFo(next,()=>{paint();notify('已拒绝这份报价')})
 }

 // ---------- 交易记录 ----------
 function logTab(c){
  const {w,fo}=c
  const deal=(x,i)=>{
   const inn=(x.inn||[]).map(k=>FO.resolve(k)).filter(Boolean),out=(x.out||[]).map(k=>FO.resolve(k)).filter(Boolean)
   const label=x.kind==='trade'?`${team(x.tid)} · 交易`:x.kind==='fa'?`自由市场 · ${termName[x.term]||'签约'}`:x.kind==='ai-fa'?`${team(x.tid)} · 自由市场签约`:x.kind==='swap'?'轮换调整':x.kind==='waive'?'裁员':'记录'
   return `<div class="foLog"><div><b>第 ${x.day} 场后　${label}</b><small>${out.length?'送出 '+out.map(c=>c.p.name).join(' + '):''}${out.length&&inn.length?'　→　':''}${inn.map(c=>c.p.name).join(' + ')}${x.cash?`　·　${money(Math.abs(x.cash))}${x.cash<0?' 收入':' 支出'}`:''}${x.tpe?`　·　特例 ${money(x.tpe)}`:''}</small></div><small>${new Date(x.at||Date.now()).toLocaleDateString('zh-CN')}</small></div>`
  }
  return `<section class="panel"><div class="split"><h3>交易记录</h3><small>共 ${(fo.deals||[]).length} 条 · 现金收入 ${money(FO.incomeOf(fo))}</small></div>
   ${(fo.deals||[]).slice().reverse().map(deal).join('')||'<p>还没有交易记录。主动报价、自由市场签约和裁员都会记在这里。</p>'}
   ${w.deals?.length?`<details><summary>旧版交易窗口记录</summary>${w.deals.map(t=>`<p>第 ${t.day} 场后 · ${t.free?'自由签约':'交易'} · ${t.from.p.name} → ${t.to.p.name} · ${money(t.fee)}</p>`).join('')}</details>`:''}</section>`
 }

 // ---------- 阵容激活/裁员 ----------
 function swapDialog(key,dressed=false){
  const c=load();if(c.error)return
  const {w}=c
  const card=[...w.teams[0].team,...(w.extras||[])].find(x=>FO.key(x)===key)
  if(!card)return
  const list=dressed?(w.extras||[]).filter(x=>x.p.pos===card.p.pos):w.teams[0].team.filter(x=>x.p.pos===card.p.pos)
  if(!list.length)return notify('同位置没有可交换的球员')
  popup(dressed?'下放 '+card.p.name:'激活 '+card.p.name,`<p>${seasonOf(card)} · ${card.p.pos} · 估值 ${FO.value(card)}</p><p>选择同位置球员交换。被换下的人进入储备名单，不删除、不扣钱。</p><div class="stack">${list.map(x=>`<button onclick="TradeUI.doSwap('${FO.key(x)}','${key}',${dressed})">${x.p.name} · ${seasonOf(x)} · 估值 ${FO.value(x)}</button>`).join('')}</div>`)
 }
 function doSwap(other,key,dressed){
  const c=load();if(c.error)return
  const {w}=c
  if(modal.open)modal.close()
  const deal=dressed?{kind:'swap',day:w.regular,out:[key],inn:[other],cash:0,at:Date.now()}:{kind:'swap',day:w.regular,out:[other],inn:[key],cash:0,at:Date.now()}
  commit(deal,0,'轮换已更新')
 }
 function waive(key){
  const c=load();if(c.error)return
  const {w}=c
  const card=[...w.teams[0].team,...(w.extras||[])].find(x=>FO.key(x)===key)
  if(!card)return
  popup('裁掉 '+card.p.name,`<p>${seasonOf(card)} · 估值 ${FO.value(card)}</p><p>裁员不退签约费，球员会离开本队。若该位置只剩 2 人，裁员后必须立刻补人。</p><div class="actions"><button class="primary" onclick="TradeUI.doWaive('${key}')">确认裁掉</button><button class="link" onclick="modal.close()">取消</button></div>`)
 }
 function doWaive(key){
  const c=load();if(c.error)return
  const {w,fo}=c
  if((fo.deals||[]).some(x=>x.kind==='fa'&&x.expires&&x.expires>w.regular&&(x.inn||[]).includes(key)))return notify('短合同/伤病替代球员在合同结束前不能裁掉')
  if(modal.open)modal.close()
  commit({kind:'waive',day:w.regular,out:[key],cash:0,at:Date.now()},0,'已裁员')
 }

 // ---------- 写存档 ----------
 function saveFo(nextFo,done){
  try{
   const draft={...s.run.draft,fo:nextFo}
   const test=Season.restore(Draft.replay(draft,s.run.budget),draft)
   s=League.save({...s,run:{...s.run,draft}})
   if(done)done()
   return true
  }catch(e){notify(e.message);return false}
 }
 function commit(deal,tpeGain,message){
  const c=load();if(c.error)return
  const {w,fo}=c
  if([...(deal.out||[]),deal.release,deal.back].some(k=>w.locks?.includes(k))||(deal.inn||[]).some(k=>w.locks?.includes(k)&&!(deal.kind==='swap'&&w.activatable?.includes(k))))return notify('临时合同到期前，请保留替代球员和原球员')
  const id=Math.max(0,...(fo.deals||[]).map(x=>x.id||0))+1
  const next={...fo,seq:id,deals:[...(fo.deals||[]),{id,...deal}],tpe:Math.max(0,Math.min(FO.TPE_MAX,(fo.tpe||0)+(tpeGain||0)-(deal.tpe||0))),rejects:fo.rejects||[]}
  try{FO.check({fo:next})}catch(e){return notify(e.message)}
  saveFo(next,()=>{
   give=[];get=[];cash=0;tpeUse=0;msg=null
   launch(8);notify(message||'已完成')
  })
 }
 return {view,tab:tabTo,team:selectTeam,pickGet,pickGive,mode,setCash,setTpe,submit,acceptCounter,adjustCounter,cancel,clearOffer,season,faDialog,signFA,takeInbox,counterInbox,rejectInbox,swapDialog,doSwap,waive,doWaive,money}
})()
