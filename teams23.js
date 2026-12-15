'use strict';
// v0.23 历史队名校正：原始赛季表按现用球队代码归并，重建了少量搬迁球队的旧队名。
// 只改显示用的球队代码和球衣所属球队，不改得分、出场数、命中数等统计。
(function(){
 const rules={
  OKC:{before:2008,to:'SEA'},
  MEM:{before:2001,to:'VAN'},
  BKN:{before:2012,to:'NJN'},
  NOP:{before:2013,to:'NOH'},
  WAS:{before:1997,to:'WSB'},
  LAC:{before:1984,to:'SDC'},
  UTA:{before:1979,to:'NOJ'},
  SAC:{before:1985,to:'KCK'},
  HOU:{before:1971,to:'SDR'},
  GSW:{before:1971,to:'SFW'},
  ATL:{before:1968,to:'STL'}
 };
 const fix=(t,y)=>String(t||'').split('/').map(x=>{
  const rule=rules[x];return rule&&y<=rule.before?rule.to:x
 }).join('/');
 if(typeof library==='undefined')return;
 for(const p of library)for(const s of (p.seasons||p.rows||[])){
  s.team=fix(s.team,s.year);
  if(s.kit&&s.kit[0]){
   s.kit[0]=fix(s.kit[0],s.year);
   // 原始名单里混入了别的球队号码时不做跨队套用，宁可标为未收录。
   if(!String(s.team).split('/').includes(s.kit[0]))s.kit=null;
  }
 }
})();
