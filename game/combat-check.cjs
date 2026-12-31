// Run against the actual single-file build, with the same simulation clock
// as play. Use a real keyboard and, on portrait emulation, touch input.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
async function main(){
 const mobile=!!process.env.MOBILE,out=path.resolve(process.argv[2]||'game/dist/checks')
 fs.mkdirSync(out,{recursive:true})
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--enable-gpu']})
 try{
  const page=await browser.newPage({viewport:mobile?{width:412,height:844}:{width:1152,height:672},hasTouch:mobile})
  const errors=[],shots={}
  page.on('pageerror',e=>{errors.push(e.message.slice(0,150));console.warn(errors.at(-1))})
  await page.goto(pathToFileURL(path.join(__dirname,'dist/index.html')).href+'?qa=1')
  await page.waitForFunction(()=>window.review,null,{timeout:16000})
  const frame=duration=>page.evaluate(t=>review.frame(t),duration)
  const until=(phase,t=0)=>page.evaluate(args=>review.until(...args),[phase,t])
  async function shot(name){
    const info=await page.evaluate(()=>{
      const s=review.state,h=s.hero
      const pose=a=>[a.action,a.flag,a.x,a.z,...review.project(a.x,a.y+1,a.z)]
      return {...review.info(),beat:s.beat,hero:pose(h),actors:s.actors.map(pose),points:review.sockets(),music:review.music(),broken:s.broken}
    })
    shots[name]=info
    await page.screenshot({path:path.join(out,name+'.jpg'),quality:88})
    return info
  }
  await page.click('#begin')
  await until('learn',.38)
  const tap=key=>mobile?page.tap('[data-key="'+(key==='k'?'kick':'attack')+'"]'):page.keyboard.press(key)
  const moves=['punch','hook','stamp','drive','kick']
  const cdps=mobile&&await page.context().newCDPSession(page)
  for(const [i,m] of moves.entries()){
    const key=i===4?'k':'j'
    await tap(key)
    assert.equal((await frame(.182)).action,m)
    await tap(key)
    await frame(.17);await tap(key)
    const action=await frame(.14)
    assert.equal(action.action,m,'lesson already ended at 0.49s')
    const contact=await shot(m+'Contact')
    await frame(.7)
    const held=await shot(m)
    for(const joint of Object.keys(contact.points)){
      const recoil=Math.hypot(...contact.points[joint].map((v,i)=>v-held.points[joint][i]))
      assert.ok(recoil<.002,m+' recoil '+joint+' '+recoil)
    }
    assert.equal(held.action,'idle');assert.equal(held.beat,i+1)
    await frame(1.07)
    const pose=await page.evaluate(()=>review.sockets())
    for(const joint of Object.keys(pose)){
      const drift=Math.hypot(...pose[joint].map((v,i)=>v-held.points[joint][i]))
      assert.ok(drift<.002,m+' drift '+joint+' '+drift)
    }
  }
  const btn=page.locator('[data-key="attack"]'),rect=await btn.boundingBox()
  const hold=async down=>{
   if(!mobile)return down?page.keyboard.down('j'):page.keyboard.up('j')
   await cdps.send('Input.dispatchTouchEvent',{type:down?'touchStart':'touchEnd',
     touchPoints:down?[{x:rect.x+rect.width/2,y:rect.y+rect.height/2}]:[]})
  }
  await tap('j');await frame(.18)
  assert.equal(await page.evaluate(()=>review.state.beat),5)
  await hold(true);await frame(.53);await shot('raised');await hold(false)
  await frame(.23);const extension=await shot('swingContact')
  await frame(.58);const held=await shot('swing');assert.equal(held.beat,6)
  assert.ok(Math.hypot(...extension.points.left.map((v,i)=>v-held.points.left[i]))<.002,'swing recoil')
  if(mobile)await page.tap('#post');else await page.keyboard.press('q')
  await frame(.46)
  if(mobile)await page.tap('#post');else await tap('j')
  await frame(.1)
  assert.equal(await page.evaluate(()=>review.state.phase),'learn')
  await hold(true);await frame(.33);await shot('winding')
  await frame(.55);const full=await shot('full')
  assert.equal(full.action,'postCharge');assert.equal(full.broken,0)
  assert.equal(await page.locator('#charging.ready').count(),1)
  await frame(.7);await hold(false)
  assert.equal((await frame(.15)).phase,'break')
  await until('break',.25);assert.equal((await shot('break')).music.playing,false)
  await until('break',1.25);const ruins=await shot('ruins')
  assert.equal(ruins.broken,1);assert.equal(ruins.music.playing,false)
  await until('trail',.2);const song=await shot('song');assert.ok(song.music.playing)
  await page.evaluate(()=>review.demo(true))
  for(const [phase,cues] of Object.entries({
    trail:{wood:6.55,patrol:8.51,stones:9.37,descend:10.4,arrive:11.55,approach:12.67},
    scouts:{circle:.78,chop:1.41,check:1.69,kick1:2,defense:2.68,guard:3.26,last:4.18,reply:4.51,breakguard:5.34,stagger:5.61},
    help:{lastfall:.3,getup:1.45,cross:2.45,meet:3.12,join:3.66,third:4.84},
    gods:{gods:1.6},court1:{first:1.49,pair:2.54},court2:{next:1.3},
    drums:{ring:.17,settling:.4,smoke:1.26},army1:{line:1.83},army2:{formation:4.87},duel:{duel:1.16},struggle:{bind:.74},
    seize:{pin:.9},daze:{officer:.4,blink1:1.04,again:1.46,blink2:1.95,both:2.56,closing:3.02,closed:3.18},recognize:{swap:0,opening:.2,butcher:.83},
    accuse:{accuse:.49},fist:{lift:.71},final:{market:.59},halt:{halt:.43,press:1.86,rise:3.01},wake:{groans:1.74,rolling:2.32,threshold:3.68,wake:4.6}
  }))for(const [name,t] of Object.entries(cues)){
    await until(phase,t);await shot(name)
    if(phase==='daze'||phase==='recognize'){
      // Check the last battlefield frame and first market frame in the live canvas.
      const v=await page.evaluate(()=>{
        const s=review.state,gl=document.getElementById('view').getContext('webgl2')
        const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,rgba=new Uint8Array(4*w*h)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
        const black=!rgba.some((v,i)=>i%4!==3&&v>0)
        return {black,actor:s.rival.kind,location:s.environment,eye:review.project(...s.rival.eyePoint.toArray()),
          line:document.getElementById('line').textContent,nav:getComputedStyle(document.querySelector('nav')).opacity}
      })
      const dark=['blink1','blink2','closed','swap'].includes(name)
      assert.equal(v.black,dark,name)
      if(dark)assert.equal(v.nav,'0')
      assert.equal(v.line,'')
      assert.deepEqual([shots[name].shot,v.actor,v.location],phase==='daze'?['officer','luda','battle']:['butcher','zheng','market'])
      shots[name].eye=v.eye
    }
  }
  assert.equal(shots.again.overlap,0)
  assert.ok(shots.both.overlap>.4)
  assert.equal(shots.butcher.overlap,0)
  assert.equal(shots.ring.fallen,false)
  assert.equal(shots.press.fallen,true)
  assert.equal(shots.press.shot,'reveal')
  const [ox,oy]=shots.officer.eye,[bx,by]=shots.butcher.eye
  assert.ok(Math.abs(ox)<.1&&Math.abs(oy)<.2&&Math.hypot(ox-bx,oy-by)<.04,'Eye lines should match through the blink')
  assert.equal(shots.accuse.shot,'accusation')
  assert.equal(shots.lift.shot,'lift')
  const end=await until('end')
  fs.writeFileSync(path.join(out,'shots.json'),JSON.stringify(shots,null,2))
  assert.deepEqual(errors,[])
  assert.equal(end.defeated,6);assert.equal(end.throws,2);assert.equal(end.punches,3)
  assert.ok(!end.log.includes('defeat'))
  console.log('OK',mobile?'touch':'keyboard',Object.keys(shots).length,'frames. End',end.log.join(' '))
 }finally{await browser.close()}
}
main().catch(e=>{console.error((e.stack||String(e)).slice(0,530));process.exitCode=1})
