// Runs in the sandboxed game frame. Only the launcher can fetch and store builds.
export function watchRelease({cover,menu,pause,canRestart}){
 const label='第 '+document.documentElement.dataset.version+' 版'
 const send=type=>window.parent.postMessage({channel:'wutai',type},'*')
 let next=0
 function show(text){
   cover.textContent=label+' · '+(text||'检查更新')
   menu.textContent=next?'第 '+next+' 版可用 · 更新并重新开局':cover.textContent
   pause.classList.toggle('newVersion',!!next)
 }
 window.addEventListener('message',e=>{
   if(e.source!==window.parent||e.data?.channel!=='wutai')return
   const {text,pending}=e.data
   next=pending||0
   show(text)
   if(next&&canRestart())send('install')
 })
 cover.onclick=menu.onclick=()=>send(next?'install':'check')
 show()
 send('ready')
 return ()=>{if(next&&canRestart())send('install')}
}
