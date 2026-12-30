// Keep the original import order and embedded data format for offline playback.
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
for(const name of ['simulation','world','hero','impact','cast','fx','audio','director','song','entrances']){
  imports['app/'+name+'.js']=uri(read('src/'+name+'.js'))
}
const assets={
  woodsong:'data:audio/mpeg;base64,'+read('private/woodsong.mp3').toString('base64'),
  wutai:text('assets/Wutai.obj'), wutaiMtl:text('assets/Wutai.mtl'),
  court:text('assets/Court.obj'), courtMtl:text('assets/Court.mtl'),
  landscape:'data:image/png;base64,'+read('../art/approved/半山酒亭望云水.png').toString('base64'),
  glb:read('private/GreyRobe.glb').toString('base64')
}
const page=text('shell.html')
  .replace('__WUTAI_IMPORTS__',()=>JSON.stringify({imports}))
  .replace('__WUTAI_DATA__',()=>JSON.stringify(assets).replace(/<\/script/gi,'<\\/script'))
mkdirSync(local('dist/'),{recursive:true})
writeFileSync(local('dist/index.html'),page)
console.log('game/dist/index.html',Buffer.byteLength(page),createHash('sha256').update(page).digest('hex'))
