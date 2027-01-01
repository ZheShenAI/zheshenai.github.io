// A short-lived worker, created only after the user confirms the destination and payload.
self.onmessage=async({data:{base,protocol,model,token,messages,stream35,lookup35,list28:listing,balance33}})=>{
 try{
  const url=new URL(base)
  if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.href.replace(/\/+$/,'')!==base)throw Error()

  if(balance33){
   const origin=url.origin
   const get=async path=>{
    const res=await fetch(origin+path,{signal:AbortSignal.timeout(8000),headers:{Authorization:'Bearer '+token},credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store'})
    if(!res.ok)throw Error()
    return res.json()
   }
   const num=x=>{if(!['string','number'].includes(typeof x)||!String(x).trim()||!Number.isFinite(+x))throw Error();return +x}
   let label,positive
   if(origin==='https://api.deepseek.com'){
    const b=await get('/user/balance')
    positive=b.is_available===true&&b.balance_infos.some(x=>num(x.total_balance)>0)
    label=b.balance_infos.map(x=>num(x.total_balance)+' '+(['CNY','USD'].includes(x.currency)?x.currency:'')).join(' / ')
    if(!positive)label+=' · 暂不可用'
   }else if(['https://api.moonshot.cn','https://api.moonshot.ai'].includes(origin)){
    const v=num((await get('/v1/users/me/balance')).data.available_balance)
    label=v+(origin.endsWith('.cn')?' CNY':' USD');positive=v>0
   }else if(origin==='https://openrouter.ai'){
    const [b,k]=await Promise.all([get('/api/v1/credits'),get('/api/v1/key')])
    const v=num(b.data.total_credits)-num(b.data.total_usage),cap=k.data.limit_remaining===null?Infinity:num(k.data.limit_remaining)
    positive=v>0&&cap>0
    label=Number(v.toFixed(6))+' USD'+(Number.isFinite(cap)?' · 密钥剩余上限 '+cap+' USD':'')
   }else throw Error()
   return postMessage({balance33:{positive,label}})
  }

  if(listing)return await list28(base,protocol,token)
  const headers={'Content-Type':'application/json'}
  let endpoint=base,body
  const convert=(m,format)=>!Array.isArray(m.content)?m.content:m.content.map(part=>{
   if(part.type==='text')return format==='responses'?{type:'input_text',text:part.text}:format==='google'?{text:part.text}:part
   const src=part.image_url.url
   if(!src.startsWith('data:image/jpeg;base64,'))throw Error()
   const data=src.split(',')[1]
   if(format==='responses')return {type:'input_image',image_url:src}
   if(format==='google')return {inline_data:{mime_type:'image/jpeg',data}}
   return {type:'image',source:{type:'base64',media_type:'image/jpeg',data}}
  })
  const ali=url.hostname==='dashscope.aliyuncs.com'||url.hostname.endsWith('.maas.aliyuncs.com')
  switch(protocol){
   case 'openai-completions':
    if(!base.endsWith('/chat/completions'))endpoint+='/chat/completions'
    body={model,messages,stream:false,max_tokens:1200}
    if(ali&&/^qwen3[.]5-omni-/.test(model)){
     body.stream=true;body.modalities=['text'];body.stream_options={include_usage:true}
    }else if(ali&&/^qwen3[.]8-omni-/.test(model)){
     body.modalities=['text'];body.reasoning_effort='low'
    }else if(ali&&/^qwen4-/.test(model))body.enable_thinking=false
    else if(ali&&/^qwen3[.](5|6|7|8)-/.test(model))body.enable_thinking=false
    if(url.hostname.endsWith('.volces.com')&&/^doubao-seed-2/.test(model))body.thinking={type:'disabled'}
    break
   case 'openai-responses':
    if(!base.endsWith('/responses'))endpoint+='/responses'
    body={model,input:messages.map(m=>({...m,content:convert(m,'responses')})),store:false,max_output_tokens:1200}
    break
   case 'anthropic-messages':
    if(!base.endsWith('/messages'))endpoint+=base.endsWith('/v1')?'/messages':'/v1/messages'
    headers['anthropic-version']='2023-06-01'
    headers['x-api-key']=token
    if(url.hostname==='api.anthropic.com')headers['anthropic-dangerous-direct-browser-access']='true'
    body={model,max_tokens:1200,messages:messages.map(m=>({...m,content:convert(m,'anthropic')}))}
    break
   case 'google-generative-ai':
    if(!base.endsWith(':generateContent'))endpoint+=(base.endsWith('/models')?'/':'/models/')+encodeURIComponent(model)+':generateContent'
    headers['x-goog-api-key']=token
    body={generationConfig:{maxOutputTokens:1200},contents:messages.map(m=>({role:m.role==='assistant'?'model':'user',parts:Array.isArray(m.content)?convert(m,'google'):[{text:m.content}]}))}
    break
   default:throw Error()
  }
  if(stream35){
   if(protocol==='google-generative-ai')endpoint=endpoint.replace(':generateContent',':streamGenerateContent?alt=sse')
   else body.stream=true
   if(lookup35&&protocol==='openai-completions'){
    body.tools=[{type:'function',function:{name:'health_summary',description:'只在需要用户本人的历史健康数据时查询本地统计。日期格式 YYYY-MM-DD。',parameters:{type:'object',properties:{metric:{type:'string',enum:['weight','sleep','grip','exercise','diet','protein','overview']},start:{type:'string'},end:{type:'string'}},required:['metric']}}}]
   }
  }
  if(protocol.startsWith('openai-'))headers.authorization='Bearer '+token
  const r=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify(body),mode:'cors',
    credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store'})
  if(!r.ok){
   const e=await r.json().catch(()=>null)
   const exhausted=r.status===403&&[e?.code,e?.error?.code].includes('AllocationQuota.FreeTierOnly')
   const missing=r.status===404&&[e?.code,e?.error?.code].includes('model_not_found')
   postMessage({status:r.status,exhausted,missing});return
  }
  let result
  let call='',name='',calls36=[]
  if((body.stream||stream35)&&r.headers.get('content-type')?.includes('text/event-stream')){
   let full='',usage={},finished=false,buffer='',sent=0,hidden=false
   const reader=r.body.pipeThrough(new TextDecoderStream()).getReader()
   function emit(final=false){
    if(full.includes(token)||full.length>64000)throw Error()
    let n=full.length
    if(!final)for(let i=1;i<=Math.min(token.length-1,n);i++)if(full.endsWith(token.slice(0,i)))n=full.length-i
    if(stream35&&n>sent){postMessage({delta35:full.slice(sent,n)});sent=n}
   }
   function line(s){
    if(!s.startsWith('data:'))return
    const raw=s.slice(5).trim()
    if(!raw)return
    if(raw==='[DONE]'){finished=true;return true}
    const c=JSON.parse(raw)
    if(c.error||c.type==='response.failed')throw Error()
    const ch=c.choices?.[0],g=c.candidates?.[0],tool=ch?.delta?.tool_calls?.[0]
    for(const t of ch?.delta?.tool_calls||[]){
     const i=t.index??0
     if(!Number.isInteger(i)||i<0||i>=5)throw Error()
     const v=calls36[i]??={name:'',arguments:''}
     v.name+=t.function?.name||'';v.arguments+=t.function?.arguments||''
     if(v.arguments.length>500)throw Error()
    }
    const v=ch?.delta?.content??(c.type==='response.output_text.delta'?c.delta:c.delta?.type==='text_delta'?c.delta.text:g?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join(''))
    if(typeof v==='string'){
     for(const part of v){pending+=part
      if(pending==='<think>'){hidden=true;pending='';continue}
      if(pending==='</think>'){hidden=false;pending='';continue}
      if('<think>'.startsWith(pending)||'</think>'.startsWith(pending))continue
      if(!hidden)full+=pending
      pending=''
     }
     emit()
    }
    if(ch?.finish_reason||g?.finishReason||['message_stop','response.completed'].includes(c.type))finished=true
    Object.assign(usage,c.usage,c.message?.usage,c.response?.usage,c.usageMetadata)
   }
   let pending=''
   outer:while(true){
    const {done,value}=await reader.read()
    buffer+=value||''
    const parts=buffer.split(/\r?\n/)
    buffer=done?'':parts.pop()
    for(const s of parts)if(line(s)){await reader.cancel();break outer}
    if(done)break
   }
   if(!finished)throw Error()
   if(!hidden)full+=pending
   emit(true)
   result={choices:[{message:{content:full}}],usage}
  }else result=await r.json()
  const fn=result.choices?.[0]?.message?.tool_calls?.map(x=>x.function)||calls36
  if(lookup35&&fn.length){
   if(fn.length>5)throw Error()
   const args=fn.map(x=>{
    if(x.name!=='health_summary'||typeof x.arguments!=='string'||x.arguments.length>500||x.arguments.includes(token))throw Error()
    return JSON.parse(x.arguments)
   })
   postMessage({lookup35:args,usage:{input:result.usage?.prompt_tokens,output:result.usage?.completion_tokens}})
   return
  }
  const text=parts=>Array.isArray(parts)?parts.map(p=>typeof p==='string'?p:p?.thought||p?.type==='thinking'?'':p?.text||'').join(''):''
  const content=result.choices?.[0]?.message?.content
  let answer=(typeof content==='string'?content:text(content))||result.output_text||
    result.output?.map(item=>text(item.content)).join('')||text(result.content)||text(result.candidates?.[0]?.content?.parts)
  if(typeof answer==='string')answer=answer.replace(/<think>[\s\S]*?(?:<\/think>|$)/gi,'')
  if(typeof answer!=='string'||!answer.trim()||answer.includes(token)){postMessage({status:-1});return}
  const u=result.usage||result.usageMetadata||{}
  postMessage({answer:answer.slice(0,64000),usage:{
   input:u.prompt_tokens??u.input_tokens??u.promptTokenCount,
   output:u.completion_tokens??u.output_tokens??(u.totalTokenCount-u.promptTokenCount)
  }})
 }catch{postMessage({status:0})}
}

async function list28(base,protocol,token){
 const google=protocol==='google-generative-ai',claude=protocol==='anthropic-messages'
 const root=base.replace(/\/(chat\/completions|messages|responses|models)$/,'')
 const url=new URL(root+(claude&&!root.endsWith('/v1')?'/v1':'')+'/models')
 const headers={}
 if(google)headers['x-goog-api-key']=token
 else if(claude){
  headers['x-api-key']=token;headers['anthropic-version']='2023-06-01'
  if(url.hostname==='api.anthropic.com')headers['anthropic-dangerous-direct-browser-access']='true'
 }else headers.Authorization='Bearer '+token
 const ids=new Set()
 for(let page=0;page<12;page++){
  const res=await fetch(url,{headers,redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'})
  if(!res.ok)return postMessage({status:res.status})
  const raw=await res.json(),rows=Array.isArray(raw)?raw:raw.data||raw.models
  if(!Array.isArray(rows))return postMessage({status:404})
  for(const row of rows){
   if(google&&Array.isArray(row.supportedGenerationMethods)&&!row.supportedGenerationMethods.includes('generateContent'))continue
   const id=String(typeof row==='string'?row:row?.id||row?.name||'').replace(/^models\//,'')
   if(/^[\w][\w./:+-]{0,127}$/.test(id)&&!id.includes(token))ids.add(id)
  }
  if(google&&raw.nextPageToken)url.searchParams.set('pageToken',raw.nextPageToken)
  else if(claude&&raw.has_more&&raw.last_id)url.searchParams.set('after_id',raw.last_id)
  else return postMessage({ids:[...ids]})
 }
 throw Error()
}
