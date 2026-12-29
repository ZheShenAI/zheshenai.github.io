// Runs in a dedicated classic worker. No frames are persisted.
let estimator
self.onmessage=async({data})=>{
 try{
  if(data.start){
   const {PoseLandmarker,FilesetResolver}=await import('./vision_bundle.mjs')
   const files=await FilesetResolver.forVisionTasks(new URL('.',location.href).href.slice(0,-1))
   const parts=await Promise.all([0,1,2].map(async i=>{
    const r=await fetch(files.wasmBinaryPath+'.'+i)
    if(!r.ok)throw Error('动作分析资源加载失败 '+r.status)
    return r.blob()
   }))
   const binary=new Blob(parts,{type:'application/wasm'})
   if(binary.size!==14754812)throw Error('动作分析运行文件不完整')
   files.wasmBinaryPath=URL.createObjectURL(binary)
   try{estimator=await PoseLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:new URL('pose_landmarker_lite.task',location.href).href,delegate:'CPU'},
    runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.55,minTrackingConfidence:.55
   })}finally{URL.revokeObjectURL(files.wasmBinaryPath)}
   postMessage({ready:true});return
  }
  const result=estimator.detectForVideo(data.image,data.time)
  postMessage({points:result.landmarks[0]||[]})
 }catch(e){postMessage({error:String(e)})}
 finally{data.image?.close()}
}
