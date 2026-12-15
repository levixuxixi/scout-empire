'use strict'
const Club29=(()=>{
 const goals=[50,60,65,68,70,73,75,80],titles=['季后赛劲旅','冠军班底','联盟领跑者','铁血王师','七十胜俱乐部','历史之巅','王朝建筑师','不朽传奇']
 const colors=['#ffab63','#79d2e6','#e799ac','#78dbba','#e5b3ff','#ffe187','#ff976e','#b7d3ff','#fff1bd']
 const slots=['常规首发','五外阵容','防守阵容','死亡五小','替补阵容']
 const keys=['pts','reb','ast','stl','blk','to','min'],awards=['队内 MVP','最佳第六人','最佳防守球员','得分王','篮板王','助攻王']
 const blank=()=>({gp:0,gs:0,pts:0,reb:0,ast:0,stl:0,blk:0,to:0,min:0,hi:[0,0,0]})
 const avg=(v,n)=>n?(v/n).toFixed(1):'—'
 const tag=(k)=>{const c=League.card(s,k);return c?c.p.name+' · '+Draft.season(c.row.year):'系统补位'}
 function record(t,r){
  if(r.games.length!==82||t.history29?.[0]?.id===t.attempts)return
  const rows={},phases=[]
  for(const g of r.games){
   const p=g.plan,refs=p.line.concat(p.bench||Array(5).fill(0))
   if(!phases.length||phases.at(-1).end<g.index+1)phases.push({end:p.end||82,refs,mins:p.mins||[32,32,32,32,32],a:p.attack,d:p.defense,f:p.focus||0,m:p.mark||0,w:0})
   phases.at(-1).w+=+g.win
   refs.forEach((ref,i)=>{
    if(!ref||!g.a.minutes[i])return
    const x=rows[ref]??=blank(),l=g.a.stats[i]
    x.gp++;x.gs+=+(i<5)
    for(const k of keys)x[k]+=k==='min'?g.a.minutes[i]:l[k]
    x.hi=x.hi.map((v,j)=>Math.max(v,l[keys[j]]))
   })
  }
  const ids=Object.keys(rows).map(Number)
  const best=(score,filter=()=>true)=>ids.filter(i=>filter(rows[i])).sort((i,j)=>score(rows[j])-score(rows[i])||i-j)[0]||0
  const impact=x=>x.pts+x.reb+1.5*x.ast+2*(x.stl+x.blk)-x.to
  const medals=[best(impact),best(impact,x=>x.gs*2<x.gp),best(x=>2*x.blk+2*x.stl+x.reb*.3),...keys.slice(0,3).map(k=>best(x=>x[k]))]
  const season={id:t.attempts,at:Date.now(),wins:r.wins,phases,rows,medals,points:r.games.reduce((n,g)=>n+g.a.pts,0),against:r.games.reduce((n,g)=>n+g.b.pts,0)}
  t.history29=[season,...(t.history29||[])].slice(0,24)
  t.career29={...t.career29}
  for(const id of ids){
   const x=rows[id],c=structuredClone(t.career29[id]||{...blank(),seasons:0,best:0,honors:Array(6).fill(0)})
   for(const k of [...keys,'gp','gs'])c[k]+=x[k]
   c.seasons++;c.ids=[...(c.ids||[]),t.attempts];c.best=Math.max(c.best,r.wins)
   c.hi=c.hi.map((v,i)=>Math.max(v,x.hi[i]))
   c.honors=c.honors.map((n,i)=>n+Number(medals[i]===id))
   t.career29[id]=c
  }
 }
 function validate(club,t){
  const ok=v=>{if(!v)throw Error('王朝档案格式异常，请恢复备份')}
  const num=(v,max=1e10)=>Number.isSafeInteger(v)&&v>=0&&v<=max
  const ref=i=>Number.isInteger(i)&&!!League.card(club,i)
  const series=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(v=>num(v))
  function stats(x){ok(x&&[...keys,'gs','gp'].every(k=>num(x[k]))&&x.gs<=x.gp&&series(x.hi,3))}
  if(t.look29!=null)ok(num(t.look29,goals.filter(n=>n<=t.best).length))
  if(t.plans29){ok(Array.isArray(t.plans29)&&t.plans29.length<=5);for(const p of t.plans29)if(p){League.rotation(club,p);ok(num(p.attack,7)&&num(p.defense,6)&&series(p.mins,5)&&Array.isArray(p.bench))}}
  if(t.history29){ok(Array.isArray(t.history29)&&t.history29.length<=24)
   for(const h of t.history29){
    ok(num(h.id,t.attempts)&&num(h.at,8640000000000000)&&num(h.wins,82)&&num(h.points)&&num(h.against)&&Array.isArray(h.medals)&&h.medals.length===6&&h.medals.every(i=>!i||ref(i)))
    for(const [k,v] of Object.entries(h.rows)){ok(ref(+k));stats(v)}
    ok(Array.isArray(h.phases)&&h.phases.length<=4)
    for(const p of h.phases)ok(Array.isArray(p.refs)&&p.refs.length===10&&p.refs.every(i=>i===0||ref(i))&&series(p.mins,5)&&num(p.a,7)&&num(p.d,6)&&num(p.f,5)&&num(p.m,5)&&num(p.w,82)&&num(p.end,82))
   }
  }
  for(const [k,c] of Object.entries(t.career29||{})){ok(ref(+k)&&num(c.best,82)&&num(c.seasons,t.attempts)&&series(c.honors,6)&&series(c.ids,c.seasons));stats(c)}
 }
 function commit29(t,msg){commit(()=>League.save({...s,dynasty:t}),2,msg)}
 function preset(i,load=false,confirmed=false){
  const t=League.roster(s);t.plans29??=[]
  const saved=t.plans29[i]
  if(load){
   if(!saved)return
   Object.assign(t,structuredClone(saved))
  }else{
   if(saved&&!confirmed)return popup('覆盖「'+slots[i]+'」？','<p>会替换此预设的阵容、分钟和战术。</p><button onclick="Club29.preset('+i+',false,true)">确认覆盖</button>')
   t.plans29[i]={line:t.line.slice(),bench:t.bench?.slice()||[0,0,0,0,0],mins:t.mins?.slice()||[32,32,32,32,32],attack:t.attack,defense:t.defense,focus:t.focus||0,mark:t.mark||0}
  }
  commit29(t,slots[i]+(load?'已应用':'已保存'))
 }
 function swap(i,j){
  if(Math.abs(i-j)!==5)return notify('仅可互换同位置首发和替补')
  const t=League.roster(s),k=i%5;t.bench??=[0,0,0,0,0]
  ;[t.line[k],t.bench[k]]=[t.bench[k],t.line[k]]
  commit29(t,'首发与替补已交换')
 }
 function drag(e,i){
  if(e.button!==0)return
  const from=e.currentTarget
  from.setPointerCapture(e.pointerId)
  from.classList.add('moving29')
  function end(x){
   from.classList.remove('moving29')
   from.onpointerup=from.onpointercancel=null
   if(x.type==='pointercancel')return
   const target=document.elementFromPoint(x.clientX,x.clientY)?.closest('[data-slot29]')
   if(target&&+target.dataset.slot29!==i)swap(i,+target.dataset.slot29)
  }
  from.onpointerup=from.onpointercancel=end
 }
 function court(cfg){
  const t=s.dynasty
  function slot(k,i){
   const c=League.card(s,k),j=i%5
   return `<div class="spot29 pos${i}" data-slot29="${i}"><button class="player29" onclick="Dynasty.choose(${i})"><span>${Draft.positions[j]} · ${i<5?cfg.mins[j]:48-cfg.mins[j]} 分钟</span>${c?Kit.visual(c.p,c.row,'card29')+'<strong>'+c.p.name+'</strong><small>'+Draft.season(c.row.year)+' · '+Kit.badge(c.row)+'</small><b>2K '+(c.row.rating??'—')+'　强化 +'+c.stars+'</b><small>投 '+c.skills[0]+' · 传 '+c.skills[1]+' · 防 '+c.skills[2]+'</small>':'<strong>＋ 系统补位</strong>'}</button><button class="grip29" aria-label="互换${Draft.cn[j]}" onpointerdown="Club29.drag(event,${i})" onclick="if(event.detail===0)Club29.swap(${i},${i<5?i+5:i-5})">⠿ 拖换</button></div>`
  }
  return `<section class="club29"><h3>我的球队　<small>点击选人 · 拖动手柄互换同位置首发与替补</small></h3>
  <div class="plans29">${slots.map((n,i)=>'<div><button '+(t.plans29?.[i]?'':'disabled')+' onclick="Club29.preset('+i+',true)">'+n+'</button><button onclick="Club29.preset('+i+')">'+(t.plans29?.[i]?'覆盖':'保存')+'</button></div>').join('')}</div>
  <div class="floor29"><svg viewBox="0 0 500 300" preserveAspectRatio="none" aria-hidden="true"><path d="M20 0V95C20 347 480 347 480 95V0M180 0V139H320V0M225 0v25h50V0"/><circle cx="250" cy="139" r="57"/><circle cx="250" cy="34" r="8"/></svg>${cfg.line.map(slot).join('')}</div>
  <h4>第二阵容</h4><div class="bench29">${cfg.bench.map((k,i)=>slot(k,i+5)).join('')}</div>
  <div class="minutes29">${cfg.mins.map((m,i)=>'<label>'+Draft.positions[i]+'<select aria-label="'+Draft.cn[i]+'首发分钟" onchange="Dynasty.minute('+i+',+this.value)">'+Season.minutes.map(v=>'<option '+(m===v?'selected':'')+'>'+v+'</option>').join('')+'</select><button onclick="Club29.swap('+i+','+(i+5)+')">互换</button></label>').join('')}</div><small>上方设置首发分钟，替补分配剩余时间。预设名称仅作标签，保存当前配置后可应用。</small></section>`
 }
 function table(rows){
  return '<div class="scroll29"><table><thead><tr>'+['赛季卡','场次','首发','分钟','得分','篮板','助攻','抢断','盖帽','失误'].map(k=>'<th>'+k+'</th>').join('')+'</tr></thead><tbody>'+Object.entries(rows).map(([k,x])=>'<tr><td><button onclick="Club29.bio('+(+k)+')">'+tag(+k)+'</button></td><td>'+x.gp+'</td><td>'+x.gs+'</td>'+keys.map(f=>'<td>'+avg(x[f],x.gp)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
 }
 function bio(k){
  const c=League.card(s,k),x=s.dynasty.career29?.[k],entry=k>0?s.ledger[k]:s.packs[-1-k],dt=k>0?entry.at:entry.acquiredAt
  const matches=(s.dynasty.history29||[]).filter(h=>h.rows[k])
  const alts=League.collection(s).filter(a=>a.p.id===c.p.id)
  popup('王朝生涯 · '+c.p.name,`<div class="club29">${Kit.mini(c)}<p>${Draft.season(c.row.year)} · ${Kit.badge(c.row)} · 2K ${c.row.rating??'暂无'} · 卡号 ${k}</p>
  <p>${Number.isSafeInteger(dt)?new Date(dt).toLocaleDateString('zh-CN'):'日期未知'} · ${c.pack?c.pack+'包选入':'征战第 '+c.place+' 名带出'}${Number.isSafeInteger(entry.summary?.kept?.draftPrice)?' · 选秀价 '+entry.summary.kept.draftPrice/10000+' 万':''}</p>
  ${x?`<h3>${x.seasons} 季 · ${x.gp} 场 · 最佳 ${x.best} 胜</h3><p>场均 ${keys.map((f,i)=>avg(x[f],x.gp)+['分','板','助','断','帽','失误','分钟'][i]).join(' / ')}</p><p>单场最高　${x.hi[0]} 分　${x.hi[1]} 板　${x.hi[2]} 助</p><p>${awards.map((a,i)=>x.honors[i]?a+' × '+x.honors[i]:'').filter(Boolean).join(' · ')||'暂无队内荣誉'}</p><small>参赛季号　${x.ids.join("、")}<br>近期参赛　${matches.map(h=>'第 '+h.id+' 季').join(' · ')||'暂无近期记录'}</small>`:'<p>尚无 v0.29 完赛出场记录。</p>'}
  <h4>已收藏版本 · 历史场均</h4>${alts.map(a=>{const m=Exhibition.metrics(a);return '<p>'+Draft.season(a.row.year)+' · 2K '+(a.row.rating??'—')+' · '+(a.row.box?[m.pts,m.orb,m.ast].map(v=>v.toFixed(1)).join(' / ')+' 分板助':'基础数据暂无')+' · 强化 +'+a.stars+'</p>'}).join('')}</div>`)
 }
 function honors(h){
  return '<h4>队内荣誉 · 永久卡</h4><div class="award29">'+h.medals.map((k,i)=>'<button '+(k?'onclick="Club29.bio('+k+')"':'disabled')+'><small>'+awards[i]+'</small>'+ (k?tag(k):'空缺')+'</button>').join('')+'</div><small>按累计数据。MVP 用得分＋篮板＋1.5倍助攻＋2倍抢断盖帽－失误。第六人仅限替补出场过半，防守奖看2倍抢断盖帽与0.3倍篮板。系统补位不参评。</small>'
 }
 function history(t){
  const h=t.history29||[],rows=t.career29||{}
  const best=['得分','篮板','助攻'].map((a,i)=>{
   const k=Object.keys(rows).sort((a,b)=>rows[b].hi[i]-rows[a].hi[i])[0]
   return k?'<button onclick="Club29.bio('+(+k)+')"><small>单场'+a+' · '+rows[k].hi[i]+'</small>'+tag(+k)+'</button>':''
  })
  return `<section class="club29"><h3>荣耀陈列室 · 最佳 ${t.best} 胜</h3><small>按历史最佳永久解锁徽章、称号、主题色及卡框。选择外观不会改变能力或发放额外货币。</small>
  <div class="glory29">${goals.map((n,i)=>'<button style="--swatch:'+colors[i+1]+'" '+(t.best<n?'disabled':'')+' onclick="Club29.look('+(i+1)+')"><b>'+n+'</b>'+titles[i]+'<small>'+(t.best<n?'还差 '+(n-t.best)+' 胜':t.look29===i+1?'已佩戴':'佩戴')+'</small></button>').join('')}</div>
  <button onclick="Club29.look(0)">恢复默认外观</button>
  <h3>个人纪录墙</h3><small>从 v0.29 开始，仅统计完整王朝赛季。旧版最佳战绩保留，缺少逐场证据的生涯不补算。</small>
  ${h.length?`<div class="award29">${best.join('')}</div><details><summary>生涯场均总览</summary>${table(rows)}</details>
  <h3>近 ${h.length} 季胜场 · 从左到右</h3><div class="chart29">${h.slice().reverse().map(v=>'<button onclick="Club29.jump('+v.id+')" style="height:'+Math.max(22,v.wins/82*100)+'%" title="第 '+v.id+' 季">'+v.wins+'</button>').join('')}</div>
  ${h.map((v,i)=>'<details id="season29-'+v.id+'" '+(!i?'open':'')+'><summary>第 '+v.id+' 季　'+v.wins+' 胜 '+(82-v.wins)+' 负　·　场均 '+avg(v.points,82)+' 得 / '+avg(v.against,82)+' 失</summary>'+honors(v)+table(v.rows)+v.phases.map((p,j)=>'<p>第 '+(j?v.phases[j-1].end+1:1)+'–'+p.end+' 场 · '+p.w+' 胜 · '+Season.atk[p.a]+' / '+Season.def[p.d]+' · 主攻 '+(Draft.cn[p.f-1]||'自动')+' / 盯防 '+(Draft.cn[p.m-1]||'自动')+'</p><small>首发（计划分钟）　'+p.refs.slice(0,5).map((k,z)=>tag(k)+' ('+p.mins[z]+')').join('　')+'<br>替补　'+p.refs.slice(5).map(tag).join('　')+'</small>').join('')+'</details>').join('')}`:'<p>完成首个新赛季后，这里将显示走势图和赛季详情。</p>'}</section>`
 }
 function jump(i){const el=document.getElementById('season29-'+i);el.open=true;el.scrollIntoView({block:'start'})}
 function look(i){if(i&&goals[i-1]>s.dynasty.best)return;commit29({...s.dynasty,look29:i},'王朝外观已保存')}
 function badge(t){return t.look29?'<b class="badge29">◆ '+goals[t.look29-1]+' 胜 · '+titles[t.look29-1]+'</b>':''}
 return {validate,record,court,preset,swap,drag,bio,history,jump,look,badge,colors,honors}
})()

