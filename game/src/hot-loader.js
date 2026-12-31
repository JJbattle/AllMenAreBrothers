'use strict'
const $=id=>document.getElementById(id)
const take=id=>{const el=$(id),data=el.textContent;el.remove();return data}
const bundled={meta:JSON.parse(take('manifest')),html:JSON.parse(take('built'))}
const art=take('art'),game=$('game'),loading=$('loading'),button=$('local')
const repo='JJbattle/AllMenAreBrothers'
const api='https://api.github.com/repos/'+repo+'/'
const raw='https://raw.githubusercontent.com/'+repo+'/main/game/mobile/'
const say=text=>{$('status').textContent=text}
const later=(a,b)=>a.version>b.version||a.version===b.version&&a.revision>b.revision
const decode=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes)
const wait=(ms,value)=>new Promise(resolve=>setTimeout(resolve,ms,value))
let active=bundled,previous=bundled,pending,checking=false,starting=false
let timeout,launchNotice,sequence=0
function compatible(m){
 return m?.game===bundled.meta.game&&m.format===1&&m.assets===bundled.meta.assets&&
   Number.isSafeInteger(m.version)&&m.version>0&&Number.isSafeInteger(m.revision)&&m.revision>0&&
   Number.isSafeInteger(m.bytes)&&m.bytes>0&&m.bytes<33554432&&
   /^[0-9a-f]{40}$/.test(m.blob)&&/^[0-9a-f]{64}$/.test(m.sha256)
}
async function verify(meta,bytes){
 if(!compatible(meta)||bytes.length!==meta.bytes)throw Error('Incompatible game')
 const hash=await crypto.subtle.digest('SHA-256',bytes)
 const hex=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
 if(hex!==meta.sha256)throw Error('Bad update')
 const html=decode(bytes)
 if(!html.includes('data-version="'+meta.version+'"')||html.split('__WUTAI_DATA__').length!==2)throw Error('Bad template')
 return {meta,html}
}
// Cache only a verified, playable runtime. The large private assets stay inside this file.
function storage(record){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('wutai-grey-1',1)
  open.onupgradeneeded=()=>open.result.createObjectStore('runtime')
  open.onerror=open.onblocked=()=>reject(Error('Cache unavailable'))
  open.onsuccess=()=>{
   const db=open.result
   const tx=db.transaction('runtime',record?'readwrite':'readonly')
   const store=tx.objectStore('runtime')
   const req=record?store.put(record,bundled.meta.assets):store.get(bundled.meta.assets)
   tx.oncomplete=()=>{db.close();resolve(record||req.result)}
   tx.onabort=()=>{db.close();reject(Error('Write failed'))}
  }
 })
}
async function cached(){
 try{
  const saved=await storage()
  if(compatible(saved?.meta)&&later(saved.meta,bundled.meta))return await verify(saved.meta,new TextEncoder().encode(saved.html))
 }catch{}
 return bundled
}
async function get(url,ms,json){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),ms)
 try{
  const r=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:ctrl.signal})
  if(!r.ok)throw Error('No release')
  if(!json)return new Uint8Array(await r.arrayBuffer())
  const data=await r.json()
  if(!data.content)throw Error('No contents')
  const binary=atob(data.content),bytes=new Uint8Array(binary.length)
  for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i)
  return bytes
 }finally{clearTimeout(timer)}
}
async function manifest(){
 const stamp=Date.now()
 let bytes
 try{bytes=await get(api+'contents/game/mobile/latest.json?ref=main&t='+stamp,3500,true)}
 catch{bytes=await get(raw+'latest.json?t='+stamp,3000,false)}
 const m=JSON.parse(decode(bytes))
 if(!compatible(m))throw Error('Wrong package')
 return m
}
async function download(meta){
 let packed
 try{packed=await get(api+'git/blobs/'+meta.blob,18000,true)}
 catch{packed=await get(raw+'runtime.gz?t='+meta.blob,16000,false)}
 const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
 const reader=stream.getReader(),bytes=new Uint8Array(meta.bytes)
 let end=0
 while(true){
  const {done,value}=await reader.read()
  if(done)break
  if(end+value.length>bytes.length){await reader.cancel();throw Error('Size mismatch')}
  bytes.set(value,end);end+=value.length
 }
 if(end!==bytes.length)throw Error('Truncated')
 return verify(meta,bytes)
}
function notify(text){
 game.contentWindow.postMessage({channel:'wutai',text,pending:pending?.meta.version},'*')
}
function start(build,note,install=false){
 sequence++
 clearTimeout(timeout)
 button.hidden=true;pending=null;starting=true;checking=false
 previous=active;active=build;launchNotice=note
 loading.hidden=false
 say('第 '+active.meta.version+' 版 · 正入画')
 game.srcdoc=active.html.replace('__WUTAI_DATA__',()=>art)
 timeout=setTimeout(()=>{
   if(active!==bundled){
    start(install?previous:bundled,'载入失败，已回退')
   }else{
    say('载入时间较长，请用支持 WebGL 2 的浏览器打开')
    loading.hidden=true
   }
 },24000)
}
window.addEventListener('message',async e=>{
 if(e.source!==game.contentWindow||e.data?.channel!=='wutai')return
 if(e.data.type==='ready'&&starting){
   clearTimeout(timeout)
   starting=false;loading.hidden=true;game.focus()
   const current=active
   notify(launchNotice)
   if(current!==previous&&later(current.meta,previous.meta)){
    let saved=false
    try{saved=!!await storage(current)}catch{}
    if(active===current&&!checking)notify(saved?'已更新并保存':'已更新，仅本次有效')
   }
 }else if(e.data.type==='check'&&!checking&&!starting)check(false)
 else if(e.data.type==='install'&&pending&&!starting)start(pending,'已更新',true)
})
async function check(boot){
 const epoch=++sequence
 checking=true
 if(!boot)notify('正在检查…')
 const lookup=manifest().catch(()=>null)
 if(boot){
   const local=await Promise.race([cached(),wait(1600,bundled)])
   if(epoch!==sequence)return
   active=local
   button.onclick=()=>start(active,'检查更新')
   setTimeout(()=>{if(epoch===sequence)button.hidden=false},1200)
 }
 const meta=await lookup
 if(epoch!==sequence)return
 let message=meta?'已是最新版':'无法检查，使用本机版'
 if(meta&&later(meta,active.meta)){
  const desc='正在下载第 '+meta.version+' 版…'
  if(boot)say(desc);else notify(desc)
  try{
   const build=await download(meta)
   if(epoch!==sequence)return
   if(boot)return start(build,'正在保存…',true)
   pending=build
   message='新版已就绪'
  }catch{message='更新失败，保留本机版'}
 }
 if(epoch!==sequence)return
 checking=false
 if(boot)start(active,message)
 else notify(message)
}
check(true)
