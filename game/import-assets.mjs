// Only read data from the pinned release. Never run scripts from incoming HTML.
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const local=path=>new URL(path,import.meta.url)
const spec=JSON.parse(readFileSync(local('baseline.json'),'utf8')).assetSource
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
if(!process.argv[2])throw Error('请提供 '+spec.archive+' 解压后 index.html 的路径')
const page=readFileSync(process.argv[2])
assert.equal(hash(page),spec.sha256,'文件与灰衣山歌版基线不符，未导入任何素材')
const data=JSON.parse(page.toString().match(/<script type="application\/json" id="data">([\s\S]+?)<\/script>/)[1])
const inputs=[
  ['glb','GreyRobe.glb',Buffer.from(data.glb,'base64')],
  ['woodsong','woodsong.mp3',Buffer.from(data.woodsong.split(',')[1],'base64')]
]
for(const [key,name,bytes] of inputs){
  assert.equal(hash(bytes),spec[key],name)
  const path=local('private/'+name)
  if(existsSync(path))assert.equal(hash(readFileSync(path)),spec[key],name+' 已有不同版本，未覆盖')
}
mkdirSync(local('private/'),{recursive:true})
for(const [,name,bytes] of inputs){
  const path=local('private/'+name)
  if(!existsSync(path))writeFileSync(path,bytes,{flag:'wx'})
}
assert.equal(hash(readFileSync(local('../art/approved/半山酒亭望云水.png'))),spec.landscape,'远景原画与该版本不匹配')
console.log(spec.archive,'灰衣角色与山歌已核验')
