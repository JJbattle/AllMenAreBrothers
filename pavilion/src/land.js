import {Batch} from './terrainBatch.js';
import {terraceEdge} from './terraceEdge.js';
import {inkRidge} from './inkRidge.js';
import {carvedFlight} from './oldStairs.js';
import {soilHeight,terraceSoil,stoneFlakes} from './soil.js';
import {cragDetails} from './cragDetails.js';
import {buildPass} from './pass.js';
import {templeGround} from './templeGround.js';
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
export async function terrain(scene,clock,textures={}){
  const shade=paintedShade(), ground=groundWash(randomStream(263));
  const [rock,soil]=await Promise.all([rockURL,soilURL].map(u=>new T.TextureLoader().loadAsync(u)));
  for(const t of [rock,soil]){
    t.wrapS=t.wrapT=t===rock?T.RepeatWrapping:T.MirroredRepeatWrapping;t.colorSpace=T.SRGBColorSpace;
    t.anisotropy=2;
  }
  textures.soil=soil;
  let r=randomStream(2863297060),bed=randomStream(54189);
  const range=(a,b)=>a+r()*(b-a);
  const upper=new T.Group(),temple=new T.Group();
  temple.name='TempleTerrain';
  scene.add(temple);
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
  function block(x,n,base,rx,ry,h,leanX=.22,leanN=.08,tone=1,batch=crags) {
    // Adjacent rocks have their own slip, tilt and scale. A single transform
    // spans each block so the ink does not jump at the edges of faces.
    batch.strata=[bed(),bed(),bed()*.88-.29+.13*sin(n*.63)];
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
        batch.connect(prev,ring,[under,under,tint,tint]);
      }
      prev=ring;
    }
    batch.face(prev,tint);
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
  const steps={paving,earth,mul,ground};
  carvedFlight(steps,-6.5,-9,-1.5,3);
  carvedFlight(steps,4.5,6,0,3);
  // Separate out the skyline seed so changes in the number of steps
  // cannot dislodge an old pine further up the trail.
  // Tilted faces below the terrace, the descending path and the eastern ridge.
  for(let n=-10;n<8;n+=1.52) {
    block(-8.1,n,-8,1.27,1.61,range(6.41,7.4),-.18,.31);
    block(-10,n,-13,2.01,1.94,range(8,10.38),-.33,.36,.93);
  }
  for(let x=-7.1;x<7.65;x+=1.22){
    block(x,-5.3,-6,1.42,1.12,x>-3.65?range(5.21,5.62):4,.06,0);
    if(x<4.25)block(x,6.6,-6,1.18,1.15,range(5.31,5.75),-.06,.2)
  }
  for(let i=0;i<13;i++){
    const n=-10+i*.9;
    if(n< -5.3)block(-2.35,max(-8.05,n),-4,1.21,n< -8?.96:1.35,range(2.25,3.45),.28,.1);
    if(n< -6.5)block(-7.7,n,-4,1.22,1.72,range(2.1,3.4),-.32,.23);
  }
  for(let x=-2.2;x<8.5;x+=1.29)block(x,-6.55,-3,1.35,1.62,x>5?range(2.48,3.1):range(2.36,2.75),.34,-.4);
  for(let n=-5;n<=23;n+=1.81){
    const edge=n<=10?7.5:lane(n)[1]+(n<17?.58:.41);
    const h=n<=1?range(2.1,3.84):n<6?range(4.2,6.2):range(6,8.7);
    if(n<3||n>10)block(edge+2.25,n,-2,2.48,2.25,h,.45,.2);
    block(edge+4,n+1,-1.5,3.5,2.61,h*1.45,.54,.28);
    if(n>3)block(edge+6,n-1,-2,3.6,3.46,h*1.78,.58,.22,.98);
  }
  for(let n=7.1;n<23;n+=1.38) {
    const edge=lane(n)[0]-(n>=10?.51:0), h=n<10?range(1,2.5):n<13?range(2.5,3.8):range(4.1,6.32);
    // Set the shoulder above the first tread back from the practice floor.
    if(n>=11)block(edge-1.32,n,-2.4,1.67,1.69,h+2.4,-.4,.04);
    if(n>11)block(edge-3.6,n,-5,2.61,2.36,h+3.1,-.47,.1);
  }
  r=randomStream(345125852);bed=randomStream(3077327371);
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
    if(n>10.3)block(x,n,z-.51,range(.36,.69),range(.42,1.07),range(.61,1.66),x>6?.21:-.22,.12);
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
    if(size>.3&&root!==temple)brush.add(x,n,z+.022,size*1.22,herb()>.38?2:0);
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
    if(i%5===0)continue;
    if(i%9===0){x=range(-3,7);n=range(-5,-4.68)}
    if(n<5.6||underRoof(x,n,.13))continue;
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
  for(let i=0;i<440;i++){
    const x=range(-6.85,7.4),n=range(-4.91,5.94),a=r()*6.28,b=range(.012,.084);
    if(underRoof(x,n)||r()<.6&&abs(x)<5)continue;
    const tip=(u,v,h)=>[u,v,soilHeight(u,v)+h];
    leaves.face([tip(x,n,.006),tip(x+sin(a)*b,n+cos(a)*b,.009),tip(x+(sin(a)+.25)*b,n+(cos(a)-.4)*b,.007)],mul(0xc89c56,range(.59,1.35)));
  }
  // Skin the entire exposed rim, including the underside of the descent.
  r=randomStream(711838151);bed=randomStream(3758682683);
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
  lowerBend({...steps,block,grass,range,plant});
  r=randomStream(77822732);bed=randomStream(1479435499);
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
  terraceEdge({crags,earth,paving,ground,mul,grass,random:randomStream(3421)});
  inkRidge({crags,ground,mul,grass});
  // Little pockets of soil on the three shelves under the old pine.
  for(const tuft of [[7.83,3.16,.84,.26,3],[7.92,3.28,.82,.19,1],[7.65,3.35,.61,.29,2],
    [7.71,2.42,.56,.15,3],[7.83,2.35,.59,.24,1],[7.98,2.33,.66,.27,0],
    [8.14,1.88,.79,.29,2],[8.07,1.81,.75,.19,1],[7.76,1.83,.61,.16,3],
    [7.87,3.76,.93,.24,3],[7.68,3.79,.77,.32,0]])brush.add(...tuft);
  // Keep separate bounds and occluders for each section. Both use the
  // same projection, stone textures, brush atlas and shader programs.
  const materials={};
  const herbMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  function addSurface(parent,batch,type){
    materials[type]??=surface(rock,soil,type,shade,clock,ground.map,relief);
    const mesh=batch.mesh(materials[type],type);
    parent.add(mesh);
    if(type==='cliff')colliders.push(mesh);
  }
  function bake(){
    addSurface(root,crags,'cliff');
    addSurface(root,paving,'step');
    addSurface(root,earth,'earth');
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
  // frames the pavilion when seen from the lower flight. Let it flare
  // back out before the court so the west rock stays behind the seat.
  for(let i=0;i<crags.p.length;i+=3){
    const x=crags.p[i],z=crags.p[i+1],n=-crags.p[i+2];
    if(x<1.35){
      const ledge=1.-T.MathUtils.smoothstep(n,22.9,27.);
      crags.p[i]=x+(1.35-x)*.61*ledge;
      crags.p[i+1]-=Math.max(0,z-4)*ledge*Math.min(.77,(1.35-x)*.24);
      // The upper landing starts at n=37, six metres above the bay.
      // Roll the back of the west ridge away from the landing and keep
      // its original profile beside the path on the right.
      if(n>36){
        const blend=1-T.MathUtils.smoothstep(x,-1,1.35);
        crags.p[i+2]=-T.MathUtils.lerp(n,36+.12*(n-36),blend);
      }
    }
  }
  bake();
  scene.add(brush.mesh());
  // Render the stone stair, platform and courtyard in their own region.
  // Reuse the existing ink, granite and herb materials for a continuous seam.
  root=temple;
  crags=new Batch();paving=new Batch();earth=new Batch();
  leaves=new Batch();tufts=new Batch();
  r=randomStream(36282);bed=randomStream(4042);
  // Only the approach wraps around the pass. The raised courtyard and
  // its outer rocks need the temple foundations under them in valley views.
  const approach={crags:new Batch(),earth:new Batch()};
  templeGround({block,plant,grass,range,ground,approach,earth,paving,leaves,mul});
  // Tuck the foot of the temple slope into the north cliff so its soil
  // bed does not protrude through the pine on the lower court.
  for(const batch of [crags,earth,approach.crags,approach.earth]){
    for(let i=0;i<batch.p.length;i+=3){
      const x=batch.p[i],n=-batch.p[i+2];
      if(n>=38.2||x<=-6.2||x>=11.8)continue;
      const bend=T.MathUtils.smoothstep(x,-6.2,-2.7)*(1-T.MathUtils.smoothstep(x,9.5,11.8));
      batch.p[i+2]=-T.MathUtils.lerp(n,38.2+.29*(n-38.2),bend);
      // Tuck any lifted stone under the outer course of the landing.
      if((batch===crags||batch===approach.crags)&&x< -1.5&&batch.p[i+1]>8.89){
        const lip=T.MathUtils.smoothstep(-x,1.5,2.32)*T.MathUtils.smoothstep(-batch.p[i+2],36.22,36.91);
        batch.p[i+1]=T.MathUtils.lerp(batch.p[i+1],8.89,lip);
      }
    }
  }
  addSurface(upper,approach.crags,'cliff');
  addSurface(upper,approach.earth,'earth');
  bake();
  return colliders;
}
