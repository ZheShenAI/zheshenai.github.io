// V1.5 — all calculations are derived from the unlocked record set.
const fit={
 day:'',edit:null,task:null,draft:[],motion:null,
 reset(){this.day='';this.edit=this.task=null;this.draft=[];this.stop()},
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
  result.complete=!!data.closedDays?.[d]&&meals.length>0&&meals.every(r=>this.has(r,'kcal'))
  const s=data.energy
  const h=data.health19?.[d],use=h?.fullDay===true&&Number.isFinite(h.活动能量)&&h.活动能量>=0
  const resting=use&&!h.staleRest&&Number.isFinite(h.静息能量)&&h.静息能量>0
  const paired=resting?Math.round(h.静息能量+h.活动能量):0
  const device=paired?{...result,tdee:paired,source:'全天健康摘要',exercise:h.活动能量,rest:h.静息能量,gap:paired-result.kcal}:result
  if(!s)return device
  const age=+d.slice(0,4)-String(s.birth).slice(0,4)-Number(d.slice(5)<String(s.birth).slice(5))
  const weight=Number(data.rows.filter(r=>r.kind===2&&r.date<=d&&+r.weight>0).reverse().sort((a,b)=>b.date.localeCompare(a.date))[0]?.weight||s.w)
  const bmr=10*weight+6.25*data.height-5*age+(s.sex==='男'?5:-161)
  if(!(age>=18&&age<=110&&bmr>0&&data.height>=100&&weight>=25))return device
  const base=bmr*Number(String(s.activity).split('×')[1])
  const exercise=work.reduce((n,r)=>this.deviceKcal(r)?n+Number(r.activeKcal):n+Math.max(0,(Number(r.met??this.metFor(r.title))||1)-1)*3.5*weight/200*(+r.minutes||0),0)
  const tdee=use?(paired||Math.round(bmr+h.活动能量)):Math.round(base+exercise),target=tdee+Number(s.delta)
  if(use)return {...result,bmr:Math.round(bmr),tdee,target:Number.isFinite(target)&&target>0?target:null,source:paired?'全天健康摘要':'活动能量 + 估算基础代谢',exercise:h.活动能量,rest:paired?h.静息能量:null,gap:tdee-result.kcal}
  if(!Number.isFinite(target)||target<=0)return result
  return {...result,bmr:Math.round(bmr),exercise:Math.round(exercise),tdee,target,gap:tdee-result.kcal}
 },
 daily(d){
  const v=this.calc(d)
  const line=(label,k,target)=>{
   const val=this.sum(v.meals,k),incomplete=!v.meals.length||v.meals.some(r=>!this.has(r,k))
   return '<div class="fit-meter"><span>'+label+'</span><span>'+(v.meals.some(r=>this.has(r,k))?val:'—')+' / '+Math.round(target)+(incomplete?' · 未全':'')+'</span></div><progress aria-label="'+label+'" max="'+target+'" value="'+val+'"></progress>'
  }
  return '<section id="dailyBalance"><header><b>每日结算</b><input aria-label="结算日期" type="date" id="balanceDate" max="'+date()+'" value="'+esc(d)+'"></header>'+
   (data.health19?.[d]?.活动能量!=null&&!v.source?'<small>活动能量 '+Number(data.health19[d].活动能量)+' 千卡仅作展示。可在档案的苹果健康中确认全天数据。</small>':'')+
   (v.tdee?'<div class="fit-stats"><div>'+(v.rest?'静息能量':'基础代谢')+'<b>'+(v.rest??v.bmr)+'</b></div><div>总消耗<b>'+v.tdee+'</b></div><div>'+(v.complete&&v.gap<0?'盈余':'热量缺口')+'<b>'+(v.complete?Math.abs(v.gap):'待确认')+'</b></div></div>'+
   (v.source?'<small>kcal · '+v.source+'，活动能量 '+v.exercise+'。已排除活动系数和单次运动，结果为估计。</small>':
   '<small>kcal · '+(v.work.some(r=>this.deviceKcal(r))?'含设备单次记录 · ':'哲神估算 · ')+'总消耗含运动增量 '+v.exercise+'。按当前画像回算，均为估计。'+(v.work.some(r=>!this.deviceKcal(r)&&!Number(r.met??this.metFor(r.title)))?'未填强度的活动未计入消耗。':'')+'</small>')+
   (v.target?line('热量 kcal','kcal',v.target)+['protein','carbs','fat'].map((k,i)=>line(['蛋白质 g','碳水 g','脂肪 g'][i],k,v.target*data.energy[k]/100/[4,4,9][i])).join(''):'<p>设置代谢目标后可查看营养目标。</p>'+btn('fit:settings','设置代谢目标')):
   '<p>完善成人身高、体重和出生日期后自动估算基础代谢、每日总消耗和营养目标。</p>'+btn('fit:settings','设置代谢目标'))+
   '<p>'+[...new Set(['早餐','午餐','晚餐','加餐','未分类',...v.meals.map(m=>m.slot||'未分类')])].map(s=>{
    const a=v.meals.filter(m=>(m.slot||'未分类')===s),known=a.filter(m=>this.has(m,'kcal'))
    return !a.length?'':esc(s)+' '+(!known.length?'热量未填':this.sum(known,'kcal')+' kcal'+(known.length<a.length?'（未全）':''))
   }).filter(Boolean).join(' · ')+'</p>'+
   (v.meals.length&&v.meals.every(r=>this.has(r,'kcal'))?btn('fit:close',v.complete?'已记全 · 撤销确认':'确认当天饮食已记全'):'<small>餐食与热量记全后才能确认全天缺口。</small>')+'</section>'
 },
 report(d){
  const end=new Date(d+'T12:00:00Z')
  const monday=new Date(end);monday.setUTCDate(end.getUTCDate()-(end.getUTCDay()+6)%7)
  const range=(label,start)=>{
   const days=[]
   for(let t=new Date(start+'T12:00:00Z');t<=end;t.setUTCDate(t.getUTCDate()+1))days.push(this.calc(t.toISOString().slice(0,10)))
   const ok=days.filter(x=>x.complete),known=ok.filter(x=>x.tdee),sum=k=>this.sum(days,k)
   return '<h2>'+label+' · '+start.slice(5)+' 至 '+d.slice(5)+'</h2><p>运动 '+days.filter(x=>x.work.length).length+' 天，共 '+sum('minutes')+' 分钟。训练容量 '+sum('volume')+' kg·次。</p><p>饮食有记录 '+days.filter(x=>x.meals.length).length+' 天，确认完整 '+ok.length+' 天。'+(ok.length?'完整日平均摄入 '+Math.round(this.sum(ok,'kcal')/ok.length)+' kcal。':'')+(known.length?'可结算 '+known.length+' 天，累计净缺口 '+this.sum(known,'gap')+' kcal（负值为盈余）。':'')+'</p>'
  }
  return '<details id="reports"><summary>自动周报与月报</summary><p>跟随结算日期，每次打开或修改后重算。</p>'+range('周报',monday.toISOString().slice(0,10))+range('月报',d.slice(0,7)+'01')+'</details>'
 },
 setRow(s={}){
  return '<div class="fit-set">'+this.n('kg','外加总重 kg',s.kg??0,0,1500)+this.n('reps','次数',s.reps,1,1000,1)+btn('fit:minus','移除')+'</div>'
 },
 training(){
  return '<details id="library"><summary>动作库 · 选择动作</summary>'+Object.entries(this.moves).map(([name,tip],i)=>'<div class="fit-move">'+btn('fit:move:'+i,name)+'<small>'+tip+'</small></div>').join('')+'</details>'+
  general17.custom('title','活动名称','',general17.suggestions(1,'title',[]))+'<div class="grid">'+field('minutes','时长（分钟）','number','','min=1 max=1440 required')+field('met','强度 MET（选填）','number','','min="1" max="25" step="any"')+'</div>'+field('activeKcal','本次动态卡路里（千卡，选填）','number','','min="0" max="30000" step="any"')+'<small>可填手表记录的本次活动能量，请勿填总卡路里。留空按强度和时长估算，强度未知则跳过。已采用全天活动能量时不重复累加。</small>'+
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
 jobs(){return Array.isArray(data.jobs)?data.jobs:[]},
 description(t){return [t.type==='train'&&t.minutes?t.minutes+' 分钟':'',t.type==='train'&&t.sets?t.sets+' 组 × '+t.reps+' 次':'',t.detail].filter(Boolean).join(' · ')},
 jobList(){
  const jobs=this.jobs()
  return '<details id="jobs" '+(jobs.some(t=>!t.done&&t.date<=date())?'open':'')+'><summary>计划任务 · '+jobs.filter(t=>!t.done).length+' 项待办</summary>'+
   (jobs.length?jobs.map((t,i)=>'<div class="fit-job"><b>'+esc(t.date)+' · '+esc(t.title)+'</b><p>'+esc(this.description(t))+'</p>'+(t.done?btn('fit:undo:'+i,'已完成 · 重开'):btn('fit:start:'+i,t.type==='review'?'打开复盘':'开始记录')+btn('fit:done:'+i,'标为完成'))+btn('fit:remove:'+i,'删除任务')+'</div>').join(''):'<p>可手动安排任务，保存在这台设备上。</p>')+
   '<details id="manual17"><summary>＋ 手动添加任务</summary><form id="localJob17">'+field('date','计划日期','date',date(),'required')+
   '<label>任务类型<select name="type"><option value="meal">饮食</option><option value="train">活动</option><option value="body">身体与睡眠</option><option value="review">查看周报与月报</option></select></label>'+
   field('title','任务名称','text','','required maxlength="80"')+field('minutes','活动时长（分钟，选填）','number','','min=1 max=1440')+field('detail','备注（选填）','text','','maxlength="400"')+submit('保存到本机')+'</form></details>'+
   (data.ai?btn('fit:planner','借助 AI 制定计划'):'')+'</details>'
 },
 async localJob(f){
  if(!f.title.trim())throw Error('请填写任务名称')
  const job={...f,title:f.title.trim(),id:crypto.randomUUID(),done:false}
  await save({...data,jobs:[...this.jobs(),job]})
  draw(0);general17.reveal('jobs')
 },
 planner(){
  return '<details id="planner"><summary>AI 训练计划与任务</summary><form id="planForm"><label>目标、可用器械与限制<textarea required maxlength="700" rows="3" name="goalText" placeholder="例如：每周两次居家训练，只有哑铃"></textarea></label>'+
  this.options('mode','生成内容',['七天训练计划','应用内任务'])+check('motion','附带近七天训练和组数')+check('target','附带运动目标')+check('bodyStats','附带身体与睡眠')+check('memory','附带个人记忆')+
  submit('预览并生成草稿')+'</form><div id="draftTasks"></div></details>'
 },
 async makePlan(f){
  this.draft=[]
  const area=document.querySelector('#draftTasks');area.textContent=''
  const prompt=coachContext(f)+(f.memory?'\n个人偏好 '+JSON.stringify(data.preferences||[] ):'')+
   '\n任务：'+f.mode+'。今天为第0天。仅输出JSON数组，1至7项。示例 [{"day":0,"type":"train","title":"深蹲","minutes":15,"sets":2,"reps":8,"detail":"安排与休息说明"}]。day为0至6的整数。type仅可用'+
   (f.mode==='七天训练计划'?'train，每项一个动作，计划留出休息日':'train运动、meal饮食、body身体记录、review复盘')+
   '。每个train需分钟数1至180，组数0至8，每组次数1至50，有氧组数和次数均为0。不要指定负重。有疼痛或明显风险时不要安排训练。不得声称已执行。用户需求：'+f.goalText
  const answer=await reviewed([{role:'user',content:prompt}])
  if(!answer)return
  let items
  try{items=JSON.parse(answer.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi,''))}catch{}
  const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max
  if(!Array.isArray(items)||!int(items.length,1,7)||!items.every(t=>t&&int(t.day,0,6)&&['train','meal','body','review'].includes(t.type)&&typeof t.title==='string'&&t.title.trim()&&t.title.length<=80&&typeof t.detail==='string'&&t.detail.length<=400&&
   (t.type==='train'?int(t.minutes,1,180)&&int(t.sets,0,8)&&int(t.reps,t.sets?1:0,50):f.mode!=='七天训练计划'))){
   area.textContent='未创建任务。模型没有返回可用的计划，请核对建议：'+answer.slice(0,1200);return
  }
  this.draft=items.map(t=>({id:crypto.randomUUID(),date:date(t.day),title:t.title,type:t.type,detail:t.detail,minutes:t.minutes,sets:t.sets,reps:t.reps,done:false})).sort((a,b)=>a.date.localeCompare(b.date))
  area.innerHTML='<h2>核对计划</h2>'+this.draft.map((t,i)=>check('job'+i,esc(t.date+' · '+t.title+' · '+({train:'运动',meal:'饮食',body:'身体',review:'复盘'})[t.type]+(t.type==='train'?' '+t.minutes+' 分钟 '+(t.sets?t.sets+' 组 × '+t.reps+' 次':''):'')+'　'+t.detail))).join('')+btn('fit:accept','创建勾选的任务')
  area.scrollIntoView({block:'center'})
 },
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
  const jobs=this.jobs().map(t=>t.id===this.task?{...t,done:true}:t)
  await save({...data,rows,closedDays,jobs})
  this.edit=this.task=null;draw(3)
 },
 hydrate(){
  const form=document.querySelector('#log')
  if(!form)return
  const r=this.edit!=null?data.rows[this.edit]:null,t=this.jobs().find(t=>t.id===this.task)
  if(r){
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
    document.querySelector('#lifting').open=!!this.sets(r).length
   }
  }else if(t){
   form.insertAdjacentHTML('afterbegin','<p>计划 · '+esc(t.title+'　'+this.description(t))+'。请填写实际完成情况。</p>')
   if(kind===1){
    form.elements.title.value=t.title;form.elements.met.value=this.metFor(t.title)
    if(t.sets){
     document.querySelector('#lifting').open=true
     form.elements.repGoal.value=t.reps
     form.elements.gear.placeholder='按实际情况逐组填写'
    }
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
 rowText(r){
  return (r.slot?'<p>'+esc(r.slot)+'</p>':'')+(this.sets(r).length?'<p>'+esc(r.gear)+' · '+this.sets(r).map(s=>Number(s.kg)+' kg × '+Number(s.reps)).join('，')+'<br>容量 '+Math.round(this.volume(r)*10)/10+' kg·次</p>':'')+(r.pain?'<p>有不适记录</p>':'')
 },
 async action(a,el){
  const [,cmd,id]=a.split(':'),i=Number(id),jobs=this.jobs().slice(),t=jobs[i]
  if(cmd==='applyCount'){
   const f=document.querySelector('#log'),name=el.dataset.move,count=Number(el.dataset.count)
   if(!f||!Number.isInteger(count)||count<1||count>1000||!Object.hasOwn(this.moves,name))return
   if(f.elements.title.value.trim()&&f.elements.title.value.trim()!==name)throw Error('当前运动名称不同，请先核对记录，避免混入其他动作。')
   if(!f.elements.title.value.trim())f.elements.met.value=this.metFor(name)
   f.elements.title.value=name
   document.querySelector('#lifting').open=true
   const rows=document.querySelector('#setRows')
   rows.insertAdjacentHTML('beforeend',this.setRow({reps:count}))
   el.remove();this.progression()
   rows.lastElementChild.scrollIntoView({block:'center'});return
  }
  if(cmd==='close'){
   const d=this.day||date(),closedDays={...data.closedDays,[d]:!data.closedDays?.[d]}
   await save({...data,closedDays});draw(0);document.querySelector('#dailyBalance')?.scrollIntoView();return
  }
  if(cmd==='settings'||cmd==='planner'){
   draw(cmd==='settings'?4:2)
   const section=document.querySelector(cmd==='settings'?'#energy':'#planner')
   section.open=true;section.scrollIntoView();return
  }
  if(cmd==='edit'){this.edit=i;kind=data.rows[i].kind;draw(1);return}
  if(cmd==='move'){
   const f=document.querySelector('#log'),name=Object.keys(this.moves)[i]
   f.elements.title.value=name;f.elements.met.value=this.metFor(name)
   document.querySelector('#library').open=false
   document.querySelector('#lifting').open=!Object.hasOwn(this.mets,name)
   this.progression();return
  }
  if(cmd==='plus'||cmd==='minus'){
   if(cmd==='minus')el.closest('.fit-set').remove()
   else document.querySelector('#setRows').insertAdjacentHTML('beforeend',this.setRow())
   this.progression();return
  }
  if(cmd==='accept'){
   const selected=this.draft.filter((t,i)=>document.querySelector('#draftTasks [name=job'+i+']')?.checked)
   if(!selected.length)throw Error('至少勾选一项')
   jobs.push(...selected)
  }else if(cmd==='start'){
   if(t.type==='review'){
    jobs[i]={...t,done:true};await save({...data,jobs});this.day=t.date>date()?date():t.date;draw(0);general17.reveal('reports');return
   }
   this.task=t.id;kind=['meal','train','body'].indexOf(t.type);draw(1);return
  }else if(cmd==='remove'){
   if(!confirm('删除这项任务？已保存的健康记录不变。'))return
   jobs.splice(i,1)
  }else if(cmd==='done'||cmd==='undo')jobs[i]={...t,done:cmd==='done'}
  else return
  await save({...data,jobs});this.draft=[];draw(0);general17.reveal('jobs')
 }
})


