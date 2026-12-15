'use strict';
// v0.23 球探系统：把已核实档案拆成匿名维度，每次只给一组观察。
// 不在选秀前报告里展示姓名、选秀年份、球队、大学、外号或职业成就。
const Scout23=(()=>{
 const DIMS=[
  {key:'body',label:'身体条件'},
  {key:'athleticism',label:'运动能力'},
  {key:'shooting',label:'投篮机制'},
  {key:'handle',label:'持球技术'},
  {key:'offball',label:'无球能力'},
  {key:'passing',label:'传球'},
  {key:'defense',label:'防守意识'},
  {key:'iq',label:'比赛阅读'},
  {key:'character',label:'性格'},
  {key:'injury',label:'伤病隐患'},
  {key:'upside',label:'发展上限'},
  {key:'production',label:'比赛产量'},
  {key:'stability',label:'技术稳定性'}
 ];
 const label=key=>DIMS.find(d=>d.key===key)?.label||'综合';
 const patterns={
  body:[['身高',2],['臂展',2],['体格',2],['体重',2],['强壮',2],['力量',2],['对抗',1],['瘦',2],['尺寸',1],['长臂',2],['肩膀',1],['下盘',1],['7尺',2],['6尺',1],['5尺',1],['吨位',1],['臂长',2],['体型',1],['身材',1]],
  athleticism:[['运动能力',2],['跑跳',2],['爆发力',2],['爆发',1],['速度',2],['横移',1],['协调性',2],['弹跳',2],['快攻',1],['跑动',1],['体能',1],['耐力',1],['脚步快',1],['连续起跳',2],['空中',1],['敏捷',1],['转换',1]],
  shooting:[['投篮',2],['三分',2],['中投',2],['中距离',2],['射程',2],['罚球',1],['出手',1],['手感',2],['投射',2],['接球投',2],['定点',1],['外线投',1],['远投',2],['跳投',2],['命中率',2],['投篮机制',2]],
  handle:[['控球',2],['持球',2],['运球',2],['突破',2],['面筐',2],['创造投篮',2],['单打',1],['变向',1],['推进',1],['持球创造',2],['自主',1],['背身',1],['勾手',1]],
  offball:[['无球',2],['跑动',1],['空切',2],['接应',1],['定点',1],['掩护',2],['绕掩护',2],['接球投',1],['跑出',1],['无球跑动',2],['转换',1]],
  passing:[['传球',2],['助攻',2],['组织',2],['策应',2],['出球',2],['视野',2],['控卫',1],['串联',2],['发起',1],['创造机会',1],['高助攻',2]],
  defense:[['防守',2],['护筐',2],['封盖',2],['抢断',2],['换防',1],['协防',2],['站位',1],['盯防',2],['顶防',1],['篮下干扰',1],['防守覆盖',2],['篮板',1],['卡位',1]],
  iq:[['阅读',2],['球商',2],['决策',2],['节奏',1],['经验',1],['成熟',1],['比赛阅读',2],['位置感',2],['判断',1],['控制节奏',2],['犯规控制',1],['球感',1]],
  character:[['性格',2],['情绪',2],['竞争心',2],['领袖',2],['成熟度',2],['态度',2],['团队',1],['自律',2],['专注',2],['投入',1],['垃圾话',1],['气质',1],['韧性',1],['好胜',2],['沟通',1],['稳定',1]],
  injury:[['伤病',2],['伤',1],['脚伤',2],['脚踝',2],['腿部',1],['耐久',2],['健康',2],['膝盖',2],['手腕',2],['体能',1],['82场',2],['身体能否',1],['伤病隐患',2],['伤病史',2]],
  upside:[['潜力',2],['可塑',2],['年龄',2],['上升空间',2],['毛坯',2],['开发',1],['学习曲线',2],['进步',1],['成长',1],['18岁',2],['19岁',2],['年轻',1],['高中生',2],['年龄小',2],['技术定型',1]],
  production:[['产量',2],['数据',2],['场均',2],['篮板王',2],['两双',2],['统计',1],['得分王',2],['大学四年',1],['高助攻',1]],
  stability:[['稳定',2],['失误',2],['效率',1],['投篮选择',2],['罚球',1],['决策',1],['专注',1],['起伏',2],['一致性',2],['投篮不',1],['罚球不稳',1]]
 };
 const PACKAGES=[
  ['body','athleticism','shooting','defense','character'],
  ['handle','passing','offball','iq','upside'],
  ['shooting','offball','passing','defense','injury'],
  ['body','defense','iq','character','production'],
  ['athleticism','handle','shooting','passing','upside']
 ];
 const college=/海军学院|大学|NCAA|NAIA|肯塔基|UCLA|Butler|常春藤|西班牙|希腊|欧洲|CBA|中国联赛|亚锦赛|国际赛/g;
 const hype=/状元|榜眼|探花|第[一二三四五六七八九十0-9]+顺位|乐透/g;
 function hash(s){let x=s>>>0;x^=x>>>16;x=Math.imul(x,0x7feb352d);x^=x>>>15;x=Math.imul(x,0x846ca68b);x^=x>>>16;return x>>>0}
 function rng(seed){let x=seed>>>0;return()=>{x=(1664525*x+1013904223)>>>0;return x/4294967296}}
 function mask(text,p){
  let s=String(text||'').replace(/\s+/g,' ').trim();
  const names=[p.name,p.en,p.name.split('·').at(-1),p.en.split(' ').at(-1),...(p.alias||'').split(/\s+/)]
  for(const n of names.filter(Boolean).sort((a,b)=>b.length-a.length)){
   if(n.length>1)s=s.replaceAll(n,'该新秀')
  }
  s=s.replace(hype,'高期待新秀').replace(college,'进入职业前')
  s=s.replace(/（[^）]{0,30}年[^）]{0,10}）/g,'').replace(/（[^）]{0,20}赛季[^）]{0,10}）/g,'')
  return s.replace(/^，|，$/g,'').trim()
 }
 function factList(p){
  const r=p.report
  if(!r)return []
  if(Array.isArray(r)){
   const out=[]
   const push=(text,pol,kind)=>{
    const parts=String(text||'').split('。').map(x=>x.trim()).filter(x=>x.length>=6)
    ;(parts.length?parts:[String(text||'')]).forEach(part=>{const clean=mask(part,p);if(clean&&clean.length>=6)out.push({text:clean,pol,kind})})
   }
   push(r[1],'+','简版看点');push(r[2],'?','选秀疑问')
   return out
  }
  const out=[]
  const add=(list,pol,kind)=>(list||[]).forEach(text=>{
   if(!text)return
   const parts=String(text).split('。').map(x=>x.trim()).filter(x=>x.length>=6)
   ;(parts.length?parts:[String(text)]).forEach(part=>{const clean=mask(part,p);if(clean&&clean.length>=6)out.push({text:clean,pol,kind})})
  })
  add(r.pros,'+','优势');add(r.cons,'-','短板');add(r.traits,'·','技术特点');add(r.questions,'?','当时疑问')
  return out
 }
 function scores(text){
  const x={};for(const [k,arr] of Object.entries(patterns)){let n=0;for(const [w,v] of arr)if(text.includes(w))n+=v;if(n)x[k]=n}
  return x
 }
 function dimsFor(text){return Object.entries(scores(text)).sort((a,b)=>b[1]-a[1]).map(x=>x[0])}
 function questionDim(text){  if(/进攻|得分|成为.*(选择|核心)|上限|发展|疑问|跨度|适应/.test(text))return 'upside'
  if(/健康|伤病|耐久|体能|82场|膝盖|手腕|脚踝|身体能否/.test(text))return 'injury'
  if(/能否|会不会|够不够|是否/.test(text))return 'upside'
  if(/防守|护筐|横移|封盖|抢断/.test(text))return 'defense'
  if(/投篮|射程|跳投|罚球|三分|出手/.test(text))return 'shooting'
  if(/组织|传球|出球|控卫|助攻/.test(text))return 'passing'
  return 'upside'
 }
 function primaryFor(text){
  if(/防到|换防|护筐|封盖|抢断|补防|干扰出手/.test(text))return 'defense'
  if(/失误|勉强出手|稳定性|起伏/.test(text))return 'stability'
  const rules=[
   ['body',/身高|6尺|7尺|体格|强壮|体重|增重|臂展|肩膀|下盘|力量/],
   ['handle',/控球|运球|持球|突破|面筐|单打|背打|背身/],
   ['shooting',/投篮|三分|射程|中距离|跳投|罚球|出手/],
   ['defense',/防守|护筐|封盖|抢断|协防|换防|补防|干扰出手/],
   ['passing',/传球|助攻|组织|策应|出球|控卫/],
   ['offball',/无球|跑动|空切|掩护/],
   ['production',/产量|场均|数据|两双|篮板王|得分王|篮板嗅觉|篮板|二次进攻/],
   ['athleticism',/运动|速度|爆发|弹跳|跑跳|协调|快攻/],
   ['upside',/潜力|年龄|可塑|上升空间|技术定型|高中生|学习曲线|成熟度/],
   ['iq',/阅读|球商|决策|节奏|判断|位置感/],
   ['character',/性格|情绪|竞争心|领袖|态度|自律|侵略性/],
   ['injury',/伤病|健康|耐久|脚踝|膝盖|体能/],
   ['stability',/稳定|失误|起伏/]
  ]
  for(const [key,re] of rules)if(re.test(text))return key
  return null
 }
 const archive26={
 '杰森·塔图姆':['2016–17 杜克大学','goduke.com/sports/mens-basketball/roster/jayson-tatum/4423','场均得分介于15至18分','场均篮板超过7个，盖帽超过1次'],
 '安东尼·爱德华兹':['2019–20 佐治亚大学','georgiadogs.com/sports/mens-basketball/stats/2019-20','场均得分介于18至20分','三分命中率低于30%，罚球命中率超过75%'],
 '维克托·文班亚马':['2022–23 法国联赛常规赛','www.nba.com/spurs/news/spurs-sign-2023-no-1-overall-pick-victor-wembanyama','场均得分超过20分，篮板达到两位数','场均盖帽至少2次'],
 '凯德·坎宁安':['2020–21 俄克拉荷马州立大学','okstate.com/sports/mens-basketball/stats/2020-21','场均得分超过20分，篮板超过6个','三分命中率达到四成，罚球命中率超过80%'],
 '贾·莫兰特':['2018–19 默里州立大学','goracers.com/news/2019/4/12/mens-basketball-ja-morant-named-2019-bob-cousy-award-winner','场均得分介于20至25分','场均助攻至少8次'],
 '特雷·杨':['2017–18 俄克拉荷马大学','soonersports.com/news/2018/6/21/211718956','场均得分超过25分','场均助攻至少8次'],
 '小贾伦·杰克逊':['2017–18 密歇根州立大学','msuspartans.com/news/2018/4/2/Jaren_Jackson_Jr_Declares_for_NBA_Draft_Will_Sign_with_Agent','场均得分介于10至12分','场均盖帽超过2次'],
 '阿尔佩伦·申京':['2020–21 土耳其联赛','www.nba.com/news/rockets-acquire-16th-pick-alperen-sengun-in-trade-with-thunder','场均得分介于18至20分','场均篮板超过9个，助攻超过2次'],
 '奥斯汀·里夫斯':['2020–21 俄克拉荷马大学','soonersports.com/sports/mens-basketball/roster/austin-reaves/14149','场均得分介于18至20分','场均篮板超过5个，助攻超过4次'],
 '克里斯塔普斯·波尔津吉斯':['2014–15 欧洲杯（EuroCup）','acb.com/es/liga/noticias/kristaps-porzingis-rising-star-de-la-eurocup-98102','场均得分介于10至12分','场均上场不足21分钟'],
 '贾勒特·阿伦':['2016–17 得克萨斯大学','texaslonghorns.com/sports/mens-basketball/stats/2016-17','场均篮板超过8个','投篮命中率超过55%，罚球命中率低于60%'],
 '卡梅隆·安东尼':['雪城大学 · 截至2003年3月26日','cuse.com/news/2003/3/26/bballtimes','阶段场均得分超过20分','阶段场均篮板超过9个']
 }
 const copies=new WeakMap()
 function extend(p){
 if(!copies.has(p))copies.set(p,{...p,edition26:true})
 return copies.get(p)
 }
 function extra(p){return archive26[p.name]}
 function facts(p){
  const list=factList(p).slice()
  if(p.edition26&&extra(p))for(const text of extra(p).slice(2))list.push({text,pol:"",kind:"选秀前统计"})
  return list.map(f=>{const ds=dimsFor(f.text),sc=scores(f.text);const primary=f.kind==='当时疑问'?questionDim(f.text):(primaryFor(f.text)||ds[0]||'iq');return {...f,dims:ds.length?ds:['iq'],primary,score:sc[primary]||0}})
 }
 function choose(list,rng){
  if(!list.length)return null
  return list[Math.floor(rng()*list.length)]
 }
 const combinations=new WeakMap()
 function reports(p){
  if(combinations.has(p))return combinations.get(p)
  const fs=[...new Map(facts(p).map(f=>[f.text,f])).values()]
  const sets=[],signatures=new Set()
  const risk=f=>f.pol==='-'||f.pol==='?'
  const order=Draft.mix(fs.slice(),rng(hash(p.i+951)))
  for(const size of [4,3,2]){
   if(size>fs.length||(size===fs.length&&fs.length>3))continue
   for(let i=0;i<order.length;i++){
    const pool=order.slice(i).concat(order.slice(0,i)),rows=[pool.shift()]
    while(rows.length<size){
     const score=f=>3*Number(!rows.some(x=>risk(x)===risk(f)))+Number(!rows.some(x=>x.primary===f.primary))
     let j=0;for(let k=1;k<pool.length;k++)if(score(pool[k])>score(pool[j]))j=k
     rows.push(pool.splice(j,1)[0])
    }
    const sig=rows.map(f=>f.text).sort().join('|')
    if(!signatures.has(sig)){sets.push(rows);signatures.add(sig)}
   }
  }
  if(fs.length===3)for(let i=0;i<3;i++){const pair=fs.filter((_,j)=>j!==i),sig=pair.map(f=>f.text).sort().join("|");if(!signatures.has(sig))sets.push(pair)}
  if(!sets.length)sets.push(fs)
  const result={sets:sets.slice(0,5),facts:fs.length,dims:new Set(fs.flatMap(f=>f.dims)).size}
  combinations.set(p,result);return result
 }
 function build(p,row,seed,salt=0,variantOverride=null){
  const {sets,facts,dims}=reports(p)
  const variant=(variantOverride??hash(seed^salt^(p.i||0)^(row?.year||0)))%sets.length
  const rows=sets[variant].map(f=>({key:f.primary,label:label(f.primary),text:f.text,pol:f.pol,kind:f.kind}))
  return {edition26:p.edition26,variant,rows,rich:Dossier.rich(p.report),facts,dims,packages:sets.length,quality:Dossier.quality(p.report),source:Dossier.sources(p.report).length}
 }
 const evidence=[/身高|臂展|体重|体测|肩宽|站立摸高|手掌|骨架/,/投篮|跳投|三分|罚球|射程|中投|投射|远投|接球就能投|出手点/,/防守|护筐|封盖|抢断|协防|换防|补防|干扰出手|盖帽|断球|盯防/,/阅读|决策|视野|传球|组织|球商|判断|分球|找队友|队友的空位/,/伤病|伤史|手术|伤势|受伤|伤停|膝伤|骨折|旧伤|体检/,/稳定|起伏|波动|一致性|失误|忽高忽低/,/场均.{0,10}\d|\d+(?:\.\d+)?\s*(?:分|篮板|助攻|次盖帽|次抢断|%)/]
 function freshIntel(c,g,previous=c.intel||[]){
  const seen=new Set((c.scout?.rows||[]).map(f=>f.text))
  let items=[]
  for(const k of [...previous,g]){
   items=[]
   for(const f of facts(c.scout?.edition26?extend(c.p):c.p)){
    if(seen.has(f.text)||!(c.scout?.edition26&&f.kind==="选秀前统计"&&k===6)&&!evidence[k]?.test(f.text))continue
    items.push(f);seen.add(f.text);if(items.length===3)break
   }
  }
  return items
 }
  function intel(p,key){
  const fs=facts(p),keyMap={0:'body',1:'shooting',2:'defense',3:'iq',4:'injury',5:'stability',6:'production',body:'body',shooting:'shooting',defense:'defense',iq:'iq',medical:'injury',stability:'stability',stats:'production'}
  const real=keyMap[key]||key,items=fs.filter(f=>f.dims.includes(real)).slice(0,3)
  return {key:real,label:label(real),items,note:items.length?'':'公开资料未覆盖这一方向，不补造数据。'}
 }
 function variants(p,row,seed=7){
  const out=[]
  for(let i=0;i<5;i++)out.push(build(p,row,seed,0,i))
  return out
 }
 function distinct(p,row){
  const vs=variants(p,row)
  const sigs=new Set(vs.map(v=>v.rows.map(x=>x.text).sort().join('|')))
  return {variants:vs.length,distinct:sigs.size,dims:vs.map(v=>v.rows.length),rich:Dossier.rich(p.report)}
 }
 function seasonClues(c){
  const m=Exhibition.metrics(c),r=c.row
  const pct=(x,n)=>n?(100*x/n).toFixed(0)+'%':'无样本'
  const creation=m.ast>=5?'持球发起与分球比重高':m.ast>=2.5?'兼顾持球与无球':'无球终结比重高'
  const finish=m.share>=.45?'外线终结为主':m.draw>=.4?'近筐造杀伤与外线结合':m.share<=.16?'近筐终结为主':'内外均衡'
  const org=m.ast>=5?'组织任务重':m.ast>=2.5?'次要组织点':'组织任务轻'
  const load=r.games>=70?'赛季负荷高':r.games>=40?'赛季负荷中等':'赛季样本偏短'
  return {role:Draft.role(c),share:pct(m.share*100?m.share:0,1), three:pct(c.row.box?c.row.box[9]:0,c.row.box?c.row.box[7]:0), creation, finish, org, load, games:r.games, shots:m.shots.toFixed(1)}
 }
 function audit(d){
  const picks=d.picks||[],hist=d.history||[]
  const items=picks.map((c,i)=>{
   const h=hist[i]||{offers:[]}
   const vals=h.offers.map(o=>o.value).filter(Number.isFinite)
   const rank=vals.length?1-(vals.sort((a,b)=>b-a).indexOf(c.value)/(vals.length-1||1)):0.5
   const price=Math.max(1,c.price||0),base=Math.max(0,c.base||0),value=Math.max(0,c.value||0)
   const priceScore=value?Math.max(0,Math.min(1,value/price)):0.5
   const score=.7*rank+.3*priceScore
   return {c,round:i+1,rank,score,surplus:value-price,value,base,price}
  })
  const accuracy=items.length?Math.round(items.reduce((n,x)=>n+x.score,0)/items.length*100):0
  const spend=items.reduce((n,x)=>n+x.price,0),worth=items.reduce((n,x)=>n+x.value,0)
  const efficiency=spend?Math.round(worth/spend*100):0
  const best=items.slice().sort((a,b)=>(b.value-b.price)-(a.value-a.price))[0]
  const worst=items.slice().sort((a,b)=>(a.value-a.price)-(b.value-b.price))[0]
  const first=d.picks.slice(0,5),ms=first.map(Exhibition.metrics)
  const needs=[]
  const space=first.filter((x,i)=>ms[i].share>.24&&ms[i].three>.33&&ms[i].shots*ms[i].share>2).length
  if(space<2)needs.push('外线投射不足，阵地战空间容易拥堵')
  if(ms.reduce((n,m)=>n+m.ast,0)<15)needs.push('缺少稳定持球组织点')
  if(ms.reduce((n,m)=>n+m.blk,0)<2.5)needs.push('护筐和协防封盖偏弱')
  if(ms.reduce((n,m)=>n+m.orb,0)<8)needs.push('前场篮板与二次进攻偏少')
  if(!needs.length)needs.push('阵容结构均衡，没有明显短板')
  return {items,accuracy,efficiency,spend,worth,best,worst,needs,
   totalSurplus:items.reduce((n,x)=>n+x.surplus,0),
   method:'准确率由同轮五选一中的真实价值排名与估值/报价关系计算，不含比赛随机结果'}
 }
 return {extend,extra,build,freshIntel,distinct,intel,seasonClues,audit,facts,variants,label,DIMS,PACKAGES}
})();
