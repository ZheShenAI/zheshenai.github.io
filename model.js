// A short-lived worker, created only after the user confirms the destination and payload.
self.onmessage=async({data:{base,protocol,model,token,messages}})=>{
 try{
  const url=new URL(base)
  if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.href.replace(/\/+$/,'')!==base)throw Error()
  const headers={'Content-Type':'application/json'}
  let endpoint=base,body
  switch(protocol){
   case 'openai-completions':
    if(!base.endsWith('/chat/completions'))endpoint+='/chat/completions'
    body={model,messages,stream:false,max_tokens:1200}
    if(/^qwen3[.](5|6|7|8)-/.test(model))body.enable_thinking=false
    if(/^doubao-seed-2/.test(model))body.thinking={type:'disabled'}
    break
   case 'openai-responses':
    if(!base.endsWith('/responses'))endpoint+='/responses'
    body={model,input:messages,store:false}
    break
   case 'anthropic-messages':
    if(!base.endsWith('/messages'))endpoint+=base.endsWith('/v1')?'/messages':'/v1/messages'
    headers['anthropic-version']='2023-06-01'
    headers['x-api-key']=token
    body={model,max_tokens:2048,messages}
    break
   case 'google-generative-ai':
    if(!base.endsWith(':generateContent'))endpoint+=(base.endsWith('/models')?'/':'/models/')+encodeURIComponent(model)+':generateContent'
    headers['x-goog-api-key']=token
    body={contents:messages.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]}))}
    break
   default:throw Error()
  }
  if(protocol.startsWith('openai-'))headers.authorization='Bearer '+token
  const r=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify(body),mode:'cors',
    credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store'})
  if(!r.ok){postMessage({status:r.status});return}
  const result=await r.json()
  const text=parts=>Array.isArray(parts)?parts.map(p=>typeof p==='string'?p:p?.text||'').join(''):''
  const content=result.choices?.[0]?.message?.content
  const answer=(typeof content==='string'?content:text(content))||result.output_text||
    result.output?.map(item=>text(item.content)).join('')||text(result.content)||text(result.candidates?.[0]?.content?.parts)
  if(typeof answer!=='string'||!answer.trim()||answer.includes(token)){postMessage({status:-1});return}
  const u=result.usage||result.usageMetadata||{}
  postMessage({answer:answer.slice(0,64000),usage:{
   input:u.prompt_tokens??u.input_tokens??u.promptTokenCount,
   output:u.completion_tokens??u.output_tokens??(u.totalTokenCount-u.promptTokenCount)
  }})
 }catch{postMessage({status:0})}
}
