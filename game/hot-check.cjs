// Exercise the downloaded file itself. Every HTTP(S) request is intercepted.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {createHash}=require('node:crypto')
const {gunzipSync,gzipSync}=require('node:zlib')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')

const digest=b=>createHash('sha256').update(b).digest('hex')
const blobId=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')

async function main(){
 const dist=path.join(__dirname,'dist')
 const local=pathToFileURL(process.argv[2]||path.join(dist,'醉打山门-自动更新版.html')).href
 const released=JSON.parse(fs.readFileSync(path.join(dist,'mobile/latest.json'),'utf8'))
 const packed=fs.readFileSync(path.join(dist,'mobile/runtime.gz'))
 const runtime=gunzipSync(packed)
 const v=released.version
 assert.equal(released.game,'wutai-grey')
 assert.equal(released.format,1)
 assert.equal(released.bytes,runtime.length)
 assert.equal(released.sha256,digest(runtime))
 assert.equal(released.blob,blobId(packed))
 assert.ok(runtime.includes('__WUTAI_DATA__'))
 assert.ok(runtime.includes('data-version="'+v+'"'))

 // Change the playable HTML, not just the metadata. A valid gzip and Git
 // object with a wrong content digest must never replace the cached game.
 function build(version,damaged=false){
  const html=Buffer.from(runtime.toString().replace('data-version="'+v+'"','data-version="'+version+'"'))
  const data=gzipSync(html)
  const meta={...released,version,bytes:html.length,sha256:damaged?released.sha256:digest(html),blob:blobId(data)}
  return {meta,data}
 }
 const current={meta:released,data:packed},next=build(v+1),bad=build(v+2,true)
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,
  args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:412,height:844},isMobile:true,hasTouch:true})
  page.setDefaultTimeout(25000)
  const errors=[],unexpected=[]
  let feed,requests
  const repo='JJbattle/AllMenAreBrothers'
  const api='https://api.github.com/repos/'+repo+'/'
  const raw='https://raw.githubusercontent.com/'+repo+'/main/game/mobile/'
  page.on('pageerror',e=>errors.push(e.message.slice(0,180)))
  await page.context().route(/^https?:\/\//,route=>{
   const request=route.request(),url=new URL(request.url())
   const target=url.origin+url.pathname
   const isApi=target.startsWith(api)
   const manifest=target===api+'contents/game/mobile/latest.json'||target===raw+'latest.json'
   const binary=feed&&(target===api+'git/blobs/'+feed.meta.blob||target===raw+'runtime.gz')
   if(request.method()!=='GET'||(!manifest&&!binary)||request.isNavigationRequest()){
    unexpected.push(target)
    return route.abort('blockedbyclient')
   }
   requests.push((isApi?'api':'raw')+(manifest?':manifest':':runtime'))
   if(!feed)return route.abort('internetdisconnected')
   const body=manifest?Buffer.from(JSON.stringify(feed.meta)):feed.data
   const headers={'access-control-allow-origin':'*','cache-control':'no-store'}
   if(isApi)return route.fulfill({headers,json:{
    encoding:'base64',size:body.length,sha:blobId(body),content:body.toString('base64')
   }})
   return route.fulfill({headers,contentType:manifest?'application/json':'application/gzip',body})
  })
  const game=page.frameLocator('#game')
  async function start(source,expected){
   feed=source
   requests=[]
   if(page.url()==='about:blank')await page.goto(local)
   else await page.reload()
   await game.locator('#checkUpdate').filter({hasText:'第 '+expected+' 版'}).waitFor()
   await page.waitForLoadState('networkidle')
   assert.equal(page.url(),local)
   assert.equal(await game.locator('html').getAttribute('data-version'),String(expected))
   assert.ok(await game.locator('#begin').isVisible())
   assert.equal(requests[0],'api:manifest','Each launch must check for updates')
   assert.deepEqual(unexpected,[])
   assert.deepEqual(errors,[])
  }
  // Use the actual previous launcher and the exact candidate bytes.
  // The test still works offline because all update requests are intercepted.
  if(process.argv.includes('--previous')){
    await start(null,v-1)
    await start(current,v)
    assert.deepEqual(requests,['api:manifest','api:runtime'],'The previous launcher must install the candidate')
    await start(null,v)
    await game.locator('#begin').tap()
    await game.locator('#skip').tap()
    await game.locator('#post').waitFor()
    assert.deepEqual(errors,[])
    assert.deepEqual(unexpected,[])
    console.log('OK previous mobile',v-1,'->',v,'exact candidate, cached offline start and play')
    return
  }
  await start(null,v)
  await start(current,v)
  assert.deepEqual(requests,['api:manifest'],'Current builds only need the manifest')
  const foreign={...next,meta:{...next.meta,assets:digest('different private recording')}}
  await start(foreign,v)
  assert.deepEqual(requests,['api:manifest'],'A different song needs a new standalone HTML')
  await start(next,v+1)
  assert.deepEqual(requests,['api:manifest','api:runtime'],'A new build should install automatically')
  await start(null,v+1)
  await start(bad,v+1)
  assert.ok(requests.includes('api:runtime'),'The damaged update must actually be attempted')
  await start(null,v+1)
  await game.locator('#begin').tap()
  await game.locator('#skip').tap()
  await game.locator('#post').waitFor()
  assert.equal(page.url(),local)
  assert.deepEqual(unexpected,[])
  assert.deepEqual(errors,[])
  console.log('OK standalone mobile',v,'->',v+1,'offline boot, automatic install, cache, integrity rejection and offline play')
 }finally{await browser.close()}
}
main().catch(e=>{console.error((e.stack||String(e)).slice(0,950));process.exitCode=1})
