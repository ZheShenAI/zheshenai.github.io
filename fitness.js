
// Derive totals from confirmed rows on every read. Plan IDs are scoped to a day.
const fit={
 edit:null,task:null,
 reset(){this.edit=this.task=null},
 has(r,k){return r[k]!==''&&r[k]!=null&&Number.isFinite(+r[k])},
 sum(rows,k){return Math.round(rows.reduce((a,r)=>a+(+r[k]||0),0)*10)/10},
 latest(d){
  return data.rows.reduce((a,r)=>r.kind===2&&r.date<=d&&+r.weight>0&&(!a||a.date<=r.date)?r:a,null)
 },
 weight(d){return +this.latest(d)?.weight||+data.energy?.w||+data.weightKg||0},
 metFor(name){return ({快走:4.3,骑行:6.8,跑步:8,游泳:7,跳绳:10,瑜伽:3,力量训练:5})[name]||0},
 kcal(r,w=this.weight(r.date)){
  if(r.type30==null&&this.has(r,'activeKcal'))return +r.activeKcal
  const met=Number(r.met||this.metFor(r.title))
  return w&&met&&+r.minutes?Math.round(Math.max(0,met-1)*3.5*w/200*r.minutes):null
 },
 adjust(d){
  const r=data.adjust36?.filter(x=>x.from<=d).at(-1)
  if(!r||!Number.isFinite(r.value)||Math.abs(r.value)>180)return 0
  const days=(Date.parse(d)-Date.parse(r.from))/86400000
  const drift=r.weight?Math.abs(this.weight(d)/r.weight-1):0
  return Math.round(r.value*Math.min(1,Math.max(0,(90-days)/48),Math.max(0,(.10-drift)/.05)))||0
 },
 calc(d,w=this.weight(d)){
  const rows=data.rows.filter(r=>r.date===d),meals=rows.filter(r=>r.kind===0),work=rows.filter(r=>r.kind===1)
  const exercise=work.reduce((n,r)=>n+(this.kcal(r,w)||0),0),extra=simple.planned(d,work,w)
  const v={meals,work,weight:w,exercise,extra,kcal:this.sum(meals,'kcal'),minutes:this.sum(work,'minutes'),complete:simple.status(d,meals)==='记录完整'}
  const s=data.energy
  if(!s||!['男','女'].includes(s.sex)||!s.birth||!s.activity)return v
  const age=+d.slice(0,4)-String(s.birth).slice(0,4)-Number(d.slice(5)<String(s.birth).slice(5))
  const bmr=10*w+6.25*data.height-5*age+(s.sex==='男'?5:-161)
  if(!(age>=18&&age<=110&&bmr>0&&data.height>=100&&w>=25))return v
  const base36=Math.round(bmr*Number(String(s.activity).split('×')[1])+exercise+extra),tdee=base36+this.adjust(d),target=tdee+Number(s.delta)
  if(!Number.isFinite(target)||target<=0)return v
  return {...v,base36,tdee,target,gap:meals.some(r=>this.has(r,'kcal'))?tdee-v.kcal:null}
 }
}

