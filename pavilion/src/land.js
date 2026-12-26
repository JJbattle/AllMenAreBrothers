import {soilHeight,terraceSoil,stoneFlakes} from './soil.js';
import {cragDetails} from './cragDetails.js';
import {buildPass} from './pass.js';
import {uphillBed,uphillGrade} from './uphill.js';
import {lowerSpurs} from './lowerSpurs.js';
import {underRoof,origin} from './terrace.js';
import * as T from 'three';
import rockURL from '../assets/stone.webp';
import soilURL from '../assets/earth.webp';
import {lane, height} from './route.js';
import {wildflowers} from './undergrowth.js';
import {surface,groundWash} from './wash.js';
import {pine} from './pine.js';
import {terraceSkirt} from './escarpment.js';
import {lowerBend} from './descent.js';
import {stoneRelief} from './relief.js';

const {sin,cos,PI,abs,min,max,pow} = Math;
export const randomStream = s => ()=> ((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
const mul=(c,b)=>new T.Color(c).multiplyScalar(b);
class Batch {
  p=[];c=[];idx=[];wear=[];
  bedding=[];strata=null;
  face(points,tint,flip=false) {
    const start=this.p.length/3;
    points.forEach(([x,n,z],i)=>{
      if(this.strata)this.bedding.push(...this.strata);
      if(points.length===4)this.wear.push(i===1||i===2?1:0,i>=2?1:0);
      else this.wear.push(.5,.5);
      this.p.push(x,z,-n);this.c.push(...(Array.isArray(tint)?tint[i]:tint).toArray());
      if(i>=2)this.idx.push(start,start+i-(flip?0:1),start+i-(flip?1:0));
    })
  }
  connect(low,high,color) {
    for(let i=0;i<low.length;i++) {
      let j=(i+1)%low.length;
      this.face([low[i],low[j],high[j],high[i]],color);
    }
  }
  mesh(mat,name) {
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(this.p,3));
    g.setAttribute("color",new T.Float32BufferAttribute(this.c,3));
    g.setIndex(this.idx);g.computeVertexNormals();
    if(name==='cliff'||name==='step'||name==='earth'){
      g.setAttribute('wear',new T.Float32BufferAttribute(this.wear,2));
    }
    if(name==='cliff'){
      g.setAttribute('bedding',new T.Float32BufferAttribute(this.bedding,3));
      // Partly soften each ridge without losing the chisel-cut rock faces.
      const normals=new Map(),src=g.attributes.normal;
      const k=i=>this.p[3*i]+','+this.p[3*i+1]+','+this.p[3*i+2];
      for(let i=0;i<src.count;i++){
        const key=k(i),sum=normals.get(key)||new T.Vector3();
        normals.set(key,sum.add(new T.Vector3().fromBufferAttribute(src,i)));
      }
      for(let i=0;i<src.count;i++){
        const normal=new T.Vector3().fromBufferAttribute(src,i);
        normal.lerp(normals.get(k(i)).normalize(),.39).normalize();
        src.setXYZ(i,normal.x,normal.y,normal.z);
      }
    }
    const m=new T.Mesh(g,mat);m.name=name;
    m.castShadow=m.receiveShadow=true;
    return m;
  }
}
// The painted tree shadow softly overlaps the real shadow map. Keep its
// footprint anchored to the ground even when the camera pans.
function paintedShade(){
  const c=document.createElement("canvas");c.width=c.height=1024;
  const g=c.getContext("2d"),r=randomStream(601);
  g.fillStyle="#fff";g.fillRect(0,0,1024,1024);
  for(const [cx,cy,rad] of [[810,420,215],[983,492,234],[566,290,210],[222,56,250],[95,95,186],[388,184,108],[906,910,220]]){
    for(let i=0;i<35;i++){
      let t=r()*6.28,d=r()*rad,x=cx+d*cos(t),y=cy+d*sin(t);
      const fill=g.createRadialGradient(x,y,0,x,y,62);
      fill.addColorStop(0,'rgba(38,46,69,.17)');fill.addColorStop(1,'rgba(58,51,49,0)');
      g.fillStyle=fill;g.fillRect(x-62,y-62,124,124);
      for(let j=0;j<24;j++){
        let a=r()*6.28,b=r()*59;
        g.beginPath();
        g.ellipse(x+b*cos(a),y+b*sin(a),2+r()*19,2+r()*9,-.48+r()*.85,0,6.283);
        g.fillStyle='rgba(52,47,65,'+(.05+r()*.3)+')';g.fill();
      }
    }
  }
  const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;
  return tex;
}
export async function terrain(scene,clock){
  const shade=paintedShade(), ground=groundWash(randomStream(263));
  const [rock,soil]=await Promise.all([rockURL,soilURL].map(u=>new T.TextureLoader().loadAsync(u)));
  for(const t of [rock,soil]){
    t.wrapS=t.wrapT=t===rock?T.RepeatWrapping:T.MirroredRepeatWrapping;t.colorSpace=T.SRGBColorSpace;
    t.anisotropy=2;
  }
  let r=randomStream(75412),bed=randomStream(54189);
  const range=(a,b)=>a+r()*(b-a);
  const upper=new T.Group();
  upper.name='盘山石台';
  scene.add(upper);
  let root=scene;
  let crags=new Batch(),paving=new Batch(),earth=new Batch(),leaves=new Batch(), tufts=new Batch();
  const trees=[],colliders=[],groves=new Map();
  const herb=randomStream(82),brush=wildflowers(herb);
  const relief=stoneRelief();
  function plant(x,n,z,size,angle,variant=0){
    const below=z< -2.9;
    const key=variant+(below?3:0);
    if(!trees[key])trees[key]=variant===2?pine(34,true):pine(34+variant*118,false,below);
    if(below){
      // Keep the two faces independently cullable. Beneath the ledge the
      // crowns share geometry, use simpler branches and cast no shadows.
      const id=(n< -10?'south':'west')+key;
      if(!groves.has(id))groves.set(id,{source:trees[key],matrices:[]});
      const matrix=new T.Matrix4().makeRotationY(angle);
      matrix.scale(new T.Vector3(size,size,size)).setPosition(x,z,-n);
      groves.get(id).matrices.push(matrix);
      return;
    }
    const tree=trees[key].clone();
    tree.position.set(x,z,-n);tree.rotation.y=angle;tree.scale.setScalar(size);
    if(n>=8&&variant!==2){
      // Both levels share the same model origin. Keep the full trunk for
      // camera obstruction; only the rendered twigs and outline change.
      const lod=new T.LOD();
      lod.position.copy(tree.position);tree.position.set(0,0,0);
      lod.addLevel(tree,0);
      trees[key+3]??=pine(34+variant*118,false,true);
      const distant=trees[key+3].clone();
      distant.rotation.copy(tree.rotation);distant.scale.copy(tree.scale);
      lod.addLevel(distant,17,.14);
      root.add(lod);
      colliders.push(tree.getObjectByName('Ink bark'));
    }else{
      if(size<.52)tree.traverse(o=>o.castShadow=false);
      root.add(tree);
    }
  }
  function addGroves(){
    for(const {source,matrices} of groves.values())for(const part of source.children){
      const batch=new T.InstancedMesh(part.geometry,part.material,matrices.length);
      batch.name='Lower pine / '+part.name;
      matrices.forEach((matrix,i)=>batch.setMatrixAt(i,matrix));
      batch.computeBoundingSphere();
      scene.add(batch);
    }
  }
  // Layered fractured slabs with a shared bedding direction and chipped edges.
  function block(x,n,base,rx,ry,h,leanX=.22,leanN=.08,tone=1) {
    // Adjacent rocks have their own slip, tilt and scale. A single transform
    // spans each block so the ink does not jump at the edges of faces.
    crags.strata=[bed(),bed(),bed()*.88-.29+.13*sin(n*.63)];
    const floor=height(x,n);
    if(x>-9&&x<20&&n>-8&&n<47&&base<=floor+.1&&base+h>floor-.16&&rx<4) {
      const q=min(1,max(0,(floor-base)/h)),c=x+rx*leanX*q,d=n+ry*leanN*q;
      ground.stain(c,d,rx*1.19+.22,ry*1.22+.22,.88);
    }
    const count=7+Math.floor(r()*4),a0=range(0,.5),perimeter=[];
    const tint=new T.Color().setHSL(range(.51,.62),range(.018,.1),range(.758,.959)).multiplyScalar(tone);
    const tx=range(-.16,.14),tn=range(-.1,.19);
    for(let i=0;i<count;i++) {
      const a=a0+2*PI*i/count+range(-.135,.135);
      perimeter.push([Math.sign(cos(a))*pow(abs(cos(a)),.69)*range(.90,1.03),
        Math.sign(sin(a))*pow(abs(sin(a)),.72)*range(.85,1.09)]);
    }
    let prev;
    const k=range(.69,.87);
    for(const [u,s] of [[0,1],[.49,.96],[k,.77],[.965,.59],[1,.49]]){
      const ring=perimeter.map(([fx,fn])=>{
        const v=u+s*(tx*fx+tn*fn);
        return [x+rx*(fx*s+leanX*v+range(-.035,.035)),n+ry*(fn*s+leanN*v+range(-.035,.035)),base+v*h];
      });
      if(prev){
        const under=tint.clone().multiplyScalar(.51+.47*u);
        crags.connect(prev,ring,[under,under,tint,tint]);
      }
      prev=ring;
    }
    crags.face(prev,tint);
  }
  function slab(x,n,w,l,base,h,tone=1,bevel=.029){
    const trim=min(bevel,w*.08,l*.09);
    const line=(gap,z)=>{
      let a=x+gap,b=x+w-gap,c=n+gap,d=n+l-gap,t=trim;
      return [[a+t,c,z],[b-t,c,z],[b,c+t,z],[b,d-t,z],[b-t,d,z],[a+t,d,z],[a,d-t,z],[a,c+t,z]];
    };
    const tint=mul(r()<.5?0xf8f6ef:0xf2f3f4,tone);
    const top=line(trim,base+h),edge=line(0,base+h-trim),bottom=line(0,base);
    const low=tint.clone().multiplyScalar(.26);
    paving.connect(bottom,edge,[low,low,tint,tint]);
    paving.connect(edge,top,tint.clone().multiplyScalar(1.12));paving.face(top,tint);
  }
  // A gently worn central space. The masonry gradually breaks up at the cliff.
  terraceSoil(earth);
  stoneFlakes(paving,ground,randomStream(133),mul);
  uphillBed((points,tones)=>earth.face(points,tones.map(t=>mul(0xe3e8eb,t))));
  for(const [start,left,level] of [[-9,-6.5,-1.5],[6,4.5,0]]) {
    for(let i=0;i<10;i++) {
      const z=level+i*.15, n=start+.4*i;
      let prev=0;
      for(let off of (i%3===0?[1.24,3]:[range(.5,1.1),range(1.63,2.33),3])){
        slab(left+prev,n,off-prev-.004,.412,z-.44,.588+range(0,.008),range(.86,1.12),range(.013,.026));
        prev=off;
      }
      if(i%2===0)for(let side of [-.22,3.01])slab(left+side,n,.225,.795,z-.57,.85,range(.74,1));
    }
  }
  for(let i=0;i<12;i++){
    const n=-4.98+i*.91;
    slab(-7.06,n,.43,.899,-.43,range(.58,.75),.88);
    if(i%3!==1)slab(-6.64,n,.61,.91,-.1,.108+range(.008,.021));
  }
  for(let x=-6.7;x<7.42;x+=.94){
    if(x<3.85)slab(x,5.55,.94,.46,-.22,.32);
    if(x> -3.45)slab(x,-5.06,.939,.48,-.48,.49);
  }
  // Tilted faces below the terrace, the descending path and the eastern ridge.
  for(let n=-10;n<8;n+=1.52) {
    block(-8.1,n,-8,1.27,1.61,range(6.41,7.4),-.18,.31);
    block(-10,n,-13,2.01,1.94,range(8,10.38),-.33,.36,.93);
  }
  for(let x=-7.1;x<7.65;x+=1.22){
    block(x,-5.3,-6,1.42,1.12,x>-3.65?range(5.77,6.15):4,.06,0);
    if(x<4.25)block(x,6.6,-6,1.18,1.15,range(5.4,6.28),-.06,.2)
  }
  for(let i=0;i<13;i++){
    const n=-10+i*.9;
    if(n< -5.3)block(-2.35,max(-8.05,n),-4,1.21,n< -8?.96:1.35,range(2.25,3.45),.28,.1);
    if(n< -6.5)block(-7.7,n,-4,1.22,1.72,range(2.1,3.4),-.32,.23);
  }
  for(let x=-2.2;x<8.5;x+=1.29)block(x,-6.55,-3,1.35,1.62,x>5?range(2.6,3.72):range(2.48,3.19),.34,-.4);
  for(let n=-5;n<=23;n+=1.81){
    const edge=n<=10?7.5:lane(n)[1]+(n<17?.58:.41);
    const h=n<=1?range(2.1,3.84):n<6?range(4.2,6.2):range(6,8.7);
    block(edge+2.25,n,-2,2.48,2.25,h,.45,.2);
    block(edge+4,n+1,-1.5,3.5,2.61,h*1.45,.54,.28);
    if(n>3)block(edge+6,n-1,-2,3.6,3.46,h*1.78,.58,.22,.98);
  }
  for(let n=7.1;n<23;n+=1.38) {
    const edge=lane(n)[0]-(n>=10?.51:0), h=n<10?range(1,2.5):n<13?range(2.5,3.8):range(4.1,6.32);
    // Set the shoulder above the first tread back from the practice floor.
    block(edge-1.32,max(7.82,n),-2.4,1.67,1.69,h+2.4,-.4,.04);
    if(n>11)block(edge-3.6,n,-5,2.61,2.36,h+3.1,-.47,.1);
  }
  // The previous end wall is split into two spurs behind the cut.
  for(let i=-2;i<14;i+=2.18)block(i<6?i*.51-1.34:i*.7+6.31,23.4,-2,3.01,2.45,range(7,12),.26,.67);
  // Two secondary ridges, softened by atmospheric perspective.
  for(let i=0;i<18;i++){
    let x=range(3,26), n=range(27,44);
    block(x<13?x-2:x+6,n+31,-9,range(4,9),range(4,9),range(15,26),.38,.13,.99);
  }
  for(let i=0;i<9;i++)block(24,range(-12,21),-7,7,6,range(13,24),.31,.23);
  for(let i=0;i<44;i++){
    let n=range(-4.8,20),x=lane(n)[1],z=height(x,n);
    if(n>6&&r()<.48)x=lane(n)[0]-(n>=10?.64:.35);
    else x+=n>=10?.63:.38;
    block(x,n,z-.51,range(.36,.69),range(.42,1.07),range(.61,1.66),x>6?.21:-.22,.12);
  }
  plant(8.63,3.24,.68,1.42,.405,2);
  plant(-8.12,-1.8,-2.68,.47,-.53);
  plant(-7.64,4.65,-2.13,.45,1.14,1);
  plant(2.86,8,.92,1.08,3.85,1);
  plant(9.08,10.23,2.76,1.05,-.4);
  plant(1.62,12.78,1.38,.91,3.62);
  plant(7.62,15.12,1.96,1.14,-.53,1);
  plant(2.55,18.9,2,1.16,3.23);
  plant(-6.85,-12.6,-1.78,.72,2.48,1);
  function grass(x,n,z,size){
    ground.stain(x,n,.32,.24,.61);
    if(size>.3)brush.add(x,n,z+.022,size*1.22,herb()>.38?2:0);
    const count=6+Math.floor(r()*9);
    let pale=r()>.55;
    for(let i=0;i<count;i++){
      const a=r()*PI*2, dx=cos(a),dn=sin(a),h=size*range(.28,1.21),w=range(.006,.021),s=range(.27,.84);
      const tint=mul(pale?0xe5bf74:0x969875,range(.68,1.29)),root=tint.clone().multiplyScalar(.53);
      const p=(t,k)=>[x+dx*h*(t*t*s+.11)+k*dn*w,n+dn*h*(t*t*s+.11)-k*dx*w,z+h*(1.45*t-.51*t*t)];
      tufts.face([p(0,-1),p(0,1),p(.5,1),p(.5,-1)],[root,root,tint,tint]);
      tufts.face([p(.5,-1),p(.5,1),p(1,0)],tint);
      if(i%5===1&&h>.25) for(let j=0;j<6;j++){
        const y=.81+j*.036;
        tufts.face([p(y,-.6),p(y,1.8),p(y+.071,0)],mul(0xffebba,range(.9,1.4)))
      }
    }
  }
  for(let i=0;i<285;i++){
    let n=range(-4.9,20),side=r()<.5;
    let x=(n<=6&&side?-6.78:lane(n)[side?0:1])+(side?1:-1)*range(-.45,.23);
    if(i%5===0){x=range(-6.5,4.1);n=range(5.71,6)}
    if(i%9===0){x=range(-3,7);n=range(-5,-4.68)}
    if(underRoof(x,n,.13))continue;
    // Outside the curb, plant on the sloping soil, not at foot height.
    const z=n>6?uphillGrade(n):height(x,n);
    if(i%2===0)grass(x,n,z-.043,range(.1,.74));
    // Keep loose stones on the inner edge, off the vertical face of the west curb.
    if(i%3===0)block(max(x,-6.78),n,z-.067,range(.044,.24),range(.09,.21),range(.068,.28),.15,.15,.82);
    if(i%3===1){
      // Fine cool stonecrop, yellow blossoms and dry seed heads at the margins.
      ground.stain(x,n,.4,.34,.63);
      const h=range(.13,.43),type=r()<.5?0:1;
      brush.add(x,n,z+.005,h*1.31,type);
      // Keep the original sampling stream for all surrounding clumps and rocks.
      for(let j=0;j<128;j++)r();
    }
  }
  for(let i=0;i<74;i++){
    const x=range(-3.2,7.38),n=range(-5.93,-4.7);
    if(r()<.43)block(x,n,-.58,range(.42,1.19),range(.41,.99),range(.57,.89),.37,-.36);
    grass(x,n,-.04,range(.25,.97));
  }
  for(let i=0;i<440;i++){
    const x=range(-6.85,7.4),n=range(-4.91,5.94),a=r()*6.28,b=range(.012,.084);
    if(underRoof(x,n)||r()<.6&&abs(x)<5)continue;
    const tip=(u,v,h)=>[u,v,soilHeight(u,v)+h];
    leaves.face([tip(x,n,.006),tip(x+sin(a)*b,n+cos(a)*b,.009),tip(x+(sin(a)+.25)*b,n+(cos(a)-.4)*b,.007)],mul(0xc89c56,range(.59,1.35)));
  }
  // Broken flat flags and ragged stone edges lose definition towards
  // the centre where years of foot traffic have worn away the joints.
  function flag(x,n,w,l,h,angle){
    const v=[[0,.1],[.12,0],[.84,.025],[1,.12],[.95,.87],[.77,1],[.11,.95],[0,.81]];
    const points=v.map(([a,b])=>{
      const u=(a-.5+range(-.062,.062))*w,d=(b-.5+range(-.056,.056))*l;
      return [x+cos(angle)*u-sin(angle)*d,n+cos(angle)*d+sin(angle)*u,h+u*.014];
    });
    const edge=points.map(([u,v,z])=>[x+1.025*(u-x),n+1.03*(v-n),z-.011]);
    paving.face(points,mul(0xe3e0df,range(.89,1.13)));
    paving.connect(edge,points,mul(0xf8f6ec,.91));
    paving.connect(edge.map(([u,v])=>[u,v,-.132]),edge,mul(0x736859,1));
  }
  for(let i=0;i<15;i++)flag(-6.22,-4.48+i*.69,range(.84,1.18),.687,.037,range(-.08,.07));
  for(let i=0;i<9;i++)flag(-3.02+i*1.15,-4.41,1.18,range(.74,1.48),.033,range(-.08,.12));
  for(let i=0;i<7;i++)flag(4.87+i*.32,5.48,.33,.96,.023,range(-.08,.08));
  for(let i=0;i<10;i++)flag(-6.12+i*.56,4.57+sin(i)*.25,range(.45,.81),.76,range(.008,.026),range(-.4,.48));
  for(let [x,n] of [[-5.4,-3.51],[-4.24,-4.24],[-1.23,-3.35],[-.39,-3.48],[6.55,4.65],[5.13,4.59],[-5.74,.1],[-6.16,.83],[-4.19,5.1],[-5.12,4.18]]){
    flag(x,n,range(.65,1.31),range(.55,.82),.016,range(-.4,.41));
  }
  for(let i=0;i<44;i++) {
    const x=range(-6.85,-6.21),n=range(-3.52,5.48);
    grass(x,n,.019,range(.1,.39));
    block(x,n,-.12,range(.115,.41),range(.18,.53),range(.16,.38),.19,.28,.82);
  }
  for(let i=0;i<20;i++){
    const x=range(.2,7.2),n=range(-6.4,-5.7);
    block(x,n,-1.52,range(.85,1.64),range(1.17,1.69),range(1.44,2.35),.31,-.17,.94);
  }
  // Keep the rock under the parapet continuous even between the big slabs.
  crags.strata=[.49,.23,-.1];
  terraceSkirt(crags,mul,randomStream(941));
  for(let i=0;i<25;i++){
    const n=-6.7+i*.645;
    block(-7.46,n,-3.67,range(.53,.94),range(.65,1.35),range(2.91,3.60),.04,.1,.86);
  }
  for(let i=0;i<18;i++){
    const n=-7.8+i*.86;
    block(-11.3,n,-8.6,range(1.3,2.23),range(1.1,1.91),range(3.65,5.9),.25,-.3,.89);
  }
  lowerBend(slab,block,grass,range,plant);
  lowerSpurs(block,plant);
  addGroves();
  for(let s of [1,-1])for(let i=0;i<57;i++){
    const n=herb()*14+5.9,x=lane(n)[s===1?1:0]-s*(herb()*.25-.09);
    const z=uphillGrade(n);
    const size=.1+herb()**2*(n<10?.26:.37);
    brush.add(x,n,z+.004,size,Math.floor(herb()*4));
    ground.stain(x,n,size*.63,size*.64,.65);
  }
  const byPavilion=[[-.08,2.05,0,.16],[.14,1.94,.01,.23],[1.2,1.97,0,.11],[3.85,1.91,.01,.24],[4.02,2.2,.01,.32],[-.19,4.68,.01,.2],[-.59,1.24,.01,.13],[.4,6.03,.01,.26]].map(([x,n,z,h])=>[x+origin.x,n+origin.n,z,h]);
  for(let [x,n,z,size] of [...byPavilion,[4.2,5.45,.06,.36],[-6.42,-3.71,.01,.48],[5.36,-4.61,.022,.54],[-1.1,-4.92,.008,.68],[4.18,-4.81,.03,.76]]){
    brush.add(x,n,z+soilHeight(x,n),size,Math.floor(herb()*4));
    ground.stain(x,n,size*.84,size*.76,.67);
  }
  for(let i=0;i<29;i++){
    const x=-6.66+herb()*.21,n=herb()*9.36-4.02;
    brush.add(x,n,.12,herb()*.38+.16,Math.floor(herb()*4));
  }
  // Little pockets of soil on the three shelves under the old pine.
  for(const tuft of [[7.83,3.16,.84,.26,3],[7.92,3.28,.82,.19,1],[7.65,3.35,.61,.29,2],
    [7.71,2.42,.56,.15,3],[7.83,2.35,.59,.24,1],[7.98,2.33,.66,.27,0],
    [8.14,1.88,.79,.29,2],[8.07,1.81,.75,.19,1],[7.76,1.83,.61,.16,3],
    [7.87,3.76,.93,.24,3],[7.68,3.79,.77,.32,0]])brush.add(...tuft);
  // Keep separate bounds and occluders for each section. Both use the
  // same projection, stone textures, brush atlas and shader programs.
  const materials={};
  const herbMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  function bake(){
    for(const [batch,type] of [[crags,'cliff'],[paving,'step'],[earth,'earth']]){
      materials[type]??=surface(rock,soil,type,shade,clock,ground.map,relief);
      const mesh=batch.mesh(materials[type],type);
      root.add(mesh);
      if(batch===crags)colliders.push(mesh);
    }
    for(const m of [leaves.mesh(herbMat,'Stonecrop'),tufts.mesh(herbMat,'Silver grass')]){
      m.castShadow=false;root.add(m);
    }
  }
  bake();
  root=upper;
  crags=new Batch();paving=new Batch();earth=new Batch();
  leaves=new Batch();tufts=new Batch();
  r=randomStream(7639);bed=randomStream(329);
  buildPass({block,slab,plant,grass,range,ground,earth,paving,leaves,mul});
  cragDetails({crags,ground,grass,mul,random:randomStream(875)});
  // Roll the west face down towards the valley. Its distant silhouette
  // frames the pavilion when seen from the lower flight.
  for(let i=0;i<crags.p.length;i+=3){
    const x=crags.p[i],z=crags.p[i+1];
    if(x<1.35){
      crags.p[i]=1.35+(x-1.35)*.39;
      crags.p[i+1]-=Math.max(0,z-4)*Math.min(.77,(1.35-x)*.24);
    }
  }
  bake();
  scene.add(brush.mesh());
  return colliders;
}
