'use strict'
const Kit=(()=>{
 // The palette is a game illustration. Team and uniform number come from the roster.
 const teams={
  ATL:['老鹰',737,'a72531','ffdf47'],BOS:['凯尔特人',738,'087858','cde9bf'],CLE:['骑士',739,'822343','fdbf44'],
  NOP:['鹈鹕',740,'133450','e9c784'],CHI:['公牛',741,'b11937','191f27'],DAL:['独行侠',742,'14558d','a5d9ee'],
  DEN:['掘金',743,'19335c','ffcc48'],GSW:['勇士',744,'2153ac','ffc737'],HOU:['火箭',745,'b01d37','e3e7f3'],
  LAC:['快船',746,'16488c','f7545e'],LAL:['湖人',747,'552a87','ffc541'],MIA:['热火',748,'8e1c36','ffb45b'],
  MIL:['雄鹿',749,'115136','efe3ba'],MIN:['森林狼',750,'13385b','92d743'],BKN:['篮网',751,'1d2128','f4f5ff'],
  NYK:['尼克斯',752,'1c569d','ff863b'],ORL:['魔术',753,'11578d','afc9de'],IND:['步行者',754,'132f58','ffca35'],
  PHI:['76人',755,'174f9f','ed4956'],PHX:['太阳',756,'422875','ff9446'],POR:['开拓者',757,'242732','ec4152'],
  SAC:['国王',758,'552e8a','c8d1de'],SAS:['马刺',759,'21252d','bec6cd'],OKC:['雷霆',760,'0a589e','ff874d'],
  TOR:['猛龙',761,'ae203c','1e232a'],UTA:['爵士',762,'192f44','ffd95b'],MEM:['灰熊',763,'293f6f','89bce8'],
  WAS:['奇才',764,'15395e','f64964'],DET:['活塞',765,'264a91','f14660'],CHA:['黄蜂',766,'20747f','b097fc'],
  SEA:['超音速',760,'076347','ffcc48'],NJN:['新泽西篮网',751,'283f5e','e65a63'],NOK:['新奥尔良／俄城黄蜂',740,'09677e','ffd351'],NOH:['新奥尔良黄蜂',740,'12687f','e3ba64'],
  VAN:['温哥华灰熊',763,'2b3f5e','9dc3df'],WSB:['华盛顿子弹',764,'1b3a5c','e8c45a'],SDC:['圣迭戈快船',746,'1a6f8f','f26b5e'],NOJ:['新奥尔良爵士',762,'24445d','e8cc65'],
  KCK:['堪萨斯城国王',758,'5a327f','d8c7e8'],SDR:['圣迭戈火箭',745,'a92638','f0d9a6'],SFW:['旧金山勇士',744,'2456a6','ffd05a'],STL:['圣路易斯老鹰',737,'8b2b31','f2cf6b']
 }
 const boxSource='https://github.com/ismayc/nba-season-data/blob/main/data/2025-26/box_scores.csv'
 const roster='https://github.com/ismayc/jersey-height-study/blob/main/data/nba_rosters.csv'
 const references={
  '977@2007':'https://pr.nba.com/kobe-bryant-jersey-retirement-numbers/',
  '2544@2021':'https://www.nba.com/news/lebron-james-officially-changes-jersey-number-to-no-6',
  '893@2002':'https://www.sothebys.com/en/buy/auction/2020/sothebys-goldin-auctions-present-a-century-of-champions/2001-02-michael-jordan-game-used-photo-matched-and',
  '2546@2019':'https://sports.yahoo.com/articles/houston-rockets-jersey-history-no-020022282.html',
  '101108@2026':'https://www.basketball-reference.com/teams/LAC/numbers.html'
 }
 const overrides=new Set(['2754@2018','101108@2026','203076@2026','1627742@2025','1630217@2025','1628365@2019','1628365@2026','1626156@2026'])
 function ref(p,r){
  const key=p.id+'@'+r.year
  return references[key]||(overrides.has(key)?'https://www.basketball-reference.com/teams/'+r.kit[0]+'/'+r.year+'.html':roster)
 }
 function style(r,blind=false){
  const [t,n]=r.kit
  const [name,id,a,b]=teams[t]
  const team=t==='CHA'&&r.year<=2014?'山猫':name
  return {name:team,id,tag:blind?'球探帝国':t,num:n,paint:blind?'--cloth:#364251;--trim:#bcfc56':`--cloth:#${a};--trim:#${b}`}
 }
 function badge(r){
  if(!r.kit)return '球衣号码未收录'
  const d=style(r)
  return d.name+' · #'+d.num
 }
 function shirt(r,blind=false){
  const d=style(r,blind)
  return `<svg class="kitShirt" viewBox="0 0 200 216" style="${d.paint}" role="img" aria-label="${blind?'匿名':d.name} ${d.num} 号球衣">
   <path d="M67 9 Q98 47 133 9 L164 20 Q154 71 187 85 L177 201 Q100 215 23 201 L13 85 Q46 71 36 20Z" fill="var(--cloth)" stroke="var(--trim)" stroke-width="3"/>
   <path d="M66 9 Q97 69 134 9 M41 18 Q52 75 14 91 M159 18 Q148 75 186 91" fill="none" stroke="var(--trim)" stroke-width="6"/>
   <path d="M15 93L33 81L49 204L24 200Z M185 93L167 81L151 204L176 200Z" fill="var(--trim)" opacity=".7"/>
   <path d="M60 40L44 198L79 192Z M132 71L160 196L140 190Z" fill="#000" opacity=".11"/>
   <path d="M24 191 Q100 205 176 191" stroke="var(--trim)" stroke-width="3" fill="none"/>
   <text x="100" y="88" text-anchor="middle" fill="white" font-size="${blind?20:25}" font-weight="900" letter-spacing="2">${d.tag}</text>
   <text x="100" y="163" font-family="Arial" font-size="79" font-weight="900" text-anchor="middle" fill="white" stroke="var(--trim)" stroke-width="3" paint-order="stroke">${d.num}</text></svg>`
 }
 function url(p,r){
  if(!r.kit||r.year<2016||r.year>2026)return ''
  return `https://ak-static.cms.nba.com/wp-content/uploads/headshots/nba/1610612${style(r).id}/${r.year-1}/260x190/${p.id}.png`
 }
 function image(p,r){
  const src=url(p,r)
  return src?`<img class="kitFace" alt="${p.name} · ${Draft.season(r.year)} 年度头像" src="${src}" onload="this.parentElement.classList.add('withFace')" onerror="this.remove()">`:''
 }
 function visual(p,r,kind=''){
  if(!r.kit)return '<div class="kitEmpty">暂无赛季形象</div>'
  const d=style(r)
  return `<div class="kitVisual ${kind}" style="${d.paint}"><span class="kitYear" aria-hidden="true">${r.year}</span>${shirt(r)}${image(p,r)}</div>`
 }
 function mini(c,cls='pic'){
  if(!c.row?.kit)return `<span class="${cls}">${c.p.pos}</span>`
  return `<span class="${cls} kitMini" style="${style(c.row).paint}" title="${badge(c.row)}"><b>${c.row.kit[1]}</b>${shirt(c.row)}${image(c.p,c.row)}</span>`
 }
 function link(p,r){
  return r.kit?`<a class="positive" target="_blank" rel="noopener" href="${ref(p,r)}">号码出处 ↗</a>`:''
 }
 return {style,shirt,visual,mini,badge,link,url,boxSource,roster}
})()

