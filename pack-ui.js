'use strict'
const PackUI=(()=>{
 const {tiers,groups,pool}=Packs
 const range=t=>t.name==='经典档案'?'历史档案':t.min+'–'+t.max
 const cap=k=>`<span class="packCap" style="--ink:${tiers[k].tint}">${tiers[k].name}包</span>`
 const stat=(title,x)=>`<div><b>${x}</b><small>${title}</small></div>`
 const court=`<svg viewBox="0 0 120 120" class="basketSeal" fill="none" stroke="currentColor" stroke-width="3.6" aria-hidden="true"><g transform="rotate(-26 60 60)"><circle cx="60" cy="60" r="49"/><path d="M11 60H109 M60 11V109 M24 27Q64 60 24 93 M96 27Q56 60 96 93"/></g><circle cx="60" cy="60" r="57" stroke-width="1.2" stroke-dasharray="1 3"/></svg>`
 function foil(t,i){
  return `<div class="foil" aria-hidden="true"><div class="foilMark">球探帝国 <i>0${i+1}</i></div>
   <div class="foilCenter">${court}<b>${t.name}</b></div>
   <div class="foilRating">${range(t)}</div></div>`
 }
 function banner(compact=false){
  const {count,pending}=Packs.inventory(s)
  const title=!s?'建队即送新锐包':pending?'三张候选已保存':count?'你有 '+count+' 个卡包待领取':'赛季卡包'
  return `<div class="packBanner ${compact?'compact':''}"><div class="foilFan" aria-hidden="true">${[2,4,1].map((k,i)=>`<div style="--ink:${tiers[k].tint};--n:${i-1}">${court}</div>`).join('')}</div>
    <div><b>${title}</b><small>${pending?'继续选一名球员加入永久王朝':compact?'查看奖励和卡池':'可指定位置 · 三选一加入球员库'}</small></div>
    <button class="${count?'primary':''}" onclick="launch(5)">${pending?'继续选卡':'卡包中心'} →</button></div>`
 }
 function view(){
  const {left,pending}=Packs.inventory(s)
  if(pending)return selection(pending)
  const history=s?.packs||[],best=s?.dynasty?.best||0
  const rewards=Packs.rewards(s)
  return `<div class="packsPage">
   <div class="packIntro"><div><div class="tag">赛季收藏　/　三选一</div><h2>${!s?'建队即送一包':left.length?'待开卡包 × '+left.length:'赛季卡包商店'}</h2>
    <small>三选一加入永久王朝。比赛可赢包，也能用虚拟资金购买。购后需保留 100 万。</small></div>
    <div class="actions">${s?'<button onclick="launch(2)">我的王朝 ↗</button>':'<button class="primary" onclick="profile(5)">创建俱乐部领包</button>'}<button onclick="PackUI.rules()">奖励规则</button></div></div>
   <div class="packShelf">${tiers.map((t,i)=>{
    const available=left.filter(x=>x.tier===i)
    return `<article class="packItem ${available.length?'ready':''}" style="--ink:${t.tint}">
     <div class="packCount">${available.length?'可开 × '+available.length:'暂无库存'}</div>
     ${foil(t,i)}
     <h3>${t.name}包</h3><small>${t.reward}</small>
     ${available.length?`<button class="openPack" onclick="PackUI.prepare(${i})">选择位置开包</button>`:!s&&i===0?'<button class="openPack" onclick="profile(5)">建队领取</button>':`<button class="checkPool" onclick="PackUI.browse(${i})">查看卡池</button>`}
     ${available.length?`<button class="link packPool" onclick="PackUI.browse(${i})">查看 ${groups[i].length} 个赛季 ↗</button>`:`<small class="packPool">${new Set(groups[i].map(c=>c.p.id)).size} 人 · ${groups[i].length} 个赛季</small>`}
     ${i<Packs.prices.length?`<button class="shop" onclick="PackUI.ask(${i})">购买 · ${(Packs.prices[i]/10000).toLocaleString('en-US')} 万</button>`:`<small class="packPool">v0.22 数据库纪念包 · 每个俱乐部一次</small>`}
    </article>`
   }).join('')}</div>
   <div class="packProgress panel"><div class="split"><h3>王朝里程碑</h3><small>最佳 ${best} 胜 · 每档仅领一次</small></div>
    <div class="goalGrid">${Packs.goals.map((g,i)=>`<div style="--ink:${tiers[i+1].tint}"><div class="split"><b>${g} 胜</b><small>${best>=g?'已达成':tiers[i+1].name+'包'}</small></div><div class="goalTrack"><i style="width:${Math.min(100,best/g*100)}%"></i></div></div>`).join('')}</div>
    <div class="actions"><button class="primary" onclick="${s?.run?'Arena.start(false)':'launch(1)'}">${s?.run?'继续征战':'参加联盟征战'} →</button><button onclick="launch(2)">挑战 73 胜</button></div></div>
    ${history.length?`<div class="panel packHistory"><h3>开包记录</h3>${history.map((d,i)=>{
     const c=League.card(s,-1-i),reward=rewards.find(x=>x.source===d.source)
     return `<div class="split stat"><div>${cap(c.tier)} <small>${reward.label}</small></div><button class="link" onclick="Arena.detail(${c.p.i},${c.row.year})">${c.p.name} · ${Draft.season(c.row.year)} ↗</button></div>`
    }).reverse().join('')}</div>`:''}
   </div>`
 }
 function prepare(tier){
  const entry=Packs.inventory(s).left.find(x=>x.tier===tier)
  if(!entry)return launch(5)
  popup('开启'+tiers[tier].name+'包',`<p>${entry.label} · ${tier===5?'历史档案（含暂无评分）':'2K '+range(tiers[tier])}。指定后，若该位置有可抽球员，三名候选中至少一人来自该位置；没有则自动改为不限位置。</p>
   <fieldset class="focusGrid"><legend>想补哪个位置？</legend>${['',...Draft.positions].map((pos,i)=>{
    const existing=pos&&s.dynasty?.line[i-1]
    return `<label><input type="radio" name="focus" value="${pos}" ${i?'':'checked'}><span>${pos?pos+' · '+Draft.cn[i-1]:'不限位置'}<small>${!pos?'全位置随机':existing?League.card(s,existing).p.name:'首发空缺'}</small></span></label>`
   }).join('')}</fieldset>
   <p>开包后不能重抽。三张候选会保存在本机，可以稍后再选。</p>
   <button class="primary rip" onclick="PackUI.open(${tier})">拆开卡包 →</button>`)
 }
 function open(tier){
  const position=modal.querySelector('input[name="focus"]:checked').value
  commit(()=>Packs.draw(s,tier,position),5,'')
  const grid=document.querySelector('.pickGrid')
  if(grid&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   grid.classList.add('rip29')
    const skip=document.createElement('button')
    skip.textContent='跳过翻牌'
    
    grid.before(skip)
    const items=grid.querySelectorAll('.pickCard')
    for(const el of items)el.inert=true
    const done=()=>{for(const el of items)el.inert=false;grid.classList.remove('rip29');skip.remove()}
    skip.onclick=done
    setTimeout(done,1750)
   
  }
 }
 function portrait(c){
  return `<div class="locker">${Kit.visual(c.p,c.row,'packVisual')}<b>${c.row.rating??'—'}<small>${c.row.rating?'2K':'暂无评分'}</small></b><span>${c.p.pos}</span></div>`
 }
 function selection(draw){
  const cards=draw.keys.map(k=>pool.get(k)),t=tiers[cards[0].tier]
  const duplicates=new Set(League.collection(s).map(c=>c.p.id+'@'+c.row.year))
  return `<section class="packsPage"><div class="packIntro"><div><div class="tag">${t.name}包　/　${t.name==='经典档案'?'历史档案 · 含暂无评分':'2K '+range(t)}${draw.focus?'　/　指定 '+draw.focus:''}</div><h2>谁能补上你的阵容？</h2><small>三选一，选中后永久保留。离开页面会保存这三张卡。</small></div><button onclick="launch(2)">查看我的王朝 ↗</button></div>
   <div class="pickGrid">${cards.map((c,i)=>{
    const m=Exhibition.metrics(c),slot=Draft.positions.indexOf(c.p.pos),ref=s.dynasty?.line[slot]
    const starter=ref?League.card(s,ref):null
    return `<article class="pickCard" style="--ink:${t.tint};--delay:${i*320}ms">
     ${portrait(c)}
     <div class="pickBody">
      <small>${Draft.season(c.row.year)} · ${Kit.badge(c.row)} · ${c.row.games} 场</small>
      <h2>${c.p.name}</h2>
      <span class="cardRole">${Draft.role(c)}${duplicates.has(c.key)?' · 已收藏此赛季':''}</span>
      <div class="pickStats">${stat('场均得分',m.pts.toFixed(1))}${stat('篮板',m.orb.toFixed(1))}${stat('助攻',m.ast.toFixed(1))}</div>
      <small class="currentSlot">${starter?'当前首发　'+starter.p.name+' · '+starter.row.year:Draft.cn[slot]+'首发空缺'}</small>
      <div class="pickActions"><button class="link" onclick="Arena.detail(${c.p.i},${c.row.year})">查看档案 ↗</button><button class="takeCard" onclick="PackUI.choose(${i})">试阵选卡</button></div>
     </div></article>`
   }).join('')}</div>
   <p class="hint">卡包球员按历史赛季数据出场，不附带征战技能和名次加成。优先展示 NBA 年度头像，球衣为当季号码示意。多队赛季按合计数据计算。</p></section>`
 }
 function preview(c){
  const {before,after,starter}=Dynasty.compare(s,c)
  const rows=[
   ['外线威胁',p=>p.space+' 人'],
   ['场均助攻',p=>p.ast.toFixed(1)],
   ['场均篮板',p=>p.reb.toFixed(1)],
   ['场均盖帽',p=>p.blk.toFixed(1)],
   ['传切配合',p=>p.fit.link?'生效':'未激活'],
   ['球权分配',p=>p.fit.crowd?'拥挤':'正常']
  ]
  return `<div class="fitTrial"><div><b>首发试阵</b><small>当前</small><small>换入后</small></div>
   ${rows.map(([label,read])=>`<div><small>${label}</small><span>${read(before)}</span><b class="${read(before)===read(after)?'':'changed'}">${read(after)}</b></div>`).join('')}</div>
   <small>模拟替换 ${starter.p.name}${starter.row?'（'+Draft.season(starter.row.year)+'）':''}。首发合计数据包含已有王朝加成，空位使用系统补位球员。</small>`
 }
 function choose(i){
  const d=Packs.inventory(s).pending
  if(!d)return
  const c=pool.get(d.keys[i]),idx=Draft.positions.indexOf(c.p.pos),occupied=s.dynasty?.line[idx]||League.card(s,s.dynasty?.bench?.[idx])?.p.id===c.p.id
  popup('确认收入永久王朝？',`<p><b>${c.p.name} · ${Draft.season(c.row.year)}</b></p>${preview(c)}<p>${occupied?'现有轮换会保留。你可以在「我的球队」安排首发或替补。':'该位置空缺，新卡将直接加入首发。'}另外两张候选会放弃。</p><div class="actions"><button onclick="modal.close()">再比较一下</button><button class="primary" id="claim">确认收藏</button></div>`)
  $('#claim').onclick=()=>commit(()=>{
   const next=Packs.keep(s,i,d.source)
   Dynasty.clearFilter()
   return next
  },2,c.p.name+' 已加入球员库')
 }
 function browse(i){
  const rows=groups[i].slice().sort((a,b)=>b.row.rating-a.row.rating||b.row.year-a.row.year)
  const owned=new Set(League.collection(s).map(c=>c.p.id+'@'+c.row.year))
  popup(tiers[i].name+'包 · '+range(tiers[i]),`<p>${new Set(rows.map(c=>c.p.id)).size} 名球员 · ${rows.length} 个赛季 · 已收集 ${rows.filter(c=>owned.has(c.key)).length} 个</p>
   <div class="poolFilters"><input id="packSearch" placeholder="搜索球员、球队或结束年份"><select id="packPos" aria-label="卡池位置"><option value="">全部位置</option>${Draft.positions.map(p=>`<option>${p}</option>`).join('')}</select></div>
   <div id="packRows"></div>`)
  function refresh(){
   const query=$('#packSearch').value.trim().toLowerCase(),pos=$('#packPos').value
   $('#packRows').innerHTML=rows.filter(c=>(!pos||pos===c.p.pos)&&(c.p.name+c.p.en+c.row.team+c.row.year).toLowerCase().includes(query)).map(c=>`<div class="poolEntry"><b style="color:${tiers[i].tint}">${c.row.rating}</b><div>${c.p.name}${owned.has(c.key)?' ✓':''}<small>${c.p.pos} · ${Draft.season(c.row.year)} · ${c.row.team}</small></div><button class="link" onclick="Arena.detail(${c.p.i},${c.row.year})">档案 ↗</button></div>`).join('')||'<p>这个卡池里没有匹配的赛季。</p>'
  }
  $('#packSearch').oninput=refresh;$('#packPos').onchange=refresh;refresh()
 }
 function rules(){
  popup('卡包与收藏',`<p>建队送一包新锐卡。首次登录自动获得 1 个巅峰卡包和 $5,000,000；每日登录自动获得 $1,000,000（北京时间 0 点刷新）。完整打完正式征战后，除了自己带出的一名球员，另领一包。提前撤离没有卡包。</p>
   ${tiers.map((t,i)=>`<div class="split stat">${cap(i)}<small>${t.reward}</small></div>`).join('')}
   <p>王朝胜场按单季最佳战绩计算，每个里程碑只奖励一次。旧存档中的完赛记录和最佳战绩同样有效。球衣猜人每日挑战 10–14 分可领新锐包，满分可领轮换包。</p>
   <p>卡池只收录有历史评分、至少出场 25 场的赛季。每包从该档按球员赛季随机抽取，优先给出未收藏赛季及不同位置的候选，保证三名球员不同。指定位置时先抽一个该位置的候选。</p>
   <p>同一球员可以收藏多个赛季，每次只能上一张。奖励包免费，购包仅使用虚拟资金，已领卡不会因为更换首发而消失。</p>`)
 }
 function ask(i){
  if(!s)return profile(5)
  const price=Packs.prices[i],left=s.cash-price
  const reason=s.run?'请先完成本局征战。':left<1000000?'购后需保留 100 万，还差 '+money(1000000-left)+'。':''
  popup('购买'+tiers[i].name+'包',`<p>评分 ${range(tiers[i])} · 可指定位置 · 三选一</p><div class="entry split">当前余额<b>${money(s.cash)}</b></div><div class="entry split">虚拟资金支出<b class="negative">−${money(price)}</b></div>${reason?`<p>${reason}</p>`:`<p>购后余额　<b class="positive">${money(left)}</b></p><small>确认后加入库存，可稍后开包。无法退款。</small>`}<div class="actions">${reason?'':`<button id="buyPack" class="primary" onclick="commit(()=>Packs.buy(s,${i}),5,'已入库，可选择位置开包')">确认购买</button>`}<button onclick="modal.close()">返回</button></div>`)
 }
 return {ask,view,banner,prepare,open,choose,browse,rules}
})()
