// Exercise the production input bindings on the offline build. The QA clock
// advances at 60 Hz, including while an actual key or touch contact is held.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const {chromium} = require('playwright')

const game = path.resolve(__dirname, '..')
const out = path.resolve(process.argv[2] || path.join(game, 'dist/checks/inputs'))
const entry = pathToFileURL(path.join(game, 'dist/index.html')).href + '?qa=1'
const buttons = {j: 'attack', k: 'kick', l: 'guard'}

async function exercise(browser, touch) {
  const mode = touch ? 'touch' : 'keyboard'
  const page = await browser.newPage({
    viewport: touch ? {width:412, height:844} : {width:1152, height:672},
    isMobile:touch, hasTouch:touch
  })
  const errors = []
  page.on('pageerror', e => errors.push(e.message.slice(0, 220)))
  const shot = name => page.screenshot({path:path.join(out, mode+'-'+name+'.jpg'), quality:90})
  const frame = dt => page.evaluate(seconds => review.frame(seconds), dt)
  const until = async (phase, t=0) => {
    const status = await page.evaluate(args => review.until(...args), [phase,t])
    assert.equal(status.phase, phase, 'phase timeout: '+JSON.stringify(status))
    assert.ok(status.t >= t)
    return status
  }
  const button = key => page.locator('[data-key="'+buttons[key]+'"]')
  const tap = key => touch ? button(key).tap() : page.keyboard.press(key)
  const cdp = touch && await page.context().newCDPSession(page)
  async function hold(key, down) {
    if (!touch) return down ? page.keyboard.down(key) : page.keyboard.up(key)
    const points = []
    if (down) {
      const r = await button(key).boundingBox()
      assert.ok(r && r.width >= 44 && r.height >= 44, key+' not available on touch')
      points.push({x:r.x+r.width/2, y:r.y+r.height/2})
    }
    await cdp.send('Input.dispatchTouchEvent', {
      type:down?'touchStart':'touchEnd', touchPoints:points
    })
  }
  async function demo(enabled) {
    await page.evaluate(value => { review.demo(value); review.frame(0) }, enabled)
  }
  async function tryBrace(kind) {
    // Pick up the controls as the weapon settles. Let the first jab hit
    // the shaft and deliberately kick through the next guard.
    for(const key of ['j','k']){
      const ready=await page.evaluate(kind=>{
        const phase=review.state.phase
        review.until(s=>s.phase!==phase || s.target?.kind===kind &&
          s.target.pushGuard && s.target.t>=.16 && s.target.t<.55 &&
          ['idle','walk','guard'].includes(s.hero.action) &&
          Math.hypot(s.target.x-s.hero.x,s.target.z-s.hero.z)<(kind==='red'?1.83:1.5))
        return review.state.phase===phase
      },kind)
      assert.ok(ready,'missing horizontal guard for '+kind)
      await demo(false)
      assert.match(await page.locator('#hint').innerText(),kind==='red'?/横伞反推/:/横棒反推/)
      await shot(kind+'-guard-'+key)
      await tap(key)
      if(key==='j'){
        assert.equal((await frame(.86)).action,'topple')
        await frame(.49)
        await shot(kind+'-fall')
        assert.equal((await frame(.69)).action,'idle')
      }else{
        assert.equal((await frame(.51)).action,'kick')
        assert.ok(await page.evaluate(()=>review.state.target.guardBroken))
        await shot(kind+'-open')
      }
      await demo(true)
    }
  }
  async function windup(lead) {
    const found = await page.evaluate(seconds => {
      const deadline=review.state.elapsed+8
      review.until(s => s.elapsed>=deadline || s.foes.some(a =>
        a.action==='attack' && !a.struck && a.duration*.58-a.t<seconds))
      return review.state.elapsed<deadline
    },lead)
    assert.ok(found,'no staff attack in eight seconds')
  }
  try {
    await page.goto(entry)
    await page.waitForFunction(() => window.review, null, {timeout:45000})
    await shot('title')
    if (touch) await page.tap('#watch')
    else await page.click('#watch')
    await until('scouts')
    await demo(false)
    await page.evaluate(() => {
      const s=review.state, emit=s.emit
      const counts=review.counts={hurt:0, normal:0, perfect:0}
      s.emit=function(type, data) {
        if(type==='block') counts[data?.perfect?'perfect':'normal']++
        if(type==='hurt') counts.hurt++
        return emit.apply(this,arguments)
      }
    })
    assert.equal(await page.locator('#life').count(),0)
    assert.equal(await page.evaluate(() => 'hp' in review.state.hero),false)
    if (touch) for (const key of Object.keys(buttons)) assert.ok(await button(key).isVisible())
    await tap('j')
    assert.equal((await frame(.1)).action, 'punch')
    await frame(.41)
    await tap('k')
    assert.equal((await frame(.12)).action, 'kick')
    await shot('kick')

    // Stay still under fire. No loss, restart prompt or stat penalties.
    const idle = await frame(34)
    assert.equal(idle.phase, 'scouts')
    const strain = await page.evaluate(() => review.state.hero.strain)
    assert.ok(strain>0 && strain<=100, 'no impact feedback')
    assert.ok(await page.evaluate(() => review.counts.hurt>5))
    assert.ok(await page.locator('#strain').isVisible())
    assert.ok(await page.locator('#strain').evaluate(el => Number(el.style.opacity)>0))
    assert.equal(await page.locator('#modal').isVisible(), false)
    assert.doesNotMatch(await page.locator('body').innerText(),/重试此战|再来过/)
    await shot('under-fire')
    await hold('l',true)
    assert.equal((await frame(.8)).action,'guard')
    await shot('guard')
    await frame(11)
    assert.equal(await page.evaluate(() => review.state.hero.strain),0)
    assert.ok(await page.evaluate(() => review.counts.normal>0))
    assert.equal(await page.locator('#strain').isVisible(),false)
    await hold('l',false)
    assert.notEqual((await frame(.1)).action,'guard')

    // A held J must release on impact even with the key/finger still down.
    await windup(.32)
    await hold('j',true)
    assert.equal((await frame(.15)).action,'charge')
    await frame(.25)
    assert.deepEqual(await page.evaluate(() => {
      const s=review.state, h=s.hero
      return [s.chargeHeld,h.forced,h.impactProtected,h.burst]
    }), [false,true,true,false])
    await shot('forced')
    await hold('j',false)
    await frame(.65)

    // Time the next guard against the monk's real windup. A pulled attacker
    // must be close enough to take a direct punch, without an intervening K.
    await windup(.12)
    const before = await page.evaluate(() => review.counts.perfect)
    await tap('l')
    await frame(.23)
    assert.equal(await page.evaluate(() => review.counts.perfect),before+1)
    await frame(.09)
    assert.ok(await page.evaluate(() => {
      const {hero:h,target:a}=review.state
      return a.action==='stagger' && Math.hypot(h.x-a.x,h.z-a.z)<1.6
    }),'monk was not pulled into close range')
    await shot('parry')
    const hp = () => page.evaluate(() => review.state.foes.reduce((n,a) => n+a.hp,0))
    const initial = await hp()
    await tap('j')
    assert.equal((await frame(.15)).action, 'punch')
    await frame(.26)
    assert.ok((await hp())<initial,'parry did not open a direct punch')
    const counts = await page.evaluate(() => review.counts)

    // Hand back to the same demo controls. Stop as the sword comes down.
    await demo(true)
    await until('awaken',5.44)
    await demo(false)
    await shot('awaken')
    assert.match(await page.locator('#hint').innerText(),touch?/「架」.*来剑/:/L.*来剑/)
    if (touch) {
      assert.ok(await button('l').isVisible())
      assert.equal(await button('k').isVisible(),false)
      assert.equal(await button('j').isVisible(),false)
    } else {
      await tap('k')
      assert.equal(await page.evaluate(() => review.state.braced),false)
    }
    await frame(1)
    assert.equal(await page.evaluate(() => review.state.braced),false)
    await tap('l')
    assert.equal(await page.evaluate(() => review.state.braced),true)
    await page.evaluate(() => review.until(s => s.phase!=='awaken' ||
      s.actors.some(a => a.kind==='blue' && a.action==='wakeStone' && a.t>.61 && a.y>9.72)))
    assert.ok(await page.evaluate(() => {
      const s=review.state, red=s.actors.find(a => a.kind==='red')
      return s.phase==='awaken' && red.flag==='statue' && red.action==='statue'
    }),'umbrella guardian moved during the sword leap')
    await shot('sword-leap')
    await until('gods')
    assert.deepEqual(await page.evaluate(() => review.state.foes.map(a => a.kind)),['blue'])
    assert.match(await page.locator('#enemy').innerText(),/哼将/)
    await shot('gods')

    // Take control as the spear shaft comes across, and break its guard
    // with a real K. The soldier is still alive and open to a follow-up.
    await demo(true)
    await tryBrace('red')
    await until('army1')
    const soldier=await page.evaluate(() => {
      review.until(s => {
        if(!['army1','army2'].includes(s.phase))return true
        const h=s.hero,a=s.target
        return a?.action==='guard' && a.t<.34 && ['idle','walk','guard'].includes(h.action)
          && Math.hypot(a.x-h.x,a.z-h.z)<1.7
      })
      const a=review.state.target
      return a && {id:a.id,kind:a.kind,action:a.action,max:a.max}
    })
    assert.equal(soldier?.kind,'soldier','no close spear guard')
    assert.equal(soldier.action,'guard')
    assert.equal(soldier.max,65)
    await demo(false)
    assert.match(await page.locator('#hint').innerText(),touch?/「蹬」.*横枪/:/横枪.*K/)
    await shot('spear-guard')
    await tap('k')
    assert.equal((await frame(.41)).action,'kick')
    assert.ok(await page.evaluate(id => review.state.foes.some(a =>
      a.id===id && a.action==='stagger' && a.lastStrike==='kick'),soldier.id))
    assert.match(await page.locator('#hint').innerText(),touch?/「拳」.*追击/:/J.*追击/)
    await shot('spear-break')
    // Measure from the actual break. Hit stop must not shorten the opening.
    const beforeCharge=await page.evaluate(id => {
      const s=review.state,a=s.foes.find(a => a.id===id)
      const start=s.elapsed-a.t
      review.until(s => s.elapsed-start>=.8)
      return {action:a.action,hp:a.hp}
    },soldier.id)
    assert.equal(beforeCharge.action,'stagger','spear guard closed before 0.8 seconds')
    await shot('spear-stagger')
    await hold('j',true)
    assert.equal((await frame(.51)).action,'charge')
    assert.ok(await page.evaluate(id => {
      const {hero:h,foes}=review.state
      return h.charge===1 && h.chargeTarget===id && foes.some(a => a.id===id && a.action==='stagger')
    },soldier.id),'guard break did not allow a full charge')
    await shot('spear-charge')
    await hold('j',false)
    assert.equal((await frame(.27)).action,'swing')
    assert.ok(await page.evaluate(({id,hp}) => {
      const s=review.state,a=s.actors.find(a => a.id===id)
      return s.hero.struck && a.hp<hp && a.lastStrike==='swing'
    },{id:soldier.id,hp:beforeCharge.hp}),'charged follow-up missed the staggered soldier')
    await shot('spear-punish')

    // Take over during the clearly signalled disarm opportunity, before
    // the demo can block. Only a fresh L press should advance this beat.
    await demo(true)
    await until('duel')
    await tryBrace('luda')
    await page.evaluate(() => review.until(s => s.phase!=='duel' ||
      s.rival.disarmReady && s.rival.action==='attack' && s.rival.t>.3*s.rival.duration))
    await demo(false)
    assert.match(await page.locator('#hint').innerText(),touch?/「架」.*夺棒/:/L.*夺棒/)
    await windup(.12)
    await tap('l')
    assert.equal((await frame(.38)).phase,'struggle')
    await shot('disarm')
    await demo(true)
    await until('duel')
    assert.ok(await page.evaluate(() => review.state.rival.unarmed))

    // Preserve the interactive ending: only two punches may land.
    await until('final')
    await demo(false)
    for(let i=1;i<=3;i++){
      await hold('j',true)
      await frame(.75)
      await hold('j',false)
      const state=await frame(i===3?.7:1.18)
      assert.equal(state.punches,i)
      assert.equal(state.phase,i===3?'halt':'final')
      assert.equal(await page.evaluate(() => review.state.rival.round),Math.min(i,2))
    }
    assert.equal(await page.locator('#line').innerText(),'智深！')
    await shot('halt')
    await until('wake',3.4)
    await shot('wake')
    await until('end')
    assert.equal(await page.locator('#heading').innerText(),'酒醒五台山')
    assert.deepEqual(errors,[])
    console.log('OK',mode,'J / K / L, sword leap, spear guard, disarm, ending. Scouts',counts)
  } finally {
    await page.close()
  }
}

async function main() {
  fs.mkdirSync(out,{recursive:true})
  const browser = await chromium.launch({headless:true,
    executablePath:process.env.CHROME_BIN||undefined,args:['--enable-gpu']})
  try {
    await exercise(browser,false)
    await exercise(browser,true)
  } finally {
    await browser.close()
  }
}
main().catch(e=>{console.error((e.stack||String(e)).slice(0,1200));process.exitCode=1})
