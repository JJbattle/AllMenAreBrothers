import * as T from 'three';

const {sin,cos,PI,exp}=Math,tau=PI*2;
const grey=0x6c7070,ink=0x49474a,linen=0xb6a99b;
const russet=0x8c4435,fold=0x582d28,brass=0xbc8b56;

// Zhizhen's ankle-length inner robe and kasaya. All surfaces share one
// batch, including the patch seams, wooden beads and suspension ring.
export function vestment(){
 const pos=[],idx=[],colors=[],c=new T.Color();
 function strip(n,m,point){
  const start=pos.length/3;
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   const [x,y,z,col,tone=1]=point(i/n,j/m,i,j);
   c.setHex(col);
   pos.push(x,y,z);colors.push(c.r*tone,c.g*tone,c.b*tone);
   if(i&&j){
    const a=start+(j-1)*(n+1)+i-1;
    idx.push(a,a+1,a+n+1,a+1,a+n+2,a+n+1);
   }
  }
 }
 // Ellipse radii at the hem, hips, waist, breast and neckline.
 const profile=[[.06,.30,.228],[.26,.285,.213],[.69,.239,.178],
  [.91,.212,.164],[1.02,.222,.16],[1.15,.248,.16],[1.25,.256,.151],
  [1.30,.238,.127],[1.335,.156,.104],[1.346,.075,.078]];
 function cloth(a,y,layer=0){
  let i=1;
  while(i<profile.length-1&&y>profile[i][0])i++;
  const [lo,w,d]=profile[i-1],[hi,r,s]=profile[i],p=(y-lo)/(hi-lo);
  const u=a+.047*sin(3*a+4*y)+.057*y;
  const flute=.011*sin(11*u)+.005*cos(19*u+2*y)+.004*sin(7*u-y);
  const rib=flute*(1.27-.61*y)+layer;
  return [(w+(r-w)*p+rib)*sin(a),y,(d+(s-d)*p+rib)*cos(a)];
 }
 strip(72,29,(u,v,i,j)=>{
  const a=tau*(u-.5),hem=.101+.012*sin(7*a)+.007*cos(11*a);
  const y=hem+(1.346-hem)*v;
  return [...cloth(a,y),j===0?ink:grey,.87+.13*cos(11*a+y)+.07*sin(4*a+5*y)];
 });
 // The two overlapping facings disappear into the diagonal mantle.
 for(const s of [1,-1])strip(8,19,(u,v,i)=>{
  const a=s*(-.65+1.35*v+(u-.5)*.39);
  const y=1.012+.332*v;
  return [...cloth(a,y,.009-s*.004+.005*sin(PI*u)),
   i===0||i===8?ink:i===4?grey:linen,.89+.09*cos(6*u)];
 });
 // Parametrise the mantle from its scalloped hem to its shoulder so
 // the stitched fields stay on the folds even where the silk gathers.
 function wrap(a,v,r=0){
  const b=.216+.56*exp(5.1*(cos(a-.81)-1))+.036*sin(a-.24);
  const h=.985+.355*(.5+.5*sin(a-.32*cos(a)))**1.34;
  const y=b+v*(h-b);
  const k=sin(7*a+3*v)+.53*sin(13*a-3*v)+.31*cos(16*a-v);
  const drape=sin(29*v-1.6*sin(a+2*v))+.41*sin(48*v+.8*sin(3*a));
  const f=.013*k*(1-v)+.013*drape*(.27+.69*v);
  const wash=.91+.16*k*(1-v)+.20*drape*v+.036*sin(34*a+21*v);
  return [...cloth(a,y,.033+f+r),wash];
 }
 const fields=10;
 const seam=(a,v)=>a+.057*sin(3*a+2*v)+.16*(v-.5);
 // Re-use the exact seam vertices on adjacent fields. Changes of tint
 // replace overlaid polygons that would shimmer in the long shot.
 strip(fields*10,44,(u,v,i,j)=>{
  const a=seam(tau*(u-.5),v);
  const band=i%10===0||j%11===0;
  const border=j<=2||j>=42;
  const [x,y,z,w]=wrap(a,v,band?.0018:0);
  const col=border?j===1||j===43?brass:fold:
   band?0xa16243:(i%10===1||j%11===1)?0x783d31:russet;
  return [x,y,z,col,w];
 });
 function bead(x,y,z,r,col){
  strip(8,5,(u,v)=>{
   const a=tau*u,b=PI*(v-.5);
   return [x+r*cos(b)*sin(a),y+r*sin(b),z+r*cos(a)*cos(b),col,.72+.36*v];
  });
 }
 // The mala crosses the linen collar and hangs loose over the silk.
 const cord=new T.CatmullRomCurve3([
  [.115,1.335,.061],[.143,1.287,.142],[.135,1.20,.166],
  [.125,1.13,.195],[.095,1.04,.198],[.05,.97,.218],[0,.953,.215],
  [-.05,.97,.213],[-.095,1.04,.199],[-.125,1.13,.174],
  [-.135,1.20,.161],[-.143,1.287,.144],[-.115,1.335,.063]
 ].map(v=>new T.Vector3(...v)));
 for(let i=0;i<=42;i++){
  const {x,y,z}=cord.getPointAt(i/42);
  bead(x,y,z,i===21?.018:.0125,i===21?brass:i%3?0x492d24:0x604131);
 }
 const [x,y,z]=wrap(.65,.89,.018);
 strip(22,6,(u,v)=>{
  const a=tau*u,b=tau*v,r=.031+.005*sin(b);
  return [x+r*sin(a),y-r*cos(a),z+.006*cos(b),brass];
 });
 bead(x,y+.028,z,.012,0xdbac6c);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geo.setIndex(idx);
 geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,fog:false}));
 mesh.castShadow=mesh.receiveShadow=true;
 mesh.name='智真 · 交领与袈裟';
 return mesh;
}
