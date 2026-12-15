'use strict';
const Rewards=(()=>{
 const WELCOME=5000000,DAILY=1000000
 const day=at=>new Date(at+288e5).toISOString().slice(0,10)
 let busy=false
 const gift=(club,kind)=>!!club?.ledger?.some(x=>x.gift===kind)
 function hasWelcome(club){
  // Older saves may already contain the former platform rewards. Treat any of
  // them as an already-claimed welcome gift so importing a backup cannot pay twice.
  return !!club&&(gift(club,'welcome')||gift(club,'follow')||gift(club,'like')||!!club.giftPacks?.length)
 }
 function hasDaily(club,at=Date.now()){
  return !!club&&club.ledger.some(x=>x.gift==='daily'&&day(x.at)===day(at))
 }
 function available(){return true}
 function card(id,title,desc,claimed){
  const pending=s?.run?'本局结算后自动到账':!s?'建队后自动到账':'自动到账'
  const side=claimed?'<span class="giftDone">已到账 ✓</span>':`<span class="giftPending">${pending}</span>`
  return `<div class="giftRow" data-gift="${id}"><div><h3>${title}</h3><p>${desc}</p></div><div class="giftSide">${side}</div></div>`
 }
 function paint(){
  const box=document.getElementById('giftBox')
  if(!box)return
  const welcome=hasWelcome(s),daily=hasDaily(s)
  const note=!s?'创建俱乐部后，首次登录礼和当日登录礼会自动到账。':s.run?'本局征战进行中，尚未发放的登录礼会在结算后自动到账。':welcome&&daily?'今天的登录福利已全部到账，祝你建队顺利。':'登录礼会自动到账，无需手动领取。'
  box.innerHTML=`
   <p class="giftLead">进入《球探帝国》就送，无需关注、点赞或完成其他任务。福利会自动发放到当前浏览器存档；每日登录礼按北京时间 0 点刷新。</p>
   ${card('welcome','首次登录礼','1 个巅峰卡包（90–99 评分）+ $5,000,000，每个存档仅送一次',welcome)}
   ${card('daily','每日登录礼','$1,000,000，每天首次进入游戏自动到账',daily)}
   <p class="giftHint">${note}</p>`
 }
 function open(){
  popup('登录福利','<div id="giftBox" aria-live="polite"></div>')
  paint()
 }
 function auto(){
  if(busy||!s||s.run)return false
  const at=Date.now(),welcome=!hasWelcome(s),daily=!hasDaily(s,at)
  if(!welcome&&!daily)return false
  busy=true
  try{
   const ledger=[...s.ledger],giftPacks=[...(s.giftPacks||[])]
   let added=0
   if(welcome){
    ledger.push({at,delta:WELCOME,gift:'welcome'})
    giftPacks.push({at,tier:4,label:'首次登录礼·巅峰卡包'})
    added+=WELCOME
   }
   if(daily){
    ledger.push({at,delta:DAILY,gift:'daily'})
    added+=DAILY
   }
   s=League.save({...s,cash:s.cash+added,ledger,giftPacks})
   launch(page)
   open()
   return true
  }catch(e){
   notify('登录礼暂未到账：'+(e.message||'请刷新后重试'))
   return false
  }finally{busy=false}
 }
 return {available,open,auto,hasWelcome,hasDaily}
})()
