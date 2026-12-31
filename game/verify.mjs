import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

const local=path=>new URL(path,import.meta.url)
const spec=JSON.parse(readFileSync(local(process.argv.includes('--candidate')?'candidate.json':'baseline.json'),'utf8'))
const bytes=readFileSync(process.argv.slice(2).find(p=>p!=='--candidate')||local(spec.entry))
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
if(spec.siteVersion>=28){
  assert.ok(s.includes('data-version="'+spec.siteVersion+'"'),'标题版本错误')
  assert.ok(s.includes('id="checkUpdate"')&&s.includes('id="centerView"'),'缺少更新或回正按钮')
  for(const name of ['updates','look'])assert.ok(imports['app/'+name+'.js'],'缺少模块 '+name)
}
const digest=buffer=>createHash('sha256').update(buffer).digest('hex')
const data=JSON.parse(s.match(/<script type="application\/json" id="data">([\s\S]+?)<\/script>/)[1])
assert.equal(data.scenery,'wutai-ink-c','不是皴染场景构建')
assert.deepEqual(Object.keys(data).sort(),['glb','scenery','woodsong'])
assert.equal(digest(Buffer.from(data.glb,'base64')),spec.assetSource.glb,'灰衣角色已变更')
assert.equal(digest(Buffer.from(data.woodsong.split(',')[1],'base64')),spec.assetSource.woodsong,'樵夫山歌已变更')
const world=source('app/world.js')
for(const id of ['wutai-ink-','court-wash-v1-','TempleTerrain','fieldBrush','streetBrush','brushPaper']){
  assert.ok(world.includes(id),'缺少皴染场景或着色器 '+id)
}
for(const name of ['earth','stone','valley']){
  const texture=readFileSync(local('../pavilion/assets/'+name+'.webp'))
  assert.ok(world.includes(texture.toString('base64')),'未使用已确认的场景贴图 '+name)
}
const sha=digest(bytes)
assert.equal(sha,spec.sha256,'文件与版本清单 '+spec.id+' 不符，请核实构建来源')
assert.equal(bytes.length,spec.bytes)
console.log(spec.id,sha,'OK')
