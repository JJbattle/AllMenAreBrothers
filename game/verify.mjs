import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

const local=path=>new URL(path,import.meta.url)
const spec=JSON.parse(readFileSync(local('baseline.json'),'utf8'))
const bytes=readFileSync(process.argv[2]||local(spec.entry))
const s=bytes.toString()
assert.ok(s.includes('略过练拳')&&s.includes('观战演示'),'找不到灰衣版开场或练拳入口')
const raw=s.match(/<script type="importmap">([\s\S]*?)<\/script>/)
assert.ok(raw,'缺少游戏模块表')
const {imports}=JSON.parse(raw[1])
const source=key=>Buffer.from(imports[key].split(',')[1],'base64').toString()
assert.ok(source('main').includes('头一路 · 太祖长拳'),'练拳流程不符')
for(const name of ['simulation','world','hero','director','entrances','song']){
  assert.ok(imports['app/'+name+'.js'],'缺少模块 '+name)
}
const sha=createHash('sha256').update(bytes).digest('hex')
assert.equal(sha,spec.sha256,'与已确认的正式基线不符，请核实构建来源和版本记录')
assert.equal(bytes.length,spec.bytes)
console.log(spec.id,sha,'OK')
