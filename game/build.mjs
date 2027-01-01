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
const baseline=JSON.parse(text('baseline.json'))
function privateAsset(name,key){
  const path='private/'+name
  const bytes=existsSync(local(path))&&read(path)
  if(!bytes||createHash('sha256').update(bytes).digest('hex')!==baseline.assetSource[key]){
    throw Error(path+' 缺失或版本不符。请先备份并移走旧文件，再从 '+baseline.assetSource.archive+' 解出的 index.html 导入素材。')
  }
  return bytes.toString('base64')
}
// Validate both inputs before replacing any previously playable file.
const assets={
  woodsong:'data:audio/mpeg;base64,'+privateAsset('woodsong.mp3','woodsong'),
  scenery:'wutai-ink-c',
  glb:privateAsset('GreyRobe.glb','glb')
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
for(const name of ['simulation','world','hero','impact','cast','fx','audio','director','song','entrances','memory','updates','look']){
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
// Keep the private host address with the local build inputs.
const host=process.env.WUTAI_SITE_URL||(existsSync(local('private/site.txt'))&&text('private/site.txt').trim())
if(!host)throw Error('请设置 WUTAI_SITE_URL 或在 game/private/site.txt 中填写站点根地址')
const target=new URL(host)
if(target.protocol!=='https:'||target.pathname!=='/'||target.username||target.password||target.search||target.hash)throw Error('请输入无参数的 HTTPS 站点根地址')
const home=target.href
// A local candidate writes dist/mobile only. Keep the live manifest pinned.
const candidate=process.argv.includes('--candidate')
const explicit=process.argv.find(x=>x.startsWith('--version='))
if(candidate&&(explicit||process.argv.includes('--publish')))throw Error('Use --candidate separately from release flags')
const version=candidate?JSON.parse(text('candidate.json')).siteVersion:Number(explicit?.slice(10)??baseline.siteVersion)
if(!Number.isSafeInteger(version)||version<1)throw Error('Pass --version=<release number>')
const page=text('shell.html').replace(/\r\n/g,'\n')
  .replace('__VERSION__',String(version)).replace('__HOME__',home)
  .replace('__WUTAI_IMPORTS__',()=>JSON.stringify({imports}))
  .replace('__WUTAI_DATA__',()=>JSON.stringify(assets).replace(/<\/script/gi,'<\\/script'))
mkdirSync(local('dist/'),{recursive:true})
writeFileSync(local('dist/index.html'),page)
const release={game:'wutai-grey',version,bytes:Buffer.byteLength(page),sha256:createHash('sha256').update(page).digest('hex')}
mkdirSync(local('dist/play/'),{recursive:true})
writeFileSync(local('dist/play/index.html'),text('play.html').replace(/\r\n/g,'\n').replace('__HOME__',home))
writeFileSync(local('dist/version.json'),JSON.stringify(release)+'\n')
console.log('game/dist/index.html',release)
// Build the downloadable launcher from the same verified inputs.
await import('./hot-build.mjs')
