"use strict";
const League=(()=>{
 const key='scout-empire.v1',capital=10000000;
 const colors=['#c0fc56','#ff8550','#78caff','#c6a0ff','#ff7589'];
 function stars(rank){return rank>0&&rank<=4?5-rank:0}
 function unpack(entry){
  const k=entry?.summary?.kept
  if(!k)return null
  const p=Draft.people.find(p=>p.id===k.id),row=p?.seasons.find(r=>r.year===k.year)
  if(!row||row.games<10||!entry.summary.finish||entry.summary.played<15||
   !Array.isArray(k.skills)||k.skills.length!==3||!k.skills.every(n=>Number.isInteger(n)&&n>=0)||k.skills.reduce((a,b)=>a+b,0)>3)throw Error('王朝球员存档异常')
  return {p,row,skills:k.skills,place:entry.summary.finish,stars:stars(entry.summary.finish)}
 }
 // Positive references point to settlement rows, negative ones to pack draws.
 // Neither list is reordered, so previous challenge lineups stay reproducible.
 function card(s,ref){
  if(!Number.isInteger(ref)||!ref)return null
  return ref>0?unpack(s.ledger[ref]):Packs.resolve(s,ref)
 }
 function collection(s){
  if(!s)return []
  const cards=[]
  function add(index){const c=card(s,index);if(c)cards.push({...c,index})}
  s.ledger.forEach((entry,i)=>{if(entry.summary?.kept)add(i)})
  s.packs?.forEach((_,i)=>add(-1-i))
  return cards
 }
 function roster(s){
  return structuredClone(s.dynasty||{line:[0,0,0,0,0],attack:0,defense:0,best:0,attempts:0})
 }
 function verifyLine(s,line){
  if(!Array.isArray(line)||line.length!==5)throw Error('王朝首发名单异常')
  const used=new Set()
  line.forEach((idx,pos)=>{
   if(idx===0)return
   const c=card(s,idx)
   if(!c||c.p.pos!==Draft.positions[pos]||used.has(c.p.id))throw Error('王朝位置或球员重复')
   used.add(c.p.id)
  })
 }
 // Duren had a different player ID before the roster audit. Migrate only
 // his typed references, including unclaimed candidates and trade receipts.
 function correctIds(s){
  const correct=id=>id==='1631103'?'1631105':id
  for(const entry of s.ledger){
   const k=entry?.summary?.kept
   if(k)k.id=correct(k.id)
  }
  for(const draw of s.packs||[]){
   draw.keys=draw.keys.map(k=>k.replace(/^1631103@/,'1631105@'))
  }
  for(const t of s.run?.draft?.trades||[])if(t.players)t.players=t.players.split('-').map(correct).join('-')
 }
 function rotation(s,t){
  verifyLine(s,t.line)
  if(t.bench!=null){
   verifyLine(s,t.bench)
   const all=t.line.concat(t.bench).filter(Boolean).map(k=>card(s,k).p.id)
   if(new Set(all).size!==all.length)throw Error('同一球员不能重复上场')
  }
  if(t.mins!=null&&(!Array.isArray(t.mins)||t.mins.length!==5||!t.mins.every(x=>Season.minutes.includes(x))))throw Error('轮换分钟异常')
  if(t.v===4&&(!t.bench||!t.mins))throw Error('缺少阵容')
  for(const k of ['mark','focus'])if(t[k]!=null&&(!Number.isInteger(t[k])||t[k]<0||t[k]>5))throw Error('对位异常')
 }
 function verifySeason(s,t,live=false){
  rotation(s,t)
  if(!t.line.some(Boolean))throw Error('王朝缺少首发')
  const valid=(x,n)=>Number.isInteger(x)&&x>=0&&x<=n
  const stages=t.phases??[]
  if(!Array.isArray(stages)||stages.length>3)throw Error('阶段数量异常')
  if(live||stages.length){
   const stops=[20,41,62]
   if(live&&(stages.length>2||t.end!==stops[stages.length]||!valid(t.wins,t.end)))throw Error('挑战进度异常')
   for(const [i,p] of [...stages,t].entries()){
    if(p.v!==4||p.seed!==t.seed||!valid(p.seed,4294967295)||!valid(p.attack,7)||!valid(p.defense,6)||!p.line.some(Boolean)||i<stages.length&&(p.phases||p.end!==stops[i]))throw Error('阶段配置无效')
    rotation(s,p)
   }
  }
 }
 function check(s){
 if(!s||s.version!==1||typeof s.name!=='string'||!s.name.trim()||s.name.length>12||!colors.includes(s.color)||!Number.isInteger(s.badge)||s.badge<0||s.badge>2||!Array.isArray(s.ledger)||s.ledger.length<1)throw Error('无效的俱乐部存档');
 correctIds(s)
 let held=0,cash=0
 const valid=n=>Number.isSafeInteger(n)&&n>=0
 s.ledger.forEach(({at,delta,summary,purchase,gift},i)=>{
  if(!Number.isSafeInteger(at)||at<1||at>8640000000000000||!Number.isSafeInteger(delta))throw Error('流水格式有误')
  if(i===0){if(delta!==capital||summary||purchase!==undefined)throw Error('初始余额错误')}
  else if(purchase!==undefined){
   if(held||summary||!Number.isInteger(purchase)||delta!==-Packs.prices[purchase]||cash+delta<1000000)throw Error('购包流水异常')
  }else if(gift!==undefined){
   const allow={welcome:5000000,follow:5000000,like:5000000,daily:1000000}
   if(held||summary||!Object.hasOwn(allow,gift)||delta!==allow[gift])throw Error('福利流水异常')
   const seen=s.ledger.slice(0,i)
   if(gift==='daily'){
    const day=t=>new Date(t+28800000).toISOString().slice(0,10)
    if(seen.some(x=>x.gift==='daily'&&day(x.at)===day(at)))throw Error('今日福利已领取')
   }else if(seen.some(x=>x.gift===gift))throw Error('福利重复领取')
  }else if(!held){
   if(summary||delta>=0||-delta>Math.min(cash,capital))throw Error('带入金额错误')
   held=-delta
  }else{
   if(summary){
    const {spent,bonus,prize,aid,finish,wins,played}=summary
    const income=summary.income||0
    if(!valid(income)||income>6000000)throw Error('交易现金收入异常')
    if(summary.v===4){
     Economy.validate(summary,held)
     if(summary.covered>grantFor(cash+held,held))throw Error('签约补贴异常')
    }else if(summary.rebate!=null||summary.adjustment!=null||(income&&summary.v!==3))throw Error('旧档结算不支持新合同')
    if(summary.v===3){
     const {regularWins,covered}=summary
     if(!valid(regularWins)||regularWins>Math.min(15,wins,played)||wins-regularWins>Math.min(7,Math.max(0,played-15))||
        bonus!==Season.reward(regularWins,wins-regularWins)||prize!==Season.placement(finish)||
        !valid(covered)||covered>grantFor(cash+held,held))throw Error('新版赛季结算有误')
    }
    if(![spent,bonus,prize,aid,finish,wins,played].every(valid)||finish>16||played>26||wins>played||spent>held+income||bonus>(summary.v===4?16500000:summary.v===3?11650000:4550000)||prize>7500000||aid>1000000||delta!==held-spent+bonus+prize+aid+(summary.rebate||0)+income||aid!==Math.max(0,1000000-(cash+delta-aid)))throw Error('结算记录异常')
   }else if(delta!==held)throw Error('退款记录异常')
   held=0
  }
  if(summary?.kept)unpack({summary})
  cash+=delta
 })
 if(!valid(cash)||s.cash!==cash||(held?(!s.run||s.run.budget!==held||s.run.started!==s.ledger.at(-1).at):s.run!==null))throw Error('资金与记录不符')
 if(s.quiz!==undefined)NumbersGame.validate(s.quiz)
 if(s.giftPacks!==undefined){
  if(!Array.isArray(s.giftPacks)||s.giftPacks.length>2)throw Error('福利卡包异常')
  for(const g of s.giftPacks)if(!Number.isSafeInteger(g.at)||g.at<1||!Number.isInteger(g.tier)||g.tier!==4)throw Error('福利卡包异常')
 }
 if(s.packs!==undefined)Packs.validate(s)
 if(s.dynasty){
  const {line,attack,defense,last,best,attempts}=s.dynasty
  const flag=n=>valid(n)&&n<=3,validPlan=p=>valid(p.attack)&&valid(p.defense)&&p.attack<=(p.engine===13?7:3)&&p.defense<=(p.engine===13?6:3)
  rotation(s,s.dynasty)
  if(typeof Club29!=="undefined")Club29.validate(s,s.dynasty)
  if(s.dynasty.live)verifySeason(s,s.dynasty.live,true)
  const q=s.dynasty.daily;if(q&&(!valid(q.day)||!flag(q.count)))throw Error("挑战次数异常")
  if(!validPlan(s.dynasty)||!valid(best)||best>82||!valid(attempts))throw Error('王朝记录异常')
  const peak=s.dynasty.peak
  if(!peak&&last&&last.v===3&&last.wins===best)s.dynasty.peak=structuredClone(last)
  if(peak){
   verifySeason(s,peak)
   if(!attempts||![3,4].includes(peak.v)||!peak.line.some(Boolean)||!validPlan(peak)||!valid(peak.seed)||peak.seed>4294967295||peak.wins!==best)throw Error('最佳阵容记录异常')
  }
  if(last){
   verifySeason(s,last)
   if(!last.line.some(Boolean)||!validPlan(last)||!valid(last.seed)||last.seed>4294967295||!valid(last.wins)||last.wins>best)throw Error('挑战记录异常')
  }
 }
 if(s.run?.hold!=null&&(!valid(s.run.hold)||s.run.hold>Math.max(0,Math.min(held,held+grantFor(s.cash+held,held)-1000000))))throw Error('预留金额无效')
 if(s.run?.draft){
  if(held<1000000)throw Error('带入金额不足')
  if((s.run.draft.grant||0)>grantFor(s.cash+held,held))throw Error('无效的重建补贴')
  if(s.run.draft.fo&&typeof FO!=='undefined')FO.check(s.run.draft)
  const d=Draft.replay(s.run.draft,held)
  if(d.round===10)Season.restore(d,s.run.draft)
  else if(s.run.draft.targets||s.run.draft.fixtures||s.run.draft.coach||s.run.draft.decisions||s.run.draft.trades||s.run.draft.bids||s.run.draft.talks||s.run.draft.care||s.run.draft.fo?.deals?.length)throw Error('未完成选秀')
 }
 return s
 }
 function grantFor(wallet,stake){
  return stake>=1000000&&stake===wallet?Math.max(0,6000000-wallet):0
 }
 function payout(s,select){
  const run=s.run
  if(!run.ranked)return {value:run.budget}
  const d=run.draft?Draft.replay(run.draft,run.budget):null
  const w=d?.round===10?Season.restore(d,run.draft):null
  const spent=(d?.paid||0)+(w?.fees||0),finish=w?.finish||0,bonus=w?.bonus||0,prize=w?.prize||0
  let kept
  if(finish&&select!=null){
   const chosen=w.teams[0].team.find(c=>c.p.id===select)
   if(!chosen)throw Error('只能带出最终名单内的一名球员')
   const original=d.picks.find(x=>x.p.id===chosen.p.id&&x.row.year===chosen.row.year)
   kept={...(original?{draftPrice:original.price}:{}),id:chosen.p.id,year:chosen.row.year,skills:chosen.form.skills.slice()}
  }else if(select!=null)throw Error('请先完成赛季')
  const e=d?.finance?(w?.economy||Economy.fromGames(d,[],0)):null
  const contract=e?{v:4,signed:e.signed,targets:e.targets.filter(n=>n<e.played),blocks:e.blocks,rebate:e.rebate,adjustment:e.adjustment}:{}
  const income=w?.income||0
  const beforeAid=run.budget-spent+bonus+prize+(e?.rebate||0)+income
  const aid=Math.max(0,1000000-(s.cash+beforeAid))
  return {value:beforeAid+aid,summary:{spent,bonus,prize,aid,finish,...(income?{income}:{}),...(kept?{kept}:{}),...(d?.balanced?{v:3,covered:d.grant-d.credit,regularWins:w?.games.slice(0,15).filter(g=>g.win).length||0}:{}),...contract,wins:w?.games.filter(g=>g.win).length||0,played:w?.games.length||0}}
 }
 function settle(s,select){
  const {value,summary}=payout(s,select)
  if(summary?.finish&&s.run.draft.v>=4&&!summary.kept)throw Error('请选择一名带出的球员')
  const next={...s,run:null,cash:s.cash+value,ledger:[...s.ledger,{at:Date.now(),delta:value,summary}]}
  if(s.run.draft){const picks=Draft.replay(s.run.draft,s.run.budget).picks;if(picks.length)next.recent=picks.map(c=>c.p.id)}
  if(summary?.kept){
   const slot=Draft.positions.indexOf(unpack({summary}).p.pos)
   const dynasty=roster(s)
   if(!dynasty.line[slot]&&card(s,dynasty.bench?.[slot])?.p.id!==summary.kept.id)dynasty.line[slot]=s.ledger.length
   next.dynasty=dynasty
  }
  return save(next)
 }
 function load(){let raw=localStorage.getItem(key);return raw?check(JSON.parse(raw)):null}
 function save(s){check(s);localStorage.setItem(key,JSON.stringify(s));return s}
 function profile(s,name,color,badge){return save({...s||{version:1,cash:capital,run:null,ledger:[{at:Date.now(),delta:capital}]},name:name.trim(),color,badge})}
 function transfer(s,n,hold=0){
 if(!s||!Number.isSafeInteger(n)||n<=0||n>(s.run?s.run.budget:s.cash)||(s.run&&n!==s.run.budget))throw Error('请检查带入金额');
 if(s.run)return settle(s)
 if(!Number.isSafeInteger(hold)||hold<0||hold>Math.max(0,Math.min(n,n+grantFor(s.cash,n)-1000000)))throw Error('预留金额过高')
 let at=Date.now(),delta=-n;
 return save({...s,cash:s.cash+delta,run:{ranked:true,started:at,budget:n,hold},ledger:[...s.ledger,{at,delta}]})
 }
 // Player-season data and the simulator stay independent of the wallet.
 const players=new Map(),seasons=new Map();
 function register({playerId,year,source,...attributes}){
 if(!players.has(playerId)||!Number.isInteger(year)||!source)throw Error('赛季资料不完整');
 seasons.set(playerId+'@'+year,{playerId,year,source,...attributes});
 }
 function fixture(home,away,seed){return {home,away,seed,period:1,remaining:720,score:[0,0],events:[]}}
 return {stars,unpack,card,collection,roster,rotation,verifySeason,verifyLine,grantFor,settle,payout,check,load,save,colors,profile,transfer,key,players,seasons,register,fixture}
})();
