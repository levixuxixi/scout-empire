'use strict'
const Board=(()=>{
 let rows=[],tip=''
 const peak=()=>s?.dynasty?.peak
 function record(){
  const cfg=peak()
  if(!cfg)return null
  return {...cfg,name:s.name,line:cfg.line.map(k=>{
   const c=League.card(s,k)
   return c?{id:c.p.id,year:c.row.year,skills:c.skills,stars:c.stars}:null
  })}
 }
 function view(){
  return `<section class="war"><div><div class="tag">永久王朝　/　82 场常规赛</div><h2>73 胜挑战榜</h2><small>完成 82 场模拟，记录你的最佳胜场。好友赛独立计分。</small></div><button class="primary" onclick="launch(2)">去挑战 →</button></section>${Duel19.block()}<section class="panel ranking" id="ranking"><p>正在读取排行榜…</p></section>`
 }
 function display(note=''){
  const local=record(),el=$('#ranking')
  if(!el)return
  el.innerHTML=`<div class="split"><h2>本机最佳榜</h2><button onclick="Board.refresh()">刷新</button></div>
   <p>战绩只保存在当前浏览器，不会上传。想和好友较量，分享或输入阵容码即可进行独立模拟。</p>
   ${local?`<div class="notice split"><b>我的最佳　${local.wins} 胜 ${82-local.wins} 负</b><span>收藏阵容 · 可分享</span></div>`:s?.dynasty?.attempts?'旧存档缺少最佳阵容，追平或刷新纪录后可上榜。':''}
   <p class="positive" role="status">${esc(note||tip)}</p>
   ${rows.map((r,i)=>`<button class="rankRow" onclick="Board.detail(${i})"><i>#${r.rank||i+1}</i><b>${esc(r.name)}</b><strong>${r.wins} 胜 ${82-r.wins} 负</strong><span>查看阵容 ↗</span></button>`).join('')||'<p>暂无上榜球队。完成一次 82 场挑战，就能把最佳阵容记在这里。</p>'}`
 }
 function localRows(){
  const r=record()
  return r?[{rank:1,name:r.name,wins:r.wins,score:r.wins,line:r.line,attack:r.attack,defense:r.defense}]:[]
 }
 function refresh(){
  rows=localRows();tip='';display()
 }
 function detail(i){
  if(!rows[i]&&!localRows()[0])return
  if(peak())return Duel19.self()
 }
 async function push(){return null}
 return {view,detail,refresh,push}
})()
