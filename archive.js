'use strict';
const Archive=(()=>{
const source='https://github.com/jsierrahoopshype/nba-player-data/blob/main/',nh=y=>'https://nightlyhoops.com/nba/ratings/nba-2k'+String(y).slice(-2)
const season=y=>(y-1)+'–'+String(y).slice(-2), pos={PG:'控卫',SG:'分卫',SF:'小前锋',PF:'大前锋',C:'中锋'}
const link=(url,title)=>`<a href="${url}" target="_blank" rel="noopener">${title} ↗</a>`
for(const p of library){
 League.players.set(p.id,p)
 for(const r of p.rows)League.register({...r,playerId:p.id,source:p.en==='Yang Hansen'?'https://news.17173.com/content/07302025/202108771.shtml':source+(r.rating?'NBA2K.csv':'RS-Stats.csv')})
}
let pair=[[0,2016],[1,2016]],target=0
const sample=(a,y,b,z)=>{pair=[[a,y],[b,z]];target=0;refresh()}
function view(){return `<div class="archive"><div class="actions"><strong>${library.length} 名球员　·　${League.seasons.size} 份赛季档案</strong><button onclick="Archive.sample(0,2016,1,2016)">水花兄弟</button><button onclick="Archive.sample(2,2016,3,2026)">新秀中锋</button><button onclick="Archive.sample(0,2016,0,2026)">十年库里</button><button onclick="Archive.sample(65,2006,65,2007)">科比换号</button><button onclick="Archive.sample(5,2021,5,2022)">詹姆斯换号</button><button class="link" onclick="Archive.info()">数据说明</button><button class="link" onclick="Archive.stats()">数据验收</button></div>
<div class="desk"><section class="panel pool"><input id="query" placeholder="搜索中文名、英文名或昵称" oninput="Archive.list()"><div class="split"><select aria-label="位置" id="pos" onchange="Archive.list()"><option value="">全部位置</option>${Object.entries(pos).map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select><small id="count"></small></div><div id="pool"></div></section><div id="duel"></div></div></div>`}
function list(){
 const q=$('#query').value.toLowerCase().trim(),f=$('#pos').value
 const alias={'201939':'萌神','202691':'佛祖','203999':'约老师','203507':'字母哥','2544':'老詹','201142':'kd','201935':'大胡子','201566':'威少','101108':'cp3','202695':'小卡 莱昂纳德','203076':'浓眉','203954':'大帝','201567':'乐福','2730':'魔兽','1503':'麦迪','406':'鲨鱼 奥胖','1628983':'sga','201565':'玫瑰'}
 let n=0
 $('#pool').innerHTML=library.map((p,i)=>{
 if(f&&p.pos!==f||!(p.name+p.en+(p.alias||'')+(alias[p.id]||'')).toLowerCase().includes(q))return ''
 n++
 return `<button class="${i===pair[target][0]?'selected':''}" onclick="Archive.choose(${i})"><small>${p.pos}</small>${p.name}<small class="right">${p.rows.length} 季</small></button>`}).join('')||'<small>未找到球员，请换个关键词。</small>'
 $('#count').textContent=n+' 人'
}
function choose(i){let p=library[i],r=p.rows.filter(x=>x.games).at(-1)||p.rows.at(-1);pair[target]=[i,r.year];target=1-target;refresh()}
function card([i,y],k){
 const p=library[i],r=League.seasons.get(p.id+'@'+y),b=r.box
 const avg=b?b.slice(0,6).map(n=>(n/r.games).toFixed(1)):r.avg||[]
 const pct=i=>b&&b[i+1]?(100*b[i]/b[i+1]).toFixed(1)+'%':'—'
 const metrics=[r.games,...Array.from({length:6},(_,i)=>avg[i]),pct(6),pct(8),pct(10),b?b[8]+' / '+b[9]:null]
 return `<section class="panel bio ${target===k?'focus':''}"><button class="slotbtn" onclick="Archive.focus(${k})">${k?'B':'A'}　${target===k?'正在选人':'点击换人'}</button>
 <div class="portrait"><strong>${r.rating??'—'}<small>${r.rating?'2K 档案':'暂无评分'}</small></strong>${Kit.visual(p,r,'bioVisual')}</div>
 <h2>${p.name}</h2><small>${p.en} · ${pos[p.pos]}${p.draft?' · '+p.draft+' 年选秀':''}${p.alias?' · '+p.alias:''}</small>${r.kit?`<div class="kitLabel">${Kit.badge(r)}</div>`:''}
 <select aria-label="赛季${k}" onchange="Archive.year(${k},+this.value)">${p.rows.slice().reverse().map(x=>`<option value="${x.year}" ${y===x.year?'selected':''}>${season(x.year)} · ${x.team||'球队待核'} · ${x.rating??'—'}</option>`).join('')}</select>
 <div class="chart">${p.rows.map(x=>`<button aria-label="${season(x.year)}" title="${season(x.year)} · ${x.rating??'暂无评分'}" onclick="Archive.year(${k},${x.year})" style="height:${x.rating?(x.rating-49)*2:7}%;background:${x.year===y?'var(--lime)':'#505860'}"></button>`).join('')}</div><div class="split"><small>${season(p.rows[0].year)}</small><small>历代评分</small><small>${season(p.rows.at(-1).year)}</small></div>
 <h3>常规赛实绩</h3>${['出场','场均得分','篮板','助攻','抢断','盖帽','失误','投篮命中','三分命中','罚球命中','三分中 / 投'].map((t,j)=>`<div class="split stat"><small>${t}</small><b>${metrics[j]??'—'}</b></div>`).join('')}
 ${r.other?`<p class="warning">评分有分歧，${link(nh(y),'另一档案')}记录为 ${r.other}。</p>`:''}
 ${!r.games?'<p>未匹配到出场数据，仅展示评分。</p>':''}
 <div class="sources">${r.rating?link(r.source,'评分出处'):''} ${r.games?link(r.via==='nh'?nh(y):p.en==='Yang Hansen'?'https://www.basketball-reference.com/players/y/yangha01.html':source+'RS-Stats.csv','赛季数据'):''} ${Kit.link(p,r)} ${link(p.url||('https://www.nba.com/player/'+p.id),'球员页')}</div></section>`
}
function refresh(){if(!$('#duel'))return;$('#duel').innerHTML=pair.map(card).join('');list()}
function info(){popup('球员档案口径','<p>先点 A 或 B，再从名单选人。切换赛季或点击评分柱即可比较不同年份。</p><p>总评来自 HoopsHype 的历代 2K 名单归档，杨瀚森另用新秀评分报道。并非赛季末更新或特殊卡。部分记录与 NightlyHoops 首发档案有分歧，已单独标出。</p><p>常规赛按赛季结束年份关联。多队数据合并后计算场均和命中率。多队赛季的球衣展示其中一队。部分球队按历史名称还原。空缺以横线显示，未做估算。</p><p>位置为检索分类。2015–16 赛季起尝试联网加载 NBA 年度头像，缺图时显示原创球衣示意。球队和号码来自赛季名单与补充资料，配色为游戏设计，不能代表每场实物球衣。2025–26 常规赛按逐场记录合计，剔除杯赛决赛。资料库不影响资金和球员所有权。</p>')}
function stats(){
 const old=typeof baseLibraryV21!=='undefined'?baseLibraryV21:library
 const added=typeof v022Players!=='undefined'?Draft.people.slice(old.length):[]
 const seasons=list=>list.reduce((n,p)=>n+(p.rows?.length||0),0)
 const rated=list=>list.reduce((n,p)=>n+(p.rows||[]).filter(r=>r.rating).length,0)
 const kitted=list=>list.reduce((n,p)=>n+(p.rows||[]).filter(r=>r.kit).length,0)
 const pos=list=>Object.entries(Draft.positions).map(([k,v])=>`<div class="split stat"><small>${Draft.cn[v]}</small><b>${list.filter(p=>p.pos===k).length}</b></div>`).join('')
 const oldReports=typeof Draft.pool21!=='undefined'?Draft.pool21.length:0
 const totalReports=Draft.pool.length
 const rich=added.filter(p=>Dossier.rich(p.report))
 const partial=rich.filter(p=>Dossier.quality(p.report)==='部分缺失').length
 const full=rich.length-partial
 const richPool=Draft.pool.filter(p=>Dossier.rich(p.report))
 const dynRich=richPool.filter(p=>Scout23.distinct(p,p.seasons[0]).distinct>=4).length
 const simplePool=Draft.pool.length-richPool.length
 const noReport=Draft.people.length-Draft.pool.length
 const inPack=new Set([...Packs.pool.values()].map(c=>c.p.id))
 const quiz=typeof NumbersGame!=='undefined'?NumbersGame.coverage():null
 popup('v0.22 / v0.23 数据验收',`<div class="split"><b>扩容前</b><b>→</b><b>扩容后</b></div>
  <div class="split stat"><small>球员总数</small><b>${old.length}</b><b>${library.length}</b></div>
  <div class="split stat"><small>有效球探报告</small><b>${oldReports}</b><b>${totalReports}</b></div>
  <div class="split stat"><small>有效赛季档案</small><b>${seasons(old)}</b><b>${League.seasons.size}</b></div>
  <div class="split stat"><small>匿名报告池</small><b>—</b><b>${Draft.pool.length}</b></div>
  <div class="split stat"><small>富档案 · 可生成 4 种以上组合</small><b>—</b><b>${dynRich}</b></div>
  <div class="split stat"><small>简版档案 · 资料有限</small><b>—</b><b>${simplePool}</b></div>
  <div class="split stat"><small>无报告 · 不进入报告池</small><b>—</b><b>${noReport}</b></div>
  <div class="split stat"><small>调查方向</small><b>—</b><b>${Draft.intelLabels.length}</b></div>
  <div class="split stat"><small>新增球员</small><b>—</b><b>${added.length}</b></div>
  <div class="split stat"><small>新增完整报告</small><b>—</b><b>${full}</b></div>
  <div class="split stat"><small>新增部分缺失报告</small><b>—</b><b>${partial}</b></div>
  <div class="split stat"><small>新增有 2K 评分的赛季</small><b>—</b><b>${rated(added)}</b></div>
  <div class="split stat"><small>新增有球衣号码的赛季</small><b>—</b><b>${kitted(added)}</b></div>
  <div class="split stat"><small>新增进入卡包（含经典档案）</small><b>—</b><b>${added.filter(p=>inPack.has(p.id)).length}</b></div>
  ${quiz?`<div class="split stat"><small>新增进入球衣猜人</small><b>—</b><b>${added.filter(p=>quiz.ids.includes(p.id)).length}</b></div>`:''}
  <h3>各位置人数（扩容后 / 新增）</h3>${Draft.positions.map((k,i)=>`<div class="split stat"><small>${Draft.cn[i]}</small><b>${library.filter(p=>p.pos===k).length}</b><b>+${added.filter(p=>p.pos===k).length}</b></div>`).join('')}
  <p>报告只取入盟前公开资料，未按生涯成就倒推。部分 1980 年代球员缺少可检索的选秀前完整球探页，已在档案内标注「部分缺失」。2K 评分缺失的赛季显示暂无评分，不做推算。四位缺少可用基础名单评分或样本不足的球星单列「经典档案包」，不借用 MyTEAM 特殊卡评分。</p>`)
}
return {view,refresh,list,choose,sample,info,stats,focus(k){target=k;refresh()},year(k,y){pair[k][1]=y;refresh()}}
})();
