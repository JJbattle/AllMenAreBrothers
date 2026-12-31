// Check one small same-origin file. File downloads stay self-contained and
// link to the live launcher instead of trying to read a private site via CORS.
export function watchRelease({cover,menu,pause,home,canRestart}){
 const local=!/^https?:$/.test(location.protocol)
 const current=Number(document.documentElement.dataset.version)
 const label='第 '+current+' 版'
 if(local){
  cover.textContent=menu.textContent=label+' · 打开热更版'
  cover.onclick=menu.onclick=()=>location.assign(home+'play/')
  return ()=>{}
 }
 let pending=0,loading=false,leaving=false,notice=''
 const render=()=>{
  if(pending){
   cover.textContent='第 '+pending+' 版可用 · 更新'
   menu.textContent='第 '+pending+' 版可用 · 更新并重新开局'
  }else{
   cover.textContent=menu.textContent=label+' · '+(notice||'检查更新')
  }
  pause.classList.toggle('newVersion',!!pending)
  pause.setAttribute('aria-label',pending?'有新版本，暂停查看':'暂停和操作说明')
 }
 // Never keep reloading when a CDN edge still serves the previous build.
 const requested=Number(new URL(location.href).searchParams.get('build'))
 function install(){
  if(!pending||leaving)return
  leaving=true
  const url=new URL('/',location.href)
  url.searchParams.set('build',String(pending))
  url.searchParams.set('t',String(Date.now()))
  location.replace(url)
 }
 function ready(){
  if(pending>requested&&canRestart()&&!document.hidden)install()
 }
 async function check(manual=false){
  if(manual&&pending){install();return}
  if(document.hidden||leaving||loading)return
  loading=true
  if(manual){notice='正在检查…';render()}
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),7000)
  try{
   const res=await fetch('/version.json?t='+Date.now(),{cache:'no-store',mode:'same-origin',signal:abort.signal})
   if(!res.ok)throw Error('Release unavailable')
   const info=await res.json()
   if(info.game!=='wutai-grey'||!Number.isSafeInteger(info.version)||info.version<1)throw Error('Unexpected release')
   pending=info.version>current?info.version:0
   notice=manual&&!pending?'已是最新版':''
   ready()
  }catch{
   notice=manual?'未连上，点此重试':''
  }finally{
   clearTimeout(timer);loading=false;render()
  }
 }
 cover.onclick=menu.onclick=()=>check(true)
 const checkVisible=()=>check()
 document.addEventListener('visibilitychange',checkVisible)
 window.addEventListener('pageshow',checkVisible)
 window.addEventListener('online',checkVisible)
 setInterval(checkVisible,60000)
 render()
 checkVisible()
 return ready
}
