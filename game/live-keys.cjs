// Smoke test the normal file: launch, without QA flags or a manual clock.
const path=require('node:path')
const {chromium}=require('playwright'), {pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
;(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--enable-gpu']})
const p=await browser.newPage({viewport:{width:1152,height:648}})
try{
const errors=[]
p.on('pageerror',e=>errors.push(e.message.slice(0,150)))
await p.goto(pathToFileURL(process.argv[2]||path.join(__dirname,'dist/index.html')).href)
await p.click('#begin')
const hint=async (word)=>{await p.waitForFunction(w=>document.querySelector('#hint').textContent.includes(w),word,{timeout:26000}); console.log(await p.locator('#hint').textContent())}
const press=k=>p.keyboard.press(k)
await hint('打右直拳')
await press('j')
await press('j')
await press('j')
await hint('接左摆拳')
await p.waitForTimeout(1400)
assert.match(await p.locator('#hint').textContent(),/接左摆拳/)
await p.keyboard.down('j');await hint('踏步震地');await p.waitForTimeout(680);await p.keyboard.up('j')
assert.match(await p.locator('#hint').textContent(),/踏步震地/)
await press('j');await hint('进身冲拳')
await press('j');await hint('迎面蹬踹')
await press('k');await hint('举拳蓄力')
await press('j');await p.waitForTimeout(420);await hint('举拳蓄力')
await p.keyboard.down('j');await hint('抡出去');await p.keyboard.up('j')
await hint('锁定亭柱');await press('q');await hint('打塌凉亭');await press('j')
await hint('自由移动')
await p.keyboard.down('w')
await p.waitForFunction(()=>document.querySelector('#objective').textContent.includes('两僧拦路'),null,{timeout:32000})
await p.keyboard.up('w')
if(process.argv[3])await p.screenshot({path:process.argv[3]})
assert.deepEqual(errors,[])
console.log('PASS standard launch, live J spam, hold, K, charge, Q/J, W')
}catch(e){console.log('hint',await p.locator('#hint').textContent());throw e}
finally{await browser.close()}
})().catch(e=>{console.error(String(e).slice(0,470));process.exitCode=1})
