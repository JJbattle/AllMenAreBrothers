// Run against the actual single-file build, with the same simulation clock
// as play. Use a real keyboard and, on portrait emulation, touch input.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
// Probe the packaged terrain independently of the selected lens, fog and shadows.
// Use a separate scene so we don't have to expose the live scene to the page.
async function checkPass(){
 const T=await import('three'),{createWorld}=await import('app/world.js')
 const scene=new T.Scene(),camera=new T.PerspectiveCamera()
 const world=await createWorld(scene,{shadowMap:{}},false)
 const surfaces=[]
 function place(hero){
   world.update({...review.state,hero:{...review.state.hero,...hero}},camera,'trail')
   surfaces.length=0
   scene.traverseVisible(m=>{if(m.isMesh&&(m.name==='cliff'||m.name==='earth'))surfaces.push(m)})
 }
 function hits(from,to,far){
   const eye=new T.Vector3(...from),axis=new T.Vector3(...to).sub(eye).normalize()
   return new T.Raycaster(eye,axis,0,far).intersectObjects(surfaces,false)[0]?.object.name
 }
 // Looking across the collapsed pavilion, neither the floor nor the outer
 // rocks of the hidden monastery should hang over the distant mountains.
 place({x:-4,y:0,z:3.1})
 const sky=[[-25,8.96,-31],[-20,8.96,-32],[-9,9,-31],[-8,8.96,-30],[-5,7,-31]]
 const clear=sky.every(p=>!hits([-2.18,1.67,10.52],p,72))
 place({x:14,y:4.5,z:-42})
 const edge=[[17.05,5,-45.2],[17.5,5.6,-46],[18.5,5.4,-45.4]]
 const bank=edge.every(p=>hits([14,6,-42],p,6.6)==='cliff')
 const open=[12.82,14,15.18].every(x=>!hits([x,5.3,-41],[x,5.3,-45.18],4.18))
 // The second pine on the left used to change bark and canopy on the
 // return walk. Check the same shot reached from both sides of the LOD.
 scene.updateMatrixWorld(true)
 let pines=0
 scene.traverse(lod=>{
   if(!lod.isLOD||lod.levels[0].object.name!=='Old pine')return
   const [near,far]=lod.levels.map(level=>level.object)
   const wood=near.getObjectByName('Ink bark'),distant=far.getObjectByName('Ink bark')
   const where=lod.position.toArray().join(',')
   for(const key of ['position','normal','uv','color']){
     const shared=wood.geometry.getAttribute(key)
     if(!shared||shared!==distant.geometry.getAttribute(key))throw Error('Pine '+key+' at '+where)
   }
   const crown=near.getObjectByName('Needles'),leaves=far.getObjectByName('Needles')
   if(crown.geometry!==leaves.geometry||!crown.matrixWorld.equals(leaves.matrixWorld)||
      !wood.matrixWorld.equals(distant.matrixWorld)||distant.geometry.index.count>=wood.geometry.index.count)
     throw Error('Pine shape or detail at '+where)
   for(const distance of [18,16,13,16,18]){
     lod.getWorldPosition(camera.position)
     camera.position.z+=distance
     camera.updateMatrixWorld()
     lod.update(camera)
     if(lod.getCurrentLevel()!==(distance>=17?1:0))throw Error('Pine return walk at '+where)
   }
   pines++
 })
 return {clear,bank,open,pines}
}
async function main(){
 const mobile=!!process.env.MOBILE,out=path.resolve(process.argv[2]||'game/dist/checks')
 fs.mkdirSync(out,{recursive:true})
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--enable-gpu']})
 try{
  const page=await browser.newPage({viewport:mobile?{width:412,height:844}:{width:1152,height:672},hasTouch:mobile,isMobile:mobile})
  const errors=[],shots={}
  page.on('pageerror',e=>{errors.push(e.message.slice(0,150));console.warn(errors.at(-1))})
  await page.goto(pathToFileURL(path.join(__dirname,'dist/index.html')).href+'?qa=1')
  await page.waitForFunction(()=>window.review,null,{timeout:45000})
  const frame=duration=>page.evaluate(t=>review.frame(t),duration)
  const until=async(phase,t=0)=>{
    const status=await page.evaluate(args=>review.until(...args),[phase,t])
    assert.equal(status.phase,phase,'phase timeout: '+JSON.stringify(status))
    assert.ok(status.t>=t)
    return status
  }
  async function shot(name){
    const info=await page.evaluate(()=>{
      const s=review.state,h=s.hero
      const pose=a=>[a.action,a.flag,a.x,a.z,...review.project(a.x,a.y+1,a.z)]
      const groundImpact=h.aim?.ground&&h.struck?h.aim.point:null
      return {...review.info(),beat:s.beat,hero:pose(h),actors:s.actors.map(pose),points:review.sockets(),groundImpact,music:review.music(),broken:s.broken}
    })
    shots[name]=info
    await page.screenshot({path:path.join(out,name+'.jpg'),quality:88})
    return info
  }
  async function combatShot(name){
    const subject=await page.evaluate(name=>{
      const phase=review.state.phase
      let actor
      review.until(s=>{
        if(s.phase!==phase)return true
        if(name==='reserve')actor=s.foes.find(a=>a.kind==='monk'&&a.reserve)
        else if(name==='orbit'||name==='staffOrbit')actor=s.foes.find(a=>a.kind==='luda'&&a.orbiting&&a.action==='walk'&&a.t>.2)
        else actor=s.foes.find(a=>{
          if(a.action!=='attack'||a.struck)return false
          if(name==='rushCharge'||name==='rushDrive')
            return a.kind==='luda'&&a.rush&&a.move==='drive'&&a.t/a.duration>=(name==='rushCharge'?.34:.66)
          return a.kind==='blue'&&a.move===name&&a.t/a.duration>=a.moment-.065
        })
        return !!actor
      })
      if(!actor)return null
      const s=review.state,a=actor
      return {index:s.actors.indexOf(a),move:a.move,action:a.action,progress:a.t/a.duration,
        distance:Math.hypot(s.hero.x-a.x,s.hero.z-a.z),second:!!a.secondPhase,
        reserve:s.foes.map(b=>!!b.reserve)}
    },name)
    assert.ok(subject,'demo did not show '+name)
    const info=await shot(name)
    info.subject=subject
    if(name==='reserve'&&mobile){
      assert.ok(Math.abs(info.hero[4])<.8,'hero clipped on court entry')
      assert.ok(info.actors.filter(b=>b[1]==='enemy').every(b=>Math.abs(b[4])<.85),'monk clipped on court entry')
    }
    for(const pose of [info.hero,info.actors[subject.index]]){
      assert.ok(pose.slice(4).every(v=>Math.abs(v)<1),name+' outside camera: '+JSON.stringify(pose))
    }
    return subject
  }
  // Follow the actual demo input through catch, landing and a clean kick.
  async function guardShot(kind,beat){
    const frame=await page.evaluate(({kind,beat})=>{
      const phase=review.state.phase
      let a
      review.until(s=>{
        if(s.phase!==phase)return true
        a=s.foes.find(b=>b.kind===kind)
        if(!a)return false
        if(beat==='Guard')return a.pushGuard&&a.t>=.19
        if(beat==='Push')return a.action==='shove'&&a.struck
        if(beat==='Down')return s.hero.action==='topple'&&s.hero.t>=.63
        if(beat==='Break')return a.guardBroken&&a.t>=.14
        if(beat==='Cover')return a.unarmed&&a.action==='guard'&&a.t>=.19&&!a.pushGuard
      })
      const h=review.state.hero
      return {ok:review.state.phase===phase,head:review.project(...review.sockets().head),action:h.action}
    },{kind,beat})
    assert.ok(frame.ok,kind+' missed '+beat)
    if(beat==='Down'||beat==='Push')assert.equal(frame.action,'topple')
    assert.ok(frame.head.slice(0,2).every(v=>Math.abs(v)<1),kind+' '+beat+' head off screen '+frame.head)
    await shot(kind+beat)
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
  assert.deepEqual(await page.evaluate(checkPass),{clear:true,bank:true,open:true,pines:16},'Pavilion skyline and pine turn')
  await page.evaluate(()=>review.demo(true))
  const armyBeats=['spearGuard','pull','groundPunch']
  for(const [phase,cues] of Object.entries({
    trail:{wood:6.55,patrol:8.51,stones:9.37,descend:10.4,arrive:11.55,approach:12.67},
    scouts:{circle:.48,chop:1.41,check:1.89,punch1:2.46,hook1:3,stamp1:3.58,drive1:4.11},
    help:{lastfall:.3,getup:1.45,passOnStairs:2.45,meet:3.12,join:3.66,third:4.84},
    bend:{pines:0,upperSteps:2.9,turn:4.8},
    awaken:{sword:5.42},gods:{gods:0},court1:{courtEntry:.2,first:1.49,pair:2.54},court2:{next:1.3},
    drums:{ring:.17,settling:.4,smoke:1.26},army1:{line:1.83},army2:{formation:2.14},duel:{duel:.05},struggle:{bind:.74},
    seize:{pin:.9},daze:{officer:.4,blink1:1.04,again:1.46,blink2:1.95,both:2.56,closing:3.02,closed:3.18},recognize:{swap:0,opening:.2,butcher:.83},
    accuse:{accuse:.49},fist:{lift:.71},final:{market:.59},halt:{halt:.43,press:1.86,rise:3.01},wake:{groans:1.74,rolling:2.32,threshold:3.68,wake:4.6}
  }))for(const [name,t] of Object.entries(cues)){
    await until(phase,t)
    if(name==='pines'){
      // Freeze the shot and cross the temple visibility boundary without
      // advancing the actors, camera or wind. Ignore tiny shading differences.
      const changed=await page.evaluate(()=>{
        review.until(s=>s.hero.z<=-34.95)
        const h=review.state.hero,z=h.z
        const gl=document.getElementById('view').getContext('webgl2')
        const w=gl.drawingBufferWidth,height=gl.drawingBufferHeight
        function sample(at){
          h.z=at
          review.frame()
          const pixels=new Uint8Array(w*height*4)
          gl.readPixels(0,0,w,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          return pixels
        }
        const before=sample(-35),after=sample(-35-1e-8)
        h.z=z
        review.frame()
        let count=0
        for(let i=0;i<before.length;i++)if(Math.abs(before[i]-after[i])>5)count++
        return count/(w*height*3)
      })
      assert.ok(changed<.0001,'Terrain changed between the pines: '+changed)
    }
    await shot(name)
    if(name==='circle')assert.equal(await page.locator('#life').count(),0)
    if(name==='courtEntry'){
      const monk=await combatShot('reserve')
      assert.deepEqual(monk.reserve,[false,false,true])
      assert.notEqual(monk.action,'attack')
    }
    // The demo uses the same combat rules. Inspect actual openings instead
    // of assuming a specific second for a parry, guard break or disarm.
    if(name==='sword'){
      assert.match(await page.locator('#hint').innerText(),mobile?/「架」.*来剑/:/L.*来剑/)
      await page.evaluate(()=>review.until(s=>s.phase!=='awaken'||
        s.actors.some(a=>a.kind==='blue'&&a.action==='wakeStone'&&a.t>.61&&a.y>9.72)))
      assert.equal((await shot('swordLeap')).phase,'awaken')
      assert.ok(await page.evaluate(()=>review.state.actors.some(a=>
        a.kind==='red'&&a.flag==='statue'&&a.action==='statue')))
    }
    if(name==='gods'){
      assert.deepEqual(await page.evaluate(()=>review.state.foes.map(a=>a.kind)),['blue'])
      assert.equal((await combatShot('slash')).second,false)
      await page.evaluate(()=>review.until(s=>s.phase!=='gods'||s.foes.some(a=>
        a.kind==='blue'&&a.deflected&&a.action==='stagger'&&a.t>.12)))
      assert.equal((await shot('deflected')).phase,'gods')
      assert.equal((await combatShot('pierce')).second,false)
      // Stop at the very first frame where either the threshold or the
      // second guardian changed. Joining must not make the statue targetable.
      const join=await page.evaluate(()=>{
        const [blue,red]=['blue','red'].map(kind=>review.state.actors.find(a=>a.kind===kind))
        review.until(s=>s.phase!=='gods'||red.flag!=='statue'||blue.hp<blue.max/2)
        return {below:blue.hp<blue.max/2,flag:red.flag,hp:red.hp,foes:review.state.foes.map(a=>a.kind)}
      })
      assert.deepEqual(join,{below:true,flag:'joining',hp:360,foes:['blue']})
      await page.evaluate(()=>review.until(s=>s.phase!=='gods'||s.actors.some(a=>
        a.kind==='red'&&a.flag==='joining'&&a.action==='wakeStone'&&a.t>.61&&a.y>9.72)))
      assert.equal((await shot('umbrellaLeap')).phase,'gods')
      await page.evaluate(()=>review.until(s=>s.phase!=='gods'||s.foes.some(a=>a.kind==='red')))
      assert.deepEqual(await page.evaluate(()=>review.state.foes.map(a=>a.kind).sort()),['blue','red'])
      assert.ok(await page.evaluate(()=>review.state.foes.every(a=>a.landed)))
      await shot('bothGuardians')
      assert.equal((await combatShot('cross')).second,true)
      for(const beat of ['Guard','Push','Down','Break'])await guardShot('red',beat)
    }
    if(name==='line'||name==='formation'){
      assert.ok(await page.evaluate(()=>review.state.foes.every(a=>a.kind==='soldier'&&a.max===65)))
      // Pull and guard can occur in either order depending on the formation.
      while(armyBeats.length){
        const cue=await page.evaluate(({phase,pending})=>{
          let found
          review.until(s=>{
            if(s.phase!==phase)return true
            found=pending.find(key=>key==='groundPunch'
              ?s.hero.action==='punch'&&s.hero.aim?.ground&&s.hero.struck
              :s.foes.some(a=>key==='pull'?a.pull:a.action==='guard'))
            return !!found
          })
          return found
        },{phase,pending:armyBeats})
        if(!cue)break
        armyBeats.splice(armyBeats.indexOf(cue),1)
        if(cue==='pull')await frame(.23)
        assert.equal((await shot(cue)).phase,phase)
      }
      if(name==='formation')assert.deepEqual(armyBeats,[])
    }
    if(name==='duel'){
      assert.equal(await page.evaluate(()=>review.state.rival.unarmed),false)
      await combatShot('staffOrbit')
      for(const beat of ['Guard','Push','Down','Break'])await guardShot('luda',beat)
      await page.evaluate(()=>{
        review.until(s=>s.phase!=='duel'||s.rival.disarmReady&&s.rival.action==='attack'&&s.rival.t>s.rival.duration*.32)
        review.demo(false);review.frame()
      })
      assert.equal((await shot('disarm')).phase,'duel')
      assert.match(await page.locator('#objective').innerText(),/夺取哨棒/)
      assert.match(await page.locator('#hint').innerText(),mobile?/「架」.*夺棒/:/L.*夺棒/)
      await page.evaluate(()=>review.demo(true))
    }
    if(name==='bind'){
      await until('duel')
      assert.ok(await page.evaluate(()=>review.state.rival.unarmed))
      await shot('unarmed')
      await combatShot('orbit')
      const load=await combatShot('rushCharge')
      const drive=await combatShot('rushDrive')
      await guardShot('luda','Cover')
      assert.ok(load.distance>2 && drive.distance<load.distance,'officer did not close with the punch')
    }
    if(name==='halt'){
      assert.equal(shots.halt.punches,3)
      assert.equal(await page.evaluate(()=>review.state.rival.round),2,'third punch landed')
      assert.equal(await page.locator('#line').innerText(),'智深！')
    }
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
  const {points,groundImpact}=shots.groundPunch
  assert.ok(groundImpact,'no contact on prone soldier')
  const offset=Math.hypot(...['x','y','z'].map((axis,i)=>points.right[i]-groundImpact[axis]))
  assert.ok(offset<.25,'ground punch missed by '+offset+' m')
  const end=await until('end')
  assert.equal(await page.locator('#heading').innerText(),'酒醒五台山')
  fs.writeFileSync(path.join(out,'shots.json'),JSON.stringify(shots,null,2))
  assert.deepEqual(errors,[])
  assert.equal(end.defeated,6);assert.equal(end.throws,2);assert.equal(end.punches,3)
  assert.ok(!end.log.includes('defeat'))
  console.log('OK',mobile?'touch':'keyboard',Object.keys(shots).length,'frames. End',end.log.join(' '))
 }finally{await browser.close()}
}
main().catch(e=>{console.error((e.stack||String(e)).slice(0,530));process.exitCode=1})
