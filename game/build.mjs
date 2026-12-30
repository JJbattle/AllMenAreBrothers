// Compile the scenery as a library. All stages share the same Three runtime
// and the formal game's import map. No prototype player, entry or HUD.
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import {readFileSync,mkdirSync,writeFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'

const local=path=>new URL(path,import.meta.url)
const read=path=>readFileSync(local(path))
const text=path=>read(path).toString()
const uri=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64')
if(!existsSync(local('private/GreyRobe.glb'))||!existsSync(local('private/woodsong.mp3'))){
  throw Error('缺少灰衣角色或山歌。请先用 npm run import-assets -- <灰衣版原始 HTML 路径> 导入。')
}
const three=path=>text('node_modules/three/'+path)
const core='app/node_modules/three/build/three.core.min.js'
const utils='app/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'
const utilsURI=uri(three('examples/jsm/utils/BufferGeometryUtils.js'))
const imports={
  main:uri(read('src/main.js')),
  three:uri(three('build/three.module.min.js').replaceAll('./three.core.min.js',core)),
  [core]:uri(three('build/three.core.min.js')),
  'three/addons/loaders/GLTFLoader.js':uri(three('examples/jsm/loaders/GLTFLoader.js').replaceAll('../utils/BufferGeometryUtils.js',utils)),
  [utils]:utilsURI,
  'three/addons/utils/BufferGeometryUtils.js':utilsURI
}
for(const name of ['simulation','world','hero','impact','cast','fx','audio','director','song','entrances','memory']){
  const entry='src/'+name+'.js'
  const result=await build({
    absWorkingDir:fileURLToPath(local('.')),entryPoints:[entry],format:'esm',target:'es2022',
    bundle:true,write:false,external:['app/*','three','three/*'],loader:{'.webp':'dataurl','.pcm':'binary'},
    minify:true,metafile:true,legalComments:'inline'
  })
  const sources=Object.keys(result.metafile.inputs)
  if(sources.some(f=>/pavilion\/src\/(app|monk|boxing|market)\.js$/.test(f)))throw Error('Unexpected prototype runtime in '+entry)
  if(name==='world'){
    for(const src of ['land','landscape','oldStairs','pathSurface','stoneCourt','valley','architecture','templeWood','censer','battlefield','marketLane']){
      if(!sources.includes('../pavilion/src/'+src+'.js'))throw Error('Missing scene source: '+src)
    }
  }
  imports['app/'+name+'.js']=uri(result.outputFiles[0].contents)
}
const assets={
  woodsong:'data:audio/mpeg;base64,'+read('private/woodsong.mp3').toString('base64'),
  scenery:'wutai-ink-c',
  glb:read('private/GreyRobe.glb').toString('base64')
}
const page=text('shell.html')
  .replace('__WUTAI_IMPORTS__',()=>JSON.stringify({imports}))
  .replace('__WUTAI_DATA__',()=>JSON.stringify(assets).replace(/<\/script/gi,'<\\/script'))
mkdirSync(local('dist/'),{recursive:true})
writeFileSync(local('dist/index.html'),page)
console.log('game/dist/index.html',Buffer.byteLength(page),createHash('sha256').update(page).digest('hex'))
