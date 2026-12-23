export function frameSummary(ms:number[]){
 const a=ms.filter(x=>Number.isFinite(x)&&x>0).sort((x,y)=>x-y);if(!a.length)return null
 const pct=(p:number)=>a[Math.max(0,Math.ceil(a.length*p)-1)],duration=a.reduce((s,x)=>s+x,0)
 return {frames:a.length,durationMs:duration,meanFPS:1000*a.length/duration,medianMs:pct(.5),p95Ms:pct(.95),p99Ms:pct(.99),onePercentLowFPS:1000/pct(.99),framesOver33ms:a.filter(x=>x>33.333).length}
}
// Explicit opt-in via ?bench=1; nothing leaves the device. Measure the game's own rAFs.
export function localBenchmark(canvas:HTMLCanvasElement,info:()=>Record<string,unknown>){
 if(new URLSearchParams(location.search).get('bench')!=='1')return undefined
 const panel=document.createElement('aside'),button=document.createElement('button'),note=document.createElement('output'),link=document.createElement('a');panel.setAttribute('aria-label','本机帧时采样')
 panel.style.cssText='position:fixed;right:8px;top:8px;z-index:9999;max-width:30em;padding:5px 8px;color:white;background:#182620ed;font:12px system-ui;border-radius:5px;pointer-events:auto'
 button.textContent='采样接下来的30秒';link.textContent='保存报告';link.style.color='#d1f9af';link.hidden=true;panel.append(button,note,link);document.body.append(panel)
 let at:number|undefined,prev=0,oldUrl='',values:number[]=[]
 const reset=(msg:string)=>{at=undefined;prev=0;values=[];button.disabled=false;note.textContent=msg}
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&at!==undefined)reset(' 已切到后台，请重新采样。')})
 button.onclick=()=>{if(oldUrl){URL.revokeObjectURL(oldUrl);oldUrl=''}link.hidden=true;values=[];prev=0;at=performance.now();button.disabled=true;note.textContent=' 录制中，请走动并转动视角… '}
 return (t:number)=>{if(at===undefined)return;if(prev)values.push(t-prev);prev=t;if(t-at<30000)return
  const summary=frameSummary(values);if(!summary){reset(' 样本不足。');return}
  const gl=canvas.getContext('webgl2'),ext=gl?.getExtension('WEBGL_debug_renderer_info')
  const record={...info(),time:new Date().toISOString(),size:[canvas.width,canvas.height],gpu:ext?gl?.getParameter(ext.UNMASKED_RENDERER_WEBGL):'浏览器未公开',browser:navigator.userAgent,...summary}
  oldUrl=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}));link.href=oldUrl;link.download='重返庆附-本机帧时.json';link.hidden=false
  reset(' '+summary.meanFPS.toFixed(1)+' FPS · P95 '+summary.p95Ms.toFixed(1)+' ms ')
 }
}
