'use strict';
// Short exhibition only. Simulate possessions using the selected seasons' per-game box scores.
const Exhibition=(()=>{
 const plans=['均衡','外线掩护','强攻内线']
 const names=['港湾新军','北岸猎鹰','巅峰联队']
 const limit=(v,a,b)=>Math.max(a,Math.min(v,b))
 function metrics(card){
  const r=card.row,b=r.box,g=r.games
  if(!b)return {pts:r.avg[0],orb:r.avg[1],ast:r.avg[2],stl:.25,blk:.25,tov:.9,shots:3,share:.17,two:.48,three:.28,ft:.75,draw:.24}
  const [pts,reb,ast,stl,blk,tov,fg,fga,th,ta,ft,fta]=b
  return {pts:pts/g,orb:reb/g,ast:ast/g,stl:stl/g,blk:blk/g,tov:tov/g,shots:(fga+.44*fta)/g,share:ta/(fga||1),
    two:(fg-th+28)/(fga-ta+54),three:(th+34)/(ta+100),ft:(ft+15)/(fta+20),draw:fta/(fga||1)}
 }
 function offense(list){
  const m=list.map(metrics),sum=k=>m.reduce((a,r)=>a+r[k],0)
  return {m,space:m.filter(x=>x.share>.24&&x.three>.33&&x.shots*x.share>2).length,ast:sum('ast'),reb:sum('orb'),stl:sum('stl'),blk:sum('blk'),pts:sum('pts')}
 }
 function play(home,road,plan,rng){
  const teams=[home,road],result=teams.map(t=>({pts:0,q:[],three:0,ta:0,to:0,orb:0,fta:0,points:t.map(()=>0)}))
  function line(t,bench){return t.slice(0,5).map((_,i)=>bench.includes(i)&&t[i+5]?i+5:i)}
  for(let q=0;q<4||result[0].pts===result[1].pts;q++){
   let n=q<4?24:10
   for(let trip=0;trip<n;trip++){
    let bench=trip<8&&q<4?Array.from({length:3},(_,k)=>(k+q)%5):[]
    let idx=teams.map(t=>line(t,bench)),sides=teams.map((t,i)=>offense(idx[i].map(k=>t[k])))
    for(let a=0;a<2;a++){
     let d=sides[1-a],o=sides[a],t=result[a],tac=a?0:plan
     let weights=o.m.map(x=>Math.max(1,x.shots)**.87*(tac===1?1+x.share:tac===2?1.7-x.share:1))
     let draw=rng()*weights.reduce((x,y)=>x+y),i=weights.findIndex(w=>(draw-=w)<=0)
     let x=o.m[i],score=p=>{t.pts+=p;t.points[idx[a][i]]+=p}
     if(rng()<limit(.125+.011*(d.stl-5)+.28*(x.tov/(x.shots+2)-.11)-.002*(o.ast-16),.07,.25)){t.to++;continue}
     let long=rng()<limit(x.share+(tac===1?.14:tac===2?-.13:0),0,.86)
     let creation=limit(.002*(o.ast-15)+.00065*(o.pts-84),-.048,.036)
     let inside=x.two+creation+.014*(o.space-2)-.011*(d.blk-3)
     if(!long&&rng()<limit(x.draw*.57+(tac===2?.035:0),.05,.34)){
      t.fta+=2;for(let f=0;f<2;f++)if(rng()<x.ft)score(1)
      continue
     }
     if(long)t.ta++
     let chance=long?x.three+creation*.63+(tac===1&&o.space<3?-.035:0):inside+(tac===2&&o.space<2?-.04:0)
     if(rng()<limit(chance,.15,.78)){score(long?3:2);if(long)t.three++}
     else if(rng()<limit(.235+.006*(o.reb-d.reb),.12,.36)){t.orb++;if(rng()<.54)score(2)}
    }
   }
   result.forEach(t=>t.q.push(t.pts-t.q.reduce((x,y)=>x+y,0)))
  }
  return result
 }
 return {play,plans,names,metrics,offense}
})();

