const main=document.querySelector('main'),err=document.querySelector('#err')
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const date=(n=0)=>{let d=new Date();d.setDate(d.getDate()+n);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
const kinds=['饮食','运动','身体','照片'],tabs=['首页','记录','哲神','档案','我的']
let db,box,key,data,page=0,kind=0,link,busy=false,stamp
const random=n=>crypto.getRandomValues(new Uint8Array(n))
const enc=new TextEncoder()
async function derive(p,s){
 const seed=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',iterations:600000,hash:'SHA-256',salt:s},seed,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function unlock(bytes,p){
 const k=await derive(p,bytes.slice(0,16))
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(16,28)},k,bytes.slice(28))
 const d=JSON.parse(new TextDecoder().decode(plain))
 if(d?.v!==13||!Array.isArray(d.rows))throw Error('请使用哲神手机加密包')
 for(const r of d.rows){
  if(!r||![0,1,2,3].includes(r.kind)||typeof r.date!=='string'||(r.pictures!=null&&!Array.isArray(r.pictures)))throw Error('记录格式不正确，未导入')
  if((r.photo!=null&&!isPicture(r.photo))||r.pictures?.some(x=>!isPicture(x?.src)))throw Error('照片格式不正确，未导入')
 }
 return [k,d]
}
async function save(d,k=key,s=box?.slice(0,16)||random(16)){
 const iv=random(12),cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,enc.encode(JSON.stringify(d)))
 const bytes=new Uint8Array(28+cipher.byteLength);bytes.set(s);bytes.set(iv,16);bytes.set(new Uint8Array(cipher),28)
 return storeVault(bytes,k,d)
}
async function storeVault(bytes,k,d){
 const rev=crypto.randomUUID()
 await new Promise((ok,no)=>{
  const tx=db.transaction('vault','readwrite'),v=tx.objectStore('vault'),r=v.get('current')
  r.onsuccess=()=>{if(r.result?.rev!==stamp){tx.abort();return}v.put({rev,bytes},'current')}
  tx.oncomplete=ok;tx.onabort=()=>no(Error('保存失败。请检查空间或重新打开最新档案。'))
 })
 stamp=rev;box=bytes;data=d;key=k
}
function fail(e){err.textContent=e.name==='OperationError'?'密码不正确或备份损坏':e.message}
async function init(){
 if(!window.isSecureContext||!crypto.subtle)throw Error('请在 Safari 中使用 HTTPS 地址打开。')
 const req=indexedDB.open('zhe13',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('vault')
 db=await new Promise((ok,no)=>{req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error)})
 const r=db.transaction('vault').objectStore('vault').get('current')
 r.onsuccess=()=>{box=r.result?.bytes;stamp=r.result?.rev;login()}
 r.onerror=()=>fail(r.error)
 const status=msg=>{const t=document.querySelector('#ready');if(t)t.textContent=msg}
 if(!navigator.serviceWorker){status('当前浏览器不支持离线安装，请使用 Safari');return}
 try{
  await navigator.serviceWorker.register('./sw.js', {scope:'./'})
  await navigator.serviceWorker.ready
  if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}))
  offline=true;status('离线资源已就绪')
 }catch{status('离线安装失败，请联网后重新打开哲神。')}
}
let offline=false
const field=(n,l,t='text',v='',x='')=>'<label>'+l+'<input name="'+n+'" type="'+t+'" value="'+esc(v)+'" '+x+'></label>'
const num=(n,l,m,v='',lo=0)=>field(n,l,'number',v,'step="any" min="'+lo+'" max="'+m+'"')
const btn=(a,l)=>'<button type="button" data-a="'+a+'">'+l+'</button>'
const submit=l=>'<button class="go">'+l+'</button>'
const mascot=pose=>'<img class="mascot" src="chibi_'+pose+'.webp" alt="">'
function login(){
 const ios=/iPhone|iPad/.test(navigator.userAgent)
 if(ios&&!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches&&!box){
  main.innerHTML='<small>神也怕哲神　·　iPhone</small><article>'+mascot('wave')+'<h1>添加到主屏幕</h1><p>先安装，再导入或新建档案</p></article><section><h2>在 Safari 中操作</h2><p>1　点分享，选择「添加到主屏幕」。</p><p>2　打开「作为网页 App 打开」，点添加。</p><p>3　从主屏幕打开「哲神」，等到离线资源就绪。</p></section><p>请从主屏幕打开后创建档案或恢复备份。主屏幕和 Safari 的数据可能互相独立。</p><small id="ready">准备离线资源中…</small>'
  return
 }

 main.innerHTML='<small>神也怕哲神　·　V1.3</small><article>'+mascot('full')+'<h1>我的健康日记</h1><p>档案在本机加密保存<br>无需登录云端</p></article>'+(box?'':restore())+'<section><form autocomplete="off" id="entry">'+field('pw',box?'档案密码':'设置档案密码（至少 10 位）','password','','required minlength="10"')+(box?'':field('again','再次输入密码','password','','required')+'<p>请用独立密码，遗忘后无法找回。清理网站数据或换机前请先备份。</p>')+submit(box?'解锁':'创建本机档案')+'</form></section>'+(box?restore():'')+'<small id="ready">'+(offline?'离线资源已就绪':'首次打开请保持联网，等待离线资源就绪')+'</small>'
}
function restore(){
 return '<details><summary>导入旧版档案或换机备份</summary><p>电脑端请选择「导出手机加密包」。旧手机请到「我的」导出。</p><p>微信收到后，点右上角「…」→ 分享 → 存储到文件 → 我的 iPhone。</p><form autocomplete="off" id="restore">'+field('file','选择 .z13 加密包','file','','required')+field('pw','导出时设置的密码','password','','required minlength="10"')+submit('核对记录和照片')+'</form><small>仅在本机解密。确认后才会写入。</small></details>'
}
const isPicture=src=>typeof src==='string'&&src.startsWith('data:image/jpeg;base64,')
function gallery(row){
 const images=row.photo?[{src:row.photo,label:row.photoLabel},...(row.pictures||[])]:row.pictures||[]
 return images.filter(im=>isPicture(im.src)).map(im=>(im.label?'<small>'+esc(im.label)+'</small>':'')+'<img loading="lazy" class="photo" src="'+esc(im.src)+'" alt="记录照片">').join('')
}
function profileSummary(){
 const fields=[data.sex==='male'?'男':data.sex==='female'?'女':'',data.birthDate,data.weightKg?data.weightKg+' kg':'',({sedentary:'久坐',light:'轻度活动',moderate:'中度活动'})[data.activityLevel]]
 return fields.some(Boolean)?'<p>迁移时画像 · '+esc(fields.filter(Boolean).join(' · '))+'</p>':''
}
const group=()=>'<div class="grid">'+kinds.map((x,i)=>btn('k'+i,'＋ '+x)).join('')+'</div>'
function draw(p=page){
 page=p;err.textContent='';if(link)URL.revokeObjectURL(link)
 const rows=data.rows,week=rows.filter(r=>r.date>=date(-6)&&r.date<=date()),today=week.filter(r=>r.date===date())
 const total=(a,k)=>Math.round(a.reduce((s,r)=>s+(+r[k]||0),0)*10)/10
 const days=new Set(week.filter(r=>r.kind===1).map(r=>r.date)).size
 const goal=Number(data.goal)||3,meals=today.filter(r=>!r.kind)
 const tip=!today.some(r=>r.kind===2)?'今天还没记录身体状态，可以先记体重或睡眠。':!meals.length?'今天还没有饮食记录。':days>=goal?'近七天的运动天数已达到目标。':'近七天距目标还差 '+(goal-days)+' 个运动日。'
 const progress='<section><h2>近七天运动　'+days+' / '+goal+' 天</h2><progress value="'+days+'" max="'+goal+'"></progress><small>累计 '+total(week,'minutes')+' 分钟 · 按记录日期去重</small></section>'
 let h='<header><small>哲神　/　'+date()+'</small>'+btn('lock','锁定')+'</header><h1>'+['今日概览','记录'+kinds[kind],'哲神观察','个人档案','我的设置'][p]+'</h1>'
 if(!p)h+='<article>'+mascot('ok')+'<h2>'+esc(data.name||'今天好')+'</h2><p>'+tip+'</p></article><div class="grid">'+[['kcal','热量 · kcal'],['protein','蛋白质 · g']].map(([k,l])=>'<section><small>'+l+'</small><strong>'+(meals.some(r=>r[k]!==''&&r[k]!=null)?total(meals,k):'—')+'</strong><small>今日已填合计</small></section>').join('')+'</div>'+progress+group()
 if(p===1)h+=group()+(kind===3?'<section class="hint">'+mascot('camera')+'<div><b>记录身材变化</b><p>尽量保持同样的光线和角度。照片在本机加密保存。</p></div></section>':'')+'<section><form autocomplete="off" id="log">'+field('date','记录日期','date',date(),'required max="'+date()+'"')+[
 field('title','餐食名称','text','','required maxlength="80"')+num('kcal','热量（kcal）',20000)+num('protein','蛋白质（g）',1000),
 field('title','运动名称','text','','required')+field('minutes','时长（分钟）','number','','min=1 max=1440 required'),
 num('weight','体重（kg）',1000,'',0.1)+num('waist','腰围（cm）',500,'',1)+num('sleep','睡眠（小时）',24)+num('fatigue','疲劳（1 轻至 5 重）',5,'',1),
 '<label>角度<select name="title"><option>正面</option><option>侧面</option><option>背面</option><option>其他</option></select></label>'
 ][kind]+([0,3].includes(kind)?field('pic','照片 · 本机压缩保存','file','','accept="image/*" '+(kind===3?'required':'')):'')+field('note','备注（选填）')+submit('保存记录')+'</form></section>'
 if(p===2){
 const tired=new Set(week.filter(r=>+r.fatigue>=4).map(r=>r.date)).size
 h+='<article>'+mascot('typing')+'<h2>本地分析</h2><p>'+tip+'</p></article>'+progress+'<section>近七天有 '+new Set(week.filter(r=>r.kind===0).map(r=>r.date)).size+' 天记录饮食。<p>'+(tired>=2?'有 '+tired+' 天疲劳评分达到 4 分，请核对恢复情况。':'疲劳高分记录不足两天，暂不判断趋势。')+'</p>'+btn('4','调整目标')+'</section><small>打开时根据记录计算，未调用在线模型。</small>'
 }

 if(p===3)h+='<p>共 '+rows.length+' 条</p><div id="history"></div>'+btn('more','查看更多')
 if(p===4){
 link=URL.createObjectURL(new Blob([box],{type:'application/octet-stream'}))
 h+='<section><form autocomplete="off" id="profile">'+profileSummary()+field('name','昵称','text',data.name)+num('height','身高（cm）',260,data.height,1)+field('goal','近七天运动目标（天）','number',goal,'required min=1 max=7')+submit('保存目标与画像')+'</form></section><section><div class="hint">'+mascot('serious')+'<h2>数据安全</h2></div><p>包含当前全部记录和照片。新手机导入后，用当前档案密码解锁。每次导出只包含当时的数据。</p><a download="哲神-'+date()+'.z13" href="'+link+'">导出加密包（备份或换机）</a></section>'+restore()+'<details><summary>导入 V1.2 健康摘要</summary><p>选择电脑版「系统设置 → 数据管理」导出的明文 JSON。导入餐食、运动、训练组、身体指标和身高，不含原图。请妥善保管原文件。</p><form autocomplete="off" id="import">'+field('file','健康摘要','file','','required accept=".json"')+submit('预览导入数量')+'</form></details><small id="ready">'+(offline?'离线资源已就绪':'尚未确认离线资源')+'</small>'
 }
 main.innerHTML=h+'<nav>'+tabs.map((t,i)=>btn(i,t)).join('')+'</nav>'
 main.querySelectorAll('nav button')[p].className='on'
 if(p===3){ordered=rows.map((r,i)=>({...r,i})).reverse().sort((a,b)=>b.date.localeCompare(a.date));more()}
 scrollTo(0,0)
}
let ordered=[]
function more(){
 const labels={kcal:'kcal',protein:'g 蛋白质',minutes:'分钟',weight:'kg 体重',waist:'cm 腰围',sleep:'小时睡眠',fatigue:'分疲劳'}
 document.querySelector('#history').insertAdjacentHTML('beforeend',ordered.splice(0,15).map(r=>'<section><small>'+esc(r.date||'日期待核对')+' · '+kinds[r.kind]+'</small><h2>'+esc(r.title)+'</h2>'+Object.entries(labels).filter(([k])=>r[k]!=null&&r[k]!=='').map(([k,u])=>esc(r[k])+' '+u).join('　')+'<p>'+esc(r.note)+'</p>'+gallery(r)+'<button class="danger" data-a="d'+r.i+'">删除</button></section>').join(''))
 main.querySelector('[data-a=more]').hidden=!ordered.length
}
async function photo(file){
 const img=new Image(),url=URL.createObjectURL(file)
 try{
 img.src=url;await img.decode()
 const c=document.createElement('canvas'),scale=Math.min(1,1280/Math.max(img.width,img.height))
 c.width=img.width*scale;c.height=img.height*scale;c.getContext('2d').drawImage(img,0,0,c.width,c.height)
 const value=c.toDataURL('image/jpeg',.78)
 if(!value.startsWith('data:image/jpeg'))throw Error('照片处理失败')
 return value
 }finally{URL.revokeObjectURL(url)}
}
function convert(r){
 const rows=[]
 const add=(kind,date,title,rest)=>{if(!/^\d{4}-\d\d-\d\d$/.test(date))throw Error('日期异常');rows.push({kind,date,title,...rest})}
 for(const m of r.meals)add(0,m.localDate,m.description||m.slot,{kcal:m.currentEstimate?.estimate?.bestKcal,protein:m.proteinG})
 for(const e of r.exercises)add(1,e.localDate,e.name||e.category,{minutes:e.durationMin})
 for(const s of r.sets||[])if(s.是否完成!=='否'&&+s.次数>0)add(1,s.日期,s.动作,{note:(s.重量_kg?s.重量_kg+' kg · ':'')+s.次数+' 次'})
 for(const [d,v] of Object.entries(r.days||{}))if(v.体重_kg||v.腰围_cm||v.睡眠时长_h||v.主观疲劳_1至5||v.身体备注)add(2,d,'身体记录',{weight:v.体重_kg,waist:v.腰围_cm,sleep:v.睡眠时长_h,fatigue:v.主观疲劳_1至5,note:v.身体备注})
 return rows
}
async function submitForm(form){
 const f=Object.fromEntries(new FormData(form))
 if(form.id==='entry'){
 if(box)[key,data]=await unlock(box,f.pw)
 else{
 if(f.pw!==f.again)throw Error('两次输入不一致')
 const salt=random(16);await save({v:13,rows:[]},await derive(f.pw,salt),salt)
 }
 navigator.storage?.persist?.().catch(()=>{})
 return draw(0)
 }
 if(form.id==='restore'){
 if(!f.file.size||/\.(zhe|json)$/i.test(f.file.name))throw Error('请选择 .z13 文件。电脑版请用「导出手机加密包」。')
 err.textContent='正在本机解密核对…'
 const bytes=new Uint8Array(await f.file.arrayBuffer()),[k,d]=await unlock(bytes,f.pw)
 const counts=kinds.map((_,i)=>d.rows.filter(r=>r.kind===i).length)
 const photos=d.rows.reduce((n,r)=>n+Number(!!r.photo)+(r.pictures?.length||0),0)
 err.textContent=''
 const summary='共 '+d.rows.length+' 条记录，'+photos+' 张照片。\n餐食 '+counts[0]+' · 身体与睡眠 '+counts[2]+' · 运动 '+counts[1]+' · 独立照片 '+counts[3]
 if(!confirm(summary+'\n导入后用这个包的密码解锁。'+(box?'\n注意：将替换本机档案，不合并。请先备份，确认继续？':'\n确认导入？')))return
 await storeVault(bytes,k,d)
 navigator.storage?.persist?.().catch(()=>{})
 return draw(0)
 }
 if(form.id==='profile'){await save({...data,...f});return draw(0)}
 if(form.id==='import'){
 const raw=await f.file.text(),r=JSON.parse(raw).records
 if(!Array.isArray(r?.meals)||!Array.isArray(r?.exercises))throw Error('请选择 V1.2 健康摘要')
 const rows=convert(r),id=String(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(raw))))
 if(data.imported)throw Error('已导入过一份摘要，避免重复计入。')
 if(!confirm('将追加 '+rows.length+' 条记录。仅支持一次初始导入，确认继续？'))return
 await save({...data,rows:data.rows.concat(rows),height:data.height||r.profile?.heightCm,imported:id});return draw(3)
 }
 if(kind===2&&![f.weight,f.waist,f.sleep,f.fatigue,f.note.trim()].some(Boolean))throw Error('请至少填写一项')
 if(f.pic?.size)f.photo=await photo(f.pic)
 delete f.pic
 await save({...data,rows:[...data.rows,{...f,kind}]});draw(3)
}
async function run(fn){
 if(busy)return
 busy=true;main.inert=true;err.textContent=''
 try{await fn()}catch(e){fail(e)}finally{busy=false;main.inert=false}
}
main.onsubmit=e=>{e.preventDefault();run(()=>submitForm(e.target))}
main.onclick=e=>{
 const a=e.target.dataset.a;if(!a)return
 run(async()=>{
 if(a==='lock'){if(link)URL.revokeObjectURL(link);data=key=null;ordered=[];page=0;return login()}
 if(a==='more')return more()
 if(a.startsWith('d')){if(confirm('删除这条记录？')){await save({...data,rows:data.rows.filter((_,i)=>i!==+a.slice(1))});draw(3)}return}
 if(a.startsWith('k')){kind=+a.slice(1);return draw(1)}
 draw(+a)
 })
}
init().catch(fail)



