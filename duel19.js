'use strict'
const Duel19=(()=>{
 let opponent,team,games=[],score
 const presets=[
  ['新秀联队','隆多 × 杨瀚森',3,2,['200765','1630559','1630567','203932','1642905'],[2007,2022,2022,2015,2026]],
  ['禁区强攻','韦德 × 姚明',2,2,['101108','2548','202710','203076','2397'],[2018,2011,2020,2020,2009]],
  ['外线风暴','水花兄弟 × 约基奇',1,1,['201939','202691','201142','203110','203999'],[2016,2016,2017,2016,2023]],
  ['体验队','',0,0,['101108','202691','202710','203932','2730'],[2014,2018,2017,2023,2011]]
 ]
 function preset(i){
  const [name,,attack,defense,ids,years]=presets[i]
  const ledger=[{},...ids.map((id,k)=>({summary:{finish:5,played:15,kept:{id,year:years[k],skills:[0,0,0]}}}))]
  return {...Dynasty.friendly({ledger},{line:[1,2,3,4,5],attack,defense}),name,practice:true}
 }
 function practice(i){opponent=preset(i);preview()}
 const peak=()=>s?.dynasty?.peak
 const ready=()=>s?.dynasty?.line.some(Boolean)
 const block=()=>`<section class="panel versus"><div><div class="tag">好友对战　/　七场四胜</div><h2>谁的首发更强？</h2><small>好友发来阵容码，就能查看当时的首发和战术，用你的王朝球队应战。</small></div>
 <div class="actions"><button class="primary" onclick="Duel19.enter()">输入阵容码</button>${peak()?'<button onclick="Duel19.share()">分享我的最佳</button><button onclick="Duel19.self()">挑战自己的纪录阵容</button>':'<button onclick="launch(2)">打出战绩后分享 →</button>'}</div><div class="practiceRow">${presets.slice(0,3).map(([n,desc],i)=>`<button onclick="Duel19.practice(${i})"><small>练习赛 0${i+1}　↗</small><b>${n}</b><small>${desc}</small></button>`).join('')}</div></section>`
 function encode(){
  const p=peak()
  if(!p)throw Error('请先完成一次王朝挑战')
  const modern=p.engine===13||p.attack>3||p.defense>3
  function snapshot(p){
  const line=p.line.concat(p.bench||[]).map(k=>{
   const c=League.card(s,k)
   return c?[c.p.id,c.row.year,c.stars,...c.skills]:0
  })
  return [s.name,p.wins,p.attack,p.defense,p.seed,line,...(p.v===4?[p.mins,p.focus,p.mark]:[])]}
  const raw=JSON.stringify(p.phases?[...p.phases,p].map(snapshot):snapshot(p))
  return (p.rules29===1?'QT29-':modern?'QT22-':p.phases?'QT21-':p.v===4?'QT20-':'QT19-')+btoa(String.fromCharCode(...new TextEncoder().encode(raw))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
 }
 function decode(code){
  const check=x=>{if(!x)throw Error('阵容码有误，请复制完整的 阵容码')}
  const valid=(v,n)=>Number.isInteger(v)&&v>=0&&v<=n
  check(/^QT(19|20|21|22|29)-[a-zA-Z0-9_-]{15,3000}$/.test(code))
  const modern=code.startsWith('QT22')||code.startsWith('QT29')
  const bytes=Uint8Array.from(atob(code.slice(5).replaceAll('-','+').replaceAll('_','/')),x=>x.charCodeAt(0))
  const payload=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
  const multi=Array.isArray(payload)&&Array.isArray(payload[0])
  const club={ledger:[{}]}
  function restore(data){
  check(Array.isArray(data)&&(multi?data.length===9:[6,9].includes(data.length)))
  const [name,rawWins,attack,defense,seed,cards]=data,wins=rawWins??0
  check(typeof name==='string'&&name.trim()&&name.length<=12&&valid(wins,82)&&valid(attack,modern?7:3)&&valid(defense,modern?6:3)&&valid(seed,4294967295)&&Array.isArray(cards)&&cards.length===(data.length===9?10:5))
  const line=cards.map((v,i)=>{
   if(v===0)return 0
   check(Array.isArray(v)&&v.length===6)
   const [id,year,stars,...skills]=v
   const p=Draft.people.find(a=>a.id===id)
   check(p&&p.pos===Draft.positions[i%5]&&p.seasons.some(a=>a.year===year&&a.games>=25&&a.box)&&valid(stars,4)&&skills.every(k=>valid(k,3))&&skills.reduce((a,b)=>a+b,0)<=3)
   return club.ledger.push({summary:{finish:5-stars,played:15,kept:{id,year,skills}}})-1
  })
  const cfg={v:3,line,attack,defense,seed}
  if(data.length===9)Object.assign(cfg,{v:4,bench:line.splice(5),mins:data[6],focus:data[7],mark:data[8]})
  if(modern)cfg.engine=13; if(code.startsWith('QT29'))cfg.rules29=1
  return cfg
  }
  const parts=multi?payload:[payload]
  check(Array.isArray(parts)&&parts.length>=(multi?2:1)&&parts.length<=4)
  const configs=parts.map(restore),cfg=configs.pop()
  const [name,wins]=parts.at(-1)
  if(multi)cfg.phases=configs.map((c,i)=>({...c,end:[20,41,62][i]}))
  League.verifySeason(club,cfg)
  check(Dynasty.run(club,cfg).wins===wins)
  return {...Dynasty.friendly(club,cfg),name,wins,engine:cfg.engine||0}
 }
 function share(){
  const code=encode()
  popup('分享最佳阵容 · '+peak().wins+' 胜',`<p>复制下方代码给好友。对方在「排行榜 → 输入阵容码」可查看并挑战这支球队。</p>
  <textarea id="clubCode" readonly aria-label="我的阵容码">${code}</textarea>
  <small>包含队名、赛季卡与轮换时间、强化、战术和模拟种子。不会分享余额或存档。</small><div class="actions"><button class="primary" onclick="Duel19.copy()">复制阵容码</button><button onclick="Duel19.self()">查看阵容</button></div>`)
 }
 async function copy(){
  const field=$('#clubCode');field.focus();field.select()
  let ok=false
  try{await navigator.clipboard.writeText(field.value);ok=true}catch{try{ok=document.execCommand('copy')}catch{}}
  if(field.isConnected)modal.querySelector('.warning').textContent=ok?'已复制，发给好友即可':'已选中，请长按或按 Ctrl+C 复制'
 }
 function enter(){
  popup('输入好友阵容码','<p>在本机重算 82 场，确认战绩与阵容相符。不会导入对方的卡或覆盖存档。</p><textarea maxlength="3200" id="clubCode" aria-label="好友阵容码" placeholder="粘贴 QT21-、QT20- 或 QT19- 开头的阵容码"></textarea><button class="primary" onclick="Duel19.read()">查看并挑战 →</button>')
  $('#clubCode').focus()
 }
 function read(code){
  try{
   opponent=decode(code||$('#clubCode').value.replace(/\s/g,''))
  }catch{modal.querySelector('.warning').textContent='无法复现战绩，请检查阵容码是否完整，双方需使用相同版本。';return}
  preview()
 }
 function preview(){
  const o=opponent,guest=!ready()
  popup(esc(o.name)+(o.practice?' · 练习赛':' · '+o.wins+' 胜 '+(82-o.wins)+' 负'),`<p>${Season.atk[o.attack]}　/　${Season.def[o.defense]}　<small>${o.practice?'跨赛季模拟阵容':'已重算 82 场 · 使用收官阵容应战'}</small></p>
   <div class="linePeek">${o.team.map((c,i)=>`<div><small>${Draft.positions[i%5]} · ${i<5?"首发":"替补"} · ${i<5?o.mins[i]:48-o.mins[i-5]} 分</small>${c.row?`${Kit.visual(c.p,c.row)}<b>${c.p.name}</b><small>${Draft.season(c.row.year)} · ${c.row.rating??'—'}</small><small>${c.stars?'强化 +'+c.stars:'基础卡'} ${c.skills.map((n,k)=>n?FormBook.skills[k]+'+'+n:'').join(' ')}</small>`:'<b>系统补位</b>'}</div>`).join('')}</div>
   <p>${ready()?'我方首发　'+Dynasty.friendly(s,s.dynasty).team.slice(0,5).map(c=>c.p.name).join(' / '):'使用体验队　'+preset(3).team.slice(0,5).map(c=>c.p.name).join(' / ')+''}</p><small>友谊赛不花钱，不发奖励，不计入 73 胜榜。</small>
   <div class="actions"><button class="primary" onclick="Duel19.start()">${guest?'用体验队开打':'开打系列赛'} →</button><button onclick="launch(2)">调整王朝首发</button></div>`)
 }
 function start(){
  team=ready()?{...Dynasty.friendly(s,s.dynasty),name:s.name,engine:s.dynasty.engine||0}:preset(3)
  score=[0,0];games=[]
  render()
 }
 function play(all=false){
  const engine=team.engine===13||opponent.engine===13?13:12
  while(Math.max(...score)<4){
   const [a,b]=Season.match(team,opponent,crypto.getRandomValues(new Uint32Array(1))[0],true,true,engine)
   games.push([a,b]);score[a.pts>b.pts?0:1]++
   if(!all)break
  }
  render()
 }
 function render(){
  const done=Math.max(...score)===4
  const modern=team.engine===13||opponent.engine===13
  const attacks=modern?Season.atk:Season.atk.slice(0,4),defenses=modern?Season.def:Season.def.slice(0,4)
  const pick=(key,options)=>`<label>${key==='attack'?'进攻':'防守'}<select id="friend-${key}" onchange="Duel19.change('${key}',this.value)">${options.map((v,i)=>`<option value="${i}" ${team[key]===i?'selected':''}>${v}</option>`).join('')}</select></label>`
  popup('七场四胜 · '+(done?score[0]===4?'赢下系列赛':'系列赛落败':'第 '+(games.length+1)+' 场'),`<div class="seriesScore"><span>${esc(team.name)}<small>我方</small></span><b>${score.join(' : ')}</b><span>${esc(opponent.name)}<small>对手</small></span></div>
  <p>对方战术　${Season.atk[opponent.attack]} / ${Season.def[opponent.defense]}</p>
  ${done?'':`<div class="seriesPlan">${pick('attack',attacks)}${pick('defense',defenses)}</div><small>每场开打前可调整战术，仅本轮友谊赛生效。${modern?'本场使用 v0.25 回合引擎。':'旧阵容码按 12 号引擎重算。'}</small>`}
  ${games.map(([a,b],i)=>`<details class="friendlyGame" ${i===games.length-1?'open':''}><summary>第 ${i+1} 场　<b class="${a.pts>b.pts?'positive':'negative'}">${a.pts} – ${b.pts}　${a.pts>b.pts?'胜':'负'}</b></summary>
  <small>每节得分　${a.q.map((v,k)=>v+'–'+b.q[k]).join('　')}</small>
  ${Draft.positions.map((pos,k)=>`<div><span>${team.team[k].p.name}</span><b>${a.points[k]}　${pos}　${b.points[k]}</b><span>${opponent.team[k].p.name}</span></div>`).join('')}</details>`).join('')}
  <div class="actions">${done?'<button class="primary" onclick="Duel19.start()">再来一轮</button><button onclick="modal.close()">返回</button>':'<button class="primary" onclick="Duel19.play()">开打第 '+(games.length+1)+' 场</button><button onclick="Duel19.play(true)">模拟到结束</button>'}</div>`)
 }
 return {practice,block,enter,read,share,copy,self:()=>read(encode()),start,play,change(k,v){team[k]=Number(v)},encode,decode}
})()

