// Generate a local rehearsal page from a completed build. All game data
// stays in the ignored dist/ directory. Never ship a second copy of the rig.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {Stage,dist,clamp} from '../src/simulation.js'

const local=name=>new URL(name,import.meta.url)
const read=name=>readFileSync(local(name),'utf8')
const game=read('../dist/index.html')
const {imports}=JSON.parse(game.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1])
const {glb}=JSON.parse(game.match(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/)[1])
const main=Buffer.from(imports.main.split(',')[1],'base64').toString()
assert.equal(main,read('../src/main.js'),'Rebuild game/dist/index.html first')
for(const key in imports){
  if(key==='main'||(key.startsWith('app/')&&!key.startsWith('app/node_modules/')&&
      !['app/cast.js','app/hero.js'].includes(key)))delete imports[key]
}

// Replay the two blows in the real spectator simulation, including hit-stop.
// The studio only needs the timing and expression values for Zheng's face.
const src=main.match(/^function demo\s*\([^)]*\)\s*\{[\s\S]*?^\}/m)?.[0]
assert(src,'Missing demo() in main.js')
const demo=runInNewContext('('+src+')',{dist},{filename:'main.js:demo'})
const stage=new Stage(),samples=[]
stage.start()
for(let i=0;i<60*720&&stage.phase!=='halt';i++){
  const start=stage.time
  stage.step(1/60,demo(stage)||{x:0,z:0,forward:true})
  stage.events.length=0
  const z=stage.actors.find(a=>a.kind==='zheng')
  if(z)samples.push([z.read??1,z.round??0,z.recoil??0,clamp(stage.time-start,0,1/60),stage.phase])
}
assert(stage.phase==='halt'&&samples.some(p=>p[1]===1)&&samples.some(p=>p[1]===2)&&samples.every(p=>p[1]<3))
const page=read('studio.html').replace('__MAP__',()=>JSON.stringify({imports}))
  .replace('__B64__',()=>glb).replace('__ZHENG__',()=>JSON.stringify(samples))
const dest='../dist/人物与身段.html'
writeFileSync(local(dest),page)
console.log('game/dist/人物与身段.html',samples.length,'Zheng samples')
