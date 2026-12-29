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
 validateExtras(d)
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
 forgetDraft()
 applyAppearance()
 threadIndex=-1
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
const cameraIcon='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3 6.5h4L9 4h6l2 2.5h4a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7.5a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/></svg>'
function photoPicker(required){
 return '<div class="pic-field"><label class="pic-pick"><span>'+cameraIcon+'<img hidden alt="所选照片预览"></span><span><b>拍照或从相册选择</b><small>'+(required?'身材照片':'餐食照片 · 选填')+'　仅保存在本机</small></span><i aria-hidden="true">＋</i><input type="file" name="pic" accept="image/*" '+(required?'required':'')+'></label><div class="pic-actions" hidden>'+btn('previewPic','查看大图')+btn('clearPic','移除照片')+'</div></div>'
}
let draftUrl=''
function forgetDraft(){
 if(draftUrl)URL.revokeObjectURL(draftUrl)
 draftUrl=''
}
function updatePicker(input){
 forgetDraft()
 const field=input.closest('.pic-field'),file=input.files[0],img=field.querySelector('img')
 if(file){draftUrl=URL.createObjectURL(file);img.src=draftUrl}
 else img.removeAttribute('src')
 img.hidden=!file
 field.querySelector('svg').style.display=file?'none':''
 field.querySelector('b').textContent=file?'更换照片':'拍照或从相册选择'
 field.querySelector('i').textContent=file?'›':'＋'
 field.querySelector('.pic-actions').hidden=!file
}
main.addEventListener('change',e=>{if(e.target.matches('#log input[name=pic]'))updatePicker(e.target)})
function recordImages(row){
 const images=row.photo?[{src:row.photo,label:row.photoLabel},...(row.pictures||[])]:row.pictures||[]
 return images.filter(im=>isPicture(im.src))
}
function gallery(row){
 const count=recordImages(row).length
 return count?'<button type="button" class="pic-link" data-a="photo:'+row.i+'">'+cameraIcon+'查看照片 · '+count+' 张</button>':''
}
function showPictures(images,title){
 if(!images.length)return
 const dialog=document.createElement('dialog')
 dialog.className='pic-view'
 dialog.setAttribute('aria-label','查看照片')
 dialog.innerHTML='<header><b></b><button type="button" autofocus>关闭</button></header><div class="pic-area"><img alt="记录照片"></div><footer><button type="button">上一张</button><span></span><button type="button">下一张</button></footer>'
 const [close,prev,next]=dialog.querySelectorAll('button'),img=dialog.querySelector('img')
 let index=0
 function show(i){
  index=i
  const item=images[i]
  dialog.querySelector('b').textContent=item.label||title
  img.src=item.src
  img.alt=item.label||title
  dialog.querySelector('span').textContent=(i+1)+' / '+images.length
  prev.disabled=i===0;next.disabled=i===images.length-1
  dialog.querySelector('footer').hidden=images.length===1
 }
 prev.onclick=()=>show(index-1);next.onclick=()=>show(index+1)
 close.onclick=()=>dialog.close()
 dialog.onclick=e=>{if(e.target===dialog||e.target===img)dialog.close()}
 const hide=()=>{if(document.hidden)dialog.close()}
 document.addEventListener('visibilitychange',hide)
 dialog.onclose=()=>{document.removeEventListener('visibilitychange',hide);dialog.remove()}
 document.body.append(dialog);show(0);dialog.showModal()
}
function profileSummary(){
 const fields=[data.sex==='male'?'男':data.sex==='female'?'女':'',data.birthDate,data.weightKg?data.weightKg+' kg':'',({sedentary:'久坐',light:'轻度活动',moderate:'中度活动'})[data.activityLevel]]
 return fields.some(Boolean)?'<p>迁移时画像 · '+esc(fields.filter(Boolean).join(' · '))+'</p>':''
}
const group=()=>'<div class="grid">'+kinds.map((x,i)=>btn('k'+i,'＋ '+x)).join('')+'</div>'
let period=14
function overview(rows,today,meals,total,days,goal,tip,week){
 const dates=Array.from({length:period},(_,i)=>date(i+1-period))
 const weights=new Map()
 for(const r of rows)if(r.kind===2 && +r.weight>0 && +r.weight<=1000)weights.set(r.date,+r.weight)
 const points=dates.flatMap((d,i)=>weights.has(d)?[{d,i,v:weights.get(d)}]:[])
 const values=points.map(p=>p.v),low=Math.min(...values),high=Math.max(...values)
 const coords=points.map(({i,v})=>[5+210*i/(period-1),high===low?30:52-44*(v-low)/(high-low)])
 const last=points.at(-1)
 const plot=last?'<b>'+last.v+' kg</b> <small>'+last.d.slice(5)+'</small><svg viewBox="0 0 220 60" role="img" aria-label="'+points.map(p=>p.d+' '+p.v+'公斤').join('，')+'"><path stroke="currentColor" opacity=".15" d="M0 8h220M0 30h220M0 52h220"/><polyline stroke="currentColor" fill="none" stroke-width="2" points="'+coords.join(' ')+'"/>'+coords.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3" fill="currentColor"/>').join('')+'</svg><small>'+dates[0].slice(5)+' <span>今天</span></small>':'<p>这段时间还没有体重记录</p>'+btn('k2','＋ 记体重')
 const ranges=[7,14,30].map(n=>'<button type="button" aria-pressed="'+(period===n)+'" data-a="range'+n+'">'+n+' 天</button>').join('')
 const card=(label,value,note)=>'<section><small>'+label+'</small><strong>'+value+'</strong><small>'+note+'</small></section>'
 const sum=k=>meals.some(r=>r[k]!==''&&r[k]!=null)?total(meals,k):'—'
 const count=i=>today.filter(r=>r.kind===i).length
 return '<article class="trend"><header><b>体重</b><div>'+ranges+'</div></header><div class="plot"><div>'+plot+'</div>'+mascot('ok')+'</div></article>'+ 
 '<div class="grid stats">'+card('今日摄入 · kcal',sum('kcal'),'饮食记录 '+meals.length+' 条')+card('蛋白质 · g',sum('protein'),'今日已填合计')+card('近七天运动',days+' / '+goal+' 天','累计 '+total(week,'minutes')+' 分钟')+card('身体记录',count(2)?'已记录':'待记录','今日照片记录 '+count(3)+' 条')+'</div>'+
 '<section><header><b>下一步 · 阶段目标</b>'+btn('4','设置目标')+'</header><p>'+tip+'</p><progress aria-label="七天运动目标" value="'+days+'" max="'+goal+'"></progress></section>'+
 '<section class="daily"><header><b>每日计划</b>'+btn('2','哲神观察')+'</header>'+['饮食管理','运动健身','身体记录','身材照片'].map((label,i)=>'<div><b>'+label+'</b><small>'+(count(i)?count(i)+' 条':'暂无记录')+'</small>'+btn('k'+i,count(i)?'再记录':'去记录')+'</div>').join('')+'</section>'
}
const portraitStyle=document.createElement('style')
portraitStyle.textContent=`
.pic-field{margin:8px 0 15px}
.pic-pick{position:relative;display:flex;align-items:center;gap:12px;margin:0;padding:12px;border:1px solid var(--line);border-radius:14px;background:linear-gradient(110deg,var(--wash),var(--ice));overflow:hidden}
.pic-pick:focus-within,.pic-pick:active{border-color:var(--rose)}
.pic-pick input{position:absolute;inset:0;opacity:0;height:100%;width:100%;margin:0;padding:0;cursor:pointer}
.pic-pick span:first-child{display:grid;place-items:center;background:var(--card);color:var(--rose);border-radius:12px;width:46px;height:46px;flex:none}
.pic-pick svg{width:25px;height:25px}.pic-pick img{width:46px;height:46px;object-fit:cover;border-radius:12px}
.pic-pick b{font-size:16px}.pic-pick small{display:block;font-size:12px;margin-top:2px}.pic-pick i{margin-left:auto;font:22px system-ui;color:var(--rose)}
.pic-actions:not([hidden]){display:flex;gap:8px;margin-top:6px}.pic-actions button{flex:1;font-size:14px;min-height:44px}.pic-actions button:last-child{color:var(--rose);background:var(--wash)}
.pic-link{display:inline-flex;align-items:center;gap:8px;vertical-align:middle;background:var(--wash);color:var(--rose);margin-right:8px;font-size:15px;padding:8px 14px}.pic-link svg{width:20px;height:20px}
.pic-view{width:min(94vw,680px);max-width:none;max-height:92dvh;border:0;padding:0;background:var(--card);color:var(--ink);border-radius:16px}.pic-view::backdrop{background:rgba(10,16,30,.85)}
.pic-view header,.pic-view footer:not([hidden]){display:flex;justify-content:space-between;align-items:center;padding:8px 12px;gap:10px}.pic-view header b{min-width:0;overflow-wrap:anywhere}.pic-view button{flex:none;min-height:44px}.pic-view img{display:block;width:100%;max-height:62vh;object-fit:contain;background:#151922;cursor:zoom-out}body:has(.pic-view[open]){overflow:hidden}

body{--rose:#ba336c;--wash:var(--tint);--ice:var(--card)}
@supports(color:light-dark(white,black)){body{--rose:light-dark(#bc2365,#ff98c6);--wash:light-dark(#fcedf4,#382639);--ice:light-dark(#eef4ff,#202d43);--bg:light-dark(#f6f8fb,#111822);--ink:light-dark(#202b3b,#eef3ff);--card:light-dark(#fff,#1b2532);--mut:light-dark(#596678,#bdc9dc);--line:light-dark(#e2e7ef,#354155)}}
body{font-family:'Times New Roman','Kaiti SC',KaiTi,STKaiti,serif;padding-inline:clamp(10px,3.5vw,18px)}
section,details,article{border:1px solid var(--line);border-radius:12px;padding:13px;margin:9px 0}
button,a,input,textarea,select{border-radius:8px}h1{font-size:22px;margin:6px 0}h2{font-size:18px}
article{background:linear-gradient(110deg,var(--wash),var(--ice))}
.trend{padding:7px 13px 11px}.trend b,.trend svg{color:var(--rose)}.trend button{min-height:40px;background:transparent;padding:5px 10px;color:var(--mut);font-size:14px}
.trend button[aria-pressed=true],.plot button{background:var(--card);color:var(--rose);box-shadow:0 2px var(--rose)}
.plot{display:flex;align-items:center;gap:10px}.plot>div{flex:1;min-width:0}.plot b{font-size:22px}.plot span{float:right}.plot svg{display:block;width:100%;height:64px}.plot .mascot{width:29%;height:115px;margin:0}
.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.stats section{padding:9px 12px}.stats strong{font-size:21px}.stats small:last-child{font-size:13px}
.daily>div{display:flex;align-items:center;gap:12px;padding:5px 0;border-top:1px solid var(--line)}.daily small{margin-left:auto}.daily button{min-height:40px;padding:5px 10px;font-size:14px}.daily header{margin-bottom:5px}
nav{z-index:2;background:light-dark(#eff4fa,#18212d)}nav button{padding:4px;min-width:0}nav .on{background:var(--card);box-shadow:inset 0 3px var(--rose);color:var(--rose)}progress{accent-color:var(--rose);height:9px}
`
document.head.append(portraitStyle)
function draw(p=page){
 forgetDraft()
 applyAppearance(data.appearance)
 page=p;err.textContent='';if(link)URL.revokeObjectURL(link)
 const rows=data.rows,week=rows.filter(r=>r.date>=date(-6)&&r.date<=date()),today=week.filter(r=>r.date===date())
 const total=(a,k)=>Math.round(a.reduce((s,r)=>s+(+r[k]||0),0)*10)/10
 const days=new Set(week.filter(r=>r.kind===1).map(r=>r.date)).size
 const goal=Number(data.goal)||3,meals=today.filter(r=>!r.kind)
 const tip=!today.some(r=>r.kind===2)?'今天还没记录身体状态，可以先记体重或睡眠。':!meals.length?'今天还没有饮食记录。':days>=goal?'近七天的运动天数已达到目标。':'近七天距目标还差 '+(goal-days)+' 个运动日。'
 const progress='<section><h2>近七天运动　'+days+' / '+goal+' 天</h2><progress value="'+days+'" max="'+goal+'"></progress><small>累计 '+total(week,'minutes')+' 分钟 · 按记录日期去重</small></section>'
 let h='<header><small>'+esc(data.name||'哲神')+'　/　'+date()+'</small>'+btn('lock','锁定')+'</header><h1>'+['首页总览','记录'+kinds[kind],'哲神观察','个人档案','我的设置'][p]+'</h1>'
 if(!p)h+=overview(rows,today,meals,total,days,goal,tip,week)
 if(p===1)h+=group()+(kind===3?'<section class="hint">'+mascot('camera')+'<div><b>记录身材变化</b><p>尽量保持同样的光线和角度。照片在本机加密保存。</p></div></section>':'')+'<section><form autocomplete="off" id="log">'+field('date','记录日期','date',date(),'required max="'+date()+'"')+[
 field('title','餐食名称','text','','required maxlength="80"')+num('kcal','热量（kcal）',20000)+num('protein','蛋白质（g）',1000),
 field('title','运动名称','text','','required')+field('minutes','时长（分钟）','number','','min=1 max=1440 required'),
 num('weight','体重（kg）',1000,'',0.1)+num('waist','腰围（cm）',500,'',1)+num('sleep','睡眠（小时）',24)+num('fatigue','疲劳（1 轻至 5 重）',5,'',1),
 '<label>角度<select name="title"><option>正面</option><option>侧面</option><option>背面</option><option>其他</option></select></label>'
 ][kind]+([0,3].includes(kind)?photoPicker(kind===3):'')+field('note','备注（选填）')+submit('保存记录')+'</form></section>'
 if(p===2){
  h+=conversationPanel()
 const tired=new Set(week.filter(r=>+r.fatigue>=4).map(r=>r.date)).size
 h+='<article>'+mascot('typing')+'<h2>本地分析</h2><p>'+tip+'</p></article>'+progress+'<section>近七天有 '+new Set(week.filter(r=>r.kind===0).map(r=>r.date)).size+' 天记录饮食。<p>'+(tired>=2?'有 '+tired+' 天疲劳评分达到 4 分，请核对恢复情况。':'疲劳高分记录不足两天，暂不判断趋势。')+'</p>'+btn('4','调整目标')+'</section><small>打开时根据记录计算，未调用在线模型。</small>'
 }

 if(p===3)h+='<p>共 '+rows.length+' 条</p><div id="history"></div>'+btn('more','查看更多')
 if(p===4){
 h+=settingsPanel()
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
 if(form.id==='memory'||form.id==='provider'||form.id==='chooseModel'||form.id==='question'||form.id==='extras')return companionSubmit(form,f)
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
 const summary='共 '+d.rows.length+' 条记录，'+photos+' 张照片。\n餐食 '+counts[0]+' · 身体与睡眠 '+counts[2]+' · 运动 '+counts[1]+' · 独立照片 '+counts[3]+'\n'+extrasSummary(d)
 if(!confirm(summary+'\n导入后用这个包的密码解锁。'+(box?'\n注意：将替换本机档案，不合并。请先备份，确认继续？':'\n确认导入？')))return
 await storeVault(bytes,k,d)
 navigator.storage?.persist?.().catch(()=>{})
 threadIndex=-1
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
 const a=e.target.closest('[data-a]')?.dataset.a;if(!a)return
 if(a==='clearPic'){const input=main.querySelector('#log [name=pic]');input.value='';updatePicker(input);input.focus();return}
 if(a==='previewPic'){if(draftUrl)showPictures([{src:draftUrl}],'照片预览');return}
 if(a.startsWith('photo:')){const row=data.rows[Number(a.slice(6))];if(row)showPictures(recordImages(row),row.date+' · '+(row.title||kinds[row.kind]));return}

 run(async()=>{
 if(a.startsWith('chat:'))return chatAction(a.slice(5))
 if(a==='lock'){if(link)URL.revokeObjectURL(link);data=key=null;ordered=[];page=0;return login()}
 if(/^range(7|14|30)$/.test(a)){period=Number(a.slice(5));return draw(0)}
 if(a==='more')return more()
 if(a.startsWith('d')){if(confirm('删除这条记录？')){await save({...data,rows:data.rows.filter((_,i)=>i!==+a.slice(1))});draw(3)}return}
 if(a.startsWith('k')){kind=+a.slice(1);return draw(1)}
 draw(+a)
 })
}



let threadIndex=-1
const protocols={'openai-completions':'Chat Completions 兼容','openai-responses':'Responses','anthropic-messages':'Anthropic Messages','google-generative-ai':'Google Gemini'}
function applyAppearance(v){
 document.documentElement.dataset.theme=['dark','light'].includes(v?.theme)?v.theme:'auto'
 document.documentElement.classList.toggle('no-character',v?.character==='off')
}
function checkedBase(value){
 const u=new URL(value)
 if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw Error('请用不带账号、参数和片段的 HTTPS 服务地址')
 return u.href.replace(/\/+$/,'')
}
function validateExtras(d){
 const invalid=()=>{throw Error('对话、偏好或模型格式不正确，未导入')}
 d.threads??=[];d.preferences??=[]
 if(!Array.isArray(d.preferences)||!d.preferences.every(x=>typeof x==='string')||!Array.isArray(d.threads))invalid()
 for(const t of d.threads)if(typeof t?.title!=='string'||typeof t.updated!=='string'||!Array.isArray(t.turns)||
  !t.turns.every(v=>typeof v?.question==='string'&&typeof v.answer==='string'))invalid()
 if(!d.ai)return
 const {providers,index,model}=d.ai
 if(!Array.isArray(providers)||!Number.isInteger(index)||!providers[index])invalid()
 for(const p of providers){
  if(typeof p?.name!=='string'||!Object.hasOwn(protocols,p.protocol)||typeof p.base!=='string'||checkedBase(p.base)!==p.base||
   !Array.isArray(p.models)||!p.models.length||!p.models.every(m=>typeof m==='string'&&m.trim())||
   (p.secret!=null&&(typeof p.secret!=='string'||p.secret.length<40)))invalid()
 }
 if(!providers[index].models.includes(model))invalid()
}
function extrasSummary(d){
 return (d.threads?.length||0)+' 段对话 · '+(d.preferences?.length||0)+' 条记忆 · '+(d.ai?.providers.length||0)+' 个服务商 · '+(d.ai?.providers.filter(p=>p.secret).length||0)+' 个密钥'
}
const aad=p=>enc.encode(JSON.stringify(['zhe13-provider',p.base,p.protocol]))
async function sealToken(p,text,k){
 const iv=random(12),body=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(p)},k,enc.encode(text))
 const bytes=new Uint8Array(12+body.byteLength);bytes.set(iv);bytes.set(new Uint8Array(body),12)
 let s='';for(const b of bytes)s+=String.fromCharCode(b)
 return btoa(s)
}
async function openToken(p,k){
 const b=Uint8Array.from(atob(p.secret),c=>c.charCodeAt(0))
 return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12),additionalData:aad(p)},k,b.slice(12)))
}
const check=(name,label)=>'<label class="check"><input type="checkbox" name="'+name+'">'+label+'</label>'
function settingsPanel(){
 const {preferences=[],ai}=data
 const providers=ai?.providers||[]
 const current=providers[ai?.index]
 const options=providers.flatMap((p,i)=>p.models.map((m,j)=>'<option value="'+i+':'+j+'" '+(current===p&&ai.model===m?'selected':'')+'>'+esc(p.name+' · '+m)+'</option>')).join('')
 return '<details id="extraPanel"><summary>从电脑补充导入</summary><p>保留手机健康记录和密码，合并普通对话与记忆。包内有 API 配置时可选择替换。</p><form id="extras" autocomplete="off">'+field('file','选择新导出的 .z13 包','file','','required')+field('pw','导出时设置的密码','password','','required minlength="10"')+check('replace','同时导入包内的模型配置和密钥')+submit('预览补充内容')+'</form></details>'+
 '<details id="memoryPanel"><summary>个人记忆 · '+preferences.length+' 条</summary><form id="memory"><p>每行一条偏好，发送问题时可选是否附带。</p><textarea name="notes" rows="6" maxlength="15000" aria-label="个人记忆">'+esc(preferences.join('\n'))+'</textarea>'+submit('保存记忆')+'</form></details>'+
 '<details id="modelPanel"><summary>模型服务 · '+esc(ai?.model||'未配置')+'</summary>'+
 (current?'<p>'+esc(current.base)+'<br>'+esc(protocols[current.protocol])+' · '+(current.secret?'已加密保存密钥':'未保存密钥')+'</p><form id="chooseModel"><label>服务商与模型<select name="choice">'+options+'</select></label>'+submit('设为当前模型')+'</form>'+btn('chat:remove','移除当前服务商'):'')+
 '<p>使用独立限额密钥。服务商需允许网页直连。解锁后本页可使用密钥，换机备份也会包含密钥。</p><details><summary>新增或更新 API</summary><form autocomplete="off" id="provider">'+field('base','服务商地址','url','','required placeholder="https://…/v1"')+
 '<label>协议<select name="protocol">'+Object.entries(protocols).map(([id,v])=>'<option value="'+id+'">'+v+'</option>').join('')+'</select></label>'+
 field('model','模型名称','text','','required maxlength="128"')+field('token','API Key','password','','required maxlength="4096"')+submit('加密保存并选用')+'</form></details></details>'
}
function conversationPanel(){
 const threads=data.threads||[],t=threads[threadIndex],p=data.ai?.providers[data.ai.index]
 const list=threads.map((v,i)=>({v,i})).sort((a,b)=>Number(!!b.v.pinned)-Number(!!a.v.pinned)||b.v.updated.localeCompare(a.v.updated))
 let html='<section><header><h2>我的对话</h2>'+btn('chat:new','新对话')+'</header>'
 if(list.length)html+='<details '+(t?'':'open')+'><summary>历史对话 · '+threads.length+' 段</summary><div style="max-height:290px;overflow:auto">'+list.map(({v,i})=>'<button class="thread" data-a="chat:'+i+'">'+(v.pinned?'置顶 · ':'')+esc(v.title)+'<small>'+esc(v.updated.slice(0,10))+' · '+v.turns.length+' 轮</small></button>').join('')+'</div></details>'
 if(t){
  html+='<header><h2>'+esc(t.title)+'</h2>'+btn('chat:pin',t.pinned?'取消置顶':'置顶')+'</header>'
  const history=t.turns.map(v=>'<div class="turn"><p class="bubble ask">'+esc(v.question)+'</p><div class="bubble">'+esc(v.answer)+'</div></div>')
  if(history.length>3)html+='<details><summary>更早的 '+(history.length-3)+' 轮</summary>'+history.slice(0,-3).join('')+'</details>'
  html+=history.slice(-3).join('')
 }
 if(p?.secret){
  html+='<form id="question" autocomplete="off"><label>'+esc(data.ai.model)+'<textarea rows="3" name="question" maxlength="2000" required placeholder="继续问哲神"></textarea></label>'+
  (t?.turns.length?check('history','附带本对话最近 3 轮'):'')+
  (data.preferences?.length?check('memory','附带个人记忆（'+data.preferences.length+' 条）'):'')+
  '<button class="online">预览并发送给模型</button><small>可能产生费用。不会自动发送健康档案或照片。</small></form>'
 }else html+='<p>历史对话可以离线查看。继续提问需要配置 API。</p>'+btn('chat:settings','设置模型服务')
 return html+'</section>'
}
async function chatAction(action){
 if(action==='settings'){draw(4);document.querySelector('#modelPanel').open=true;return}
 if(action==='remove'){
  if(!confirm('从本机档案移除当前服务商和它的密钥？不会撤销服务商处的密钥。'))return
  const providers=data.ai.providers.filter((_,i)=>i!==data.ai.index)
  await save({...data,ai:providers.length?{providers,index:0,model:providers[0].models[0]}:undefined})
  return chatAction('settings')
 }
 if(action==='pin'){
  const threads=data.threads.map((t,i)=>i===threadIndex?{...t,pinned:!t.pinned}:t)
  await save({...data,threads})
 }else threadIndex=action==='new'?-1:Number(action)
 draw(2)
}
function askWorker(payload){
 return new Promise((resolve,reject)=>{
  const w=new Worker('./model.js')
  const end=()=>{clearTimeout(timer);w.terminate()}
  const fail=()=>{end();reject(Error('连接未成功。请检查网络、服务地址及服务商是否允许网页直连。'))}
  const timer=setTimeout(fail,60000)
  w.onerror=fail
  w.onmessage=({data:r})=>{
   end()
   if(r.answer)resolve(r.answer)
   else if(!r.status)fail()
   else reject(Error(r.status===401||r.status===403?'模型服务拒绝访问，请核对密钥与权限':r.status===429?'请求受限，请检查额度或稍后再试':'模型没有返回可用回答，请检查协议和模型'))
  }
  w.postMessage(payload)
 })
}
async function companionSubmit(form,f){
 if(form.id==='extras'){
  const [other,d]=await unlock(new Uint8Array(await f.file.arrayBuffer()),f.pw)
  if(!d.threads.length&&!d.preferences.length&&!d.ai)throw Error('没有可补充内容，请用更新后的电脑版重新导出')
  const threads=[...(data.threads||[])],preferences=[...new Set([...(data.preferences||[]),...d.preferences])]
  const signatures=new Set(threads.map(t=>JSON.stringify(t.turns)))
  for(const t of d.threads){
   const sig=JSON.stringify(t.turns)
   if(!signatures.has(sig)){threads.push(t);signatures.add(sig)}
  }
  const replace=!!(f.replace&&d.ai)
  if(!confirm('包内有 '+extrasSummary(d)+'。\n新增 '+(threads.length-(data.threads?.length||0))+' 段对话、'+(preferences.length-(data.preferences?.length||0))+' 条记忆。'+(replace?'将替换本机模型服务。':'保留本机模型服务。')+'健康记录和密码不变。'))return
  if(replace)for(const p of d.ai.providers)if(p.secret)p.secret=await sealToken(p,await openToken(p,other),key)
  await save({...data,threads,preferences,ai:replace?d.ai:data.ai,appearance:data.appearance||d.appearance})
  threadIndex=-1;draw(4);err.textContent='已补充导入，原健康记录未改动。';return
 }
 if(form.id==='memory'){
  const preferences=[...new Set(f.notes.split('\n').map(v=>v.trim()).filter(Boolean))]
  await save({...data,preferences});return draw(4)
 }
 if(form.id==='chooseModel'){
  const [index,j]=f.choice.split(':').map(Number)
  await save({...data,ai:{...data.ai,index,model:data.ai.providers[index].models[j]}})
  return draw(2)
 }
 if(form.id==='provider'){
  const base=checkedBase(f.base.trim()),model=f.model.trim(),protocol=f.protocol
  if(!model||!f.token.trim()||!Object.hasOwn(protocols,protocol))throw Error('请填写服务商、模型和密钥')
  const providers=[...(data.ai?.providers||[])]
  let index=providers.findIndex(v=>v.base===base&&v.protocol===protocol)
  if(index<0)index=providers.length
  else if(!confirm('将更新这个地址下的密钥，并保留原模型列表。确认保存？'))return
  const p={name:new URL(base).host,base,protocol,models:[...new Set([...(providers[index]?.models||[]),model])]}
  p.secret=await sealToken(p,f.token.trim(),key);providers[index]=p
  await save({...data,ai:{providers,index,model}});return draw(2)
 }
 const question=f.question.trim()
 if(!question)throw Error('请写下问题')
 const {providers,index,model}=data.ai,p=providers[index],threads=[...(data.threads||[])],t=threads[threadIndex]
 const messages=f.history&&t?t.turns.slice(-3).flatMap(v=>[{role:'user',content:v.question},{role:'assistant',content:v.answer}]):[]
 const notes=f.memory?(data.preferences||[]).join('\n'):''
 messages.push({role:'user',content:(notes?'我的个人偏好（仅供参考）\n'+notes+'\n\n':'')+question})
 const preview=messages.map(m=>(m.role==='user'?'我':'哲神')+' · '+m.content).join('\n\n')
 const dialog=document.createElement('dialog')
 dialog.style.cssText='max-width:min(90vw,450px);border:0;border-radius:18px;color:var(--ink);background:var(--card)'
 dialog.innerHTML='<h2>核对后发送</h2><p>'+esc(p.base)+'<br>'+esc(model)+'</p><small>仅向上方地址发送密钥和下列文字，可能产生费用。</small><div class="bubble" style="max-height:38vh;overflow:auto;margin:12px 0"></div><form method="dialog" class="grid"><button value="cancel" autofocus>取消</button><button class="online" value="send">确认发送</button></form>'
 dialog.querySelector('.bubble').textContent=preview
 document.body.append(dialog)
 const confirmed=await new Promise(resolve=>{dialog.onclose=()=>resolve(dialog.returnValue==='send');dialog.showModal()})
 dialog.remove()
 if(!confirmed)return
 err.textContent='等待模型回复…'
 const answer=await askWorker({base:checkedBase(p.base),protocol:p.protocol,model,token:await openToken(p,key),messages})
 const next={...t,title:t?.title||question.slice(0,25),updated:new Date().toISOString(),turns:[...(t?.turns||[]),{question,answer}]}
 const pos=t?threadIndex:threads.length
 threads[pos]=next
 await save({...data,threads})
 threadIndex=pos;draw(2)
}
init().catch(fail)
