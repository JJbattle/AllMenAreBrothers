// Run after the normal build. All HTTP requests are intercepted in Chromium.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {createHash}=require('node:crypto')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')

async function main(){
 const dist=path.join(__dirname,'dist')
 const home=path.join(dist,'index.html'),html=fs.readFileSync(home)
 const play=fs.readFileSync(path.join(dist,'play/index.html'))
 const release=JSON.parse(fs.readFileSync(path.join(dist,'version.json'),'utf8'))
 const digest=b=>createHash('sha256').update(b).digest('hex')
 const v=release.version
 assert.ok(Number.isSafeInteger(v)&&v>=28)
 assert.equal(release.game,'wutai-grey')
 assert.equal(release.bytes,html.length)
 assert.equal(release.sha256,digest(html))

 // Model both a stale edge (new manifest, old HTML) and a completed rollout.
 const fresh=Buffer.from(html.toString().replace('data-version="'+v+'"','data-version="'+(v+1)+'"'))
 const next={...release,version:v+1,bytes:fresh.length,sha256:digest(fresh)}
 const origin='https://wutai.test'
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,
  args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:412,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'})
  page.setDefaultTimeout(25000)
  const errors=[],unexpected=[],visits=[]
  let manifest=release,body=html,checks=0,local=false
  page.on('pageerror',e=>errors.push(e.message.slice(0,190)))
  await page.route(/^https?:\/\//,route=>{
   const url=new URL(route.request().url())
   if(!local&&url.origin===origin){
    if(url.pathname==='/play/')return route.fulfill({contentType:'text/html; charset=utf-8',body:play})
    if(url.pathname==='/'){
     visits.push(url.href)
     if(visits.length>4)return route.abort('failed')
     return route.fulfill({contentType:'text/html; charset=utf-8',body})
    }
    if(url.pathname==='/version.json'){
     checks++
     if(manifest==='offline')return route.abort('internetdisconnected')
     if(manifest==='invalid')return route.fulfill({contentType:'text/html',body:'<h1>Sign in</h1>'})
     return route.fulfill({json:manifest})
    }
    if(url.pathname==='/favicon.ico')return route.fulfill({status:204})
   }
   unexpected.push(url.origin+url.pathname)
   return route.abort('blockedbyclient')
  })
  const cover=page.locator('#checkUpdate')
  const loaded=async version=>{
   await cover.waitFor()
   await page.waitForLoadState('networkidle')
   assert.equal(await page.locator('html').getAttribute('data-version'),String(version))
  }
  const installed=async version=>{
   await page.waitForURL(u=>u.origin===origin&&u.pathname==='/'&&u.searchParams.get('build')===String(v+1))
   await loaded(version)
  }
  const manual=async result=>{
   const before=checks
   await cover.tap()
   await cover.filter({hasText:result}).waitFor()
   assert.ok(checks>before,'Expected the button to check the remote manifest')
  }

  await page.goto(origin+'/play/',{waitUntil:'commit'})
  await page.waitForURL(u=>u.origin===origin&&u.pathname==='/'&&u.searchParams.has('launch'))
  await loaded(v)
  assert.ok((await cover.innerText()).includes(String(v)))
  assert.ok(checks>0,'Missing initial release check')
  assert.equal(visits.length,1,'Unexpected refresh with matching version')
  await manual('已是最新版')
  manifest=next
  await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')))
  await installed(v)
  await cover.filter({hasText:String(v+1)}).waitFor()
  assert.equal(visits.length,2,'The stale edge response caused a reload loop')

  manifest=release
  await page.goto(origin+'/?qa=1')
  await loaded(v)
  manifest='offline'
  await manual('重试')
  manifest=release
  await manual('已是最新版')
  manifest='invalid'
  await manual('重试')
  assert.equal(visits.length,3,'Failed checks must preserve the current game')
  await page.tap('#begin')
  const phase=await page.evaluate(()=>review.frame(.25).phase)
  assert.equal(phase,'drink')
  manifest=next
  body=fresh
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
  await page.locator('#pause.newVersion').waitFor()
  assert.equal(await page.evaluate(()=>review.state.phase),phase)
  await page.tap('#pause')
  const update=page.locator('#updateNow')
  await update.filter({hasText:String(v+1)}).waitFor()
  assert.equal(visits.length,3,'An active game must wait for confirmation')
  await update.tap()
  await installed(v+1)
  assert.equal(visits.length,4)

  local=true
  await page.goto(pathToFileURL(home).href+'?qa=1')
  await loaded(v)
  await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')))
  await page.waitForLoadState('networkidle')
  assert.match(await cover.innerText(),/打开热更版/)
  assert.deepEqual(unexpected,[],'No external requests, including on file://')
  // Launch the tiny HTML received on a phone. Intercept the redirect so
  // this test never depends on the live site's availability or credentials.
  const hosted=new URL(html.toString().match(/data-home="([^"]+)"/)[1])
  let linked=false
  await page.route(hosted.origin+'/**',route=>{
   const url=new URL(route.request().url())
   if(url.pathname==='/'&&url.searchParams.has('launch'))linked=true
   return route.fulfill({contentType:'text/html',body:'<h1>OK</h1>'})
  })
  await page.goto(pathToFileURL(path.join(dist,'play/index.html')).href)
  await page.waitForURL(url=>url.origin===hosted.origin&&url.searchParams.has('launch'))
  assert.ok(linked,'Local launcher did not open a fresh homepage')
  assert.deepEqual(errors,[])
  console.log('OK mobile updates',v,'->',v+1,'launcher, no loop, retries, in-game consent and offline file')
 }finally{await browser.close()}
}
main().catch(e=>{console.error((e.stack||String(e)).slice(0,900));process.exitCode=1})
