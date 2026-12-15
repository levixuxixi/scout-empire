'use strict';
const Draft=(()=>{
const positions=['PG','SG','SF','PF','C'],cn=['控卫','分卫','小前锋','大前锋','中锋']
const cost=100000,investigate=150000,reroll=150000
// v0.23 七类调查费用；只在新版存档启用，旧版 15 万单次调查保持不变。
const intelCosts=[60000,70000,80000,75000,90000,60000,50000]
const intelLabels=['身体测量','投篮专项','防守录像','比赛阅读','医疗记录','技术稳定性','选秀前比赛数据']
// v0.22 在数组末尾追加球员，原有索引保持不变；旧存档继续使用 v0.21 的 108 人池重放。
const base=typeof baseLibraryV21!=='undefined'?baseLibraryV21:library
const mapPlayer=(p,i)=>({...p,i,report:prospects[p.en]||expanded[p.en]||(typeof v022Dossiers!=='undefined'?v022Dossiers[p.en]:null),seasons:p.rows.filter(r=>r.box&&r.games>0||r.via==='yang')})
const people21=base.map(mapPlayer)
const people=library.map(mapPlayer)
// Old seeds must draw from their original season list to preserve prices, rivals and scores.
const previous=people21.map(p=>({...p,seasons:p.en==='Yang Hansen'?
 [{year:2026,team:'POR',rating:70,via:'yang',games:43,avg:[2.9,2.3,.8],kit:['POR','16']}]:
 p.seasons.filter(r=>r.year<2026)}))
const pool=people.filter(p=>p.report),pool21=people21.filter(p=>p.report),oldPool=previous.filter(p=>p.report)
function random(seed){
 let x=seed>>>0
 return ()=>{x=(1664525*x+1013904223)>>>0;return x/4294967296}
}
function mix(a,rng){
 a=a.slice()
 for(let i=a.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
function fresh(grant=0){return {v:9,revision:280,grant,seed:crypto.getRandomValues(new Uint32Array(1))[0],events:[],fo:{v:1,seq:0,deals:[],tpe:0,rejects:[]}}}
const season=y=>y-1+'–'+String(y).slice(-2)
function grade(c){
 let m=Exhibition.metrics(c)
 return m.pts+1.3*m.ast+.85*m.orb+1.5*(m.stl+m.blk)-m.tov
}
function card(p,rng){
 let rows=p.seasons.filter(r=>r.games>=25)
 if(!rows.length)rows=p.seasons
 return {p,row:rows[Math.floor(rng()*rows.length)]}
}
// A card's true value is based on the drawn season, not career reputation.
// `value` stays internal; `base` is a noisy market estimate and `price` the quote.
function trueValue(c){
 const m=Exhibition.metrics(c),rating=Number(c.row?.rating)||0
 const impact=m.pts+1.15*m.ast+.9*m.orb+1.3*(m.stl+m.blk)-.65*m.tov
 const star=rating?Math.pow(Math.max(0,rating-72),1.22):0
 const volume=Math.max(0,m.shots-8)*.8
 const eff=m.shots>=5?Math.max(-5,Math.min(8,(m.pts/m.shots-1.05)*30)):0
 const raw=8+Math.max(0,impact-9)*2.4+star*.95+volume+eff
 return Math.max(10000,Math.min(1650000,Math.round(raw)*10000))
}
function demand(c,rng,version=8){
 if(version>=9){
  const value=trueValue(c)
  const estimate=5*Math.round(value*(.84+.24*rng())/50000)*10000
  const quote=5*Math.round(estimate*(.78+.44*rng())/50000)*10000
  c.value=value;c.base=Math.max(cost,estimate);c.price=Math.max(cost,Math.min(1700000,quote))
  return
 }
 const m=Exhibition.metrics(c),rating=c.row.rating||0
 const floor=rating>=95?105:rating>=90?80:rating>=85?55:rating>=80?35:15
 const efficiency=m.shots>=5?Math.max(-7,Math.min(7,(m.pts/m.shots-1.08)*42)):0
 const base=15+(grade(c)-10)*3.45+efficiency+(rating?rating-80:0)
 c.base=Math.max(floor,5*Math.round(base/5))*10000
 // Bidding wars make stacking five marquee starters expensive.
 const premium=Math.max(0,c.base-950000)*.85
 c.price=Math.max(floor,5*Math.round((c.base+premium)*(.76+.48*rng())/50000))*10000
}
const economy=new Map([...pool,...pool21,...oldPool].map(p=>[p,p.seasons.filter(row=>row.games>=25&&(!row.rating||row.rating<=75)&&grade({row})<22)]))
function market(rng,available,version=8){
 const list=[]
 for(const pos of positions){
  const group=available.filter(p=>p.pos===pos)
  const reserves=mix(group.filter(p=>economy.get(p).length),rng).slice(0,version>=9?2:3)
  for(const p of group){
   const cheap=reserves.includes(p),rows=economy.get(p)
   let row=null
   if(cheap){
    if(version>=9){
     const ranked=rows.map(row=>({row,value:trueValue({p,row})})).sort((a,b)=>a.value-b.value)
     // 底薪名额多数只买到低产出赛季；保留少量高波动，让低预算仍有真捡漏而不是稳赚。
     row=(rng()<.22?ranked[Math.floor(rng()*ranked.length)]:ranked[0]).row
    }else row=rows[Math.floor(rng()*rows.length)]
   }
   const c=cheap?{p,row,price:cost,base:cost,value:version>=9?0:trueValue({p,row:rows[0]})}:card(p,rng)
   if(cheap&&version>=9){c.value=trueValue(c)}else if(!cheap)demand(c,rng,version)
   list.push(c)
  }
 }
 return list
}
function replay(save,budget){
 if(!save||![1,2,3,4,5,6,7,8,9].includes(save.v)||!Number.isInteger(save.seed)||!Array.isArray(save.events)||save.events.length>250)throw Error('选秀记录无效')
 const quick=budget===0,rng=random(save.seed),legacy=save.v===1
 const balanced=save.v>=3,grant=balanced?(save.grant??0):0
 if(!Number.isSafeInteger(grant)||grant<0||grant>0&&(quick||grant+budget!==6000000))throw Error('重建补贴有误')
 const v23=save.v>=9
 const players=legacy?previous.slice(0,85):save.v<8?previous:people,seen=new Set(),revealed=new Set()
 const eligible=quick?players:legacy?players.filter(p=>prospects[p.en]):save.v<5?oldPool:save.v<8?pool21:pool
 const all=legacy||quick?eligible.map(p=>card(p,rng)):market(rng,eligible,save.v)
 // Independent stream so report rotation never changes opponents or prices.
 const notes=random(save.seed^0xaf17cd9)
 if(!quick&&!v23)for(const c of all){
  const watch=Dossier.pros(c.p.report)
  const facts=watch.join('。').split('。').filter(Boolean)
  const fact=facts[Math.floor(notes()*facts.length)]
  c.note=fact&&fact.length>=13?fact+'。':watch[0]
  c.clue=Math.floor(notes()*3)
 }
 if(!quick&&v23){
  const reportRng=random(save.seed^0x51f23a7)
  for(const c of all){
   // 同一局每个球员固定一种组合；换一批刷新也不会重置已看过的报告。
   const variant=Math.floor(reportRng()*5)
   c.scout=Scout23.build([260,270,280].includes(save.revision)?Scout23.extend(c.p):c.p,c.row,save.seed^reportRng()*0xffffffff,0,variant)
   c.clue=0
  }
 }
 const d={risk28:save.revision===280,budget,finance:!quick&&(save.v===7||(save.v===9&&[253,260,270,280].includes(save.revision))),hold:0,modern:save.v>=4,balanced,grant,credit:grant,quick,legacy,v23,players,count:eligible.length,max:quick?5:10,picks:[],paid:0,guesses:0,hits:0,used:[],swaps:[0,0,0,0,0],plan:0,results:[],phase:'pick',round:0,history:[],scoutCount:0,intelSpent:0}
 const ok=v=>{if(!v)throw Error('此操作无法执行，请检查预算和选秀进度')}
 function remember(){
  d.history[d.round]={offers:d.offers.map(c=>({p:c.p,row:c.row,price:c.price,base:c.base,value:c.value,scout:c.scout}))}
 }
 function deal(refresh=false){
  const options=all.filter(c=>!revealed.has(c)&&c.p.pos===positions[d.round%5]&&!d.picks.some(x=>x.p===c.p))
  let last=refresh?d.offers:[],order=mix(options,rng)
  if(refresh)order.sort((a,b)=>Number(last.includes(a))-Number(last.includes(b)))
  if(!refresh){d.scouted=false;d.scoutCount=0}
  if(!quick&&!legacy){
   // Show four fresh reports plus one attainable low-output season.
   const repeat=Array.isArray(save.recent)?new Set(save.recent.filter((id,i)=>random(save.seed^Math.imul(i+31,0x45d9f3b))()<.62)):null
   const priority=c=>Number(seen.has(c))+2*Number(last.includes(c))+(repeat?.has(c.p.id)?.65:0)
   order.sort((a,b)=>priority(a)-priority(b))
   const low=order.find(c=>c.price===cost)
   const regular=order.filter(c=>c.price!==cost)
   if(balanced){
    // Prefer a reasonably priced alternative to the minimum contract, without
    // changing the quote or revealing a player from a previous signed round.
    const value=regular.findIndex(c=>c.price<=700000&&!last.includes(c))
    if(value>=4)regular.unshift(...regular.splice(value,1))
   }
   d.offers=mix([low,...regular.slice(0,4)].filter(Boolean),rng)
   d.offers.forEach(c=>seen.add(c))
   d.refreshed=refresh
   d.canRefresh=!refresh&&options.length>5
   remember()
   return
  }
  d.offers=mix(order.slice(0,5),rng)
   const cheap=d.v23?d.offers.reduce((best,c,i)=>c.value<best.value?{i,value:c.value}:best,{i:0,value:Infinity}).i:Math.floor(rng()*5)
  d.offers.forEach((c,i)=>{
   if(c.price==null)c.price=quick?0:(2+Math.floor(rng()*9))*cost
   if(!quick&&i===cheap)c.price=cost
  })
  d.refreshed=refresh
  d.canRefresh=!refresh&&options.length>5
  remember()
 }
 function team(){return d.picks.map((c,i)=>d.swaps[i%5]?d.picks[i<5?i+5:i-5]:c)}
 function opponent(){
  const depth=quick?5:10,r=random((save.seed^((d.results.length+1)*71933))>>>0)
  return Array.from({length:depth},(_,i)=>{
   const opp=players.filter(p=>p.pos===positions[i%5]&&!d.picks.some(a=>a.p===p))
   const candidates=mix(opp,r).map(p=>card(p,r)).sort((a,b)=>grade(b)-grade(a))
   let rank=Math.floor(candidates.length*[.54,.27,0][d.results.length])
   return candidates[Math.min(candidates.length-1,rank+(i>=5?2:0))]
  })
 }
 function limits(){
  d.left=budget-d.paid
  if(d.picks.length===d.max)d.hold=0
  d.room=d.left-d.hold+(d.picks.length<d.max?d.credit:0)
  d.reserve=Math.max(0,d.max-d.picks.length-1)*cost
  d.spendable=d.room-d.reserve
  d.free=Math.min(d.left-d.hold,d.spendable-cost)
 }
 deal()
 for(const e of save.events){
  ok(Array.isArray(e));const [action,i,g]=e;limits()
  const c=Number.isInteger(i)&&d.offers[i]
  switch(action){
   case 'hold':
    ok(d.finance&&d.phase==='pick'&&Number.isSafeInteger(i)&&i>=0&&i<=d.left&&i<=d.left+d.credit-(10-d.round)*cost)
    d.hold=i;break
   case 'intel':
    if(v23){
     const fee=intelCosts[g]
     ok(d.phase==='pick'&&c&&Number.isInteger(g)&&g>=0&&g<7&&d.scoutCount<2&&!(c.intel||[]).includes(g)&&d.free>=fee&&c.price<=d.spendable-fee)
     if(save.revision===252||[253,260,270,280].includes(save.revision))ok(Scout23.freshIntel(c,g).length>0)
     c.open=true;c.focus=g;c.intel=[...(c.intel||[]),g];d.scoutCount++;d.paid+=fee;d.intelSpent+=fee
     break
    }
    ok(!quick&&d.phase==='pick'&&c&&!c.open)
    if(legacy&&g==null){
     ok(d.free>=80000)
     c.open=true;c.focus=1;d.paid+=80000
    }else{
     ok(!legacy&&!d.scouted&&[0,1,2].includes(g)&&(c.row.box||g===1)&&d.free>=investigate&&c.price<=d.spendable-investigate)
     c.open=true;c.focus=g;d.paid+=investigate
    }
    d.scouted=true;break
   case 'refresh':
    ok(!quick&&d.phase==='pick'&&d.canRefresh&&d.free>=reroll)
    d.paid+=reroll;deal(true);break
   case 'pick':
    ok(d.phase==='pick'&&c&&(quick||c.price<=d.spendable)&&[-1,0,1].includes(g))
    c.covered=Math.min(c.price,d.credit);d.credit-=c.covered;d.paid+=c.price-c.covered;d.picks.push(c);d.used.push(c.p.i);d.chosen=i;d.guess=g
    if(g>=0)d.guesses++;if(g===1)d.hits++
    if(!legacy&&!quick)d.offers.forEach(candidate=>revealed.add(candidate))
    d.phase='reveal';break
   case 'next':
    ok(d.phase==='reveal');d.round++
    if(d.round===d.max)d.phase=v23?'review':'lineup'
    else{d.phase='pick';deal()}
    break
   case 'season':
    ok(v23&&d.phase==='review'&&d.round===d.max)
    d.phase='lineup';break
   case 'swap':
    ok(!quick&&d.phase==='lineup'&&Number.isInteger(i)&&i>=0&&i<5);d.swaps[i]^=1;break
   case 'plan':
    ok(d.phase==='lineup'&&[0,1,2].includes(i));d.plan=i;break
   case 'play':{
    ok(d.phase==='lineup')
    const a=team(),b=opponent(),r=random(save.seed+371*(d.results.length+1))
    const score=Exhibition.play(a,b,d.plan,r)
    d.results.push({a,b,score,plan:d.plan,win:score[0].pts>score[1].pts});d.phase='game'
    break}
   case 'continue':
    ok(d.phase==='game');d.phase=d.results.length===3?'end':'lineup';break
   default:ok(false)
  }
 }
 limits();d.team=team()
 if(v23&&d.round===d.max)d.audit=Scout23.audit(d)
 if(d.phase==='lineup')d.rival=opponent()
 return d
}
// Coarse season roles are calculated without using names, year or rating.
function role(c){
 const x=c.m||Exhibition.metrics(c)
 if(!c.row?.box)return '简表样本'
 if(x.shots>=18)return x.ast>=6?'持球主攻':'高出手终结'
 if(x.ast>=5)return '组织串联'
 if(x.blk>=1.4)return '篮下护筐'
 if(x.share>.32&&x.shots*x.share>2)return '外线接应'
 if(x.orb>=8)return '篮板支援'
 if(x.stl>=1.3)return '抢断反击'
 return x.share<.18?'近筐接应':'低球权轮换'
}
return {previous,role,random,mix,fresh,replay,positions,cn,season,pool,pool21,people,people21,investigate,reroll,intelCosts,intelLabels,trueValue}
})();

