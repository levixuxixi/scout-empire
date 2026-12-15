'use strict';
const $=s=>document.querySelector(s), money=n=>(n<0?'−$':'$')+Math.abs(n).toLocaleString('en-US'),date=n=>new Date(n).toLocaleString('zh-CN',{hour12:false}),esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const pages=['俱乐部','搜打撤','永久王朝','资金流水','球员档案','卡包中心','球衣猜人','排行榜','交易中心'],nav=$('#nav'),main=$('#main'),modal=$('#modal')
const icon=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="${d}"/></svg>`
let s=null,page=0,pending=0,timer,broken=false
try{s=League.load()}catch{broken=true}
function notify(t){clearTimeout(timer);$('#toast').textContent=t;timer=setTimeout(()=>$('#toast').textContent='',3000)}
function launch(p=0){
 if(p===2&&page!==2)Dynasty.switchReset()
 if(modal.open)modal.close()
 page=p
 nav.innerHTML=`<a href="#" onclick="launch();return false" class="brand">${crest('#b9f950',2)}球探帝国</a><div class="tabs">${[0,1,2,5,8,7,4,3].map(i=>`<button class="${p===i?'on':''}" onclick="launch(${i})"><span class="fullTab">${pages[i]}</span><span class="shortTab">${['大厅','搜打撤','王朝','资金','档案','卡包','猜人','排行','交易'][i]}</span>${i===5&&Packs.inventory(s).count?'<i class="packDot"></i>':''}</button>`).join('')}</div><div class="money">${icon('M20 8V5H5a2 2 0 0 0 0 4h16v11H5a2 2 0 0 1-2-2V7M21 13h-6v3h6')}${s?money(s.cash):'尚未建队'}</div>`
 main.innerHTML=`<div class="top"><h1>${p?pages[p]:'俱乐部大厅'}</h1><small class="right">${s?'●　已保存到本机':'首笔建队资金　$10,000,000'}</small>${p?'<button class="link" onclick="launch()">返回大厅</button>':''}</div>`+(broken?'<section class="panel">无法读取本地存档。请检查浏览器存储权限或导入备份。<button onclick="restore()">导入存档</button></section>':[home,campaign,dynasty,ledger,Archive.view,PackUI.view,NumbersGame.view,Board.view,TradeUI.view][p]())
 if($('#hold'))Finance.entryChange()
 paint();Archive.refresh();if(p===7&&!broken)Board.refresh();scrollTo(0,0);if(!broken)Rewards.auto()
}
function home(){
 const packs=Packs.inventory(s),best=s?.dynasty?.best||0
 const actions=[['球探训练','匿名盲选 5 人','Arena.start(true)'],['球衣猜人','每日答题赢卡包','launch(6)'],['撤离挑战','练习判断何时撤','Finance.start()'],['战术试验场','测试阵容搭配','Lab.open()'],['更衣室演练','处理队内事件','SeasonUI.demo(true)'],['补强演练','练习签约与交易','SeasonUI.demo()']]
 const shortcuts=[['卡包中心',packs.count?'有 '+packs.count+' 包待开':'开包、购买或查看卡池',5,'#ff9d61','M4 3h16v18H4zM4 7h16M4 17h16M9 12h6M12 9v6'],['永久王朝',League.collection(s).length+' 张收藏 · 挑战 73 胜',2,'#b9f950','M7 3h10v6a5 5 0 0 1-10 0zM7 5H2q0 7 6 7M17 5h5q0 7-6 7M12 14v6M7 21h10'],['交易中心',s?.run?.draft?'15 队报价 · 自由市场 · 交易记录':'赛季中主动交易与补强',8,'#c9a3ff','M4 7h11l-3-3M20 17H9l3 3M4 7l3 3M20 17l-3-3'],['排行榜',s?.dynasty?.attempts?'个人最佳 '+best+' 胜 · 好友对战':'73 胜榜 · 好友对战',7,'#84bffa','M3 20V10h6v10M9 20V4h6v16M15 20v-7h6v7H3']]
 return `<div class="grid lobby"><section class="hero"><canvas aria-hidden="true"></canvas><div class="tag">篮球搜打撤　/　联盟征战</div><h2>${s?.run?.draft?"继续带队":"当一回篮球经理"}</h2><p>${s?.run?.draft?resume30(s.run.draft):"隐藏姓名，靠球探报告选出 10 人。<br>赢球拿奖金，第 5、10 场后可撤离。"}</p><button class="primary" onclick="${s?.run?.budget>=1000000?'Arena.start(false)':s?'launch(1)':'profile(1)'}">${s?s.run?.budget>=1000000?s.run.draft?'继续征战':'开始选秀':'选择带入资金':'建队领 1,000 万'}　→</button></section>
