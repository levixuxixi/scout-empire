'use strict'
const Arena=(()=>{
 const key='empire.training.v3',letters='ABCDE',pos=Draft.cn,season=Draft.season,plans=Exhibition.plans
 let d,state,quick=false
 const newRun=()=>{
  const x=Draft.fresh(League.grantFor(s.cash+s.run.budget,s.run.budget))
  if(Array.isArray(s.recent))x.recent=s.recent.slice(0,10)
  if(s.run.hold)x.events.push(['hold',s.run.hold])
  return x
 }
 function changeHold(){
  if(!d.finance||d.phase!=='pick')return
  const cap=d.left+d.credit-(10-d.round)*100000
  popup('调整赛季留款',Finance.holdControl(d.left,cap,d.hold,'reserveDraft',"document.getElementById('holdLabel').textContent=money(+this.value)")+
   '<p>每个未签位置至少保留 10 万。留款不会扣除现金，调整后沿用当前五份报告。</p><button class="primary" id="applyHold">应用留款</button>')
  $('#applyHold').onclick=()=>act('hold',+$('#reserveDraft').value)
 }
 const dollars=v=>(v/10000).toLocaleString("zh-CN",{maximumFractionDigits:4})+" 万"
 function start(fast,reset=false){active=0;pinned=-1;
  quick=fast
  try{
   if(fast){
    let old=localStorage.getItem(key)
    state=!reset&&old?JSON.parse(old):Draft.fresh()
    localStorage.setItem(key,JSON.stringify(state))
   }else{
    if(!s?.run||s.run.budget<1000000)return launch(1)
    state=s.run.draft||newRun()
    if(!s.run.draft)s=League.save({...s,run:{...s.run,draft:state}})
   }
   render()
  }catch(e){popup('无法打开选秀',fast?'<button class="primary" onclick="Arena.start(true,true)">重开快速盲选</button>':'<p>请先检查本地存储空间与存档。</p>')}
 }
 function act(...e){
  if(modal.open)modal.close()
  try{
   const next={...state,events:[...state.events,e]}
   const result=Draft.replay(next,quick?0:s.run.budget)
   if(quick)localStorage.setItem(key,JSON.stringify(next))
   else s=League.save({...s,run:{...s.run,draft:next}})
   if(e[0]==="next"||e[0]==="refresh"){active=0;pinned=-1}state=next;render(result,['intel','plan','swap'].includes(e[0]))
  }catch(e){notify(e.message)}
 }
 function render(result,stay=false){
  d=result||Draft.replay(state,quick?0:s.run.budget)
  if(modal.open)modal.close()
  page=quick?0:1
  document.querySelectorAll('.tabs button').forEach((b,i)=>b.classList.toggle('on',!quick&&i===1))
  if(!quick&&d.round===10){
   if(d.phase==='review'){main.innerHTML=reviewPage();if(!stay)scrollTo(0,0);return}
   return SeasonUI.open(d,state)
  }
  const round=d.round<d.max
  main.innerHTML=`<section class="arena ${!quick&&[260,270,280].includes(state.revision)&&d.phase==="pick"?"eye26":""} ${quick?'quickmode':''}"><div class="top"><h1>${quick?'快速盲选':'联盟征战'}</h1><small>${d.count} 人 · ${quick?'赛季线索':d.legacy?'旧版选秀':'选秀前评价'}</small>
  <button class="link right" onclick="Arena.rules()">规则</button><button class="link" onclick="Arena.leave()">${quick?'重开':'提前结算'}</button><button class="link" onclick="launch()">存档回大厅</button></div>
  ${round?market():d.phase==='lineup'?lineup():d.phase==='game'?game():end()}
  </section>`
  if(!stay)scrollTo(0,0)
 }
 function seasonStats(c){
  const r=c.row,m=Exhibition.metrics(c)
  return `<div class="numbers">${[m.pts,m.orb,m.ast].map((n,i)=>`<div><b>${n.toFixed(1)}</b><small>${['得分','篮板','助攻'][i]}</small></div>`).join('')}</div>`
 }
 function clues(c){
  let r=c.row,b=r.box
  if(!b)return '<p>中锋新秀，43 场常规赛，场均约 7 分钟。数据来源仅收录了三项场均表现。</p>'
  let pct=(x,n)=>n?(100*x/n).toFixed(1)+'%':'无出手'
  let note=b[2]/r.games>=7?'进攻经常由他串联，场均至少送出 7 次助攻。':b[4]/r.games>=2?'场均至少两次盖帽，篮下干扰是值得关注的线索。':b[9]>.55*b[7]?'超过一半出手在三分线外。':b[11]>.5*b[7]?'罚球次数超过运动战出手数的一半。':b[1]/r.games>=10?'篮板场均上双，值得留意他的二次进攻机会。':b[9]<.08*b[7]?'很少出手三分，考虑一下同场队友的射程。':b[3]/r.games>=1.5?'场均至少 1.5 次抢断，能为反击争取机会。':'看看他的投篮分布，和你印象里的哪位球员最像？'
  return `<p><b>观察</b>${note}</p><p>三分占出手的 ${pct(b[9],b[7])}，共投进 ${b[8]} 记。罚球 ${b[11]} 次。</p><p>场均 ${(b[3]/r.games).toFixed(1)} 抢断、${(b[4]/r.games).toFixed(1)} 盖帽、${(b[5]/r.games).toFixed(1)} 失误。</p><details><summary>再看一条线索</summary>${season(r.year)} 赛季 · 出战 ${r.games} 场 · 投篮命中率 ${pct(b[6],b[7])}</details>`
 }
 const focuses=['三分投射','传球组织','篮板与防守']
 function film(c){
  const m=Exhibition.metrics(c)
  if(!c.row.box)return '场均篮板不到 3 个'
  const shots=m.share>.5?'过半出手来自三分线外':m.share>.3?'三分占出手的三成至五成':m.share>.12?'三分占比不到三成':'很少在三分线外出手'
  const load=m.shots>=20?'承担大量终结任务':m.shots>=14?'经常参与进攻终结':m.shots>=9?'分担一部分出手':'很少占用出手机会'
  const line=m.draw>=.42?'罚球次数超过出手数的四成':m.draw>=.24?'每十次出手约有 2 至 4 次罚球':'很少走上罚球线'
  return [shots,load,line][c.clue]
 }
 function insight(c){
  const {box:b,games:g}=c.row
  const avg=i=>(b[i]/g).toFixed(1)
  if(!b)return '场均助攻 '+c.row.avg[2].toFixed(1)+' 次'
  return [`场均出手 ${avg(9)} 次三分，${b[9]?'命中率 '+(100*b[8]/b[9]).toFixed(1)+'%':'没有三分出手'}${b[9]&&b[9]<50?'（样本较少）':''}`,
   `场均 ${avg(2)} 助攻、${avg(5)} 失误`,
   `场均 ${avg(1)} 篮板、${avg(3)} 抢断、${avg(4)} 盖帽`][c.focus]
 }
 let active=0,pinned=-1
 function options(c){
  return Draft.intelLabels.map((name,k)=>{
   const fee=Draft.intelCosts[k],used=c.intel?.includes(k),has=!used&&Scout23.freshIntel(c,k).length>0
   return {name,k,fee,has,can:has&&d.scoutCount<2&&fee<=d.free&&c.price<=d.spendable-fee}
  }).filter(a=>a.has).sort((a,b)=>a.fee-b.fee)
 }
 function status(c){
  const opts=options(c),n=opts.filter(o=>o.can).length
  return !opts.length?'无新增资料':d.scoutCount>=2?'次数用完':!n?'调查预算不足':n+' 项 · '+dollars(opts[0].fee)+'起'
 }
 function select26(i,pin=false){
  if(pin)pinned=pinned===i?-1:i
  if(!pin)active=i
  if(pin&&active===pinned)active=(active+1)%d.offers.length
  if(active===pinned)pinned=-1
  render(d,true)
  if(innerWidth<=1000&&(!pin||pinned>=0))document.querySelector('.film26')?.scrollIntoView({block:'start'})
 }
 function budget26(c){
  const count=9-d.round,remain=d.room-c.price,free=remain-d.reserve
  if(free<0)return '<b>超出本轮额度 '+dollars(-free)+'</b>'
  const cash=d.left-Math.max(0,c.price-d.credit)
  return '<b>签后现金 '+dollars(cash)+'</b>'+(count?'<span>余 '+count+' 席 · 均额 '+(remain/count/10000).toFixed(1)+" 万"+'</span><span>扣除底薪与留款后，可再分配 '+dollars(free)+'</span>':'<span>十人齐备，余款可用于赛季运营</span>')
 }
 function board26(){
  const rows=d.offers.map((c,i)=>{
   const clue=Scout23.seasonClues(c)
   return `<div class="row26 ${active===i?'marked26':''}"><button aria-pressed="${active===i}" onclick="Arena.select26(${i})"><b>${letters[i]}</b><span>${clue.role}<small>${clue.finish}</small></span><span>${dollars(c.price)}<small>${c.price>d.spendable?'超预算':status(c)}</small></span></button><button aria-label="对比候选 ${letters[i]}" aria-pressed="${pinned===i}" onclick="Arena.select26(${i},true)">${pinned===i?'取消':'对比'}</button></div>`
  }).join('')
  const card=i=>{
   const c=d.offers[i],opts=options(c),can=opts.some(o=>o.can)
   return `<section class="file26"><header><strong>${letters[i]}　${Draft.role(c)}</strong><b>${dollars(c.price)}</b></header>
    ${scoutDossier(c,i)}
    <div class="money26">${budget26(c)}</div>
    <div class="action26"><button ${can?'':'disabled'} onclick="Arena.scout(${i})">${can?'查一项 · '+dollars(opts[0].fee)+'起':status(c)}</button>
    <button class="go26" ${c.price>d.spendable?'disabled':''} onclick="Arena.pick(${i})">签约 ${letters[i]} · ${dollars(c.price)}</button></div></section>`
  }
  return `${rookie301()}<div class="desk26"><aside><h3>候选名单 <small>点选查看 · 对比锁定一人</small></h3>${rows}<p>本轮还可调查 ${2-d.scoutCount} 次 · 刷新不重置</p></aside><div class="film26 ${pinned>=0?'pair26':''}">${pinned>=0?card(pinned):''}${card(active)}</div></div>`
 }
 function rookie301(){
 let show=!d.picks.length
 try{show=show&&!localStorage.getItem('rookie301')}catch{}
 return `<details class="rookie301" ${show?'open':''} ontoggle="if(!this.open)try{localStorage.setItem('rookie301','1')}catch{}">
 <summary>新手指引 · 怎么选第一人？</summary>
 <ol><li>点候选人看报告，点「对比」锁定一人。三分占比高，代表爱投三分，不代表投得准。</li>
 <li>调查要花钱，可以跳过。先看平均预算，再点「签约」揭晓球员，别忘了还要签替补。</li>
 <li>选满 10 人就能开赛。打完第 5、10 场可提前撤离，想带走球员就要打完赛季。</li></ol>
 <button type="button" onclick="this.parentElement.open=false">明白了，开始选人</button></details>`
 }

 function file26(c,i,intel){
  const q=Scout23.seasonClues(c),m=Exhibition.metrics(c)
  const band=(v,n,u)=>{let lo=Math.floor(v/n)*n;return lo+' 至不足 '+(lo+n)+u}
  const pct=c.row.box?.[7]?Math.floor(c.row.box[9]/c.row.box[7]*10)*10:null
  const traits=[['终结',q.finish],['组织',q.org],['三分占比',pct==null?'无样本':pct>=100?'全部':band(pct,10,'%')],['场均出手',band(m.shots,5,'次')],['出场',c.row.games>=80?'至少 80 场':band(c.row.games,20,'场')],['持球',q.creation]]
  return `<div class="traits26">${traits.map(([k,v])=>'<div><small>'+k+'</small>'+v+'</div>').join('')}</div>
   <h4>选秀前观察</h4>${c.scout.rows.map(r=>'<p><b>'+(r.kind==='选秀前统计'?'选秀前统计':r.label)+'</b>'+r.text+'</p>').join('')}
   ${intel}<h4>调查方向 · ${status(c)}</h4><div class="topics26">${options(c).map(o=>'<span>'+o.name+' '+dollars(o.fee)+'</span>').join('')}</div>`
 }

 function scout(i){
  const c=d.offers[i]
  if(d.v23){
   const rows=[260,270,280].includes(state.revision)?options(c).map(o=>`<button class="focus" onclick="Arena.act('intel',${i},${o.k})" ${o.can?'':'disabled'}>${o.name} · ${dollars(o.fee)}<small>${o.can?'调查并签下后现金 '+dollars(d.left-o.fee-Math.max(0,c.price-d.credit)):d.scoutCount>=2?'次数用完':'预算不足'}</small></button>`).join('')||'无新增资料':Draft.intelLabels.map((x,k)=>{
    const fee=Draft.intelCosts[k],used=(c.intel||[]).includes(k),has=Scout23.freshIntel(c,k).length>0,can=has&&d.free>=fee&&c.price<=d.spendable-fee&&d.scoutCount<2
    return `<button class="focus" onclick="Arena.act('intel',${i},${k})" ${used||!can?'disabled':''}>${x}　·　${used?'已调查':!has?'无新增资料':d.scoutCount>=2?'本轮次数已用完':can?dollars(fee):'预算不足'}</button>`
   }).join('')
   popup('球探调查 · '+letters[i],`<p>每轮最多调查 <b>2</b> 次，本轮已用 <b>${d.scoutCount}</b> 次。调查只给篮球线索，不显示真实评分、姓名、顺位或价值等级。</p><div class="stack">${rows}</div><p>签约报价 ${dollars(c.price)}，本轮可花 ${dollars(d.spendable)}。</p>`)
   return
  }
  popup('定向调查 · '+letters[i],`<p>只查本局抽到的赛季。选一项扣 ${dollars(Draft.investigate)}，本轮换人也不会恢复次数。</p>
   <div class="stack">${['三分出手和命中率','助攻和失误','篮板、抢断和盖帽'].map((x,k)=>`<button class="focus" onclick="Arena.act('intel',${i},${k})" ${!c.row.box&&k!==1?'disabled':''}>${focuses[k]}　·　${c.row.box?x:k===1?'仅有助攻数据':'暂无数据'}</button>`).join('')}</div>
   <p>调查并签下这名球员共需 ${dollars(c.price+Draft.investigate)}，现金还剩 ${dollars(d.left-Math.max(0,c.price-d.credit)-Draft.investigate)}。</p>`)
 }
 function dossier(c,i){
  const afford=d.free>=Draft.investigate&&d.spendable>=c.price+Draft.investigate
  const rep=c.p.report,pros=Dossier.pros(rep),cons=Dossier.cons(rep),q=Dossier.questions(rep)[0]||''
  const text=c.open?`<div class="finding"><b>${focuses[c.focus]}</b>${insight(c)}</div>`:
   d.legacy?'':d.scouted?'<small>本轮调查已用</small>':`<button class="link scan" ${afford?'':'disabled'} onclick="Arena.scout(${i})">${afford?'定向调查 · '+dollars(Draft.investigate):'调查后预算不足'}</button>`
  return `<p><b>看点</b>${pros.slice(0,2).join(' ')}</p>${cons.length?`<p><b>短板</b>${cons.slice(0,1).join(' ')}</p>`:''}<p><b>疑问</b>${q}</p><div class="film"><small>本局赛季${d.balanced?' · '+Draft.role(c):''}</small>${film(c)}</div><div class="intel">${text}</div>`
 }
 // 资料库没有对应维度时，只补充本局赛季可核对的篮球线索，不伪装成体测或医疗记录。
 // v0.23 的匿名报告：只显示已核实资料拆出的观察，不露出姓名、球队、大学或顺位。
 function scoutDossier(c,i){
  const s=c.scout||Scout23.build(c.p,c.row,state.seed,0,0)
  const rows=s.rows.slice(0,6)
  const clues=Scout23.seasonClues(c)
  const intel=(c.intel||[]).map(g=>{
   const x=Scout23.intel(c.p,g),items=Scout23.freshIntel(c,g,c.intel.slice(0,c.intel.indexOf(g))),body=items.map(v=>v.text).join('。')||'旧版调查记录，本方向暂无新增资料。'
   return `<div class="finding"><b>${Draft.intelLabels[g]} · ${x.label}</b>${body}</div>`
  }).join('')
  if([260,270,280].includes(state.revision))return file26(c,i,intel)
  const left=2-d.scoutCount
  const min=Draft.intelCosts[0]
  const afford=d.free>=min&&c.price<=d.spendable-min
  const scan=d.scoutCount>=2?'<small class="hint">本轮调查次数已用完</small>':`<button class="link scan" ${afford?'':'disabled'} onclick="Arena.scout(${i})">${afford?'球探调查 · 本轮还剩 '+left+' 次':'调查后预算不足'}</button>`
  const quality=s.rich?'完整选秀档案 · 多变体':'简版选秀档案 · 资料有限'
  return `<div class="scout23"><p class="quality">${quality} · ${rows.length} 条观察 · 资料年份 ${Dossier.year(c.p.report)||'待核'}</p>
   <div class="reportRows">${rows.map(r=>`<p class="reportRow ${r.pol==='-'?'risk':r.pol==='+'?'pro':''}"><b>${r.label}</b><span>${r.text}</span></p>`).join('')}</div>
   <div class="film"><small>本局赛季匿名线索 · ${clues.role}</small><div class="clueGrid">
    <span><b>三分占出手</b>${clues.three}</span><span><b>持球 / 无球</b>${clues.creation}</span><span><b>终结区域</b>${clues.finish}</span><span><b>组织任务</b>${clues.org}</span><span><b>体能负担</b>${clues.load}</span><span><b>出场样本</b>${clues.games} 场</span><span><b>估算出手</b>${clues.shots} 次</span>
   </div></div>
   <div class="intel">${intel}${d.scoutCount<2?scan:''}</div>
  </div>`
 }
 function quote(c){
  if(d.legacy)return '旧版报价'
  if(c.price===100000)return '底薪名额'
  return c.base===c.price?'按市场参考开价':c.base>c.price?'低于市场参考 '+dollars(c.base-c.price):'高于市场参考 '+dollars(c.price-c.base)
 }
 function report(c,i){
  let show=d.phase==='reveal',chosen=show&&d.chosen===i,identity=show&&(chosen||!d.v23),r=c.row
  const src=Dossier.primary(c.p.report)
  const deal=d.v23&&identity&&chosen?`<small class="quote">报价 ${dollars(c.price)} · 真实价值 ${Number.isFinite(c.value)?dollars(c.value):'待核'} · 市场参考 ${dollars(c.base)}${Number.isFinite(c.value)?' · '+(c.value>=c.price?'捡漏 +'+dollars(c.value-c.price):'溢价 '+dollars(c.price-c.value)):''}</small>`:''
  return `<article class="prospect ${chosen?'chosen':''}"><div class="band"><b>${letters[i]}</b><small>${show?(chosen?'✓ 已签下':identity?'未选择':d.v23?'已跳过':'未选择'):quick?'常规赛档案':'选秀观察'}</small>${quick?'':`<strong class="ask">${dollars(c.price)}</strong>`}</div>
   ${identity?`<div class="revealed">${Kit.visual(c.p,c.row,'draftVisual')}<h3>${c.p.name}</h3><small>${season(r.year)} · ${Kit.badge(r)}</small><div class="overall">2K ${r.rating??'暂无评分'}</div></div>${seasonStats(c)}${deal}${quick?'':`<small class="quote">${quote(c)} · ${Dossier.year(c.p.report)} 年参选${chosen&&c.covered?' · 补贴抵扣 '+dollars(c.covered):''}</small>`}<button class="link" onclick="Arena.detail(${c.p.i},${r.year},${c.price},${c.base},${c.value})">查看档案 ↗</button>`:
   quick?seasonStats(c)+clues(c):show?'<small class="hint">本轮已选择其他球员，匿名报告不再展开。</small>':d.v23?scoutDossier(c,i):dossier(c,i)}
   ${identity?(!quick?`${src?`<a class="ref" target="_blank" rel="noopener" href="${src.url}">选秀资料 ↗</a>`:''}`:''):show?'':`<button class="sign" ${!quick&&c.price>d.spendable?'disabled':''} onclick="Arena.pick(${i})">${quick?'选择 '+letters[i]:c.price>d.spendable?'超预算 · '+dollars(c.price):'签约 · '+dollars(c.price)}</button>`}
   </article>`
 }
 function upgrade(){
  if(state.v>=5||quick||d.round>=10)return
  popup('用新版重新选秀？',`<p>清空本次旧选秀的选择，退回本次签约、刷新和调查的花费。仍带入 ${dollars(d.budget)}，从第 1 轮重新开始。俱乐部和历史战绩保留。</p><button class="primary" id="upgrade">确认重新选秀</button>`)
  $('#upgrade').onclick=()=>{
   s=League.save({...s,run:{...s.run,draft:newRun()}})
   start(false)
  }
 }

 function squadAdvice(){
  const first=d.picks.slice(0,5),m=first.map(Exhibition.metrics)
  const space=Exhibition.offense(first).space
  const fit=Season.profile(first).fit
  const help=!first.length?'首发和替补共用预算，留钱给赛季中的交易和特训。':
   d.balanced&&fit.heavy>=2?'已有 '+fit.heavy+' 个高出手点，再堆主攻手会挤占球权。可找外线接应或护筐。':
   d.balanced&&fit.link?'首发已有组织和两名低球权射手，考虑补强防守和替补。':
   !m.some(x=>x.ast>=5)?'首发还缺持球组织者，可以查助攻和失误。':
   first.length>=2&&space<2?'首发只有 '+space+' 名外线威胁，留意三分产量和准度。':
   first.length>=3&&!m.some(x=>x.blk>=1.2)?'首发缺少场均 1.2 次封盖的球员，留意护筐。':
   d.round>=5?'比较同位置首发和替补，常规赛可以调整轮换。':'已有组织点，继续补充射程和内线防守。'
  return `<div class="advice"><b>余下 ${10-d.round} 席 · 平均 ${(d.room/10000/(10-d.round)).toFixed(1)} 万</b><span>${help}</span></div>`
 }
 function market(){
  let show=d.phase==='reveal'
  return `${state.v<5&&!quick?'<div class="split notice"><small>旧档保留原赛季数据。重新选秀可抽取 2025–26 赛季。</small><button onclick="Arena.upgrade()">切换新版重选</button></div>':''}<div class="war"><div><div class="tag">${d.round+1} / ${d.max}　·　${d.round<5?'首发':'替补'} ${pos[d.round%5]}</div><h2>${show?'签下了'+d.picks.at(-1).p.name:'你会选哪位'+pos[d.round%5]+'？'}</h2>
  <small>${show?['猜错了','猜中了'][d.guess]||'跳过猜名':quick?'根据实际赛季数据选人。签约前可以猜名字。':d.legacy?'保留旧版报价和进度。':d.v23?'动态匿名报告 · 每轮最多调查 2 次 · 签约后复盘。':'热门球员有溢价。每轮限查一人一项，签约后揭晓评分。'}</small></div>
  <div class="warinfo">${quick?`<strong>已猜中 ${d.hits} 人</strong>`:`<strong>可用 ${dollars(d.room)}</strong>${d.credit&&d.picks.length<d.max?`<small class="positive">含签约补贴 ${dollars(d.credit)}</small>`:''}${d.v23?`<small>本轮球探 ${d.scoutCount} / 2</small>`:''}`}
  ${show?`<button class="primary next" onclick="Arena.act('next')">${d.round===d.max-1?(quick?'进入热身赛':d.v23?'生成选秀复盘':'进入常规赛'):'下一轮'} →</button>`:
  quick?'':`<small>本轮最多可花 ${dollars(d.spendable)}</small><button ${d.free<Draft.reroll||!d.canRefresh?'disabled':''} onclick="Arena.act('refresh')">${d.refreshed?'本轮已刷新':!d.canRefresh?'已展示全部人选':'换一批 · 15 万'}</button>`}</div></div>
  ${!show&&d.finance?Finance.draft(d):''}${!quick&&!show&&!d.legacy?squadAdvice():''}${!quick&&!show&&[260,270,280].includes(state.revision)?board26():`<div class="market">${d.offers.map(report).join('')}</div>`}
  <div class="split"><h3>我的球队　${d.picks.length} / ${d.max}</h3><small>${quick?'训练不消耗资金':d.picks.length===10?'现金余额 '+dollars(d.left):d.credit?'补贴只抵签约，现金 '+dollars(d.left):'每个未选位置保留 10 万'}</small></div>${squad(d.picks,d.max)}`
 }
 function pick(i){
  const c=d.offers[i]
  popup('签下 '+letters[i]+' · '+pos[d.round%5],`<form id="deal"><p>${quick?'本次为免费练习。':(d.credit?'补贴抵扣 '+dollars(Math.min(c.price,d.credit))+'，':'')+'自付 '+dollars(Math.max(0,c.price-d.credit))+'，签约后还可用 '+dollars(d.round===9?d.left-Math.max(0,c.price-d.credit):d.room-c.price)+'。'+(d.round<9?'余下 '+(9-d.round)+' 席平均可花 '+((d.room-c.price)/(9-d.round)/10000).toFixed(1)+' 万。':'')}确认后本轮不能改选。</p><label for="guess">猜猜他是谁？选填，不影响签约</label><input id="guess" maxlength="50" autocomplete="off" placeholder="姓名、英文姓氏或常见昵称"><div class="actions"><button type="button" onclick="modal.close()">再看看</button><button class="primary">确认签约</button></div></form>`)
  $('#deal').onsubmit=e=>{
   e.preventDefault()
   const norm=x=>x.toLowerCase().replace(/[\s.·’'\-]/g,'')
   const g=norm($('#guess').value),p=c.p
   let aliases={0:'萌神',1:'克莱 佛祖',2:'约老师',3:'杨汉森 HansenYang',4:'字母哥 扬尼斯',5:'老詹 詹皇 勒布朗',6:'kd 杜少',7:'大胡子',8:'威少',9:'cp3',12:'小卡 莱昂纳德',13:'泡椒',14:'吉巴',15:'追梦',16:'浓眉 浓眉哥',17:'大帝',27:'魔兽',31:'东契奇 卢卡',32:'亚历山大 sga',35:'华子',36:'文班',52:'三球',53:'锡安',65:'科比 黑曼巴',66:'鲨鱼 奥胖',73:'麦迪',75:'风城玫瑰',83:'飞人 乔帮主',67:'石佛 邓肯',68:'狼王 kg',70:'艾弗森 ai',72:'大姚 姚明',74:'闪电侠 韦德',78:'雷阿伦',79:'基德',82:'皮蓬',85:'巴恩斯',87:'莺歌',89:'大桥',94:'波特 小波特',98:'嘴哥 围巾',105:'施罗德 小黑 Schroeder'}
   let names=[p.en,p.name,p.en.split(' ').at(-1),p.name.split('·').at(-1),...(p.alias||'').split(' '),...(aliases[p.i]||'').split(' ')]
   act('pick',i,g?+names.some(n=>norm(n)===g):-1)
  }
 }
 function squad(team,n){
  return `<div class="squad">${Array.from({length:n},(_,i)=>{
   let c=team[i]
   return c?`<button onclick="Arena.detail(${c.p.i},${c.row.year})">${Kit.mini(c)}<div><small>${i>=5?'替补 ':''}${c.p.pos} · ${season(c.row.year)}</small><strong>${c.p.name}</strong></div></button>`:`<div>${i>=5?'替补':'首发'} · ${pos[i%5]}</div>`
  }).join('')}</div>`
 }
 function detail(i,y,price,base,value){
  let p=Draft.people[i]||library[i],row=League.seasons.get(p.id+'@'+y),b=row.box,source=p.report
  const rich=Dossier.rich(source),sources=Dossier.sources(source)
  const block=(t,list)=>list&&list.length?`<div class="scoutBlock"><b>${t}</b><ul>${list.map(x=>`<li>${x}</li>`).join('')}</ul></div>`:''
  const actual=Number.isFinite(value)?value:base
  const surplus=Number.isFinite(actual)&&Number.isFinite(price)?actual-price:null
  const deal=Number.isFinite(price)?`<div class="dealReview"><b>签约复盘</b><span>报价 ${dollars(price)} · 真实价值 ${Number.isFinite(value)?dollars(value):'待核'} · 市场参考 ${Number.isFinite(base)?dollars(base):'待核'}${surplus==null?'':' · '+(surplus>=0?'捡漏 +'+dollars(surplus):'溢价 '+dollars(-surplus))}</span></div>`:''
  popup(p.name,`${Kit.visual(p,row,'detailVisual')}<p>${season(y)} · ${row.team||'待核'} · ${row.games} 场 · 2K ${row.rating??'暂无评分'}</p><small>${Kit.badge(row)} · ${row.kit?'号码取自该队当季名单':'该季球衣号码暂缺，不做推算'}${row.team?.includes('/')?' · 数据为多队合计':''}</small>${seasonStats({p,row})}${deal}
   ${b?`<p>投篮 ${b[6]} / ${b[7]}　·　三分 ${b[8]} / ${b[9]}　·　罚球 ${b[10]} / ${b[11]}</p>`:''}
   ${rich?`<div class="scout"><div class="split"><b>${source.year} 年选秀档案</b><small>资料完整度：${source.quality||'完整'}</small></div>${block('优势',source.pros)}${block('短板',source.cons)}${block('技术特点',source.traits)}${block('当时的疑问',source.questions)}<p class="refs">${sources.map(s=>`<a class="positive" target="_blank" rel="noopener" href="${s.url}">${s.label}（${s.year}）↗</a>`).join('　')}</p></div>`:source?`<p>${Dossier.year(source)} 年选秀观察</p><p>${source[1]}${source[2]}</p><a class="positive" target="_blank" rel="noopener" href="${source[3]}">选秀资料 ↗</a>`:''}
   ${Scout23.extra(p)?'<p>'+Scout23.extra(p).slice(2).join('。')+'。<a target="_blank" rel="noopener" href="https://'+Scout23.extra(p)[1]+'">'+Scout23.extra(p)[0]+' ↗</a></p>':''}<p>选秀年份 ${p.draft||'待核'}${p.alias?'　·　'+p.alias:''}</p>
   <a class="positive" target="_blank" rel="noopener" href="${row.via==='box26'?Kit.boxSource:'https://github.com/jsierrahoopshype/nba-player-data/blob/main/RS-Stats.csv'}">赛季来源 ↗</a>　${Kit.link(p,row)}`)
 }
 function reviewPage(){
  const au=d.audit||Scout23.audit(d),items=au.items||[]
  const one=x=>x?`${x.c.p.name} · ${season(x.c.row.year)}`:'暂无'
  const money=x=>Number.isFinite(x)?dollars(x):'待核'
  const diff=x=>x?`${x.surplus>=0?'捡漏 +':'溢价 '}${dollars(Math.abs(x.surplus))}`:''
  const stat=x=>{const m=Exhibition.metrics(x.c),b=x.c.row.box;return `${m.pts.toFixed(1)} 分 · ${m.orb.toFixed(1)} 板 · ${m.ast.toFixed(1)} 助${b?' · 投篮 '+b[6]+'/'+b[7]:''}`}
  return `<section class="arena reviewPage"><div class="war"><div><div class="tag">选秀复盘 · ${d.picks.length} / ${d.max}</div><h2>这届选秀，你组成了什么？</h2><small>性价比分由同轮赛季价值排名（70%）和价值与报价之比（30%）组成，不使用热身赛随机胜负。估值取真实赛季价值，不是市场参考价。</small></div><button class="primary next" onclick="Arena.act('season')">进入常规赛 →</button></div>
   <div class="reviewKPI"><div><b>${au.accuracy}%</b><small>选秀性价比分</small></div><div><b>${au.efficiency}%</b><small>资金利用效率</small></div><div><b>${dollars(au.totalSurplus)}</b><small>总捡漏 / 溢价</small></div><div><b>${dollars(d.paid)}（含调查 ${dollars(d.intelSpent)}、刷新 ${dollars(d.paid-d.intelSpent-d.picks.reduce((n,c)=>n+c.price-(c.covered||0),0))}）</b><small>签约支出</small></div></div>
   <div class="reviewTop"><div class="panel"><h3>最佳签约</h3><p>${one(au.best)}</p><small>${au.best?diff(au.best)+' · 报价 '+money(au.best.price)+' · 真实价值 '+money(au.best.value):'还没有签约'}</small></div><div class="panel"><h3>最差签约</h3><p>${one(au.worst)}</p><small>${au.worst?diff(au.worst)+' · 报价 '+money(au.worst.price)+' · 真实价值 '+money(au.worst.value):'还没有签约'}</small></div></div>
   <div class="panel"><h3>阵容短板</h3><p>${au.needs.map(x=>'· '+x).join('<br>')}</p><small>短板只描述阵容结构，不把随机赛果算进选秀性价比分。</small></div>
   <div class="panel"><h3>逐签复盘</h3>${items.map((x,i)=>`<button class="reviewLine" onclick="Arena.detail(${x.c.p.i},${x.c.row.year},${x.price},${x.base},${x.value})"><span>${i+1}. ${x.c.p.name} <small>${season(x.c.row.year)} · 2K ${x.c.row.rating??'暂无评分'}</small><em>${stat(x)}</em></span><b>${money(x.price)}</b><small>真实价值 ${money(x.value)} · 市场参考 ${money(x.base)} · ${diff(x)}</small></button>`).join('')||'<p>还没有签约。</p>'}<small>点击任意一行查看该赛季真实数据、号码和球探资料来源。</small></div>
   <div class="notice">本轮资金：预算 ${dollars(d.budget)} · 总支出 ${dollars(d.paid)}（自付签约 ${dollars(Economy.salary(d))} · 调查及刷新 ${dollars(d.paid-Economy.salary(d))}） · 剩余 ${dollars(d.left)}。进入常规赛后，阵容和资金规则沿用当前版本。</div>
  </section>`
 }
 function lineup(){
  const spacing=t=>t.slice(0,5).map(Exhibition.metrics).filter(m=>m.share>.24&&m.three>.33&&m.shots*m.share>2).length
  const count=spacing(d.team)
  return `<div class="war"><div><div class="tag">热身挑战　${d.results.length+1} / 3</div><h2>对阵${Exhibition.names[d.results.length]}</h2><small>对方首发　${d.rival.slice(0,5).map(c=>c.p.name.split('·').at(-1)).join(' / ')}</small></div><button class="primary next" onclick="Arena.act('play')">模拟本场 →</button></div>
  <div class="split"><h3>我的阵容</h3><small>点球员查看赛季数据</small></div>${squad(d.team,d.max)}
  ${quick?'':`<div class="switches">${pos.map((n,i)=>`<button onclick="Arena.act('swap',${i})">⇅ ${n}</button>`).join('')}</div><small>点击位置互换首发和替补，替补每节自动轮换。</small>`}
  <div class="notice" style="margin-top:15px">首发外线威胁　${count} / 5　·　对手 ${spacing(d.rival)} / 5　<small>${count<2?"射手偏少，内线容易拥堵。":count>=3?"空间充足，可以尝试外线掩护。":"可尝试均衡进攻，观察三分和罚球变化。"}</small></div><div class="actions">${plans.map((n,i)=>`<button class="${d.plan===i?'selected':''}" onclick="Arena.act('plan',${i})">${n}</button>`).join('')}</div><p class="hint">${['维持各自的赛季出手倾向。','增加外线球员的出手权和三分比例，射手不足时效率会下降。','更多球权交给内线终结者，增加罚球机会，但空间不足会压低命中率。'][d.plan]}</p><small>试验版回合模拟 · 热身赛不影响账户余额</small>`
 }
 function review(r){
  let [a,b]=r.score
  let diff=a.pts-b.pts,delta=a.q.map((v,i)=>v-b.q[i])
  let idx=delta.indexOf((r.win?Math.max:Math.min)(...delta)),top=a.points.indexOf(Math.max(...a.points))
  return `${r.a[top].p.name}拿到全队最高的 ${a.points[top]} 分。${idx<4?'第 '+(idx+1)+' 节':'加时第 '+(idx-3)+' 节'}本队净${delta[idx]>0?'胜':'负'} ${Math.abs(delta[idx])} 分。${a.to>b.to?'本队多了 '+(a.to-b.to)+' 次失误。':''}${a.three!==b.three?'三分球比对手'+(a.three>b.three?'多':'少')+'拿了 '+(Math.abs(a.three-b.three)*3)+' 分。':''}`
 }
 function game(){
  let r=d.results.at(-1),[a,b]=r.score
  return `<div class="war"><div><div class="tag">${r.win?'胜利':'落败'}　/　${plans[r.plan]}　·　对阵${Exhibition.names[d.results.length-1]}</div><h2>${a.pts}　:　${b.pts}</h2><small>每节比分　${a.q.map((v,i)=>v+'–'+b.q[i]).join('　')}</small></div><button class="primary next" onclick="Arena.act('continue')">${d.results.length===3?'查看总结':'调整阵容'} →</button></div>
  <p class="hint">${review(r)}</p><div class="panel"><div class="split"><b>本队</b><b>技术统计</b><b>对手</b></div>${[['三分命中 / 出手',t=>t.three+' / '+t.ta],['罚球次数',t=>t.fta],['前场篮板',t=>t.orb],['失误',t=>t.to]].map(([k,f])=>`<div class="split stat"><b>${f(a)}</b><small>${k}</small><b>${f(b)}</b></div>`).join('')}</div>
  <div class="boxscores">${[r.a,r.b].map((team,j)=>`<div class="panel"><h3>${j?'对手':'本队'}得分</h3>${team.map((c,i)=>`<div class="split stat"><button class="link" onclick="Arena.detail(${c.p.i},${c.row.year})">${c.p.name} · ${c.row.year}</button><b>${r.score[j].points[i]}</b></div>`).join('')}</div>`).join('')}</div>`
 }
 function end(){
  const w=d.results.filter(r=>r.win).length
  return `<div class="war"><div><div class="tag">热身挑战完成</div><h2>${w} 胜 ${3-w} 负</h2><small>猜名 ${d.hits} / ${d.guesses}　·　${quick?'免费训练':'签约 '+dollars(d.picks.reduce((sum,c)=>sum+c.price,0))+'　调查与刷新 '+dollars(d.paid-d.picks.reduce((sum,c)=>sum+c.price,0))+'　剩余 '+dollars(d.left)}</small></div><button class="primary" onclick="Arena.leave()">${quick?'再选一局':'结束并退回 '+dollars(d.budget)}</button></div>
  <div class="panel">${d.results.map((r,i)=>`<div class="split stat"><b>${Exhibition.names[i]}</b><small>${plans[r.plan]}</small><b class="${r.win?'positive':'negative'}">${r.score[0].pts} – ${r.score[1].pts}</b></div>`).join('')}</div><h3>最终阵容</h3>${squad(d.team,d.max)}<p class="hint">${quick?'本轮训练独立于俱乐部。':'试赛期间不产生永久收支，结束后阵容解散，带入资金全额退回。'}</p>`
 }
 function leave(){
  if(quick){if(d.phase==='end')return start(true,true);popup('重新抽选？','<p>这局训练进度会清空，俱乐部不受影响。</p><button class="primary" onclick="Arena.start(true,true)">重新开始</button>')}
  else SeasonUI.settle()
 }
 function rules(){
  popup('选秀规则',`<p>${quick?'从 '+d.count+' 人中按位置抽取五份匿名常规赛数据，五轮选齐首发。训练自动独立存档。':'先选五名首发，再选五名替补。看点和疑问来自选秀档案、大学数据或回顾报道的中文整理，只取入盟前的线索，部分问题由游戏提出。签下后可查看完整摘要及出处。'}</p><p>同一个人可能抽到不同赛季。蓝色观察来自本局的常规赛数据，终结任务按投篮出手加 0.44 倍罚球估算。${d.v23?'新版每轮最多调查 2 次，七类方向费用 5 至 9 万，只给篮球线索，不显示真实评分、姓名或价值等级。':'每轮花 15 万可选一人查一项，'}另花 15 万可刷新一次，刷新不重置调查次数。</p><p>${d.v23?'新版把已核实档案拆成身体、运动、投篮、持球、无球、传球、防守、阅读、性格、伤病、上限、产量和稳定性等观察维度，每次随机组合 3 至 5 条；资料不足时标为简版。报价由本局赛季表现、2K 评分、位置稀缺和随机市场误差共同决定，估值与报价会错位，不保证最贵的人最强，也不保证底薪不会捡漏。':'新版按该季得分、效率、篮板、助攻、抢断、盖帽和失误估值，有历史评分时也会参考。估值超过 95 万的部分会加收 85% 的竞价溢价。报价还会随市场上下浮动，签约后可看差价。'}每轮保留一个 10 万底薪名额，只给低产出赛季，有评分时还要求不超过 75。旧存档保留原规则。新版会优先展示一份 70 万以内的非底薪报价，候选不足时除外。重建补贴只抵签约支出，未用额度无法带出。</p><p>签约时可猜名，答对只计次数。赛季从有完整数据且出战至少 25 场的档案中抽取（旧档沿用原模拟数据）。优先加载 NBA 年度头像，缺图时展示号码球衣示意。</p><p>${quick?'选齐后打三场热身赛':'选齐后参加 16 队联赛，前八进入季后赛'}，每节双方各 24 波进攻，打平加时。依据实际赛季出手、命中、助攻和防守统计模拟，计入空间、战术和随机波动。外线威胁人数按三分出手占比超过 24%、平滑后三分命中率超过 33%、每场估算远投机会超过 2 次统计。旧档简表缺少的细项使用原模拟参数。2K 评分会影响报价，不参与比赛模拟。</p><p>${quick?'快速盲选不计盈亏。':s.run.ranked?'结算退回剩余的局内资金和胜场、名次奖金。提前退出不发名次奖。':'旧版试赛仍全额退回，不计盈亏。'}</p>`)
 }
 return {select26,changeHold,start,act,pick,detail,leave,rules,scout,upgrade}
})()


