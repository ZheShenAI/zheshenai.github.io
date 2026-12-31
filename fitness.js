// V1.5 — all calculations are derived from the unlocked record set.
const fit={
 day:'',edit:null,task:null,draft:[],motion:null,
 reset(){this.day='';this.edit=this.task=null;this.draft=[];},
 moves:{
 '深蹲':'下肢 · 双脚站稳，屈髋屈膝，控制回程',
 '高脚杯深蹲':'下肢 · 负重靠近胸前，保持重心稳定',
 '分腿蹲':'下肢 · 前后站稳，膝盖与脚尖方向一致',
 '臀桥':'臀部 · 脚跟发力，避免腰部过伸',
 '罗马尼亚硬拉':'后链 · 负重靠近腿部，髋向后移',
 '卧推':'胸部 · 保持肩胛稳定，使用安全架或保护',
 '俯卧撑':'胸部 · 躯干保持平直，控制下放',
 '坐姿划船':'背部 · 避免借力摆动，肘部向后',
 '高位下拉':'背部 · 拉向胸前，避免颈后下拉',
 '引体向上':'背部 · 避免摆动，控制下放',
 '肩推':'肩部 · 避免腰部过伸',
 '侧平举':'肩部 · 轻重量，避免耸肩',
 '弯举':'手臂 · 大臂稳定，避免摆动',
 '绳索下压':'手臂 · 肘部靠近身体',
 '快走':'有氧 · 记录实际活动分钟','骑行':'有氧 · 保持舒适节奏','跑步':'有氧 · 注意路面和身体反馈','游泳':'有氧 · 在有安全保障的场所练习','跳绳':'有氧 · 轻柔落地','瑜伽':'灵活性 · 在舒适范围内活动'
 },
 mets:{快走:4.3,骑行:6.8,跑步:8,游泳:7,跳绳:10,瑜伽:3,力量训练:5},
 options(name,label,items,selected){
  return '<label>'+label+'<select name="'+name+'">'+items.map(x=>'<option '+(String(x)===String(selected)?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>'
 },
 n(name,label,value,min,max,step='any'){
  return field(name,label,'number',value??'','required min="'+min+'" max="'+max+'" step="'+step+'"')
 },
 settings(){
  const s=data.energy||{}
  return '<details id="energy"><summary>代谢与营养目标</summary><form id="energyForm"><p>成人估算，活动水平不含单独记录的训练。优先使用当天或之前最近一次实测体重。</p><div class="grid">'+
   this.options('sex','公式参数',['请选择','男','女'],s.sex||(data.sex==='female'?'女':data.sex==='male'?'男':'请选择'))+field('birth','出生日期','date',s.birth||data.birthDate||'','required max="'+date()+'"')+
   this.n('h','身高 cm',data.height,100,250)+this.n('w','参考体重 kg',s.w||data.weightKg,25,350)+'</div>'+
   this.options('activity','日常活动',['久坐 × 1.2','轻度 × 1.375','中等 × 1.55'],s.activity)+
   this.n('delta','摄入调整 kcal（负数减量，0 维持）',s.delta||0,-500,500)+
   '<p>按目标能量分配，三项合计 100%。可按专业建议修改。</p><div class="grid">'+
   this.n('protein','蛋白质 %',s.protein??20,1,99,1)+this.n('carbs','碳水 %',s.carbs??50,1,99,1)+this.n('fat','脂肪 %',s.fat??30,1,99,1)+'</div>'+submit('保存并计算')+'</form></details>'
 },
 sets(r){return Array.isArray(r.sets)?r.sets.filter(x=>x&&+x.reps>0&&+x.kg>=0):[]},
 volume(r){return this.sets(r).reduce((a,s)=>a+s.kg*s.reps,0)},
 sum(rows,k){return Math.round(rows.reduce((a,r)=>a+(Number(r[k])||0),0)*10)/10},
 has(r,k){return r[k]!==''&&r[k]!=null&&Number.isFinite(+r[k])},
 deviceKcal(r){return r.activeKcal!=null&&String(r.activeKcal).trim()!==''&&+r.activeKcal>=0&&+r.activeKcal<=30000},
 calc(d){
  const rows=data.rows.filter(r=>r.date===d),meals=rows.filter(r=>r.kind===0),work=rows.filter(r=>r.kind===1)
  const result={meals,work,kcal:this.sum(meals,'kcal'),volume:work.reduce((v,r)=>v+this.volume(r),0),minutes:this.sum(work,'minutes')}
  result.complete=simple.status(d,meals)==="记录完整"
  const s=data.energy
  const device=result



  if(!s)return device
  const age=+d.slice(0,4)-String(s.birth).slice(0,4)-Number(d.slice(5)<String(s.birth).slice(5))
  const weight=Number(data.rows.filter(r=>r.kind===2&&r.date<=d&&+r.weight>0).reverse().sort((a,b)=>b.date.localeCompare(a.date))[0]?.weight||s.w)
  const bmr=10*weight+6.25*data.height-5*age+(s.sex==='男'?5:-161)
  if(!(age>=18&&age<=110&&bmr>0&&data.height>=100&&weight>=25))return device
  const base=bmr*Number(String(s.activity).split('×')[1])
  const exercise=work.reduce((n,r)=>this.deviceKcal(r)?n+Number(r.activeKcal):n+Math.max(0,(Number(r.met??this.metFor(r.title))||1)-1)*3.5*weight/200*(+r.minutes||0),0)
  const tdee=Math.round(base+exercise),target=tdee+Number(s.delta)

  if(!Number.isFinite(target)||target<=0)return result
  return {...result,bmr:Math.round(bmr),exercise:Math.round(exercise),tdee,target,gap:tdee-result.kcal}
 },






























 setRow(s={}){
  return '<div class="fit-set">'+this.n('kg','外加总重 kg',s.kg??0,0,1500)+this.n('reps','次数',s.reps,1,1000,1)+btn('fit:minus','移除')+'</div>'
 },
 training(){
  return '<details id="library"><summary>动作库 · 选择动作</summary>'+Object.entries(this.moves).map(([name,tip],i)=>'<div class="fit-move">'+btn('fit:move:'+i,name)+'<small>'+tip+'</small></div>').join('')+'</details>'+
  general17.custom('title','活动名称','',general17.suggestions(1,'title',[]))+'<div class="grid">'+field('minutes','时长（分钟）','number','','min=1 max=1440 required')+field('met','强度 MET（选填）','number','','min="1" max="25" step="any"')+'</div>'+field('activeKcal','本次动态卡路里（千卡，选填）','number','','min="0" max="30000" step="any"')+'<small>留空时按强度和时长估算。</small>'+
  '<details id="lifting"><summary>逐组记录与渐进超负荷</summary>'+field('gear','器械与重量口径','text','','placeholder="如：哑铃双手合计" maxlength="60"')+
  this.n('repGoal','每组目标次数',10,1,100,1)+'<div id="setRows"></div>'+btn('fit:plus','＋ 添加一组')+check('pain','有疼痛或不适')+'<div id="progression" aria-live="polite"></div></details>'
 },
 progression(){
  const f=document.querySelector('#log')
  if(!f?.querySelector('#progression'))return
  const sets=this.readSets(f),vol=this.volume({sets}),title=f.elements.title.value.trim(),gear=f.elements.gear.value.trim()
  const history=data.rows.filter(r=>r.kind===1&&r.date<f.elements.date.value&&r.title===title&&r.gear===gear&&this.sets(r).length).reverse().sort((a,b)=>b.date.localeCompare(a.date))
  const last=history[0],same=r=>r&&r.sets.length===sets.length&&sets.every((s,i)=>+r.sets[i].kg===s.kg)
  const ready=r=>same(r)&&!r.pain&&r.sets.every(s=>+s.reps>=+f.elements.repGoal.value)
  const advice=f.elements.pain.checked||last?.pain?'存在不适记录，暂停加量。':!gear?'填写器械与重量口径后对比。':!same(last)?'尚无同动作、同器械、同组数和负重的上次记录。':
  '对比 '+last.date+'，容量变化 '+Math.round((vol-this.volume(last))*10)/10+' kg·次。'+(ready(last)&&ready({sets})?'连续两次达到目标，动作稳定且无不适时可考虑最小幅度进阶。':'先保持负重，复核目标次数和动作质量。')
  f.querySelector('#progression').textContent='本次容量 '+Math.round(vol*10)/10+' kg·次。'+advice
 },
 readSets(f){return Array.from(f.querySelectorAll('.fit-set'),div=>({kg:+div.querySelector('[name=kg]').value,reps:+div.querySelector('[name=reps]').value}))}
}


Object.assign(fit,{










































 async saveLog(form,f){
  const rows=data.rows.slice(),old=this.edit==null?null:rows[this.edit],r={...old,...f,kind}
  if(kind===0)r.slot=r.slot.trim()||'未分类'
  if(kind===3&&!r.title.trim())throw Error('请填写照片标签')
  if(kind===1){
   r.title=r.title.trim();r.gear=r.gear.trim()
   r.sets=this.readSets(form);r.pain=!!f.pain
   delete r.kg;delete r.reps
   if(!r.title)throw Error('请填写运动名称')
  }
  if(old)rows[this.edit]=r
  else rows.push(r)
  const closedDays={...data.closedDays}
  if(kind===0){delete closedDays[r.date];if(old)delete closedDays[old.date]}

  await save({...data,rows,closedDays})
  this.edit=this.task=null;draw(3)
 },
 hydrate(){
  const form=document.querySelector('#log')
  if(!form)return
  const r=this.edit!=null?data.rows[this.edit]:null
  if(r){
   if(kind===1&&r.sets?.length&&!r.minutes&&form.elements.minutes){form.elements.minutes.required=false;form.elements.minutes.placeholder='原训练组未记录时长'}
   main.querySelector('h1').textContent='编辑'+kinds[kind]
   form.querySelector('.go').textContent='保存修改'
   if(form.elements.pic&&recordImages(r).length){
    form.querySelector('.pic-pick b').textContent=r.photo?'保留原图 · 点此替换':'保留原图 · 点此添加'
    form.elements.pic.required=false
    form.querySelector('.pic-field').insertAdjacentHTML('beforeend',gallery({...r,i:this.edit}))
   }
   for(const el of form.elements){
    if(!el.name||el.type==='file'||r[el.name]==null)continue
    if(el.type==='checkbox')el.checked=!!r[el.name]
    else{
     if(el.tagName==='SELECT'&&![...el.options].some(o=>o.value===String(r[el.name])))el.add(new Option(String(r[el.name]),String(r[el.name])))
     el.value=r[el.name]
    }
   }
   if(kind===1){
    document.querySelector('#setRows').innerHTML=this.sets(r).map(s=>this.setRow(s)).join('')











   }
  }
  this.progression()
 },
 metFor(title){return Object.hasOwn(this.mets,title)?this.mets[title]:Object.hasOwn(this.moves,title)?5:''},
 async energySubmit(f){
  if(!['男','女'].includes(f.sex))throw Error('请先选择估算公式参数。')
  if(+f.protein + +f.fat + +f.carbs!==100)throw Error('三项比例相加须为 100%')
  const age=+date().slice(0,4)-f.birth.slice(0,4)-Number(date().slice(5)<f.birth.slice(5))
  if(!(age>=18&&age<=110))throw Error('此估算仅适用于成人，请核对出生日期。')
  await save({...data,energy:f,height:f.h})
  draw(0);general17.reveal('dailyBalance')
 },



 async action(a,el){
  const [,cmd,id]=a.split(':'),i=Number(id)





















  if(cmd==='edit'){this.edit=i;kind=data.rows[i].kind;draw(1);return}
  if(cmd==='move'){
   const f=document.querySelector('#log'),name=Object.keys(this.moves)[i]
   f.elements.title.value=name;f.elements.met.value=this.metFor(name)
   pages21.back()
   
   this.progression();return
  }
  if(cmd==='plus'||cmd==='minus'){
   if(cmd==='minus')el.closest('.fit-set').remove()
   else document.querySelector('#setRows').insertAdjacentHTML('beforeend',this.setRow())
   this.progression();return
  }















 }
})
























































































































document.addEventListener('change',e=>{
 if(e.target.id==='balanceDate'&&e.target.value&&e.target.value<=date()&&e.target.value>='1900-01-01'){
  fit.day=e.target.value;draw(0);general17.reveal('dailyBalance')
 }

})
document.addEventListener('input',e=>{if(e.target.closest('#log'))fit.progression()})
const fitStyle=document.createElement('style')
fitStyle.textContent='#dailyBalance header input{width:56%;margin:0} .fit-stats,.fit-set{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-items:center}.fit-stats{margin:12px 0;background:linear-gradient(115deg,var(--wash),var(--ice));border-radius:10px;padding:12px 6px;text-align:center;font-size:13px}.fit-stats b{display:block;font-size:19px;color:var(--rose)}.fit-meter,.fit-move{display:flex;align-items:center;gap:10px;justify-content:space-between;margin-top:8px;font-size:14px}.fit-move button{min-width:34%;padding:6px}.fit-move small{flex:1}.fit-job{border-bottom:1px solid var(--line);padding:14px 0;margin-bottom:10px}.fit-job button{font-size:14px;margin:3px}.fit-set input{padding:5px}.fit-set button{font-size:14px;color:var(--rose);background:var(--wash)}#stage{position:relative}#stage video{display:block;width:100%;border-radius:8px}#stage canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.movie-pick{margin:0;position:relative;display:grid;place-items:center;overflow:hidden;border-radius:8px;background:var(--tint);color:var(--green);font-size:16px;font-weight:bold}.movie-pick input{position:absolute;inset:0;opacity:0;margin:0;height:100%}#draftTasks,#progression,#motionStatus{white-space:pre-wrap;margin:10px 0;font-size:15px}#log details{padding:10px}#dailyBalance progress{display:block;height:10px}#energy label{min-width:0}#energy input{min-width:0;max-width:100%}'
document.head.append(fitStyle)