<section class="panel profile"><div class="flex">${crest(s?.color||'#b9f950',s?.badge)}<div><small>我的俱乐部</small><h2>${s?esc(s.name):'等待建队'}</h2></div></div>
<div class="sum"><small>${s?'可用资金':'初始资金'}</small><div class="amount">${money(s?.cash??10000000)}</div><div class="split"><small>征战带入</small><strong>${money(s?.run?.budget||0)}</strong></div></div>
<div class="split"><button onclick="profile()">${s?'编辑球队':'设置队徽'}</button>${Rewards.available()?'<button onclick="Rewards.open()">登录福利</button>':''}<button class="link" onclick="launch(3)">资金与存档 ↗</button></div></section></div>
<div class="tiles lobbyTiles">${shortcuts.map(([name,info,p,color,path])=>`<button class="tile" style="--accent:${color}" onclick="launch(${p})">${icon(path)}<span>→</span><h2>${name}</h2><small>${info}</small></button>`).join('')}</div>
<div class="split extras"><h2>训练与小游戏</h2><button class="link" onclick="launch(4)">球员档案 · ${Draft.people.length} 人 ↗</button></div><div class="drills">${actions.map(([n,t,fn])=>`<button onclick="${fn}">${n}<small>${t}</small></button>`).join('')}</div>`}
function popup(title,content){modal.innerHTML=`<div class="split"><h2>${title}</h2><button class="link" aria-label="关闭" onclick="modal.close()">✕</button></div>${content}<div class="warning" role="alert"></div>`;if(!modal.open)modal.showModal()}
function commit(fn,p,msg){
 try{s=fn();broken=false;launch(p);notify(msg)}
 catch(e){let out=modal.open?modal.querySelector('.warning'):null;if(out)out.textContent=e.message;else notify(e.message)}
}
function profile(p=page){
 let badge=s?.badge||0,color=s?.color||League.colors[0]
 popup(s?'编辑俱乐部':'创建俱乐部',`<form><label for="club">球队名称</label><input id="club" required maxlength="12" autocomplete="off" placeholder="例如：海港闪电" autofocus><label>队徽图案</label><div id="badges" class="choices"></div><label>球队颜色</label><div id="colors" class="choices"></div><div class="actions"><button class="primary">${s?'保存修改':'建队并领取 1,000 万'}</button>${s?'':'<button type="button" onclick="restore()">导入存档</button>'}</div></form>`)
 $('#club').value=s?.name||''
 function refresh(){
 $('#badges').innerHTML=[0,1,2].map(n=>`<button type="button" aria-label="${['闪电','飞翼','篮球'][n]}" class="${badge===n?'selected':''}">${crest(color,n)}</button>`).join('')
 $('#colors').innerHTML=League.colors.map((c,i)=>`<button type="button" aria-label="${['绿','橙','蓝','紫','红'][i]}" class="${c===color?'selected':''}"><i class="dot" style="background:${c}"></i></button>`).join('')
 Array.from($('#badges').children).forEach((el,i)=>el.onclick=()=>{badge=i;refresh()})
 Array.from($('#colors').children).forEach((el,i)=>el.onclick=()=>{color=League.colors[i];refresh()})
 }
 refresh()
 modal.querySelector('form').onsubmit=e=>{e.preventDefault();let name=$('#club').value.trim();if(!name){modal.querySelector('.warning').textContent='请填写球队名称';return}commit(()=>League.profile(s,name,color,badge),p,s?'俱乐部已更新':'建队成功，1,000 万美元已到账')}
}
function rebuild(n){
 const amount=League.grantFor(s.cash,n)
 return amount?`<div class="grant"><b>重建补贴 +${money(amount)}</b><br>全额带入后，扣除运营留款前合计 600 万。先抵扣签约费，不能用于调查或交易，未用部分在选秀后失效。</div>`:''
}
function campaign(){
if(!s)return '<section class="panel"><h2>创建第一支球队</h2><p>建队后即可分配 1,000 万美元的初始资金。</p><button class="primary" onclick="profile(1)">创建俱乐部</button></section>'
let r=s.run
const first302=!r&&s.cash===10000000&&!s.ledger.some(row=>row.delta<0)
const initial=first302?6000000:Math.min(s.cash,10000000)
const ready=r?.budget>=1000000
return `<div class="grid"><section class="panel"><h2>${r?'选秀中心':'这局带多少钱？'}</h2>${r?`<p>${esc(s.name)}　·　已带入 ${money(r.budget)}</p>
${ready?`<div class="notice">${r.draft?'已有进度，可继续上次的对局。':'资金已就位。先选五名首发，再选五名替补。'}</div>`:'<p>十个位置至少需要 100 万。请先全额退回，再重新带入。</p>'}
<div class="actions">${ready?'<button class="primary" onclick="Arena.start(false)">'+(r.draft?'继续征战':'开始匿名选秀')+' →</button>':''}<button onclick="confirmBudget()">结束并结算</button></div>`:`
<p>带入 100 万至 1,000 万美元。每个位置至少预留 10 万，报价随赛季表现变化。每轮最多调查两次，签约后才揭晓身份和评分。</p>${support305()}${plans302()}<div class="choices">${[...new Set([100,200,400,600,800,1000].filter(x=>x*10000<=s.cash).concat(Math.min(1000,s.cash/10000)))].map(x=>`<button onclick="document.getElementById('amount').value=${Math.round(x*10000)};estimate()">${Math.round(x*10000)===s.cash?'全部':x+'万'}</button>`).join('')}</div>
<label for="amount">自定义带入金额（美元）</label><input type="number" id="amount" min="1000000" max="${Math.min(10000000,s.cash)}" value="${initial}" oninput="estimate()"><div class="entry split"><small>划转后账户余额</small><strong id="left">${money(s.cash-initial)}</strong></div><div id="rebuild">${rebuild(initial)}</div>${s.cash>=1e7?'<button class="reserve305" type="button" onclick="apply302(10000000,3000000)">试算带入 1000 万 · 留 300 万补强</button>':''}<div id="holdArea">${Finance.entry(initial,first302?1000000:0)}</div><div class="actions"><button class="primary" onclick="confirmBudget()">带入并选秀 →</button></div>`}</section>
<section class="panel"><h2>这局怎么玩？</h2><div class="stack"><strong class="positive">01　匿名新秀选秀 · ${r?.draft?.v===1?'51（旧档）':Draft.pool.length+' 人'}</strong><small>02　签约 10 人，安排特训与轮休</small><small>03　每场之间可在交易中心谈判、签自由球员</small><small>04　常规赛 15 场 · 前八晋级季后赛</small><small>05　打完赛季，带出一人，另获一包赛季卡</small><details><summary>胜场奖金与撤离规则</summary><div class="notice">${r&&!r.ranked?'旧版试赛继续有效，结束后全额退回，不计算盈亏。':r?.draft&&r.draft.v<3?'旧档保留原奖金。常规赛每胜 12 万，季后赛每胜 25 万，冠军另奖 750 万。':r?.draft&&r.draft.v<7?'旧档沿用原奖金。常规赛前 5 胜每胜 90 万，之后每胜 40 万。季后赛每胜 45 万，冠军另奖 550 万。提前退出无名次奖。':'常规赛前 5 胜每胜 100 万，之后每胜 60 万。第 5、10 场后撤离，可返选秀自付签约费的 45%、20%。继续比赛可选冲刺合同。余额不足 600 万时，全额带入可获得签约补贴。'}</div><button onclick="Finance.info()">查看奖金与冲刺合同</button></details><details><summary>免费练习</summary><button onclick="Finance.start()">免费撤离挑战 →</button><button onclick="Arena.start(true)">免费快速盲选 · ${Draft.people.length} 人 →</button></details></div></section></div>`
}
function estimate(){let n=$('#amount').valueAsNumber;mark302(0,0);pending=Number.isInteger(n)&&n>=1000000&&n<=Math.min(s.cash,10000000)?n:0;$('#rebuild').innerHTML=rebuild(pending);$('#holdArea').innerHTML=Finance.entry(pending,Number($('#hold')?.value||0));Finance.entryChange();$('#left').textContent=pending?money(s.cash-n):'可带入 100 万至 '+money(Math.min(10000000,s.cash))+' 的整数金额'}
function confirmBudget(){
 if(s.run)return SeasonUI.settle()
 estimate();if(!pending)return
 let n=pending,hold=Number($('#hold').value)
 popup('确认带入资金？',`<p>带入 ${money(n)}，局外保留 ${money(s.cash-n)}。</p>${rebuild(n)}<p>留给赛季运营 ${money(hold)}，选秀自付最多 ${money(n-hold)}。${Economy.exitRules} 全部为游戏内虚拟美元。</p><button class="primary" id="ok">确认进入选秀</button>`)
 $('#ok').onclick=()=>{commit(()=>League.transfer(s,n,hold),1,'资金已带入');if(s.run)Arena.start(false)}
}
function dynasty(){return Dynasty.view()}
function ledger(){return `<div class="grid"><section class="panel"><h2>收支明细</h2>${s?s.ledger.map(({at,delta,summary,purchase,gift},i)=>`<div class="entry split"><div>${!i?'建队资金':purchase!=null?'购入'+Packs.tiers[purchase].name+'包':delta<0?'征战带入':summary?(summary.finish?'赛季第 '+summary.finish+' 名':'提前撤离'):gift!=null?({welcome:'首次登录礼',follow:'登录福利',like:'登录福利',daily:'每日登录礼'}[gift]||'福利奖励'):'征战退回'}<small>${date(at)}</small>${summary?`<small>${summary?.finish&&summary.played>=15?Packs.tiers[Packs.forRank(summary.finish)].name+'包 · '+(s.packs?.some(x=>x.source===i&&x.chosen!=null)?'已领取':'待选卡')+'<br>':''}${summary.kept?League.unpack({summary}).p.name+' · '+Draft.season(summary.kept.year)+' 已带出<br>':''}${summary.wins} 胜 ${summary.played-summary.wins} 负 · 自付 ${money(summary.spent)}${summary.covered?' · 签约补贴 '+money(summary.covered):''}${summary.v===4?Finance.ledger(summary):`<br>胜场与名次奖金 ${money(summary.bonus+summary.prize)} · 净收益 ${money(summary.bonus+summary.prize+(summary.income||0)-summary.spent)}`}${summary.aid?' · 补助 '+money(summary.aid):''}</small>`:''}</div><b class="${delta<0?'negative':'positive'}">${delta<0?'−':'+'}${money(Math.abs(delta))}</b></div>`).reverse().join(''):'建队后显示资金流水。'}</section><section class="panel"><h2>本机存档</h2><p>进度自动保存在此浏览器。更换浏览器、移动文件或清理缓存前，建议先导出备份。</p><div class="actions">${s?'<button class="primary" onclick="backup()">导出备份</button>':''}<button onclick="restore()">导入存档</button></div></section></div>`}
function backup(){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'}));a.download='球探帝国-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function restore(){
let f=document.createElement('input');f.type='file';f.accept='.json'
f.onchange=async()=>{try{let v=League.check(JSON.parse(await f.files[0].text()))
popup('确认恢复存档？',`<p>${esc(v.name)} · 可用资金 ${money(v.cash)}</p><p>恢复会替换当前俱乐部及其资金流水。</p><button id="ok" class="primary">确认恢复</button>`)
$('#ok').onclick=()=>commit(()=>League.save(v),0,'已恢复存档')
}catch{popup('无法恢复','请选择本游戏导出的有效备份。')}}
f.click()
}
window.addEventListener('storage',e=>{if(e.key===League.key)location.reload()})
launch()
if(location.hash==='#quick')Arena.start(true)
if(location.hash==='#packs')launch(5)


if(location.hash==='#numbers')launch(6)
if(location.hash==='#exit'&&!broken)Finance.start()
if(location.hash==='#stories'&&!broken)SeasonUI.demo(true)
if(location.hash==='#lab'&&!broken)Lab.open()
if(location.hash==='#market'&&!broken)SeasonUI.demo()


function resume30(d){
 const n=d.fixtures?.length||0
 if(n)return '已打 '+n+' 场 · '+(n===5||n===10?'查看撤离收益，再决定是否继续。':n>=15?'查看赛季进度与结算。':'继续执教，调整战术与轮换。')+'<br>阵容与进度已保留。'
 try{
 const team=Draft.replay(d,s.run.budget)
 return '已签约 '+team.picks.length+' / 10 人<br>'+(team.picks.length===10?'查看阵容，准备赛前布置。':'继续匿名选秀，给替补留好预算。')
 }catch{return '从上次的征战进度继续。'}
}

function plans302(){
 const options=[[400,50,'保现金'],[600,100,'均衡起步'],[1000,100,'冲阵容']].filter(([n])=>s.cash>=n*10000)
 if(!options.length)return ''
 return '<div class="plans302">'+options.map(([n,h,label])=>`<button type="button" data-plan="${n*10000}/${h*10000}" onclick="apply302(${n*10000},${h*10000})"><b>${label}</b>带入 ${n} 万<br>留款 ${h} 万</button>`).join('')+'</div><small>可单独改带入金额和运营留款，确认后才扣款。</small>'
}
function apply302(n,h){
 $('#amount').value=n
 estimate()
 if($('#hold')){$('#hold').value=h;Finance.entryChange()}
}
function mark302(n,h){
 for(const el of document.querySelectorAll('.plans302 button'))el.setAttribute('aria-pressed',String(el.dataset.plan===n+'/'+h))
}

function support305(){
 let losses=0
 for(const {summary:x,delta} of [...s.ledger].reverse()){
  if(!x)continue
  if(!Number.isFinite(x.spent)||!Number.isFinite(delta))break
  const net=x.bonus+x.prize+(x.rebate||0)+(x.income||0)-x.spent
  if(!(net<0))break
  losses++
 }
 const low=s.cash>=1e6&&s.cash<6e6
 if(!low&&losses<2)return ''
 const n=low?s.cash:Math.min(s.cash,6e6),hold=Math.min(1e6,Math.floor(n/2e5)*1e5)
 return `<section class="assist305"><b>${losses>=2?'连续 '+losses+' 局经营亏损（不含补助）':'可用重建补贴'}</b>
 <p>${low?'全额带入才有 '+money(6e6-n)+' 签约补贴，场外将不留现金。'+(s.cash>1e6?'也可以减少带入，放弃补贴。':'已达到最低带入金额。'):'先给交易和恢复留一笔钱，避免选秀花光预算。'}</p>
 <button type="button" onclick="apply302(${n},${hold})">试算带入 ${money(n)} · 留款 ${money(hold)}</button></section>`
}

