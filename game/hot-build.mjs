// Build a self-contained launcher and a public runtime containing no private inputs.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const path=name=>new URL(name,import.meta.url)
const text=name=>readFileSync(path(name),'utf8')
const digest=data=>createHash('sha256').update(data).digest('hex')
const encoded=data=>Buffer.from(data).toString('base64')
const index=text('dist/index.html'),release=JSON.parse(text('dist/version.json'))
assert.equal(digest(index),release.sha256)
assert.equal(release.game,'wutai-grey')
const version=release.version
const data=index.match(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/)[1]
const map=index.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]
const assets=JSON.parse(data)
const inputs=JSON.parse(text('baseline.json')).assetSource
assert.equal(digest(Buffer.from(assets.glb,'base64')),inputs.glb)
assert.equal(digest(Buffer.from(assets.woodsong.split(',')[1],'base64')),inputs.woodsong)
const {imports}=JSON.parse(map)
imports['app/updates.js']='data:text/javascript;base64,'+encoded(text('src/hot-client.js'))
const runtime=index.replace(data,'__WUTAI_DATA__')
  .replace(/ data-home="[^"]*"/,'')
  .replace(map,()=>JSON.stringify({imports}))
  .replace('<meta charset="utf-8">','<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src data: blob: \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; media-src data: blob:; connect-src data: blob:">')
assert.ok(runtime.includes('Content-Security-Policy'))
assert.ok(!runtime.includes('chatgpt.site')&&!runtime.includes(assets.woodsong.slice(80,500))&&!runtime.includes(assets.glb.slice(80,500)))
assert.ok(runtime.includes('data-version="'+version+'"')&&runtime.split('__WUTAI_DATA__').length===2)
const packed=gzipSync(runtime,{level:9})
const blob=createHash('sha1').update('blob '+packed.length+'\0').update(packed).digest('hex')
const previous=existsSync(path('mobile/latest.json'))?JSON.parse(text('mobile/latest.json')):null
const sha256=digest(runtime)
assert.ok(!previous||previous.version<=version,'Do not publish a downgrade')
const revision=previous?.version===version?previous.revision+Number(previous.sha256!==sha256):1
const manifest={game:release.game,format:1,version,revision,sha256,bytes:Buffer.byteLength(runtime),blob,assets:digest(data)}
// Leave template and asset strings inert until the launcher selects a version.
const wrapper=text('hot.html')
 .replace('__SCRIPT__',()=>text('src/hot-loader.js'))
 .replace('__MANIFEST__',()=>JSON.stringify(manifest))
 .replace('__RUNTIME__',()=>JSON.stringify(runtime).replaceAll('<','\\u003c'))
 .replace('__ASSETS__',()=>data)
const output='dist/醉打山门-自动更新版.html'
writeFileSync(path(output),wrapper)
const stage=process.argv.includes('--publish')||process.argv.some(arg=>arg.startsWith('--version='))
for(const directory of stage?['dist/mobile','mobile']:['dist/mobile']){
 mkdirSync(path(directory),{recursive:true})
 writeFileSync(path(directory+'/runtime.gz'),packed)
 writeFileSync(path(directory+'/latest.json'),JSON.stringify(manifest,null,2)+'\n')
}
console.log(fileURLToPath(path(output)),Buffer.byteLength(wrapper),'bytes')
console.log('Mobile',version,revision,'runtime',packed.length,'bytes',sha256)