Object.assign(fit,{
 studio(){
  return '<details id="studio"><summary>动作分析 · 视频与实时镜头</summary><p>单人侧面入镜，固定手机，四肢完整可见。只在本机处理，不保存视频。首次启动需联网加载约 21 MB，MediaPipe 可能收集性能与使用指标。</p>'+
   this.options('pattern','动作',['深蹲','弯举','俯卧撑'])+
   '<div class="grid">'+btn('cam:live','启动摄像头')+'<label class="movie-pick">分析视频<input type="file" accept="video/*" id="movie"></label></div>'+
   '<div hidden id="stage"><video playsinline muted></video><canvas></canvas></div><p id="motionStatus" role="status">仅作二维角度提示，无法判断负重安全。疼痛时请停止。</p>'+btn('cam:stop','停止分析')+'</details>'
 },
 stop(message){
  const m=this.motion
  if(!m)return
  this.motion=null;clearTimeout(m.timer);clearTimeout(m.guard)
  m.worker?.terminate()
  m.stream?.getTracks().forEach(t=>t.stop())
  m.v.onended=m.v.onerror=null;m.v.pause();m.v.srcObject=null;m.v.removeAttribute('src');m.v.load()
  if(m.url)URL.revokeObjectURL(m.url)
  m.box.hidden=true;m.select.disabled=false
  m.status.textContent=message||'已停止 · '+this.summary(m)
  if(m.count>0&&m.count<=1000&&(!message||message.startsWith('视频结束'))){
   m.status.insertAdjacentHTML('beforeend',btn('fit:applyCount','填入一组 · '+m.pattern+' '+m.count+' 次'))
   const button=m.status.lastElementChild
   button.dataset.move=m.pattern;button.dataset.count=m.count
   m.status.append('请核对次数、外加重量和总时长，再保存记录。')
  }
 },
 summary(m){
  return m.samples?'识别 '+m.count+' 次 · '+m.joint+'角 '+m.min+'°–'+m.max+'° · 有效采样 '+m.samples+' 帧。'+(m.fast?'有动作较快，请放慢节奏。':'')+(m.drift?'注意躯干稳定，核对拍摄角度。':''):'未识别到连续清晰的关节点，请检查光线与机位。'
 },
 async start(file){
  this.stop()
  const panel=document.querySelector('#studio'),v=panel.querySelector('video'),select=panel.querySelector('select')
  const m=this.motion={v,select,box:panel.querySelector('#stage'),status:panel.querySelector('#motionStatus'),canvas:panel.querySelector('canvas'),pattern:select.value,joint:select.value==='深蹲'?'膝':'肘',samples:0,min:180,max:0,count:0}
  select.disabled=true;m.box.hidden=false;m.status.textContent='加载本机动作识别模型…'
  const current=()=>this.motion===m
  const bad=msg=>{if(current())this.stop(msg)}
  const error=()=>bad('模型或视频加载失败，请联网重试，或换用支持 WebAssembly 的浏览器和 MP4 视频。')
  try{
   m.worker=new Worker('./motion-worker.js')
   m.worker.onerror=error
   m.guard=setTimeout(error,90000)
   const tick=async()=>{
    if(!current())return
    if(v.ended)return this.stop('视频结束 · '+this.summary(m))
    if(v.readyState<2||m.last===v.currentTime){m.timer=setTimeout(tick,60);return}
    m.last=v.currentTime
    const scale=Math.min(1,640/Math.max(v.videoWidth,v.videoHeight))
    const tmp=m.buffer||(m.buffer=document.createElement('canvas'))
    tmp.width=Math.round(v.videoWidth*scale);tmp.height=Math.round(v.videoHeight*scale)
    try{
     tmp.getContext('2d').drawImage(v,0,0,tmp.width,tmp.height)
     const image=await createImageBitmap(tmp)
     if(!current()){image.close();return}
     m.worker.postMessage({image,time:Math.floor(performance.now())},[image])
    }catch{error()}
   }
   m.worker.onmessage=async({data:r})=>{
    if(!current())return
    if(r.error)return error()
    if(r.ready){
     clearTimeout(m.guard)
     try{
      v.onerror=error;v.muted=true
      if(file){m.url=URL.createObjectURL(file);v.src=m.url;v.playbackRate=.75}
      else{
       const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640}},audio:false})
       if(!current()){stream.getTracks().forEach(t=>t.stop());return}
       m.stream=stream;v.srcObject=stream
      }
      v.onended=()=>{if(current())this.stop('视频结束 · '+this.summary(m))}
      await v.play()
      if(!current())return
      m.status.textContent='正在识别，请保持侧面入镜。'
      tick()
     }catch{bad(file?'视频无法播放，请换用 MP4。':'无法使用摄像头，请允许相机权限或选择视频。')}
    }else{
     this.frame(m,r.points)
     m.timer=setTimeout(tick,55)
    }
   }
   m.worker.postMessage({start:true})
  }catch{error()}
 },
 frame(m,points){
  const c=m.canvas,w=c.width=m.v.videoWidth,h=c.height=m.v.videoHeight,ctx=c.getContext('2d')
  const ids=m.pattern==='深蹲'?[23,25,27]:m.pattern==='俯卧撑'?[11,13,15,23,27]:[11,13,15,23]
  const score=i=>Math.min(...ids.map(k=>points[k+i]?.visibility||0))
  const side=score(0)>=score(1)?0:1
  if(score(side)<.62||ids.some(k=>{const p=points[k+side];return p.x<0||p.x>1||p.y<0||p.y>1})){
   m.status.textContent='请侧对镜头、后退一些，确保关节无遮挡。';m.phase=null;return
  }
  const [a,b,d,e,f]=ids.map(k=>[points[k+side].x*w,points[k+side].y*h])
  const angle=(a,b,c)=>{
   const t=Math.abs(Math.atan2(a[1]-b[1],a[0]-b[0])-Math.atan2(c[1]-b[1],c[0]-b[0]))*180/Math.PI
   return Math.round(Math.min(t,360-t))
  }
  const value=angle(a,b,d)
  m.min=Math.min(value,m.min);m.max=Math.max(value,m.max);m.samples++
  const t=m.v.currentTime
  let hint='平稳控制，保持舒适范围。'
  if(value>150&&m.phase!=='up'){
   if(m.phase==='down'){
    m.count++
    if(t-m.since<1)m.fast=true
   }
   m.phase='up';m.since=t
  }
  if(value<(m.pattern==='弯举'?75:110)&&m.phase==='up')m.phase='down'
  if(m.pattern==='俯卧撑'&&angle(a,e,f)<150){m.drift=true;hint='髋部偏离肩踝连线，检查躯干是否稳定。'}
  else if(m.pattern==='弯举'&&angle(b,a,e)>35){m.drift=true;hint='大臂偏离躯干，减少摆动。'}
  else if(m.pattern==='深蹲'&&Math.abs(d[0]-b[0])>Math.abs(d[1]-b[1]))hint='小腿投影倾斜较大，请检查脚跟和机位。'
  else if(m.fast)hint='动作偏快，尝试放慢节奏。'
  ctx.strokeStyle='#12c995';ctx.fillStyle='#ff4387';ctx.lineWidth=Math.max(3,w/180);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.lineTo(...d);ctx.stroke()
  for(const v of [a,b,d]){ctx.beginPath();ctx.arc(...v,w/75,0,Math.PI*2);ctx.fill()}
  m.status.textContent=m.joint+'角 '+value+'° · '+m.count+' 次 · '+hint
 }
})
document.addEventListener('visibilitychange',()=>{if(document.hidden)fit.stop()})
window.addEventListener('pagehide',()=>fit.stop())
document.addEventListener('toggle',e=>{if(e.target.id==='studio'&&!e.target.open)fit.stop()},true)
document.addEventListener('change',e=>{
 if(e.target.id==='balanceDate'&&e.target.value&&e.target.value<=date()&&e.target.value>='1900-01-01'){
  fit.day=e.target.value;draw(0);general17.reveal('dailyBalance')
 }
 if(e.target.id==='movie'&&e.target.files[0]){fit.start(e.target.files[0]);e.target.value=''}
})
document.addEventListener('input',e=>{if(e.target.closest('#log'))fit.progression()})
const fitStyle=document.createElement('style')
fitStyle.textContent='#dailyBalance header input{width:56%;margin:0} .fit-stats,.fit-set{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-items:center}.fit-stats{margin:12px 0;background:linear-gradient(115deg,var(--wash),var(--ice));border-radius:10px;padding:12px 6px;text-align:center;font-size:13px}.fit-stats b{display:block;font-size:19px;color:var(--rose)}.fit-meter,.fit-move{display:flex;align-items:center;gap:10px;justify-content:space-between;margin-top:8px;font-size:14px}.fit-move button{min-width:34%;padding:6px}.fit-move small{flex:1}.fit-job{border-bottom:1px solid var(--line);padding:14px 0;margin-bottom:10px}.fit-job button{font-size:14px;margin:3px}.fit-set input{padding:5px}.fit-set button{font-size:14px;color:var(--rose);background:var(--wash)}#stage{position:relative}#stage video{display:block;width:100%;border-radius:8px}#stage canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.movie-pick{margin:0;position:relative;display:grid;place-items:center;overflow:hidden;border-radius:8px;background:var(--tint);color:var(--green);font-size:16px;font-weight:bold}.movie-pick input{position:absolute;inset:0;opacity:0;margin:0;height:100%}#draftTasks,#progression,#motionStatus{white-space:pre-wrap;margin:10px 0;font-size:15px}#log details{padding:10px}#dailyBalance progress{display:block;height:10px}#energy label{min-width:0}#energy input{min-width:0;max-width:100%}'
document.head.append(fitStyle)
