'use strict'
// Season economy v4. Amounts are integer game dollars. Only the first ten
// players' cash signing fees qualify for a checkpoint refund.
const Economy=(()=>{
 const unit=10000,goal=100*unit
 const reward=(regular,playoff=0)=>(Math.min(regular,5)*100+Math.max(regular-5,0)*60+playoff*50)*unit
 const placement=rank=>rank>=1&&rank<=8?[550,280,160,120,100][Math.min(rank,5)-1]*unit:0
 const salary=d=>d.picks.reduce((a,c)=>a+c.price-(c.covered||0),0)
 const check=x=>{if(!x)throw Error('征战合同或结算数据不符')}
 const rate=n=>n===5?45:n===10?20:0
 const refund=(n,cash)=>Math.floor(cash*rate(n)/100)
 function compute({played,blocks,post,finish,signed,targets}){
  check(Number.isInteger(played)&&played>=0&&played<=26&&Number.isInteger(post)&&post>=0&&post<=Math.min(7,Math.max(0,played-15)))
  check(Array.isArray(blocks)&&blocks.length===3&&blocks.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=Math.max(0,Math.min(5,played-i*5))))
  check(Array.isArray(targets)&&targets.length<=2&&Number.isSafeInteger(signed)&&signed>=0&&signed<=10000000)
  const regular=blocks[0]+blocks[1]+blocks[2],base=reward(regular,post)
  const contracts=[]
  let adjustment=0
  targets.forEach((day,i)=>{
   check((day===5||day===10)&&played>=day&&(!i||targets[i-1]<day))
   const bank=reward(blocks[0]+(day===10?blocks[1]:0))+adjustment
   check(bank>=goal)
   const games=Math.min(played-day,5),wins=blocks[day/5]
   const status=!games?'selected':wins>=3?'won':games-wins>=3?'lost':'open'
   const delta=status==='won'?goal:status==='selected'?0:-goal
   contracts.push({day,games,wins,status,delta})
   adjustment+=delta
  })
  const rebate=finish?0:refund(played,signed)
  return {played,blocks,regular,post,base,targets,signed,contracts,adjustment,bonus:base+adjustment,prize:placement(finish),rebate}
 }
 function fromGames(d,games,finish,targets=[]){
  const wins=games=>games.filter(g=>g.win).length
  const blocks=[0,5,10].map(n=>wins(games.slice(n,n+5)))
  return compute({played:games.length,blocks,post:wins(games.slice(15)),finish,signed:salary(d),targets})
 }
 // Only the active block can still change its contract outcome. Bound the
 // number of remaining wins that could land inside that block.
 function range(e,wins){
  const pending=e.contracts.find(t=>t.status==='open'||t.status==='selected')
  const base=reward(wins)+e.adjustment
  if(!pending)return [base,base]
  const more=wins-e.regular
  const low=Math.max(0,more-(10-pending.day)),high=Math.min(more,5-pending.games)
  return [low,high].map(x=>base-pending.delta+(pending.wins+x>=3?goal:-goal))
 }
 function validate(row,held){
  const {spent,covered,regularWins,played,wins,finish,signed,targets,blocks,bonus,prize,rebate}=row
  const income=row.income||0
  const e=compute({played,blocks,post:wins-regularWins,finish,signed,targets})
  check(regularWins===e.regular&&signed<=spent+income&&spent<=held+income&&Number.isSafeInteger(covered)&&covered>=0)
  check(Number.isSafeInteger(income)&&income>=0&&income<=6000000)
  check((!finish||played>=15)&&(!finish||row.kept)&&(!played||signed+covered>=100*unit))
  check(targets.every(day=>played>day)&&e.bonus===bonus&&e.prize===prize&&e.rebate===rebate&&row.adjustment===e.adjustment)
  if(finish){
   const allowed=finish===1?[7]:finish===2?[4,5,6]:finish===3?[3,4]:finish===4?[2,3]:finish<=8?[0,1]:[0]
   check(allowed.includes(e.post))
  }
 }
 const rules='常规赛前 5 胜每胜 100 万，之后每胜 60 万。季后赛每胜 50 万。冠军、亚军、季军、第四、其余八强另得 550、280、160、120、100 万。'
 const exitRules='仅在打完第 5、10 场后立即撤离，分别返还选秀自付签约费的 45%、20%。两次返款不叠加，不含补贴、调查、刷新和赛季开支。提前撤离不带出球员、卡包和名次奖。'
 const goals='第 5、10 场后可选冲刺合同。继续比赛时暂扣已获胜奖 100 万，接下来 5 场赢满 3 场即退回并额外奖励 100 万。未达标或达标前撤离，暂扣金额不返还。普通合同不扣款。'
 return {compute,fromGames,reward,placement,range,salary,rate,refund,goal,validate,rules,exitRules,goals}
})()
