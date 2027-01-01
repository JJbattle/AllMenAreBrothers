// Each test runs with an independent scene, animation clock and GLTF loader.
import {spawnSync} from 'node:child_process'
import {readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const root = new URL('./',import.meta.url)
const checks = readdirSync(root).filter(f=>f.endsWith('.mjs') && f!=='run.mjs').sort()
const failures = []
for(const name of checks){
  const run = spawnSync(process.execPath,[fileURLToPath(new URL(name,root))],{encoding:'utf8'})
  if(run.error)throw run.error
  if(run.status!==0){
    console.error(name,run.stdout,run.stderr)
    failures.push(name)
  }else console.log('PASS',name)
}
if(failures.length)throw new Error('Failed: '+failures.join(', '))
console.log(checks.length+' role checks passed')
