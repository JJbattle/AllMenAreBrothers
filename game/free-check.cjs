// Test native pointer capture, simultaneous stick + camera and camera-relative walking.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
async function main(){
 const mobile=!!process.env.MOBILE,out=path.resolve(process.argv[2]||'game/dist/manual')
 fs.mkdirSync(out,{recursive:true})
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--enable-unsafe-swiftshader']})
 try{
  const width=mobile?412:1120,height=mobile?844:630,errors=[]
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile})
  page.on('pageerror',e=>errors.push(e.message.slice(0,130)))
  await page.goto(pathToFileURL(path.join(__dirname,'dist/index.html')).href+'?qa=1')
  await page.waitForFunction(()=>window.review)
  const tap=id=>mobile?page.tap('#'+id):page.click('#'+id)
  const frame=t=>page.evaluate(t=>{
    const {shot,phase}=review.frame(t),{x,y,z}=review.state.hero
    return {shot,phase,x,y,z,...review.view()}
  },t)
  const capture=name=>page.screenshot({path:path.join(out,name+'.jpg'),quality:90})
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
  const moved=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
  await capture('cover')
  await tap('begin');await frame(.3);await tap('skip');await frame(.52)
  const cdp=await page.context().newCDPSession(page)
  const touch=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points})
  const thumb=async(dx,dy)=>{
   const r=await page.locator('#joystick').boundingBox()
   return {x:r.x+r.width*(.5+dx*.32),y:r.y+r.height*(.5+dy*.32),id:1}
  }
  async function walk(key,x,y,t){
   if(mobile)await touch('touchStart',await thumb(x,y))
   else await page.keyboard.down(key)
   const p=await frame(t)
   if(mobile)await touch('touchEnd')
   else await page.keyboard.up(key)
   return p
  }
  const before=await frame(0)
  const during=await walk('d',1,0,.65)
  assert.ok(dist(before,during)>.65,'Free walk before post lock')
  await frame(.3)
  await capture('lesson')
  if(mobile)await tap('post')
  else await page.keyboard.press('q')
  await frame(3)
  assert.equal(await page.evaluate(()=>review.state.lock),'column')
  if(mobile){
    const b=await page.locator('#post').boundingBox()
    const point={x:b.x+b.width/2,y:b.y+b.height/2,id:1}
    await touch('touchStart',point);await frame(.85);await touch('touchCancel')
    assert.equal((await frame(.2)).phase,'learn','cancelled touch should not break column')
    await touch('touchStart',point)
  }else await page.keyboard.down('j')
  assert.equal((await frame(.9)).phase,'learn')
  if(mobile)await touch('touchEnd')
  else await page.keyboard.up('j')
  const start=await frame(2.68)
  assert.equal(start.phase,'trail')
  await capture('start')
  const front=await walk('w',0,-1,.88)
  const side=await walk('d',1,0,.39)
  const back=await walk('s',0,1,.34)
  const stop=await frame(.5)
  console.log('walk',...[start,front,side,back,stop].map(p=>[p.x.toFixed(2),p.z.toFixed(2)]))
  assert.ok(dist(start,front)>1.4&&dist(front,side)>.45&&dist(side,back)>.4)
  assert.ok(dist(stop,back)<.01)
  assert.ok((back.x-side.x)*side.forward[0]+(back.z-side.z)*side.forward[2]<-.32)
  const x=width*.61,y=height*.45
  if(mobile){
   const stick=await thumb(-1,0)
   await touch('touchStart',stick)
   await touch('touchStart',stick,{x,y,id:2})
   await touch('touchMove',stick,{x:x+96,y:y-45,id:2})
   const dual=await frame(.28)
   assert.ok(dist(dual,stop)>.2,'Stick must work while turning')
   await touch('touchEnd')
  }else{
   await page.mouse.move(x,y);await page.mouse.down()
   await page.mouse.move(x+220,y-70,{steps:8});await page.mouse.up()
  }
  const orbit=await frame(.5)
  assert.equal(orbit.shot,'orbit')
  assert.ok(moved(stop.forward,orbit.forward)>.25)
  const rest=await frame(.5)
  assert.ok(moved(rest.forward,orbit.forward)<.02)
  assert.ok(dist(orbit,rest)<.01)
  await capture('orbit')
  if(mobile){
   await touch('touchStart',{x:140,y,id:1},{x:250,y,id:2})
   await touch('touchMove',{x:105,y,id:1},{x:285,y,id:2})
   await touch('touchEnd')
  }else await page.mouse.wheel(0,-360)
  const zoomed=await frame(.5)
  assert.ok(moved(zoomed.eye,rest.eye)>.35,'Zoom did not move the camera')
  await capture('zoom')
  if(mobile)await tap('centerView')
  else await page.keyboard.press('r')
  const reset=await frame(.3)
  assert.notEqual(reset.shot,'orbit')
  assert.equal(await page.locator('#centerView').isVisible(),false)
  await tap('pause');await capture('pause')
  assert.deepEqual(errors,[])
  console.log('OK',mobile?'touch':'keyboard','walk, strafe, retreat, stop, orbit, zoom, recenter')
 }finally{await browser.close()}
}
main().catch(e=>{console.error((e.stack||String(e)).slice(0,820));process.exitCode=1})
