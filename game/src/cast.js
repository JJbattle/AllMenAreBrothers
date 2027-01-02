// One indexed, painted skin per actor. The pose solver works in metres, facing +Z.
// Local geometry is in bone space at the identity bind pose. In particular this
// lets both hands follow one staff throughout the stroke without sliding apart.
import * as T from 'three';
import {fitPortrait} from './luda.js';
import {guardianWeapon,foldParasol,silkLift,gateStroke} from './gateArt.js';

const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos;
const V = T.Vector3, down = new V(0, -1, 0), up = new V(0, 1, 0);
const sat = x => Math.max(0, Math.min(1, x));
const smooth = (x, lo, hi) => { const k = sat((x-lo)/(hi-lo)); return k*k*(3-2*k); };
const mix = (a,b,k) => a+(b-a)*k;
const wash = (c,k) => new T.Color(c).multiplyScalar(k);
const charcoal = 0x241e20, leather = 0x53372e, brass = 0xbd8b4e, straw = 0xe2bf82;
const sides = [-1,1];
const shapes = new Map();
const joints = ['hip','body','head','weapon','arm-1','wrist-1','palm-1','arm1','wrist1','palm1',
  'thigh-1','shin-1','foot-1','thigh1','shin1','foot1','robe-1','robe1'];

// Only the spearmen carry these extra joints. Other actors retain the
// original skin indices, including the last two robe bones.
const locks=8
const spearRig=joints.concat(Array.from({length:locks*2},(_,i)=>'silk'+i))

import {glaze,guardianCrown,guardianLeg} from './pigment.js'
const paint=glaze(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
const fired=glaze(paint.clone(),true)
const shades=[paint,...[0xe5e9ef,0xf8eee2,0xeae5db].map(color=>{
  const m=glaze(paint.clone());
  m.color.set(color);
  return m;
})];

// Parametric sections follow the silhouette rather than faceting a cylinder.
// Rings are [height, half-width, depth, centre-z, centre-x, hem slope].
function sculpt() {
  const pos=[], idx=[], clr=[], uv=[], skin=[], weights=[];
  let joint=0;
  // -2 is cloth bridging the pelvis and the cuirass. Do not let the
  // knee-driven pleat weights pull the belt apart at a full forward bend.
  const on=name=>{ joint=name==='underSash'?-2:name==='monkWrap'?-3:joints.indexOf(name); };
  function point(x,y,z,c,v) {
    pos.push(x,y,z);
    uv.push((x+.65*z)*3.4,(y-.57*z)*3.4);
    clr.push(c.r*v,c.g*v,c.b*v);
    if(joint===-3){
      // Share the front panel between both knees. Ease the back pleats
      // over the seat so the whole tail need not lift with the front leg.
      const rib=smooth(y,.014,.164),side=smooth(x,-.137,.137)
      const leg=smooth(-y,-.026,.221)*(.51+.41*smooth(z,-.16,.107))
      skin.push(0,1,joints.length-2,joints.length-1)
      weights.push(1-rib-leg,rib,leg*(1-side),leg*side)
    }else if(joint===-2){
      const follow=smooth(y,.018,.17)
      skin.push(0,1,0,0);weights.push(1-follow,follow,0,0)
    }else if(joint<0) {
      // Pin the cloth at the waist. Below the belt both knees carry the hem.
      const f=smooth(-y,-.012,.176), left=smooth(x,-.055,.055);
      skin.push(0,joints.length-2,joints.length-1,0);
      weights.push(1-f,f*(1-left),f*left,0);
    }else{
      skin.push(joint,0,0,0); weights.push(1,0,0,0);
    }
  }
  function stitch(start,n,rows,open=false) {
    const stride=n+Number(open);
    for(let y=0;y<rows-1;y++) for(let x=0;x<n;x++){
      const a=start+y*stride+x,b=start+y*stride+(x+1)%stride;
      idx.push(a,b,a+stride,b,b+stride,a+stride);
    }
  }
  function patch(cols,rows,open,sample){
    const start=pos.length/3
    for(let j=0;j<rows;j++)for(let i=0;i<cols+Number(open);i++)point(...sample(i,j))
    stitch(start,cols,rows,open)
  }
  function loft(color,rows,n=12,crease=0,arc=null,relief=null,dye=null,cap=null) {
    const c=new T.Color(color),start=pos.length/3;
    const a0=arc?arc[0]:0,span=arc?arc[1]-arc[0]:TAU;
    for(let r=0;r<rows.length;r++) {
      const [y,w,d=w,z=0,x=0,slope=0]=rows[r];
      for(let j=0;j<n+Number(!!arc);j++){
        const a=a0+span*j/n, s=sin(a), u=cos(a);
        const f=crease*(sin(a*6+r*.36)+.43*cos(a*9-r*.5));
        const px=x+w*s*(1+f), py=y+slope*s, pz=z+d*u*(1+f);
        const tone=(.86+.11*r/(rows.length-1)+f*2.6+.065*cos(3*a+r*.1))*(1+.06*u);
        if(dye)point(px,py,pz,dye(c,a,r,j),tone);
        else if(!relief)point(px,py,pz,c,tone);
        else {
          const [dz,light]=relief(px,py,u);
          point(px,py,pz+dz,c,tone*light);
        }
      }
    }
    stitch(start,n,rows.length,!!arc);
    if(cap){
      const end=start+(rows.length-1)*n
      for(let i=1;i<n-1;i++){
        if(cap==='both')idx.push(start,start+i+1,start+i)
        idx.push(end,end+i,end+i+1)
      }
    }
  }
  function oval(c,x,y,z,w,h,d,n=10,rows=6) {
    const rings=[];
    for(let i=0;i<=rows;i++){
      const a=PI*i/rows, t=Math.max(.002,sin(a));
      rings.push([y-h*cos(a),w*t,d*t,z,x]);
    }
    loft(c,rings,n);
  }
  // Tapered brush strokes, bindings and the hat's bamboo struts.
  function stroke(color,pts,r,n=5) {
    const c=new T.Color(color), start=pos.length/3;
    let x=new V(1,0,0);
    for(let i=0;i<pts.length;i++){
      const p=new V(...pts[i]);
      const axis=new V(...pts[Math.min(i+1,pts.length-1)]).sub(new V(...pts[Math.max(0,i-1)])).normalize();
      if(Math.abs(x.dot(axis))>.96) x.set(0,Math.abs(axis.y)<.8?1:0,Math.abs(axis.y)<.8?0:1);
      const z=new V().crossVectors(x,axis).normalize();
      x.crossVectors(axis,z).normalize();
      const w=Array.isArray(r)?r[i]:r;
      for(let j=0;j<n;j++){
        const a=TAU*j/n;
        const q=p.clone().addScaledVector(x,w*sin(a)).addScaledVector(z,w*cos(a));
        point(q.x,q.y,q.z,c,.9+.1*cos(a));
      }
    }
    stitch(start,n,pts.length);
  }
  // A ridged band of painted clay. Anchor it under the shoulder braid,
  // carry the broad fold around the scapula, then tuck it into the belt.
  function templeSilk(side,red,cloth){
    const curve=new T.CatmullRomCurve3([
      [.218,.507,-.147],[.237,.53,-.218],[.28,.502,-.28],
      [.314,.428,-.322],[.315,.331,-.34],[.266,.258,-.312],
      [.214,.211,-.237],[.173,.153,-.19],[.125,.113,-.144]
    ].map(([x,y,z])=>new V(side*x,y+(side===1?.023:0)*sin(5*y),z)))
    const start=pos.length/3
    const color=new T.Color(cloth),line=new T.Color(red?0xe3bd7d:0xd99a56)
    const rim=[-1,-.935,-.86,-.73,-.46,-.15,.19,.54,.82,.89,.951,1]
    for(let i=0;i<=20;i++){
      const t=i/20,p=curve.getPoint(t),axis=curve.getTangent(t)
      const wide=new V(1,0,0).addScaledVector(axis,-axis.x).normalize()
      wide.applyAxisAngle(axis,side*(.81*sin(5.3*t-.5)+.39))
      const normal=new V().crossVectors(axis,wide).normalize()
      const width=.018+.055*Math.pow(sin(PI*t),.68)
      for(const k of rim){
        const lift=sin(5*k+t*5)*.011+cos(3*k-2*t)*.006
        const q=p.clone().addScaledVector(wide,width*k).addScaledVector(normal,lift)
        const hem=Math.abs(k)>.92
        const tint=hem?line:color
        const value=hem?.89:Math.abs(k)>.8?.51:.86+lift*12
        point(q.x,q.y,q.z,tint,value)
      }
    }
    stitch(start,rim.length-1,21,true)
  }
  // One cut of cloth from the tucked waist through the hem. The folded
  // overlap, its underpainting and the two sash ends all share the drape.
  function monkWrap(p,hem){
    on('monkWrap')
    const {coat,w,cut,belt}=p
    const ink=wash(coat,.31),dye=new T.Color(coat),sash=new T.Color(belt)
    const n=64,phase=cut*.87
    function fabric(y,a){
      const fall=sat((.043-y)/(.043-hem)),full=Math.pow(fall,.74)
      const tuck=smooth(y,.016,.112)
      const fold=sin(9*a+1.37*fall+phase)+.45*sin(16*a-fall*2.8+phase)
      const ridge=sin(4*a+fall+phase)
      const ease=(.002+.008*fall)*fold+.005*ridge
      const width=(.189+(p.wood?.123:.092)*full-.041*tuck+ease)*w
      const depth=(.147+(p.wood?.104:.052)*full-.035*tuck+ease)*w
      const drop=fall*fall*(.014*sin(3*a-.61)+.009*ridge+.016*sin(a+phase))
      return [width,depth,y+drop,fold]
    }
    const start=pos.length/3
    const edges=[hem,hem+.005,hem+.014,hem+.021,mix(hem,0,.23),mix(hem,0,.43),
      mix(hem,0,.63),mix(hem,0,.83),0,.026,.05,.068,.084,.103]
    for(const [r,y] of edges.entries()){
      const f=sat((.057-y)/(.057-hem))
      for(let i=0;i<n;i++){
        const a=i*TAU/n-.59-.48*f
        const [width,depth,h,fold]=fabric(y,a)
        const lap=(i===0?.007:i===n-1?-.004:0)*f
        const tuck=r===0?-.008:0
        const shade=(.94+.164*fold+.049*cos(3*a))*(r===0?.48:r===1?.72:r===2?1.18:1)
        const edge=i===n-1||r===1||r===0
        point((width+lap+tuck)*sin(a),h,(depth+lap+tuck)*cos(a),edge?ink:dye,shade*(i===0?1.29:1))
      }
    }
    stitch(start,n,edges.length)
    // Roll each side inwards. This closes the lip visible during a bow.
    loft(sash,[[.039,.161*w,.119*w,0,0,-.008],[.042,.195*w,.152*w,0,0,-.008],
      [.05,.2*w,.159*w,0,0,-.008],[.07,.196*w,.157*w,0,0,.006],
      [.072,.201*w,.16*w,0,0,.006],[.09,.195*w,.154*w,0,0,.009],
      [.106,.195*w,.154*w,0,0,-.008],[.115,.19*w,.149*w,0,0,-.008],
      [.117,.146*w,.111*w,0,0,-.008]],40,.009,null,null,
      (c,a,j)=>wash(c,[.39,.62,.84,1.25,.65,.95,1.19,.89,.51][j]))
    const knot=[-.45,-.64,-.27][cut]
    const x=.202*w*sin(knot),z=.165*w*cos(knot)
    oval(wash(belt,1.22),x,.082,z+.005,.046,.037,.033,14)
    stroke(wash(sash,1.78),[[x-.024,.058,z],[x-.008,.065,z+.025],
      [x+.012,.082,z+.037],[x+.019,.102,z+.016],[x+.013,.11,z-.008]],
      [.008,.011,.012,.012,.007],7)
    for(const s of sides){
      const first=pos.length/3
      for(let j=0;j<=10;j++){
        const t=j/10,y=mix(.068,hem*(s<0?.45:.71),t)
        for(let i=-2;i<=2;i++){
          const u=i/2,a=knot+s*(.058+.195*t)+u*(.064+.039*t)+.044*sin(t*5)
          const [width,depth,h]=fabric(y,a)
          const roll=.017+.005*cos(u*4+t*5)+.013*t*t
          point((width+roll)*sin(a),h+.009*u*t,(depth+roll)*cos(a),sash,
            (.96+.23*sin(u*3+t*4))*(j===10?.64:1))
        }
      }
      stitch(first,4,11,true)
    }
  }
  function band(c,y,w,d,h=.012,slope=0) {
    loft(c,[[y,w,d,0,0,slope],[y+.003,w+.006,d+.006,0,0,slope],
      [y+h,w+.005,d+.005,0,0,slope],[y+h+.002,w,d,0,0,slope]],16);
  }
  function tassel(){
    // Groups of brush-shaped locks in red lake and cinnabar. The bronze
    // ferrule and the binding stay on the shaft. Leave the ends uneven.
    loft(0x7e251a,[[1.309,.039],[1.331,.045],[1.355,.033],[1.369,.024]],24,.027)
    band(0x7f4422,1.346,.031,.031,.018)
    for(const y of [1.345,1.36,1.378])band(0xd2a25d,y,.029,.029,.003)
    for(let k=0;k<locks;k++){
      const i0=skin.length/4
      // Broad folds in the underlayer, fine broken fibres on top.
      // Flatten the cross section along the radius like a wet brush.
      for(let m=0;m<9;m++){
        const fibre=m>=4,n=9*k+m,phase=n*2.39996
        const a=TAU*(k+(fibre?(m-6)*.179:(m-1.5)*.246))/locks
        const length=.182+.017*sin(7.9*n+2)+.016*cos(k*4.15)+.023*fibre
        const color=new T.Color([0x98221a,0xb63320,0x8c251d,0xb0321c,0xc04628,0x81251c,0xb92719,0xcc4825,0xa52e1e][m])
        const rows=[0,.10,.23,.4,.58,.78,.94,1],count=fibre?3:4
        patch(count,rows.length,false,(j,r)=>{
          const t=rows[r],bend=sin(phase+5*t)
          const twist=a+.12*t+.16*t*bend+.09*t*t*sin(phase*3)
          const d=.034+.009*sin(PI*t)+.009*t+.012*t*t*sin(phase+t*6)+fibre*(.004+.009*t)
          const width=(fibre?.0028:.0113)*(.83+.17*sin(PI*t))*(1-(fibre?.88:.61)*t*t)
          const angle=TAU*j/count+.27
          const side=width*sin(angle),rad=d+width*.52*cos(angle)
          const tip=t*t*t*(.006*sin(angle+phase)+.006*bend)
          const tone=(.82+.21*cos(angle)+.06*bend)*(.89+.12*t)
          return [sin(twist)*rad+cos(twist)*side,1.351-t*length+tip,cos(twist)*rad-sin(twist)*side,color,tone]
        })
      }
      for(let i=i0;i<skin.length/4;i++){
        const y=pos[i*3+1],root=smooth(y,1.319,1.346),end=smooth(-y,-1.295,-1.218)
        skin[i*4+1]=joints.length+2*k
        skin[i*4+2]=joints.length+2*k+1
        weights[i*4]=root
        weights[i*4+1]=1-root-end
        weights[i*4+2]=end
      }
    }
  }
  // Record only the two eyelid patches and the beard, in head space.
  const cloth=[]
  function foldedSleeve(rows,fn){
    const start=pos.length/3,n=40
    for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
      const a=fn(i*TAU/n,j,0),b=fn(i*TAU/n,j,1)
      cloth.push([pos.length/3,b[0]-a[0],b[1]-a[1],b[2]-a[2]])
      point(...a)
    }
    stitch(start,n,rows)
  }
  // Cross-fade from the rooted shoulder to the carried bundle.
  function hempLine(n,rows,sample){
    const start=pos.length/3
    on('body')
    for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
      const [x,y,z,color,v,k]=sample(i,j)
      point(x,y,z,color,v)
      skin[skin.length-3]=3
      weights[weights.length-4]=1-k
      weights[weights.length-3]=k
    }
    stitch(start,n,rows)
  }
  const lids=[]
  let whiskers=null
  const mark=()=>pos.length/3
  const eyeFold=(start,cy,slope)=>lids.push({start,end:mark(),cy,slope})
  const beardEnd=start=>{whiskers=[start,mark()]}
  function result(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(clr,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4));
    geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    if(lids.length){
      const shut=new T.BufferAttribute(new Float32Array(pos.length),3)
      const fall=new T.BufferAttribute(new Float32Array(pos.length),3)
      for(const {start,end,cy,slope} of lids)for(let i=start;i<end;i++){
        const x=Math.abs(pos[i*3]),y=pos[i*3+1]
        const h=(x-.038)/.021
        const lid=cy+slope*h-.0014*(1-h*h)
        shut.setXYZ(i,0,(lid-y)*.93,-.00039)
      }
      for(let i=whiskers[0];i<whiskers[1];i++){
        const t=smooth(-pos[i*3+1],.084,.232)
        fall.setXYZ(i,0,.005*t,.048*t)
      }
      const fold=new T.BufferAttribute(new Float32Array(pos.length),3)
      const raised=geo.clone()
      for(const [i,x,y,z] of cloth){
        fold.setXYZ(i,x,y,z)
        raised.attributes.position.setXYZ(i,pos[3*i]+x,pos[3*i+1]+y,pos[3*i+2]+z)
      }
      raised.computeVertexNormals()
      const slope=raised.attributes.normal,blank=new T.BufferAttribute(new Float32Array(pos.length),3)
      for(let i=0;i<slope.array.length;i++)slope.array[i]-=geo.attributes.normal.array[i]
      geo.morphTargetsRelative=true
      geo.morphAttributes.position=[shut,fall,fold]
      geo.morphAttributes.normal=[blank,blank,slope]
    }
    return geo;
  }
  return {on,loft,oval,stroke,band,foldedSleeve,hempLine,mark,eyeFold,beardEnd,templeSilk,monkWrap,patch,tassel,result};
}

function costume(kind,variant=0) {
  const red=kind==='red', blue=kind==='blue', deity=red||blue;
  const officer=kind==='luda', soldier=kind==='soldier', armed=officer||soldier;
  const attendant=kind==='attendant',elder=kind==='elder'||attendant, butcher=kind==='zheng', wood=kind==='wood', monk=kind==='monk';
  // Three cuts of the same cloth. Change girth, never reach or joint centres.
  const cut=monk?Math.abs(variant)%3:0;
  const w=deity?1.47:officer?1.39:butcher?1.31:elder?.92:wood?.93:monk?[.96,1.105,1.019][cut]:1;
  const flesh=blue?0x607f87:red?0xb95639:elder?0xc59879:wood?0xb57954:butcher?0xd08a61:
    monk?[0xd1a17e,0xb67e62,0xc6946f][cut]:0xc2906d;
  const coat=blue?0x344e58:red?0x79392d:officer?0x354550:soldier?0x586e79:
    attendant?0x808982:elder?0xa07e56:wood?0xb59b71:butcher?0x914f40:[0x8b9f9e,0xa59985,0x737e85][cut];
  const belt=deity?0x9b422a:officer?0x873f33:monk?0x514945:0x604435;
  const pants=armed?0x40484f:wood?0x5a717a:deity?0x675747:monk?[0x666f71,0x74695a,0x5b6973][cut]:0x817469;
  const trim=armed?(soldier?0xa88d68:0xc99d64):deity?0xc4995c:0xe1d3b7;
  const iron=officer?0x39454a:soldier?0x475861:0x3a4047;
  return {kind,red,blue,deity,officer,soldier,armed,elder,attendant,butcher,wood,monk,w,flesh,coat,belt,pants,trim,iron,cut};
}

// Zheng's cheek pads, compressed jowls and the lines running from each
// nostril into the jaw are one continuous skin, also in the overhead shot.
function butcherHead(g,{flesh}) {
  const {loft,oval,stroke}=g;
  const hair=0x251917,crease=0x894932;
  const relief=(x,y,u)=>{
    const p=Math.abs(x),bell=(d,w)=>Math.exp(-((d/w)**2));
    const cheek=bell(p-.067,.037)*bell(y+.036,.028);
    const jowl=bell(p-.066,.043)*bell(y+.081,.031);
    const socket=bell(p-.044,.025)*bell(y-.005,.016);
    const fold=p-.027+.66*(y+.036),ridge=bell(y+.059,.032);
    const chin=bell(y+.129,.006)*bell(p,.075);
    const dz=.026*cheek+.019*jowl-.014*socket-.006*chin+
      ridge*(.007*bell(fold-.01,.015)-.005*bell(fold,.004));
    const light=1-.25*socket-.21*chin-.31*ridge*bell(fold,.005)-.16*bell(y+.06,.005)*bell(p-.081,.022);
    const front=smooth(u,0,.52);
    return [dz*front,1+(light-1)*front];
  }
  const rings=[[-.162,.027,.034,.036],[-.151,.066,.066,.024],[-.129,.087,.085,.016],
    [-.107,.103,.098,.011],[-.077,.112,.104,.008],[-.041,.116,.105,.009],
    [-.016,.113,.106,.008],[.008,.107,.104,.004],[.033,.105,.11,.003],
    [.071,.1,.115,-.005],[.114,.074,.097,-.006],[.142,.007,.014,-.006]];
  const surface=[];
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],b=rings[i],n=Math.ceil((b[0]-a[0])/.004);
    for(let j=0;j<n;j++)surface.push(a.map((x,k)=>mix(x,b[k],j/n)));
  }
  loft(flesh,[...surface,rings.at(-1)],64,0,null,relief);
  function line(s,c,points,r){
    stroke(c,points.map(([x,y,offset=.0013])=>{
      const i=rings.findIndex(row=>row[0]>=y),a=rings[i-1],b=rings[i];
      const k=(y-a[0])/(b[0]-a[0]),u=Math.sqrt(1-(x/mix(a[1],b[1],k))**2);
      return [s*x,y,mix(a[3],b[3],k)+u*mix(a[2],b[2],k)+relief(s*x,y,u)[0]+offset];
    }),r,6);
  }
  // A warm sclera under two ink-edged lids. Move the lids over the
  // cornea, leaving each iris round until the skin has covered it.
  const masks=g.zhengMasks={rim:[],orbs:[],pupils:[],brows:[]}
  const skin=new T.Color(flesh),paper=new T.Color(0xf5dbbc)
  const almond=new T.Color(0x854831),ink=new T.Color(0x281c17)
  const umber=new T.Color(0x563121),dark=new T.Color(0x221817)
  const glow=new T.Color(0xffebc6)
  const front=(x,y)=>{
    const i=rings.findIndex(r=>r[0]>=y),a=rings[i-1],b=rings[i]
    const k=(y-a[0])/(b[0]-a[0]),u=Math.sqrt(Math.max(0,1-(x/mix(a[1],b[1],k))**2))
    return mix(a[3],b[3],k)+u*mix(a[2],b[2],k)+relief(x,y,u)[0]
  }
  function eyes(s){
    const first=g.mark()
    const width=.026,centre=.043
    const edge=t=>.004+.0016*t+.0019*t*t+(s<0?-.0005:.00045)
    const arch=t=>Math.max(.001,1-.99*t*t)**.78
    const profile=t=>.1118-.0098*t-.0153*t*t
    const y0=t=>edge(t)-.0027*arch(t)
    const pt=(t,y,d)=>[s*(centre+width*t),y,profile(t)+d]
    // Sparse red earth at the corners, ivory in the light.
    g.patch(32,10,true,(i,j)=>{
      const t=s*(i/16-1),v=j/10,h=arch(t)
      const y=edge(t)+h*mix(-.01068,.01196,v)
      const c=paper.clone().lerp(almond,smooth(Math.abs(t),.66,1)*.58)
      return [...pt(t,y,-.0008*(2*v-1)**2),c,1-.29*v**3-.14*(1-v)**3]
    })
    const iris=g.mark(),cx=centre-.0021,cy=.004
    // Vary the fibres of the iris within the dark limbal ring.
    g.patch(26,7,false,(i,j)=>{
      const a=i*TAU/26,r=[.0086,.0081,.0074,.0063,.0054,.0049,.00005][j]
      const x=cx+s*sin(a)*r,y=cy+cos(a)*r*1.06
      const c=j<2?ink:j>3?dark:umber
      return [...pt((x-centre)/width,y,.00039+.0005*j/6),c,j===2||j===3?.98+.17*sin(9*a)-.39*cos(a):.72]
    })
    const x=cx-.0021*s
    oval(glow,s*x,cy+.003,profile((x-centre)/width)+.001,.00124,.00117,.00038,9,5)
    masks.pupils.push([iris,g.mark(),s])
    masks.orbs.push([first,g.mark()])
    for(const sign of [-1,1]){
      const upper=sign>0
      const colors=upper?[ink,ink,almond,skin,skin,skin,almond,skin,skin]:
        [umber,almond,skin,skin,skin,skin,almond,skin,skin]
      const strokes=upper?[0,.0018,.0022,.0034,.0047,.0052,.0061,.008,.012]:
        [0,.001,.0014,.0023,.0031,.0039,.0044,.006,.009]
      g.patch(32,strokes.length,true,(i,j)=>{
        const t=s*sign*(i/16-1),h=arch(t),fall=.2+.8*h
        const initial=edge(t)+sign*(upper?.0117:.0105)*h
        const meet=y0(t)-sign*.00043*fall
        const share=[1,1,1,.77,.43,0,0,0,0][j]
        const x=s*(centre+width*t),y=initial+sign*strokes[j]*fall
        const lift=[.00195,.0025,.0023,.0027,.0024,.0019,.0013,.0007,0][j]
        const z=profile(t)+lift
        const anchor=front(x,y)-.0006
        const roll=smooth(j,5,8)
        const dz=upper?.0016:.00091
        masks.rim.push([g.mark(),(meet-initial)*share,(1-roll)*dz*h])
        const pigment=colors[j]
        const shade=[.8,.91,.77,1.08,1.12,.97,upper?1.06:1.29,1,.89][j]
        return [x,y,mix(z,anchor,roll),pigment,shade*(.88+.12*h)]
      })
    }
    // Two narrow medial folds meet under the eyebrow when he winces.
    const brow=g.mark()
    const line1=[[.009,.022],[.02,.031],[.032,.035],[.045,.034],[.061,.028],[.078,.017],[.09,.011]]
    const rise=s<0?.0025:0
    for(let i=0;i<7;i++){
      const k=i/6-.5
      const pts=line1.map(([x,y],j)=>{
        const xx=s*(x+k*.004*sin(j*2.2+i*.04))
        const yy=y+rise+k*.012*(.51+.49*sin(j*.64))+.00061*cos(j*1.3+i)
        return [xx,yy,front(xx,yy)+.0028+(1-4*k*k)*.0034]
      })
      stroke(i===6?0x44271e:i%3===1?0x352118:hair,pts,
        [.0004,.0021,.0026,.0025,.0022,.0014,.00022],6)
    }
    masks.brows.push([brow,g.mark()])
  }
  for(const s of sides){
    oval(flesh,.112*s,-.026,-.001,.022,.038,.023);
    oval(0xa65939,.119*s,-.023,.018,.009,.024,.006);
    eyes(s)
    line(s,0x924f35,[[.027,-.011],[.045,-.015],[.063,-.014],[.073,-.01],[.081,-.003]],
      [.0004,.0015,.0015,.001,.0003]);
    line(s,0xe39a6b,[[.033,-.017],[.05,-.021],[.068,-.019],[.08,-.012]],[.0005,.002,.0018,.0003]);
    line(s,0x9c553a,[[.057,-.022],[.073,-.022],[.087,-.013]],[.0004,.0011,.0003]);
    stroke(crease,[[s*.007,.018,.115],[s*.01,.035,.115],[s*.02,.045,.111]],[.0004,.0013,.0002]);
    stroke(crease,[[s*.07,.004,.093],[s*.081,.007,.077],[s*.088,.012,.062]],[.0003,.0012,.0002]);
    // Deep nose wings and heavy downturned whiskers.
    oval(0xc97b53,.021*s,-.035,.12,.016,.013,.015,15,8);
    oval(0x49261f,.019*s,-.041,.131,.009,.004,.005,12,6);
    line(s,0x834329,[[.033,-.035,.006],[.041,-.044,.003],[.05,-.058],[.059,-.074],[.061,-.089],[.058,-.098]],
      [.0005,.002,.002,.002,.0014,.0004]);
    line(s,0xe59c6c,[[.04,-.034],[.047,-.042],[.057,-.057],[.066,-.074],[.065,-.09]],
      [.0003,.002,.003,.002,.0005]);
    line(s,0x9a5035,[[.064,-.05],[.075,-.057],[.087,-.06],[.097,-.058]],[.0002,.0013,.0014,.0003]);
    line(s,0x954d31,[[.065,-.095],[.074,-.084],[.076,-.072]],[.0002,.001,.0004]);
    // Taper the dark sweep at the lips, breaking it into shorter hairs
    // where it rises with the cheek and turns towards the mouth.
    for(let i=0;i<14;i++){
      const f=i/13,v=.011*f,d=.0016*sin(4.7*i+s*.7)
      const hue=i%5===1?0x503128:i%3===1?0x302019:hair
      stroke(hue,[[s*(.0003+.001*f),-.046-v,.123],[s*.009,-.048-v+d*.25,.125],
        [s*.023,-.051-v,.127],[s*.038,-.055-v+d*.4,.129],
        [s*(.053-.005*f),-.063-v+d,.131],[s*(.061-.005*f+d),-.071-v+d,.128],
        [s*(.071-.011*f+2*d),-.077-v+2*d,.121]],
        [.00062,.00145,.002,.0022,.002,.0012,.00018],6)
    }
    // Closely clipped beard at the jaw line leaves the chin folds exposed.
    stroke(hair,[[s*.1,.06,.035],[s*.106,-.013,.042],[s*.103,-.062,.042],
      [s*.091,-.098,.061],[s*.068,-.119,.079],[s*.033,-.13,.092]],
      [.018,.011,.01,.015,.016,.014],8);
    for(let i=0;i<9;i++){
      const x=.056+.005*i,y=-.107+.002*i+.004*cos(i*3);
      line(s,0x40251c,[[x,y],[x-.004,y-.01],[x-.011,y-.02]],[.0003,.0018,.0035]);
    }
  }
  loft(flesh,[[-.047,.014,.012,.123],[-.034,.023,.022,.125],[-.022,.018,.019,.119],
    [.003,.013,.013,.109],[.022,.013,.007,.108]],14);
  oval(0xd17e55,0,-.032,.127,.024,.017,.019,20,10);
  stroke(crease,[[-.039,.044,.104],[-.016,.047,.111],[0,.045,.114],[.019,.047,.111],[.039,.044,.104]],
    [.0003,.0011,.001,.0011,.0003]);
  // The open mouth has a dark inner plane, an uneven line of upper
  // incisors and a lower lip. Sink the corners into the surrounding skin.
  loft(0x743429,[[-.103,.015,.004,.11],[-.097,.031,.009,.108],[-.085,.039,.013,.106],
    [-.071,.034,.012,.11],[-.061,.018,.009,.114],[-.059,.002,.004,.116]],20);
  loft(0x32191b,[[-.099,.015,.005,.115],[-.094,.027,.009,.113],[-.084,.036,.013,.11],
    [-.072,.032,.013,.112],[-.064,.014,.009,.116],[-.063,.002,.003,.118]],24);
  stroke(0xd7b18c,[[-.029,-.077,.12],[-.018,-.071,.123],[-.004,-.069,.125],
    [.012,-.07,.125],[.022,-.073,.122],[.03,-.078,.119]],[.001,.0027,.0032,.0031,.0026,.0007],7);
  oval(0x934a42,0,-.094,.12,.021,.004,.003,16);
  stroke(0xb8694f,[[-.033,-.091,.112],[-.02,-.099,.119],[0,-.102,.122],
    [.022,-.098,.118],[.033,-.092,.111]],[.0007,.003,.004,.0028,.0007],8);
  loft(hair,[[-.147,.026,.024,.075],[-.134,.061,.037,.07],[-.113,.054,.023,.081]],18,.027);
  for(let i=-20;i<=20;i++){
    const x=i*.00294,edge=Math.abs(i)/20
    const offset=.0031*sin(i*5.93)+.0018*cos(i*3.57)
    const brush=i%4===0?0x54372b:i%3===0?0x36231c:0x251714
    stroke(brush,[[x,-.11+offset,.11-.026*edge*edge],
      [x+.001,-.119+offset,.109-.021*edge*edge],
      [x*.97,-.13+offset,.108-.022*edge*edge],
      [x*.9,-.142+.01*edge+offset,.104-.015*edge*edge],
      [x*.78+offset*.5,-.158+.021*edge+offset,.095-.016*edge*edge]],
      [.00026,.0026,.0038,.0033,.00027],6)
  }
  const cap=0x55483e
  // Cut the upper binding into the cloth. It used to float clear of
  // the temple in the overhead shot when the chin rolled back.
  loft(cap,[[.052,.104,.106,0,0,.006],[.053,.118,.125,0,0,.006],
    [.056,.119,.126,0,0,.006],[.064,.119,.127,0,0,.006],
    [.066,.117,.125,-.002,0,.005],[.073,.116,.13,-.004,0,.002],
    [.082,.115,.131,-.006,0,-.003],[.087,.113,.129,-.007,0,-.006],
    [.089,.114,.13,-.007,0,-.007],[.094,.115,.131,-.007,0,-.007],
    [.099,.112,.128,-.01,0,-.007],[.102,.108,.123,-.013,0,-.006],
    [.113,.105,.119,-.016,0,-.003],[.127,.097,.112,-.021,0,.001],
    [.143,.082,.097,-.026],[.155,.059,.07,-.031],[.162,.033,.048,-.03],
    [.166,.001,.001,-.03]],36,.009,null,null,(c,a,j)=>{
      const fold=sin(a*8+.14*j)*.061+cos(a*3-.23*j)*.05
      return wash(c,[.39,.53,.75,.7,.39,1.02,.94,.81,.89,1.22,1.06,.66,.86,1,1,1,.96,.92][j]+fold)
    },'both')
  oval(cap,-.099,.048,-.081,.047,.03,.036);
  for(const s of sides)stroke(cap,[[-.103,.042,-.083],[-.147,.023+s*.023,-.12],[-.165,-.03+s*.034,-.142]],[.015,.023,.009]);
}

// Three monks, from the same temple. Build cheek, socket, brow bone,
// nose and jaw on one continuous surface. Ink details track that surface.
function monkHead(g,p){
  const abbot=p.kind==='elder'
  const {patch,stroke,oval}=g,k=abbot?2:p.cut,young=k===0,broad=k===1,older=k===2
  const skin=new T.Color(p.flesh),ink=new T.Color(0x30201b),ash=new T.Color(0x6c7171)
  const umber=wash(skin,.45),blush=new T.Color(0xa55f45)
  const f=abbot?.976:[.948,1.085,1][k],jaw=abbot?.91:[.91,1.15,.95][k]
  const eye=abbot?.038:[.038,.041,.039][k],nose=abbot?1.07:[.92,1.12,1][k],lip=[-.068,-.071,-.075][k]
  const bell=(x,r)=>Math.exp(-x*x/(r*r))
  // Height, head width, front/back depth and its shift towards the chin.
  const key=[
    [older?-.14:-.131,.001,.001,.059],
    [older?-.135:-.128,.031*jaw,.036,.059],
    [older?-.118:-.113,.053*jaw,.062,.043],
    [-.093,.066*jaw,.079,.029],[-.068,.079*jaw,.092,.017],
    [-.042,.089*f,.099,.011],[-.022,.094*f,.104,.007],
    [.004,.094*f,.106,.006],[.025,.096*f,.109,.002],
    [.052,.096*f,.114,-.002],[.079,.09*f,.109,-.005],
    [.099,.079*f,.097,-.006],[.118,.062*f,.079,-.007],
    [.133,.04*f,.052,-.006],[.141,.019*f,.025,-.006],[.143,.001,.001,-.006]
  ]
  const rings=[]
  for(let i=0;i<key.length-1;i++){
    const a=key[i],b=key[i+1],h=b[0]-a[0]
    const left=key[Math.max(i-1,0)],right=key[Math.min(i+2,key.length-1)]
    const spacing=a[0]<-.093||a[0]>.032?.012:a[0]<-.042||a[0]>.004?.0055:.0047
    const n=Math.max(1,Math.ceil(h/spacing))
    for(let j=0;j<n;j++){
      const t=j/n
      rings.push(a.map((v,l)=>{
        const m0=h*(b[l]-left[l])/(b[0]-left[0]),m1=h*(right[l]-v)/(right[0]-a[0])
        return mix(v,b[l],t*t*(3-2*t))+t*(1-t)*((1-t)*m0-t*m1)
      }))
    }
  }
  rings.push(key.at(-1))
  function relief(x,y){
    const h=Math.abs(x)
    const cheek=bell(h-.049*f,.033)*bell(y+.024,.024)
    const socket=bell(h-eye,.025)*bell(y-.005,.015)
    const brow=bell(h-eye,.034)*bell(y-.024,.011)
    const chin=bell(h,.032)*bell(y+.103,.014)
    const lipRoll=(bell(y-lip+.005,.004)+.84*bell(y-lip-.004,.004))*bell(h,.024)
    const philtrum=bell(h,.0035)*bell(y+.054,.009)
    const muzzle=bell(h,.039)*bell(y-lip,.02)
    const line=h-.024+.69*(y+.039),wrinkle=bell(line,.006)*bell(y+.056,.018)
    const noseWing=bell(h-.016*nose,.009)*bell(y+.036,.009)
    const bridge=bell(h,.012*nose)*bell(y+.012,.036)
    const tip=bell(h,.016*nose)*bell(y+.031,.014)
    const underNose=bell(h,.019)*bell(y+.043,.005)
    const plane=[.007,.009,.011][k]*cheek-.004*socket+.004*brow+.005*chin
      +.006*muzzle+.0038*lipRoll-.0015*philtrum-(older?.0023:.001)*wrinkle
      +.013*noseWing+.016*bridge+(older?.022:.019)*tip-.002*underNose
    const light=1-.26*socket+.034*brow+.046*cheek-.08*philtrum-(older?.22:.1)*wrinkle
      -.31*underNose-.19*bell(y-lip+.012,.006)*bell(h,.022)
    if(abbot){
      const hollow=bell(h-.06,.021)*bell(y+.055,.021)
      const bag=bell(h-eye,.022)*bell(y+.009,.006)
      return [plane-.004*hollow+.003*bag,light-.095*hollow-.07*bag,cheek]
    }
    return [plane,light,cheek]
  }
  patch(56,rings.length,false,(i,j)=>{
    const [y,w,d,z]=rings[j],t=i*TAU/56,a=t-.61*sin(t),x=w*sin(a)
    const u=cos(a),q=smooth(u,0,.6),[lift,light,c]=relief(x,y)
    const color=skin.clone().lerp(blush,q*c*(young?.19:.11))
    const temple=.012+.067*smooth(u,-.05,.92)-.011*bell(x,.038)
    color.lerp(ash,smooth(y,temple-.016,temple+.029)*(older?.133:.095))
    const tone=(.89+.12*smooth(y,-.09,.085))*(.98+.046*u)
    const skull=.013*smooth(-u,0,.87)*bell(y+.002,.052)
    return [x,y,z+d*u+q*lift-skull,color,tone*mix(1,light,q)]
  })
  function front(x,y){
    const j=rings.findIndex(row=>row[0]>=y),a=rings[j-1],b=rings[j]
    const t=(y-a[0])/(b[0]-a[0])
    const u=Math.sqrt(Math.max(0,1-(x/mix(a[1],b[1],t))**2))
    return mix(a[3],b[3],t)+u*mix(a[2],b[2],t)+relief(x,y)[0]*smooth(u,0,.6)
  }
  // Thin-to-thick brush marks stay close to the contour even in profile.
  function draw(c,path,r,dz=.00072){
    stroke(c,path.map(([x,y,z=0])=>[x,y,front(x,y)+dz+z]),r,6)
  }
  const paper=new T.Color(0xf3dbc3),iris=new T.Color(0x47291c),pupil=new T.Color(0x171519)
  for(const s of sides){
    const start=g.mark()
    const w=[.020,.021,.021][k],slant=abbot?-.0009:[.001,.003,.0015][k]
    const cy=.004+(young?.0007:older?.0009*s:0)
    const top=abbot?.0049:[.0061,.0052,.0045][k],bottom=[.004,.0037,.0031][k]
    function lid(t,v){
      const x=s*(eye+w*t),width=1-.991*t*t
      const y=cy+slant*t+width*mix(-bottom,top,v)
      const z=front(x,y)+.00084+width*(.0012+.00165*4*v*(1-v))
      return [x,y,z]
    }
    patch(22,7,true,(i,j)=>{
      const t=s*(i/11-1),v=j/6,[x,y,z]=lid(t,v)
      const r=Math.hypot((x*s-eye+.0016)/.0063,(y-cy-.001)/.0064)
      const tint=r<.54?pupil:r<1?iris:paper
      return [x,y,z,tint,.96-.36*v*v]
    })
    const arc=(v,offset)=>Array.from({length:11},(_,i)=>{
      const [x,y,z]=lid(i/5-1,v)
      return [x,y+offset,z+.00035]
    })
    stroke(ink,arc(1,.0004),[.0005,.001,.0016,.0018,.002,.002,.002,.0019,.0015,.001,.0004],6)
    stroke(umber,arc(0,-.0003),[.0002,.0005,.0007,.0008,.0009,.0009,.0008,.0007,.0007,.0004,.0002],5)
    const [ix,iy,iz]=lid((-.0014*s-.0016)/w,.66)
    oval(0xf0cf9f,ix,iy,iz+.0003,.0008,.00089,.0007,6,3)
    if(abbot)g.eyeFold(start,cy,slant)
    const brow=young?[[.012,.021],[.022,.023],[.033,.025],[.046,.026],[.059,.024],[.069,.022],[.076,.019]]:
      broad?[[.009,.013],[.021,.015],[.034,.019],[.047,.022],[.061,.024],[.074,.024],[.084,.02]]:
      [[.012,.017],[.022,.019],[.034,.022],[.048,.027],[.061,.029],[.071,.027],[.08,.024]]
    const arch=brow.map(([x,y],i)=>[s*x,y+(older?.003*s:young?-.002*s:0)*sin(PI*i/6)])
    if(abbot){
      // Broad silver brows rest above the eye, turning down at the temple.
      const line=[[.011,.022],[.021,.026],[.033,.028],[.045,.028],[.057,.025],[.068,.021],[.077,.017],[.084,.015]]
      const row=line.map(([x,y],j)=>[s*x,y+s*.0014*sin(j*.45)])
      draw(0x837466,row,[.001,.005,.005,.0058,.0049,.0037,.0016,.0002],.0018)
      for(let m=-3;m<=3;m++){
        const ridge=row.map(([x,y],j)=>[x,y+.0014*m+.0015*cos(.96*j+m*.4),.002*sin(j*.42)])
        draw(m%2===0?0xebddc3:0xbeb6a6,ridge,[.0002,.0013,.0016,.0015,.0015,.0012,.00064,.00015],.004)
      }
      draw(wash(skin,.65),[[s*.014,.011],[s*.026,.014],[s*.044,.015],[s*.06,.012],[s*.068,.008]],
        [.00015,.00061,.00078,.00056,.0002])
      for(let l=0;l<2;l++)draw(wash(skin,.62),[[s*.057,.002-l*.003],[s*.069,-.002-l*.004],[s*.076,-.002-l*.008]],
        [.00014,.00058,.0001])
    }else{
    draw(older?0x44342c:0x251d1b,arch,
      broad?[.002,.005,.006,.0063,.0056,.003,.0004]:[.001,.0034,.004,.0042,.0032,.0019,.00036],.001)
    draw(older?0x736154:0x574035,arch.slice(1,6).map(([x,y])=>[x,y+.003]),
      [.00028,.0006,.0007,.00046,.00013],.0021)
    }
    if(!young){
      draw(umber,[[s*.021,-.003],[s*.034,-.006],[s*.044,-.007],[s*.056,-.004],[s*.061,-.002]],
        [.00012,.00062,.0008,.00056,.00013])
      if(older)draw(umber,[[s*.06,.004],[s*.068,.004],[s*.073,.002]],[.00018,.00065,.0001])
    }
    // Nose wings contour the same relief, without separate balls at the nostrils.
    draw(0x583227,[[s*.006*nose,-.041],[s*.011*nose,-.04],[s*.014*nose,-.039],[s*.018*nose,-.04]],
      [.00034,.00155,.0017,.00032],.001)
    draw(umber,[[s*.019*nose,-.032],[s*.022*nose,-.036],[s*.021*nose,-.04],[s*.018*nose,-.042]],
      [.00021,.00073,.00068,.00016])
    if(older)draw(umber,[[s*.023,-.041],[s*.03,-.049],[s*.038,-.062],[s*.042,-.071],[s*.044,-.08]],
      [.00013,.00076,.00085,.0006,.0001])
    // Tilt each ear forwards, taper the lobe, inset the bowl and paint
    // the inner ridge into the same surface as the rim.
    patch(16,13,false,(i,j)=>{
      const phi=j*PI/12,h=-cos(phi),r=Math.max(.005,sin(phi))*(1+.13*h)
      const a=i*TAU/16*s,outer=cos(a),u=sin(a)*r
      const well=bell(u-.06,.55)*bell(h-.12,.62)*smooth(outer,0,.56)
      const rim=bell(Math.hypot(u,h)-.73,.16)*smooth(outer,0,.6)
      const crest=bell(u-.2*sin(5*h),.16)*well
      const d=outer*r*.014-.009*well+.0027*crest+.002*rim
      const x=s*(.094*f+.012*u+.74*d+.004*h)
      const z=.001-.016*u+.67*d-.005*h
      return [x,-.019+.035*h,z,skin,.88-.63*well+.35*crest+.115*rim+.03*h]
    })
  }
  const span=[.028,.034,.032][k]
  const mouth=Array.from({length:15},(_,i)=>{
    const t=i/7-1,y=lip+(young?-.0017:broad?-.0046:-.0025)*t*t
      +.001*bell(Math.abs(t)-.25,.15)+(older?.0018*t:0)
    return [span*t,y]
  })
  draw(0x5a322a,mouth,mouth.map((_,i)=>(young?.0021:.0016)*(.31+.69*sin(i*PI/14))),.0011)
  draw(wash(blush,1.06),mouth.slice(3,12).map(([x,y])=>[x,y-.004]),
    [.00029,.00074,.0012,.0015,.0016,.0015,.0012,.00074,.00029])
  if(older)for(let i=0;i<(abbot?3:2);i++){
    const path=Array.from({length:11},(_,j)=>{
      const t=j/5-1
      return [t*(.043-i*.005),.042+i*.009-.003*t*t+.0008*sin(5*t+i)]
    })
    draw(wash(skin,.63),path,path.map((_,j)=>.00015+.00055*sin(j*PI/10)))
  }
}


// A calm mouth is still visible under the split moustache. The goatee
// is cut in planes first, with a few long, uneven brush marks over it.
function silverBeard(g){
  const {loft,stroke}=g,mark=g.mark()
  for(const s of sides){
    for(let j=-3;j<=3;j++){
      const k=j*.00145
      const path=[[.002,-.054,.116],[.012,-.054,.118],[.026,-.057,.116],[.038,-.063,.111],
        [.047,-.071,.107],[.053,-.08+.003*sin(j),.102],[.056,-.094+.009*sin(j+2),.098]]
      stroke(j===-3?0x706152:j%2?0xc7bba8:0xe2d7bf,path.map(([x,y,z],i)=>
        [s*(x+k*smooth(i,2,5)),y+k*(1-.51*smooth(i,2,5))+.0012*sin(j+i),z+.001*cos(j*2)+.0006*sin(i)]),
        [.0005,.0029,.003,.003,.0026,.0016,.0003],6)
    }
  }
  // Short greying hairs bridge the cheek to the weight of the chin.
  for(const s of sides)for(let i=0;i<9;i++){
    const k=i/8,n=sin(6.91*i)
    stroke(wash(0xc4b6a3,.71+.183*n),[
      [s*(.075-.026*k),-.055-.033*k+.008*n,.05+.031*k],
      [s*(.07-.02*k),-.088-.009*k,.057+.03*k],
      [s*(.053-.016*k),-.117-.011*k,.073+.03*k],
      [s*(.041-.008*k),-.141-.016*k,.094+.013*k],
      [s*.036,-.168+.017*n,.105+.011*k]],
      [.00025,.0031,.0049,.0034,.00021],5)
  }
  // A darker body beneath the silver strands keeps the chin from
  // showing through in profile. Long tips settle just over the collar.
  loft(0xa39887,[[-.23,.003,.005,.132],[-.204,.021,.01,.13],[-.171,.034,.019,.119],
      [-.145,.041,.027,.105],[-.124,.049,.031,.091],[-.105,.054,.034,.083],[-.092,.048,.026,.076]],32,.026)
  for(let j=-13;j<=13;j++){
    const a=j/13,r=Math.abs(a),lean=.005*sin(j*4.19)
    const tip=-.242+r*.055+.011*sin(j*4.9)-.005*cos(j*2.39)
    const path=[[a*.059,-.088+.017*r+.005*sin(j),.109-.039*r*r],[a*.057+.0015*sin(j),-.11,.119-.041*r*r],
      [a*.05+lean*.33,-.129,.125-.034*r*r],[a*.042+.002,-.16+.009*r,.137-.024*r*r],
      [a*.033+lean,-.189+.018*r,.143-.017*r*r],
      [a*.025+lean,.5*(tip-.189+.018*r),.145-.015*r*r],[a*.023+lean*.81,tip,.139-.013*r*r]]
    const color=wash(0xd6cbb9,.82+.14*cos(5.56*j)+.095*sin(3.7*j))
    stroke(color,path,[.00028,.0051,.0055,.0047,.004,.00235,.00028],6)
    if(j%2===0)stroke(0xf1e5d0,path.map(([x,y,z],i)=>[x+.001,y-.002*cos(i),z+.005*sin(PI*i/6)]),
      [.00022,.00068,.001,.001,.00082,.00043,.00008],4)
  }
  g.beardEnd(mark)
}

// The soft band clears the grey robe brows. Hair sweeps behind the
// exposed ears and narrows towards the nape, above the standing collar.
function tieOfficerCap(g,fitted){
    const {loft,oval,stroke,patch}=g
    const cap=0x183238, seam=0x304949
    if(fitted){
      const hair=new T.Color(0x302320)
      // Height, radii, centre and sweep at each level around the skull.
      const locks=[
        [-.093,.066,.061,-.011,2.09],[-.086,.078,.075,-.012,1.99],
        [-.071,.088,.085,-.012,1.88],[-.048,.094,.097,-.01,1.71],
        [-.024,.098,.107,-.009,1.675],[.001,.099,.115,-.009,1.64],
        [.013,.1,.118,-.01,1.51],[.018,.102,.119,-.009,1.32],
        [.03,.104,.119,-.009,1.09],[.051,.104,.12,-.009,.93],
        [.066,.098,.114,-.012,.95]]
      function strand(t,j){
        const [h,w,d,z,edge]=locks[j]
        const a=edge+t*(TAU-2*edge)
        const tuft=sin(47*t+j*.42)+.42*sin(106*t-.7*j)
        const r=1+.009*tuft
        const y=h+.003*tuft*Math.max(0,1-j/4)+.024*Math.abs(2*t-1)**2*Math.max(0,1-j/5)
        return [w*r*sin(a),y,z+d*r*cos(a)]
      }
      patch(74,locks.length,true,(i,j)=>[...strand(i/74,j),hair,.83+.15*cos(.62*i+.19*j)+.09*sin(i*3.1+j*.34)])
      for(let i=0;i<31;i++){
        const t=(i+.43)/31,path=[]
        for(let j=0;j<locks.length;j++){
          const [x,y,z]=strand(t+.009*sin(i*7+.41*j),j)
          path.push([x*1.005,y-(j===0?.006*(.55+.45*sin(i*1.9)):0),z*1.006])
        }
        stroke(i%3===2?0x1d1817:0x402e23,path,[.0002,.0012,.002,.002,.0014,.0018,.001,.0017,.002,.001,.0003],4)
      }
      // Follow the skull from the headband down to the whiskers. Turn
      // the leading and trailing edges under the skin, even in profile.
      const tufts=[
        [-.058,.09,.11,-.005,1.19,1.27],[-.041,.096,.111,-.007,1.13,1.32],
        [-.029,.098,.114,-.008,1.12,1.35],[-.01,.099,.116,-.008,1.13,1.38],
        [.005,.099,.12,-.008,1.16,1.39],[.014,.099,.122,-.008,1.13,1.44],
        [.023,.1,.126,-.008,1.07,1.55],[.032,.1,.128,-.009,1.01,1.65],
        [.044,.1,.13,-.009,.93,1.73],[.061,.097,.127,-.01,.89,1.74]]
      for(const s of sides){
        patch(20,tufts.length,true,(i,j)=>{
          const [y,w,d,z,lo,hi]=tufts[j],f=s===1?i/20:1-i/20
          const wave=sin(f*22+j*.4)+.6*cos(f*47-j*.19)
          const a=mix(lo,hi,f)
          const r=1+.009*wave-.102*(2*f-1)**8
          return [s*w*r*sin(a),y+.0045*wave*Math.max(0,1-j/3),z+d*r*cos(a),hair,1+.19*wave]
        })
      }
      // A continuous turned edge and three overlapping folds. Dense at
      // the brow, drawn back into the same dark teal knot and red tie.
      const folds=[
        [.05,.081,.111,.004,0x172123],[.045,.103,.126,.004,0x1b2a2b],
        [.044,.115,.133,.004,0x112124],[.046,.119,.136,.005,0x2b4343],
        [.049,.12,.137,.005,0x23383a],[.055,.12,.137,.006,0x1b3336],
        [.061,.119,.135,.007,0x102326],[.062,.12,.136,.007,0x1a2e30],
        [.064,.123,.139,.008,0x3e5856],[.068,.124,.14,.009,0x394f4f],
        [.076,.123,.138,.011,0x2b4445],[.08,.121,.137,.012,0x13282b],
        [.081,.123,.139,.012,0x1a3536],[.085,.125,.141,.013,0x314e50],
        [.091,.124,.141,.014,0x213b3d],[.101,.121,.138,.015,0x1d3639],
        [.105,.118,.133,.015,0x14272b],[.106,.111,.121,.015,0x183338]]
      patch(64,folds.length,false,(i,j)=>{
        const [h,w,d,k,c]=folds[j],a=i*TAU/64
        const r=1+.005*cos(6*a-.03*j)
        return [w*sin(a)*r,h+k*sin(a)+.002*cos(3*a+.045*j),-.006+d*cos(a)*r,new T.Color(c),.95+.095*cos(5*a-.04*j)]
      })
      const rows=[
        [.061,.107,.12,-.009],[.085,.113,.13,-.01],[.108,.112,.13,-.016],
        [.127,.104,.124,-.024],[.144,.094,.113,-.034],
        [.158,.08,.102,-.047],[.169,.068,.09,-.059],
        [.178,.06,.073,-.068],[.185,.031,.045,-.07],[.19,.006,.015,-.072]]
      patch(108,rows.length,false,(i,j)=>{
        const [y,w,d,z]=rows[j],a=i*TAU/108
        const ridge=cos(15*a-.38*j+.46*sin(a*4))+.26*cos(31*a+.4*j)
        const r=1+.025*ridge+.018*sin(a*4+.17*j)
        return [w*r*sin(a),y+.003*r*cos(a*3),z+d*r*cos(a),new T.Color(cap),1.1+.29*ridge+.13*sin(a*2)]
      })
      loft(cap,[[.108,.054,.054,-.071],[.13,.082,.078,-.081],[.151,.093,.095,-.087],
        [.174,.083,.088,-.082],[.194,.07,.075,-.076],[.207,.053,.059,-.071],
        [.212,.038,.042,-.065],[.214,.01,.013,-.063]],52,.038)
      oval(0x76271c,-.01,.207,-.061,.028,.016,.025,18,9)
      stroke(0xa33b29,[[-.014,.209,-.048],[-.024,.222,-.074],[-.028,.225,-.092],[-.029,.221,-.116],
        [-.021,.213,-.141],[-.012,.202,-.163]],[.008,.013,.013,.01,.007,.0005],10)
      return
    }
    loft(cap,[[fitted?.048:.036,.122,.13,-.007,0,.006],[.092,.121,.137,-.011],[.129,.105,.128,-.028],
      [.154,.076,.104,-.058],[.174,.04,.066,-.078],[.185,.001,.003,-.1]],24,.022);
    // The folds turn toward the rear instead of forming a round metal brim.
    for(let i=0;i<3;i++){
      const y=(fitted?.045:.034)+i*.019;
      loft(i===0?0x132326:i===1?seam:cap,[[y,.124,.133,-.006,0,.004+i*.007],
        [y+.008,.126,.136,-.006,0,.006+i*.007],[y+.022,.123,.132,-.006,0,.009+i*.007]],25);
    }
    loft(cap,[[.111,.092,.082,-.095],[.14,.099,.094,-.093],[.177,.084,.081,-.078],
      [.207,.054,.055,-.069],[.216,.001,.003,-.056]],24,.081);
    for(let j=-4;j<=4;j++){
      const x=.019*j;
      stroke(j%2?0x294447:0x152729,[[x*.72,.092,.108],[x,.135,.097-.003*j*j],
        [x*.88,.16,.039],[x*.42,.194,-.047]],[.003,.008,.009,.002],6);
    }
    // Narrow red cloth tie, compressed at the knot and frayed at the end.
    oval(0x76271c,-.01,.183,-.046,.033,.018,.028);
    stroke(0xa53725,[[-.019,.185,-.034],[-.025,.213,-.072],[-.028,.224,-.13],[-.023,.211,-.178]],
      [.009,.016,.019,.001],7);
}

function carveHead(g,p) {
  const {on,loft,oval,stroke,band}=g;
  const {elder,officer,wood,butcher,deity,soldier,red,blue,flesh,trim,iron}=p;
  on('head');
  if(p.portrait)return tieOfficerCap(g,true);
  if(butcher)return butcherHead(g,p);
  if(p.monk)return monkHead(g,p);
  if(elder&&!p.attendant){monkHead(g,p);silverBeard(g);return}
  const hair=elder?0xe9e3d7:0x211c1b, ink=0x32201c;
  const shade=wash(flesh,.55);
  const f=deity?1.29:officer?1.15:elder?.9:1;
  loft(flesh,[[-.128,.029,.032,.06],[-.119,.05*f,.058,.052],[-.088,.072*f,.085,.025],
    [-.057,.084*f,.096,.014],[-.024,.094*f,.107,.008],[.005,.093*f,.104,.004],
    [.026,.095*f,.11,.001],[.064,.095*f,.111,-.005],[.103,.076*f,.093,-.006],
    [.13,.047*f,.065,-.007],[.141,.016,.022,-.006],[.142,.001,.001]],20);
  for(const s of sides){
    const x=s*f;
    oval(flesh,.094*x,-.022,.002,.02,.036,.021);
    oval(shade,.104*x,-.02,.019,.008,.021,.006,7,4);
    oval(wash(flesh,.99),.048*x,-.028,.073,.031*f,.026,.023);
    // Deep sockets, narrow eyelids and a raised ridge at the tail of the brow.
    oval(shade,.042*x,.003,.095,.032,.014,.012);
    oval(deity?straw:0xe7c5a6,.04*x,.005,.105,.022,deity?.008:.005,.005);
    oval(charcoal,.036*x,.004,.11,.006,deity?.008:.005,.003,8,4);
    stroke(ink,[[.016*x,.003,.111],[.038*x,.011,.112],[.07*x,.009,.091]],[.001,.003,.001]);
    const high=elder?.008:deity?-.005:.003;
    stroke(hair,[[.008*x,.011+high,.114],[.028*x,.017+high,.114],[.055*x,.026,.103],
      [.076*x,.023,.076],[.092*x,elder?.009:.029,.05]],[.003,deity?.014:.007,.008,.004,.0007]);
    if(elder||deity) stroke(shade,[[.068*x,.001,.094],[.058*x,-.009,.103],[.032*x,-.01,.106]],[.0006,.002,.0004]);
    oval(flesh,.016*x,-.036,.114,.014,.011,.014);
    oval(ink,.014*x,-.041,.125,.006,.0035,.004,6,4);
    stroke(shade,[[.021*x,-.042,.117],[.034*x,-.05,.108],[.048*x,-.073,.094]],[.001,.002,.0007]);
  }
  if(elder||officer)for(let j=0;j<2;j++) {
    const y=.033+.011*j;
    stroke(wash(flesh,.72),[[-.044,y,.096],[-.015,y+.003,.11],[.012,y,.111],[.045,y+.001,.096]],
      [.0004,.0013,.0013,.0004]);
  }
  loft(flesh,[[-.046,.012,.01,.118],[-.037,.019,.021,.122],[-.025,.015,.021,.118],
    [.003,.011,.013,.108],[.022,.014,.006,.104]],10);
  if(red){
    oval(0x681910,0,-.076,.11,.055,.046,.019);
    oval(0x27151a,0,-.076,.123,.045,.04,.014);
    oval(0xc77554,0,-.101,.135,.029,.008,.005);
    stroke(0xe8bd91,[[-.031,-.059,.131],[0,-.051,.135],[.031,-.059,.131]],[.003,.007,.003]);
  }else{
    stroke(blue?charcoal:0x743e33,[[-.038,-.071,.1],[0,-.067,.116],[.038,-.071,.1]],
      [.0008,elder||wood?.007:.003,.0008]);
    stroke(wash(flesh,.75),[[-.027,-.072,.107],[0,-.077,.115],[.027,-.072,.107]],[.001,.004,.001]);
  }
  if(officer||elder||wood){
    for(const s of sides) {
      stroke(hair,[[.002*s,-.054,.119],[.021*s,-.054,.119],[.04*s,-.061,.111],
        [.061*s,-.071,.102],[.074*s,-.092,.084]],[.002,.008,.009,.006,.0005]);
      if(!elder&&!officer)stroke(hair,[[.092*s,.048,.036],[.089*s,-.028,.042],[.078*s,-.081,.045],[.048*s,-.107,.07],[0,-.124,.096]],
        [.017,.009,.014,.02,.02]);
    }
    const end=p.attendant?-.122:elder?-.234:officer?-.168:-.141;
    for(let i=-7;i<=7;i++){
      const x=i*.007;
      stroke(wash(hair,.77+.21*cos(i*7)),[[x,-.089-.005*sin(i),.107-.00036*i*i],[x,-.118,.113-.00039*i*i],
        [x*.72,end+.005*Math.abs(i)-.009*sin(i*12),.118-.00039*i*i]],[.004,.009,.0007]);
    }
  }
  if(soldier){
    loft(iron,[[.022,.113,.127],[.055,.112,.13],[.103,.096,.112],[.142,.061,.073],[.16,.017,.017]],16);
    band(0x222832,.022,.115,.128,.02);
    band(0x86735c,.022,.118,.131,.005);
    oval(0x84735b,0,.161,0,.022,.014,.022);
    for(const s of sides){
      stroke(iron,[[s*.098,.039,-.023],[s*.105,-.032,-.033],[s*.097,-.102,-.043]],[.036,.037,.028]);
      stroke(leather,[[s*.09,.039,.064],[s*.08,-.061,.06],[s*.056,-.117,.034]],.006);
    }
  }
  if(officer){
    // A tied cloth cap with a slanted front band and a gathered knot behind
    // the crown. The broad jaw sits in a close-cropped, uneven military beard.

    loft(hair,[[-.113,.098,.091,-.019],[-.063,.119,.115,-.018],[.053,.119,.125,-.006],
      [.136,.071,.085,-.01]],20,.025,[.95,TAU-.95]);
    loft(hair,[[-.168,.019,.018,.087],[-.153,.066,.049,.074],[-.125,.094,.072,.056],
      [-.095,.105,.071,.045],[-.078,.083,.047,.057]],26,.032);
    for(const s of sides){
      // The short cheek beard bridges the jaw and the temples.
      loft(hair,[[-.118,.026,.034,.036,s*.069],[-.091,.028,.053,.039,s*.075],
        [-.067,.019,.046,.032,s*.087],[-.045,.012,.031,.036,s*.098],
        [.026,.011,.024,.038,s*.101],[.055,.015,.024,.038,s*.098]],13,.035);
      for(let j=0;j<12;j++){
        const t=j/11;
        stroke(wash(hair,1+.58*sin(j*4.1)),[[s*(.081+.012*t),-.09+.065*t,.082-.029*t],
          [s*(.087+.013*t),-.108+.053*t,.074-.031*t],
          [s*(.072+.034*t),-.136+.043*t+.004*cos(j*5),.071-.041*t]],[.003,.006,.0004]);
      }
      stroke(0x211a18,[[s*.008,.014,.112],[s*.031,.021,.116],[s*.063,.026,.1],[s*.092,.031,.058]],
        [.004,.011,.009,.002],7);
      stroke(0x56372a,[[s*.031,.011,.11],[s*.064,.014,.1],[s*.085,.011,.076]],[.001,.003,.0005]);
      stroke(hair,[[s*.007,-.053,.121],[s*.031,-.057,.122],[s*.052,-.063,.117],[s*.065,-.085,.103]],
        [.003,.011,.01,.001],7);
    }
    tieOfficerCap(g,false);
  }
  if(deity){
    guardianCrown(g,p);
    for(let j=0;j<16;j++){
      const a=j*TAU/16;
      oval(hair,.092*sin(a),.031+.046*cos(a),.092*cos(a)-.01,.036,.044,.034,8,5);
    }
    oval(hair,0,.158,-.071,.081,.076,.081);
    band(brass,.094,.106,.106,.03);
    for(let i=-2;i<=2;i++)oval(trim,i*.035,.153-.014*Math.abs(i),.095-Math.abs(i)*.018,
      .021,.049-.009*Math.abs(i),.015,8,5);
    oval(0xa14e28,0,.146,.113,.015,.019,.012);
    stroke(wash(flesh,.21),[[-.072,-.016,.097],[-.065,-.042,.099],[-.077,-.052,.088],
      [-.069,-.088,.081],[-.055,-.105,.081]],[.0008,.0025,.002,.002,.0004]);
  }
  if(wood) {
    loft(0xc49f62,[[.058,.295,.294],[.065,.296,.297],[.155,.12,.12],[.191,.026,.026],[.192,.001,.001]],32,.012);
    band(0x735234,.056,.296,.296,.007);
    for(let i=1;i<=5;i++){
      const r=.295-.039*i;
      band(i%2?0xbb9154:0xd8b979,.065+.019*i,r,r,.004);
    }
    for(let i=0;i<18;i++){
      const a=i*TAU/18;
      stroke(0x906633,[[.019*sin(a),.194,.019*cos(a)],[.296*sin(a),.065,.296*cos(a)]],.003);
    }
    for(const s of sides)stroke(leather,[[s*.127,.063,0],[s*.063,-.117,.027],[0,-.15,.036]],.003);
  }
}

// Fold an outer lapel over a shorter underlap. These tapered brush strokes
// share the neck, chest and belt planes of the torso rather than crossing as
// two suspended cords. The upper line is the exposed edge of the under-shirt.
function clothFront(g,p) {
  const {stroke}=g,{w,coat,trim}=p;
  for(const s of [-1,1]){
    const edge=[[s*.072,.565,.06],[s*.084,.524,.11],[s*.061,.46,.144],
      [s*.035,.402,.161],[0,.351,.169]];
    if(s>0)edge.push([-.053,.286,.157],[-.122,.209,.116],[-.15,.132,.06]);
    if(p.elder&&!p.attendant&&s>0)edge.length=5;
    const seam=(colour,dx,dz,width)=>{
      stroke(colour,edge.map(([x,y,z])=>[(x+s*dx)*w,y,(z+dz)*w]),
        edge.map((_,i)=>width*(i===0||i===edge.length-1?.28:1)),7);
    };
    seam(trim,-.004,0,.011);
    seam(wash(coat,.62),.018,.001,.019);
    seam(wash(coat,1.14),.018,.011,.012);
    seam(wash(coat,.4),.038,.002,.003);
  }
  // One broad shadow, thin reflected lip. Follow the compression at the belt.
  if(p.elder&&!p.attendant)return;
  for(let i=0;i<3;i++){
    const path=[[.168,.307+i*.027,.092],[.10,.254+i*.034,.134],[.029,.21+i*.035,.149],
      [-.066,.154+i*.036,.127],[-.128,.126+i*.023,.085]].map(([x,y,z])=>[x*w,y,z*w]);
    stroke(wash(coat,.56),path,[.001,.005,.009,.006,.001]);
    stroke(wash(coat,1.18),path.map(([x,y,z])=>[x,y+.011,z+.002]),[.001,.004,.008,.004,.001]);
  }
}

// The idle weapon joint carries the bundle. A strap stitched to the
// shoulder may slide there, but the left fingers and the hand span of
// rope share one transform. Body space is in metres, facing +Z.
const loadGrip=new V(.132,.35,.198)
const packCentre=new V(0,.31,-.245)
function firewood(g,p){
  const {stroke,oval,patch}=g
  g.on('weapon')
  // Pack close to the back. Short sticks go under the hat, forked tips
  // and the two longer splints fan out past its brim.
  const bark=[0x5e4132,0x775340,0x664936,0x927153,0x715647,0x846248]
  let j=0
  for(let layer=0;layer<4;layer++){
    const count=[5,6,5,4][layer]
    for(let col=0;col<count;col++,j++){
      const x=(col-.5*(count-1))*.054,z=-.173-layer*.048
      const f=j*2.39996,baseY=.008+.042*sin(f*1.71)
      const top=[.525,.539,.583,.684][layer]+.036*sin(f)+.009*cos(f*4)+.028*Math.abs(x)/.135
      const r=.0245+.0025*cos(f*1.3),c=bark[(j*7+layer)%6]
      const tilt=.008*cos(f),twist=.007*sin(f)
      const shape=new T.Color(c),cut=new T.Color(j%3?0xc79a65:0xaa784d)
      const at=t=>{
        const tip=smooth(t,.53,1)
        return [x*(1.08-.11*sin(PI*t)+.27*tip)+.014*cos(f)*tip,
          mix(baseY,top,t),z-.006*sin(PI*t+f)-(.015+.023*layer)*tip]
      }
      const rows=[0,.009,.17,.38,.65,.82,.965,.99,1,1,1]
      patch(9,rows.length,false,(a,i)=>{
        const t=rows[i],theta=a*TAU/9+.16*t+f
        const [cx,y,cz]=at(t)
        const w=r*(1-.18*t)*(1+.108*cos(3*theta)+.057*sin(theta*5+2*t))*(i===9?.83:i===10?.002:1)
        const grain=.88+.15*sin(theta*5)+.05*cos(11*t+theta)+.07*cos(2*theta)
        const end=(tilt*sin(theta)+twist*cos(theta))*(i===10?0:smooth(t,.94,1))
        return [cx+w*sin(theta),y+end,cz+w*cos(theta),i<8?shape:cut,
          (i===9?.82:i===10?1.18:i===0?.5:1)*grain]
      })
      const [bx,by,bz]=at(0)
      oval(0x9d724b,bx,by+.0001,bz,r,r*.16,r,8,3)
      if(layer===3||col===count-1||col===0){
        for(const a of [-.53,.8,1.96]){
          const angle=PI+.19*sin(f)+a
          const pts=[.075,.26,.45,.68,.83,.957].map(t=>{
            const [x,y,z]=at(t),d=r*(1-.18*t)
            return [x+d*sin(angle+.1*t),y,z+d*cos(angle+.1*t)]
          })
          stroke(a>0?wash(c,.39):wash(c,1.78),pts,[.0006,.003,.0024,.0032,.002,.0004],4)
        }
      }
      if(j===5||j===10||j===16||j===18||j===15){
        const s=x>0?1:-1,[a,b,d]=at(.73)
        const u=.044+.018*cos(f)
        stroke(wash(c,.77),[[a,b,d],[a+s*u,b+.066,d-.019],[a+s*(u+.018),b+.141,d-.039],[a+s*(u+.058),b+.178,d-.099]],
          [.013,.011,.008,.004],7)
        stroke(c,[[a+s*(u+.013),b+.125,d-.034],[a+s*(u+.068),b+.159,d-.041],[a+s*(u+.082),b+.163,d-.058]],
          [.007,.005,.001],6)
      }
    }
  }
  // Warm straw against umber bark. Two turns of hemp at each tie.
  const hemp=0x97703e,shine=0xdbb56f
  for(const [y,lean] of [[.135,.015],[.435,-.018]]){
    for(let k=0;k<2;k++){
      const pts=[]
      for(let i=0;i<=48;i++){
        const a=i*TAU/48,u=sin(a),v=cos(a)
        const top=y>.28,side=top?.171:.166,depth=top?.119:.108
        pts.push([side*u*(1+.35*v*v),y+lean*u+.016*k+.003*sin(2*a+k),
          (top?-.256:-.245)+depth*v*(1+.39*u*u)])
      }
      stroke(k?0xa4834e:hemp,pts,.011,7)
      stroke(shine,pts.map(([x,y,z])=>[x,y+.009,z]),.0031,5)
    }
    const knot=[-.036,y+.009,y>.28?-.376:-.353]
    oval(0x75512f,...knot,.024,.02,.016,9,5)
    for(const s of sides){
      const a=-.036+s*.012,dz=y>.28?-.023:0
      stroke(0xbc9155,[[a-.01,y-.008,-.344+dz],[a-.014,y+.007,-.366+dz],[a+.005,y+.026,-.36+dz],[a+.014,y+.034,-.342+dz]],.007,6)
      stroke(hemp,[[a,y+.009,-.363+dz],[a+s*.016,y-.036,-.37+dz],[a+s*.033,y-.087+.019*s,-.355+dz]],[.007,.007,.004],6)
    }
  }
  // A narrow working loop from the back, over each shoulder, through
  // the fist and down round the ribs. The right side lies flat.
  for(const s of sides){
    const upper=[
      [s*.138,.443,-.275,1],[s*.151,.465,-.207,.8],[s*.15,.535,-.113,.24],
      [s*.142,.562,-.064,0],[s*.129,.573,-.014,0],
      [s*.117,.564,.035,0],[s*.113,.54,.081,0],[s*.115,.495,.125,.27]]
    const lower=[
      [s*.189,.182,.053,.18],[s*.191,.17,-.038,.18],
      [s*.169,.149,-.145,.72],[s*.153,.144,-.226,1]]
    const mid=s>0?[
      [.123,.452,.168,.78],[.132,.412,.198,1],[.132,.394,.198,1],
      [.132,.35,.198,1],[.132,.31,.198,1],[.132,.29,.198,1],
      [.151,.249,.158,.82],[.178,.207,.099,.42]]:
      [[-.124,.43,.121,.13],[-.134,.343,.12,0],[-.159,.257,.094,0]]
    const nodes=upper.concat(mid,lower)
    const steps=(nodes.length-1)*5
    const curve=new T.CatmullRomCurve3(nodes.map(([x,y,z])=>new V(x,y,z)),false,'catmullrom',.42)
    const normal=new V(s,0,0),axis=new V(),other=new V()
    const colors=[0x5a3a25,0xae8552,0x8b663b,0xcea975].map(x=>new T.Color(x))
    g.hempLine(16,steps+1,(i,j)=>{
      const t=j/steps,u=t*(nodes.length-1),k=Math.min(nodes.length-2,Math.floor(u))
      const centre=curve.getPoint(t)
      const weight=mix(nodes[k][3],nodes[k+1][3],smooth(u-k,0,1))
      axis.copy(curve.getTangent(t))
      normal.set(1,0,0).addScaledVector(axis,-axis.x).normalize()
      other.crossVectors(normal,axis).normalize()
      const a=i*TAU/16,twine=.5+.5*cos(4*a+.84*j)
      const w=(.013+.0015*twine)*(1+.29*sin(a)**2*(1-weight))
      centre.addScaledVector(normal,w*sin(a)).addScaledVector(other,w*cos(a))
      const bright=twine>.89?.97:.81
      return [centre.x,centre.y,centre.z,colors[twine<.12?0:twine>.84?3:twine>.5?1:2],bright,weight]
    })
  }
}
function packHand(g,p,s){
  const {stroke,loft,oval}=g
  const skin=p.flesh,dark=wash(skin,.72),nail=wash(skin,1.26)
  g.on('palm'+s)
  if(s>0){
    // The palm cups a vertical rope. Make room inside the curl so
    // the hemp remains visible between thumb and forefinger.
    loft(skin,[[-.055,.008,.01,-.027,.044],[-.048,.022,.024,-.024,.043],
      [-.036,.026,.029,-.014,.044],[-.019,.028,.032,-.006,.043],
      [.002,.025,.032,-.002,.043],[.027,.024,.031,.001,.041],
      [.037,.019,.021,0,.037],[.043,.007,.011,0,.034]],18,.006)
    for(let i=0;i<4;i++){
      const y=.032-i*.0205
      stroke(wash(skin,1.07),[[.045,y,.028],[.054,y-.006,.023],
        [.061,y-.013,.011],[.067,y-.019,-.008]],[.001,.0023,.002,.0007],5)
    }
    for(let i=0;i<4;i++){
      const y=.031-i*.0207,w=.0114-i*.0006
      const pts=[[.049,y,.014],[.034,y+.001,.025],[.014,y+.002,.03],
        [-.007,y+.001,.029],[-.021,y-.002,.022],[-.027,y-.003,.005],
        [-.025,y-.003,-.009],[-.017,y-.001,-.021],[-.009,y,-.022]]
      stroke(wash(skin,1.12-i*.044),pts,[w*1.33,w*1.15,w,w*1.02,w,w*.99,w*.93,w*.78,.002],9)
      stroke(dark,[[.015,y-.005,.039],[.012,y,.041],[.014,y+.006,.039]],[.0003,.001,.0003],5)
    }
    stroke(skin,[[.052,.015,-.009],[.035,.034,-.018],[.014,.044,-.025],
      [-.008,.051,-.017],[-.024,.048,-.003],[-.031,.038,.011],
      [-.029,.023,.02],[-.022,.014,.023]],[.017,.021,.015,.014,.013,.013,.011,.004],10)
    oval(nail,-.035,.024,.025,.003,.008,.005,8,4)
  }else{
    // Balance with an open right hand. Stagger lengths and curl
    // the last two fingers before the hand turns back.
    loft(skin,[[-.084,.009,.021,.005,.009],[-.073,.018,.042,.004,.005],
      [-.049,.023,.043,.002,.002],[-.022,.026,.04],[0,.03,.036],[.023,.024,.032],[.034,.009,.012]],16)
    for(let i=0;i<4;i++){
      const z=(i-1.5)*.021,d=[.054,.076,.084,.078][i],k=(3-i)*.005
      const w=.009+i*.00062
      stroke(wash(skin,.93+.024*i),[[.004,-.061,z],[.003,-.078,z],
        [.008+k*.36,-.078-d*.46,z*1.17],[.017+k,-.076-d*.78,z*1.22],
        [.031+k,-.073-d*.96,z*1.24],[.036+k,-.073-d,z*1.24]],
        [w*1.25,w,w*.98,w*.94,w*.79,.001],8)
    }
    stroke(skin,[[.004,-.019,.016],[.014,-.035,.039],[.023,-.049,.055],
      [.034,-.07,.063],[.045,-.086,.064],[.052,-.088,.064]],
      [.024,.02,.017,.014,.011,.001],10)
  }
}
function carryLoad(bone,time,walk,yielding){
  // Rise a fraction after the step, settle on the support side.
  // In the passing beat he draws the load up to clear the path.
  const pace=walk?.5-.5*cos(time*2-.85):0
  const sway=walk?sin(time-.41):0
  const hitch=smooth(yielding,.08,.92)
  bone.scale.setScalar(1)
  bone.rotation.set(.015*pace-.042*hitch,.012*sway-.011*hitch,-.03*sway-.049*hitch)
  bone.position.copy(packCentre).applyQuaternion(bone.quaternion).negate().add(packCentre)
  bone.position.x+=.006*sway-.005*hitch
  bone.position.y+=.012*pace+.023*hitch
  bone.position.z-=.003*pace+.004*hitch
}

function carveBody(g,p){
  const {on,loft,oval,stroke,band}=g;
  const {deity,elder,red,officer,butcher,wood,w,flesh,coat,belt,trim,armed,iron}=p;
  on('body');
  const depth=.14*w;
  loft(flesh,[[.452,.086*w,.078],[.61,.074*w,.071,.014],[.671,.069*w,.068,.02]]);
  if(p.monk||wood){
    // The lower jacket turns with the same section of the belt. Keeping
    // these rings fixed to the chest made the side break through in sweeps.
    on('monkWrap')
    loft(coat,[[.044,.139*w,.108*w],[.074,.153*w,.118*w],
      [.097,.158*w,.125*w],[.117,.165*w,.131*w],[.139,.172*w,.133*w],
      [.164,.17*w,.139*w],[.219,.179*w,.141*w,.007],[.356,.201*w,.147*w,.012],
      [.47,.221*w,.139*w],[.516,.208*w,.116*w],[.555,.129*w,.093*w],[.57,.074*w,.081]],
      32,.032)
    on('body')
  }else loft(coat,[[-.027,.163*w,.117*w],[.123,.149*w,.12*w],[.219,.179*w,.141*w,.007],
    [.356,.201*w,.147*w,.012],[.47,.221*w,.139*w],[.516,.208*w,.116*w],
    [.555,.129*w,.093*w],[.57,.074*w,.081]],20,.039);
  if(armed||deity) {
    for(let i=0;i<5;i++){
      const y=.131+.069*i, d=(.138+.014*sin(i*.73))*w, r=(.187+.01*i)*w;
      loft(deity?coat:iron,[[y,r,d],[y+.06,r+.009*w,d+.004],[y+.075,r-.004,d-.003]],20,.008);
      band(i===0||i===4?trim:wash(iron,.54),y,r,d,.006);
      if(armed||deity)for(let j=0;j<24;j++){
        const a=(j+(i%2)*.5)*TAU/24, x=sin(a), z=cos(a);
        stroke(0x26252b,[[x*(r+.004),y,z*(d+.006)],[x*(r+.013*w),y+.064,z*(d+.011)]],.0027,4);
        stroke(i%2?0xad8054:0x916947,[[x*(r+.007),y+.003,z*(d+.008)],[x*(r+.008),y+.023,z*(d+.009)]],.004,4);
      }
    }
    band(0x31282a,.531,.116*w,.097,.031);
    band(trim,.557,.117*w,.099,.007);
    const cy=deity?.297:.402;
    oval(brass,0,cy,depth*1.12,.058*w,.058*w,.014);
    oval(trim,0,cy,depth*1.12+.01,.045*w,.045*w,.014);
    oval(deity?coat:leather,0,cy,depth*1.12+.023,.021*w,.021*w,.01);
    if(officer){
      // Stagger the bottom rows over the broad leather girdle. The belly
      // remains substantial in profile, even when the chest twists away.
      loft(0x392b29,[[.001,.231,.191],[.093,.264,.22],[.157,.26,.213],[.205,.236,.183]],24,.012);
      band(0x672f24,.017,.248,.204,.039,-.005);
      band(0x52392c,.029,.258,.211,.038,.005);
      oval(0xa77c47,0,.047,.218,.062,.032,.011,16);
      oval(0x56372a,0,.047,.229,.042,.023,.007,14);
      for(const s of sides)oval(brass,s*.108,.045,.197,.013,.017,.008);
      for(let i=0;i<2;i++) {
        const y=.077+i*.04;
        band(i===0?0x675044:0x24232a,y,.265,.219,.011);
        for(let j=0;j<18;j++) {
          const a=j*TAU/18;
          stroke(0x746754,[[.267*sin(a),y,.223*cos(a)],[.265*sin(a),y+.032,.221*cos(a)]],.0035,4);
        }
      }
      // The flower boss and the cords sit proud of the dark iron lamellae.
      oval(0x593b2a,0,cy,depth*1.12+.018,.053,.053,.007,18);
      for(let j=0;j<8;j++){
        const a=TAU*j/8;
        oval(wash(brass,.89+.19*sin(a)),.032*cos(a),cy+.032*sin(a),depth*1.12+.023,.013,.013,.006,8,4);
      }
      oval(0xe1b772,0,cy,depth*1.12+.031,.021,.021,.008);
      stroke(belt,[[-.207,.484,.171],[-.127,.477,.203],[0,.471,.219],[.127,.477,.203],[.207,.484,.171]],
        [.016,.011,.011,.011,.016],8);
      for(const s of sides){
        stroke(wash(belt,1.44),[[s*.199,.49,.177],[s*.178,.452,.202],[s*.19,.401,.185],
          [s*.167,.341,.18]],[.018,.017,.017,.007],7);
        stroke(belt,[[s*.195,.49,.18],[s*.228,.491,.173],[s*.239,.465,.163],[s*.201,.457,.184],
          [s*.195,.49,.18]],.01,7);
      }
    }
    for(const s of sides){
      const cloth=deity?(red?0xc49058:0xa25239):belt;
      stroke(cloth,[[s*.159*w,.489,-.118*w],[s*.153*w,.556,-.03],[s*.143*w,.536,.099*w],
        [s*.146*w,.465,.135*w],[s*.164*w,.352,.121*w]],[.019,.031,.028,.026,.013]);
      oval(cloth,s*.143*w,.471,.133*w,.039,.032,.028);
      if(deity){
        stroke(trim,[[s*.024,.415,.158*w],[s*.085,.445,.158*w],[s*.16,.41,.14*w],[s*.134,.362,.144*w],[s*.101,.381,.157*w]],.009);
        g.templeSilk(s,red,cloth);
      }
    }
  }else{
    if(butcher)oval(flesh,0,.274,.114,.172,.273,.13,16,10);
    if(!butcher)clothFront(g,p);
    else for(const s of sides){
      const cross=s*.066;
      const flap=[[s*.089,.556,.041],[s*.096,.507,.103*w],[s*.054,.424,.155*w],
        [s*.012,.349,.16*w],[cross,.188,.126*w]];
      if(butcher) { flap[2][0]*=1.97; flap[3][0]=s*.09; flap[3][2]=.2; }
      stroke(trim,flap,[.024,.026,.025,.021,.018]);
      stroke(wash(coat,.78),flap.map(([x,y,z])=>[x+.017*s,y-.012,z+.013]),.023,7);
    }
    if(elder&&!p.attendant){
      loft(0x9e5138,[[.062,.188,.149],[.213,.196,.166,0,0,.071],[.336,.208,.163,0,0,.129],
        [.386,.185,.169,0,0,.16]],28,.03);
      band(0xd79764,.365,.19,.172,.01,.163);
      oval(0xb47d44,.119,.473,.141,.028,.024,.013,14);
      oval(0xf4d59b,.119,.473,.154,.016,.015,.007,12);
    }
    if(wood)firewood(g,p)
  }
  on('robe');
  const hem=elder?-.761:armed?-.305:butcher?-.202:p.monk?[-.278,-.235,-.252][p.cut]:-.236;
  const skirt=elder&&!p.attendant?0x9e5138:armed?iron:coat;
  const sw=.266*w, sd=.208*w;
  if(p.monk||wood){g.monkWrap(p,hem);return}
  if(!armed&&!deity)loft(skirt,[[hem,.234*w,.164*w],[hem+.009,sw,sd,0,0,.024],[hem+.096,.25*w,sd-.009],
    [hem*.45,.236*w,.185*w],[.014,.194*w,.15*w],[.14,.151*w,.122*w]],26,.049);
  if(!armed&&!deity&&!elder&&!butcher) {
    stroke(wash(coat,.63),[[.156,.064,.091],[.099,-.052,.156],[.011,-.169,.208],[-.094,hem,.197]],
      [.004,.011,.012,.002]);
    stroke(wash(coat,1.27),[[.148,.064,.093],[.093,-.052,.157],[.005,-.169,.21],[-.102,hem,.193]],
      [.001,.004,.005,.001]);
  }
  if(deity){
    // Continuously weighted brocade beneath the hard plates. The bottom
    // turns under the skirt. The top lip tucks under the last lamella.
    on('underSash');
    const lining=red?0x602e26:0x283d42;
    loft(lining,[[-.016,.17*w,.127*w],[.021,.193*w,.156*w],
      [.042,.19*w,.152*w],[.064,.185*w,.146*w],[.086,.181*w,.142*w],
      [.098,.186*w,.145*w],[.108,.182*w,.145*w],[.124,.18*w,.14*w],
      [.138,.182*w,.138*w],[.166,.18*w,.134*w],[.186,.169*w,.124*w]],48,.009,
      null,null,(c,a,j,i)=>wash(c,(j===5?1.38:j===6?.62:1)*(i%3===1?.84:1)));
    // A narrow gilt seam bends with the brocade, keeping the transition
    // readable when the back lengthens during a two-handed downswing.
    band(0x9f7243,.115,.181*w,.143*w,.006);
    on('robe');
  }
  if(deity||armed){
    // Braid on the pleats shares their exact topology and all four weights.
    const rows=[];
    for(let j=0;j<=4;j++){
      const f=j/4;
      const height=mix(hem,deity?.025:.077,f),width=mix(sw+.016,(deity?.194:.174)*w,f),depth=mix(sd+.016,(deity?.154:.139)*w,f);
      for(const t of [0,.011,.042])rows.push([height+t,width-.17*t,depth-.136*t,0,0,(1-f)*.024]);
    }
    loft(skirt,rows,96,.012,null,null,(c,a,k,j)=>{
      if(k===0||k===1)return k===0?trim:wash(trim,.64);
      if(j%8===0||k%3===0)return wash(c,.35);
      if(j%8===4&&k%3===1)return wash(trim,.45);
      return wash(c,(j%8<4?.9:1.12)*(k%3===1?.8:1.06));
    })
  }
  if(armed) {
    if(officer)loft(0x722f24,[[hem-.063,.244*w,.188*w,0,0,.027],[hem-.058,.248*w,.19*w,0,0,.027],
      [hem+.112,.226*w,.17*w]],28,.065);
  }
  if(elder){
    // The kasaya's panel stitch is part of the robe. It cannot separate
    // as the knees open or float in the air beside the hem.
    const rows=[];
    for(let i=0;i<=6;i++){
      const k=i/6,y=mix(hem-.008,.19,k);
      for(const dy of [-.013,0,.013])rows.push([y+dy,(.293-.087*k)*w,(.234-.044*k)*w,0,0,.017]);
    }
    const tones=[.89,1.06,1,.95,1.09,.93];
    loft(skirt,rows,48,.033,[-1.54,1.54],null,(c,a,r,j)=>{
      if(!p.attendant&&(r%3===1||j%8===0))return new T.Color(0xd39a68);
      return wash(c,tones[Math.min(5,Math.floor(j/8))]);
    });
  }else if(butcher){
    loft(0xceb38b,[[hem-.109,.256*w,.22*w,0,0,.021],[hem-.082,.253*w,.23*w],
      [hem+.035,.256*w,.236*w],[.022,.218*w,.206*w],[.128,.187*w,.192*w]],30,.044,[-1.22,1.24]);
    band(0xdec39d,.105,.257,.249,.063,.014);
    band(0xa48260,.119,.263,.25,.012,.014);
  }
  on('hip');
  if(!elder) {
    const dz=butcher?.269:(p.monk||wood)?.168*w:deity?.149*w:.142*w;
    const girth=butcher?.224:(p.monk||wood)?.216:deity?.19:.184;
    if(deity)on('underSash');
    band(belt,.054,girth*w,dz,deity?.052:.067,-.009);
    band(wash(belt,1.42),.068,(girth+.007)*w,dz+.006,.015,.011);
    if(deity)on('hip');
    if(armed) {
      oval(brass,0,.09,dz+.01,.061,.043,.012);
      oval(leather,0,.09,dz+.022,.041,.029,.008);
      for(const s of sides)oval(trim,s*.115,.091,dz-.011,.018,.021,.009);
    }else{
      oval(belt,-.062,.091,dz+.006,.051,.041,.026);
      for(const s of sides)stroke(belt,[[-.063,.085,dz],[-.071+s*.032,.01,sd+.015],[-.082+s*.061,hem+.043*s,sd+.023]],
        [.016,.026,.013]);
    }
  }
}

// Roll the lining back over the outside of the sleeve, in one surface
// from the elbow to the shoulder. All the trim belongs to this fold.
// The moving forearm can then turn freely under the raised sleeve.
function rolledSleeve(g,p,s){
  const {w,flesh,coat,trim,cut}=p
  const y=[-.248,-.221,-.238][cut]+s*.005,tilt=s*[.012,-.013,.009][cut]
  const skin=new T.Color(flesh),linen=new T.Color(trim),ink=wash(coat,.34)
  const rows=[
    [-.379,.002,.002],[-.374,.025,.024],[-.362,.044,.045],
    [-.345,.057,.055],[-.323,.061,.06],[-.294,.06,.061],
    [y-.018,.065,.067,tilt],[y+.006,.071,.069,tilt],
    [y+.011,.074,.073,tilt],[y+.002,.084,.083,tilt],
    [y,.091,.093,tilt],[y+.005,.096,.097,tilt],
    [y+.018,.098,.1,tilt],[y+.022,.096,.098,tilt],
    [y+.024,.092,.095,tilt],[y+.026,.095,.098,tilt],
    [y+.035,.106,.106,tilt*.68],[y+.05,.109,.111,tilt*.43],
    [y+.066,.095,.102,tilt*.12],[y+.072,.094,.096,-tilt*.16],
    [y+.087,.102,.105,-tilt*.75],[y+.104,.093,.097,-tilt*.88],
    [-.094,.091,.1,-tilt],[-.064,.094,.102,-tilt*.36],
    [-.031,.101,.107],[.004,.099,.105],[.03,.091,.094],
    [.052,.076,.081],[.069,.055,.063],[.08,.031,.034],[.084,.001,.001]
  ]
  const shade=[.79,.83,.85,.93,.99,.96,.88,.59,.52,.58,.7,.88,.94,.86,.65,.51,
    1.02,1.21,.92,.64,1.17,.93,1,1.01,1.04,1.05,1.04,1,.94,.89,.78]
  g.loft(coat,rows.map(([h,x,z,slope=0])=>[h,x*w,z*w,0,0,slope]),24,.022,null,null,(c,a,k)=>{
    if(k<8)return wash(skin,shade[k])
    if(k<10||k===14)return ink
    // A narrow wash inside the turned edge, then a broader diagonal
    // crease fading into the shoulder, different on each coat.
    const h=rows[k][0]-y
    const pull=sin(a*3+s*cut+h*33)*.69+sin(a*5-s*h*21)*.31
    const fall=1-smooth(h,.088,.225)
    const light=1+.057*sin(a*4+cut+k*.27)+.08*cos(3*a-.21*k)
    const dye=k<14?wash(linen,[.87,.78,.92][cut]):c
    return wash(dye,shade[k]*light*(k>=15?1+fall*pull*.225:1))
  },'both')
}

// The abbot gathers the sleeves at the threshold. The cloth hangs below
// the elbow as the wrist turns upright. Each sleeve is one continuous skin
// from the round shoulder, over the bound edge, into the shadowed lining.
function abbotSleeve(g,p,s){
  g.on('body')
  const dye=s>0?0x9e5138:p.coat,inside=wash(dye,.41)
  // Centre XYZ, width, depth, turn of the cross-section, rise at the stop.
  const rows=[
    [.16,.559,.001,.005,.007,0,0],
    [.169,.548,.006,.059,.064,0,0],
    [.188,.522,.013,.095,.094,0,0],
    [.21,.48,.02,.102,.115,0,0],
    [.229,.417,.029,.108,.119,.018,0],
    [.248,.343,.041,.105,.123,.06,.004],
    [.252,.296,.056,.111,.129,.14,.01],
    [.271,.249,.078,.109,.135,.23,.019],
    [.275,.208,.096,.118,.135,.39,.027],
    [.26,.172,.125,.117,.138,.63,.035],
    [.235,.139,.154,.122,.14,.84,.048],
    [.205,.119,.193,.121,.15,.97,.06],
    [.17,.102,.238,.12,.151,1.04,.075],
    [.139,.099,.278,.114,.151,1.10,.085],
    [.122,.099,.309,.108,.155,1.12,.092],
    [.119,.102,.321,.111,.156,1.14,.094],
    [.117,.103,.329,.111,.155,1.14,.096],
    [.115,.103,.335,.111,.155,1.14,.096],
    [.112,.104,.339,.109,.153,1.14,.096],
    [.109,.105,.338,.103,.145,1.14,.096],
    [.105,.106,.33,.099,.14,1.14,.096],
    [.097,.117,.308,.094,.123,1.13,.099],
    [.083,.14,.285,.078,.097,1.12,.107],
    [.068,.175,.268,.049,.058,1.11,.117],
    [.062,.184,.273,.025,.032,1.10,.122],
    [.059,.184,.275,.003,.003,1.10,.122]
  ]
  g.foldedSleeve(rows.length,(angle,j,k)=>{
    const [x,y,z,w,h,turn,rise]=rows[j]
    const a=-s*angle,lateral=sin(a),top=cos(a)
    const open=smooth(j,7,15),cuff=smooth(j,12,16),insideFold=smooth(j,19,24)
    const bend=turn+(.29+.12*k)*open
    const pleat=.52*cos(5*a+j*.43+s)+.34*sin(8*a-j*.18)+.14*cos(12*a+.15*j)
    const ripple=(1+.063*pleat)*(1-.055*open*k)
    const hang=top*h*ripple*(1+.13*k*open-.08*cuff)*(1-.17*insideFold)
    const across=lateral*w*ripple*(1-.15*smooth(j,9,16))
    const line=j===15||j===16
    const color=j>=20?inside:line?0xc79b63:j===18?0xe9c794:j===14||j===17?wash(dye,.54):dye
    const shade=(.87+.14*top*open+.13*pleat-.15*insideFold)*(1-.16*open*(1-top)*.5)
    const px=x+across-.018*k*open-.011*open*top+.011*insideFold
    // Turn back the upper welt above the inner sleeve and give the
    // weighted lower edge a shallower profile than the wrist opening.
    const crest=smooth(j,8,13)*Math.max(top,0)**2
    const pull=crest*(.034-.012*k)*(1-.58*insideFold)
    return [s*Math.max(.003,px),y+rise*k+hang*sin(bend)+.005*pleat*open+pull,
      z+hang*cos(bend)+.33*across*open+.024*k*open-.046*top*smooth(j,9,14)-.026*crest+.008*pleat*open,
      new T.Color(color),shade]
  })
}

function joinedHand(g,p,s){
  const {on,loft,stroke,oval,band}=g
  const skin=p.flesh,nail=wash(skin,1.18),shade=wash(skin,.65)
  // Bind the underrobe and the heel of the wrist to the forearm.
  // The outer sleeve moves more slowly, carrying its own weight.
  on('wrist'+s)
  loft(0x806347,[[-.287,.026,.028],[-.281,.04,.042],[-.273,.042,.044],
    [-.267,.044,.045],[-.254,.042,.044],[-.231,.043,.044],[-.217,.045,.046],
    [-.194,.047,.05],[-.157,.049,.05],[-.11,.046,.047],[-.04,.037,.037],[0,.032,.033]],20,.036)
  band(0xb9a079,-.281,.039,.042,.009)
  loft(skin,[[-.326,.004,.004],[-.32,.018,.019],[-.309,.026,.026],
    [-.298,.029,.03],[-.28,.031,.032],[-.255,.032,.033]],18,.006)
  on('palm'+s)
  // The fingers face up, with the thumbs nearest the heart. Keep a
  // little hollow between the palms and bring the fingertips together.
  loft(skin,[[-.029,.005,.007,-.003,s*.011],[-.023,.018,.021,-.002,s*.009],
    [-.012,.022,.03,-.002,s*.005],[-.003,.023,.035,0,s*.003],[.021,.021,.04,0,s*.001],
    [.054,.0185,.043,0,-s*.003],[.078,.0164,.043,.001,-s*.0046],
    [.086,.013,.04,.001,-s*.005],[.093,.005,.029,0,-s*.006]],18,.009)
  for(let i=0;i<4;i++){
    const z=(i-1.5)*.0215,end=[.167,.178,.169,.149][i],w=[.0101,.0103,.0098,.0084][i]
    const off=[-.00066,-.00025,-.0008,-.00235][i],q=(end-.084)
    const x=-s*(.0111-off),lean=(i-1.5)*.001
    loft(skin,[[.072,w*1.19,w*1.11,z,-s*.005],[.089,w*1.13,w*1.04,z,-s*.0065],
      [.084+.37*q,w,w*.94,z-lean*.25,-s*.0084],
      [.084+.48*q,w*1.04,w*.99,z-lean*.36,x+s*.001],
      [end-.024,w*.88,w*.93,z-lean*.52,x+s*.0002],
      [end-.013,w*.95,w*.92,z-lean*.66,x],[end-.006,w*.86,w*.84,z-lean*.76,x],
      [end-.002,w*.64,w*.6,z-lean*.82,x],[end,.0008,.001,z-lean*.9,x]],10)
    oval(nail,x+s*w*.93,end-.012,z-lean*.74,.0008,.0063,w*.57,8,5)
    for(const y of [end-.023,.084+.48*q])stroke(shade,[[x+s*w*.82,y,z-.005],[x+s*w*1.04,y-.0008,z],[x+s*w*.82,y,z+.004]],[.00013,.00046,.00012],4)
    stroke(wash(skin,1.04),[[s*.022,.002,z*.29],[s*.018,.039,z*.69],[s*.012,.072,z]],[.0003,.0019,.00032],5)
  }
  stroke(skin,[[s*.004,.017,-.021],[s*.006,.037,-.038],[s*.006,.061,-.05],
    [s*.004,.076,-.053],[-s*.002,.098,-.052],[-s*.004,.107,-.05],[-s*.005,.11,-.049]],
    [.012,.018,.014,.014,.011,.008,.001],10)
  oval(nail,s*.009,.098,-.054,.0011,.0073,.0056,8,5)
}

function carveLimbs(g,p){
  const {on,loft,oval,stroke,band}=g;
  const {armed,officer,elder,deity,butcher,flesh,coat,pants,trim,iron,w}=p;
  const wrap=armed?0x453b36:0xbbaa91;
  for(const s of sides) {
    on('thigh'+s);
    if(deity){
      // Beneath the cuirass the trouser leg must taper into the hip joint.
      // A full cylinder here pierced the short skirt at deep knee flexion.
      loft(pants,[[-.468,.036*w,.04*w],[-.421,.097*w,.097*w],[-.363,.113*w,.114*w],
        [-.319,.099*w,.104*w],[-.25,.117*w,.12*w],[-.205,.109*w,.114*w],
        [-.146,.083*w,.087*w],[-.064,.056*w,.061*w],[.01,.044*w,.05*w]],14,.05);
    }else if(p.wood){
      // Taper where the knee draws the hem taut on the downhill stride.
      loft(pants,[[-.468,.036*w,.04*w],[-.421,.097*w,.097*w],[-.363,.113*w,.114*w],
        [-.319,.099*w,.104*w],[-.269,.108*w,.106*w],[-.229,.093*w,.091*w],
        [-.19,.081*w,.081*w],[-.15,.07*w,.066*w],[-.118,.057*w,.05*w],
        [-.084,.044*w,.042*w],[-.045,.032*w,.03*w],[.01,.027*w,.025*w]],16,.04)
    }else if(p.monk){
      // The gathered trousers widen below the wrapped cloth.
      loft(pants,[[-.468,.036*w,.04*w],[-.421,.097*w,.097*w],[-.363,.113*w,.114*w],
        [-.319,.099*w,.104*w],[-.25,.111*w,.11*w],[-.194,.095*w,.099*w],
        [-.13,.074*w,.078*w],[-.062,.058*w,.059*w],[.01,.047*w,.046*w]],14,.053);
    }else if(!elder)loft(pants,[[-.468,.036*w,.04*w],[-.421,.097*w,.097*w],[-.363,.113*w,.114*w],
      [-.319,.099*w,.104*w],[-.25,.117*w,.12*w],[-.096,.109*w,.112*w],[.01,.098*w,.101*w]],14,.065);
    on('shin'+s);
    if(deity)guardianLeg(g,p);
    if(!elder&&!deity)loft(wrap,[[-.427,.051*w,.056*w],[-.358,.049*w,.05*w],[-.204,.065*w,.07*w],
      [-.104,.068*w,.074*w],[-.037,.07*w,.074*w],[.031,.063*w,.063*w]],10,.035);
    else if(deity)loft(coat,[[-.441,.071,.081],[-.316,.082,.084],[-.063,.09,.095],[.022,.093,.097]],12);
    else loft(wrap,[[-.441,.051,.058],[-.311,.057,.061]],10);
    for(let j=0;j<6&&!elder&&!deity;j++){
      const r=(.05+.0038*j)*w;
      band(wash(wrap,j%2===0?.72:1.13),-.37+j*.052,r,r+.002,.019,j%2===0?-.03:.03);
    }
    on('foot'+s);
    const width=.07*Math.sqrt(w);
    if(!deity){
      // Closed soles for kicks, throws and the low-angle recovery shot.

      for(let i=0;i<6;i++){
        const z=-.034+i*.038,dx=width*.81*Math.sqrt(1-((z-.06)/.134)**2);
        stroke(0x93795e,[[-dx,-.081,z],[0,-.081,z+.004],[dx,-.081,z]],[.001,.0035,.001],4);
      }
    }
    loft(0xd8c09b,[[-.081,.001,.001,.06],[-.081,width,.137,.06],[-.066,width+.004,.142,.06]],12);
    loft(0x382e29,[[-.067,width,.139,.06],[-.035,width,.14,.062],[-.002,width-.005,.115,.032],
      [.018,width-.005,.077],[.029,width-.012,.059]],12);
    if(elder&&!p.attendant){abbotSleeve(g,p,s);joinedHand(g,p,s);continue}
    on('arm'+s);
    const c=deity?flesh:elder&&!p.attendant&&s>0?0x9e5138:coat, r=(elder?.111:.084)*w;
    if(p.monk||p.wood)rolledSleeve(g,p,s);
    else if(armed||deity)loft(c,[[-.363,.048*w,.049*w],[-.317,r*.97,r],[-.262,r*1.12,r*1.1],[-.222,r*.97,r*.98],
      [-.14,r*1.08,r*1.08],[-.032,r*1.05,r*1.17],[.022,r,r*1.03],[.067,r*.67,r*.67],[.081,.014,.012]],16,.044);
    else{
      loft(c,[[-.346,r*.72,r*.72],[-.312,r,r],[-.285,r*1.21,r*1.2,0,0,.024*s],[-.255,r*1.08,r*1.1],
        [-.223,r*1.23,r*1.17,0,0,-.021*s],[-.183,r,r],[-.16,r*1.09,r*1.09,0,0,.019*s],
        [-.14,r,r],[-.038,r*1.1,r*1.15],[.012,r,r*1.05],[.047,r*.72,r*.86],[.063,.015,.013]],20,.057);
      band(wash(c,.53),-.316,r*1.03,r*1.04,.014,.01*s);
    }
    if(!deity&&!p.monk&&!p.wood) band(elder?c:trim,-.31,r*1.07,r*1.06,.033,.009*s);
    if(officer){
      oval(iron,0,-.003,0,.139,.123,.145,16,9);
      for(const y of [-.243,-.194])band(0x1d2530,y,.117,.116,.021,.018*s);
    }
    if(armed||deity)for(let j=0;j<3;j++){
      const y=-.142+j*.065, b=(.102-.005*j)*w+(officer?.015:0);
      loft(deity?coat:iron,[[y,b,b+.004],[y+.044,b-.005,b],[y+.09,b*.78,b*.8]],16);
      band(armed?0x97754c:brass,y,b,b+.005,.009);
      if(officer||deity)for(let k=0;k<13;k++){
        const angle=k*TAU/13;
        oval(0xb48d5a,(b+.002)*sin(angle),y+.024,(b+.002)*cos(angle),.0045,.0045,.0045,5,3);
        stroke(0x201d20,[[b*sin(angle),y+.015,b*cos(angle)],[(b-.004)*sin(angle),y+.065,(b-.004)*cos(angle)]],.0024,4);
      }
    }
    if(deity){
      // Close the last open ring of the shoulder plates, including
      // the top that becomes visible as the rear elbow rises.
      loft(coat,[[.063,.118,.121],[.081,.109,.112],[.102,.089,.092],
        [.118,.061,.064],[.124,.024,.024],[.125,.001,.001]],20,.01)
      band(0xb2854c,.082,.107,.11,.007)
      for(let j=0;j<8;j++){
        const a=j*PI/4
        stroke(trim,[[.018*sin(a),.124,.018*cos(a)],[.056*sin(a-.17),.118,.056*cos(a-.17)],
          [.097*sin(a),.094,.097*cos(a)]],[.003,.008,.001],5)
      }
      oval(trim,0,.125,0,.027,.011,.027,10,5)
    }
    on('wrist'+s);
    if(p.wood){
      // The loaded hand closes around the rope ahead of the wrist.
      // Terminate the forearm inside its heel, clear of the fingertips.
      const end=s>0?[[-.268,.003,.003],[-.264,.013,.014],[-.251,.027,.027],
        [-.237,.034,.034],[-.224,.036,.036]]:[
        [-.32,.005,.005],[-.313,.018,.02],[-.303,.026,.027],
        [-.29,.032,.032],[-.268,.034,.034],[-.234,.036,.036]]
      loft(flesh,[...end,[-.187,.041,.042],[-.125,.053,.054],[-.092,.058,.057],
        [-.051,.059,.056],[-.017,.054,.054],[.021,.053,.051],[.043,.036,.034],
        [.052,.018,.018],[.054,.001,.001]],18,.004,null,null,
        (c,a,k)=>wash(c,.99+.073*cos(3*a+k*.23)+.044*sin(5*a-.41*k)),'both')
    }else if(p.monk){
      // A closed elbow and a soft ridge along the ulna read as a continuous
      // arm even at the tightest part of the two-handed guard.
      loft(flesh,[[-.31,.043*w,.04*w],[-.274,.04*w,.039*w],
        [-.237,.042*w,.043*w],[-.162,.054*w,.054*w],[-.113,.061*w,.061*w],
        [-.081,.064*w,.063*w],[-.049,.062*w,.06*w],[-.014,.058*w,.057*w],
        [.012,.056*w,.055*w],[.031,.048*w,.047*w],[.046,.035*w,.034*w],
        [.055,.02*w,.019*w],[.058,.001,.001]],20,0,null,null,
        (c,a,k)=>wash(c,(k<9?1:.91)+.065*sin(3*a+s*k*.084)+.03*cos(4*a-.49*k)),'top')
    }else loft(elder||officer?c:flesh,[[-.31,.044*w,.04*w],[-.264,.039*w,.042*w],[-.151,.053*w,.053*w],
      [-.071,.063*w,.061*w],[0,.056*w,.057*w],[.039,.03*w,.03*w]],12);
    if(deity)oval(flesh,0,0,0,.092,.096,.094,12,7);
    if(officer)oval(coat,0,0,0,.105,.09,.105,12);
    if(armed||deity){
      loft(deity?coat:leather,[[-.274,.051*w,.053*w],[-.099,.067*w,.066*w]],12);
      for(let i=0;i<3;i++) band(i===1?0x886036:trim,-.276+i*.085,(.051+.008*i)*w,(.053+.007*i)*w,.014);
    }else if(elder){
      loft(c,[[-.25,.112,.151,-.048],[-.187,.125,.177,-.068],[-.056,.105,.126,-.043],[.024,.09,.104]],16,.06);
      loft(wash(c,.66),[[-.255,.11,.153,-.048],[-.229,.119,.17,-.058]],20,.03);
      loft(trim,[[-.251,.112,.155,-.048],[-.244,.117,.161,-.053]],20,.03);
    }else if(!butcher&&!p.monk&&!p.wood)band(trim,-.046,.08,.076,.03);
    if(p.wood){packHand(g,p,s);continue}
    on('palm'+s);
    const h=w*.054;
    oval(flesh,0,0,-.009,h*.94,h*1.1,h*.93);
    for(let i=0;i<4;i++) {
      const y=h*(i-1.5)*.4;
      stroke(wash(flesh,.93+.04*(i%2)),[[-s*.032*w,y,-h*.48],[-s*.043*w,y,.014*w],
        [-s*.029*w,y,.036*w],[s*.003*w,y,.039*w]],[.013*w,.013*w,.012*w,.01*w]);
    }
    stroke(flesh,[[s*.03*w,h*.5,-.015],[s*.042*w,h*.54,.021],[s*.014*w,.012,.039]],
      [.019*w,.019*w,.014*w],7);
  }
}

function carveWeapon(g,p) {
  const {on,loft,oval,band,stroke}=g;
  const {deity,blue,red,officer,soldier,monk}=p;
  if(!deity&&!monk&&!officer&&!soldier)return;
  on('weapon');
  if(deity)return guardianWeapon(g,p);
  const base=officer?-1.04:monk?-.86:-.65;
  const end=officer?1.122:monk?.95:1.39;
  const w=officer?.026:.021;
  loft(monk?0x986c43:0x573622,[[base-.01,.001],[base,w],[end,w],[end+.008,.001]],10);
  for(const y of [base,base+.05,end-.076,end-.028])band(monk?0x745234:brass,y,w,w,.021);
  if(soldier){
    g.tassel()
    loft(0xc6c8c8,[[end,.019,.015],[end+.053,.052,.022],[end+.108,.04,.017],[end+.282,.001,.001]],4);
  }
}

// Only the two actors lifted by the collar have a moving lapel. The outer
// rings sit inside the existing coat. The inner rings converge on the left
// fingers while the edge of the lining rolls over the thumb.
function makeLapel(p,body,mesh,collar) {
  const cloth=new T.BufferGeometry(), count=56;
  const points=[], gathered=[], colors=[], indices=[], uv=[];
  const {butcher}=p;
  const baseColor=butcher?0x9f4d37:0x79392e, piping=butcher?0xc8996d:0xb8874a;
  const socket=new V(),pinch=new V(),lastPinch=new V();
  const restGrip=new V(.169,.52,.796-1.22);
  const local=new T.Matrix4(),fromRoot=new T.Matrix4();
  const cx=butcher?.143:.153, cy=butcher?.424:.439;
  const baseDepth=(x,y)=>{
    const r=Math.sqrt(Math.max(.08,1-(x/.28)**2));
    const shoulder=.202*r-.45*Math.max(0,y-.427);
    if(!butcher)return shoulder;
    const chest=.114+.13*Math.sqrt(Math.max(0,1-(x/.172)**2-((y-.274)/.273)**2));
    return Math.max(shoulder,chest);
  };
  // Stitches are much tighter on the turned edge than at the shoulder.
  const profile=[
    // gathered radius, pull, height, wrinkle amplitude, shade
    [1,0,-.026,.001,.62],[.93,.04,-.009,.006,.77],
    [.77,.18,.011,.017,.94],[.60,.38,.018,.023,1.03],
    [.45,.57,.013,.022,.95],[.32,.77,.005,.016,.74],
    [.22,.91,.001,.008,.64],[.18,1,.003,.005,.88],
    [.23,1.18,.012,.008,1.04],[.255,1.30,.018,.008,1.11],
    [.22,1.33,.021,.006,.98],[.14,1.31,.017,.007,.66],
    [.07,1.28,.011,.003,.55],[.001,1.26,.005,.001,.39]
  ];
  for(let k=0;k<profile.length;k++) {
    const [radius,amount,lift,ripple,shade]=profile[k];
    for(let i=0;i<count;i++) {
      const a=i*TAU/count;
      const fold=Math.sin(7*a+.22*k)+.35*Math.cos(11*a-.19*k);
      const r=radius*(1+.053*fold);
      const across=cos(a)*r, along=sin(a)*r;
      const edge=cos(a)<-.61||k>=9&&k<=10;
      const seam=cos(a)<-.71&&cos(a)>-.88||k===10||i===48||i===52;
      const c=new T.Color(seam?piping:edge?wash(baseColor,.59):baseColor)
        .multiplyScalar(shade*(.95+(seam?.09:.31)*fold));
      const rx=cx+.104*across,ry=cy+along*(along>0?.135:.218);
      // Leave the grip term out of the rest mesh. Its value depends on the
      // current palm and on the way the chest twists under the blow.
      const x=rx-cx*amount+.013*along;
      const y=ry-cy*amount-.021*along+.027*across;
      const d=(1-amount)*baseDepth(rx,ry)+lift+ripple*fold;
      points.push(rx,ry,baseDepth(rx,ry)-.016+.07*lift+.22*ripple*fold);
      gathered.push(x,y,d);
      colors.push(c.r,c.g,c.b);
      uv.push(rx*4.6,ry*4.6);
      if(k) {
        const row=(k-1)*count, f=row+i, n=row+(i+1)%count;
        indices.push(f,n,f+count,n,n+count,f+count);
      }
    }
  }
  const pos=new T.Float32BufferAttribute(points,3);
  cloth.setAttribute('position',pos);
  cloth.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  cloth.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  cloth.setIndex(indices);
  const bunch=new T.Mesh(cloth,paint);
  bunch.name='lapel';
  bunch.frustumCulled=false;
  bunch.receiveShadow=bunch.castShadow=true;
  body.add(bunch);
  let previous=-1;
  const flat=collar.position.clone();
  return (strength,palm)=>{
    bunch.visible=strength>0;
    if(!bunch.visible){
      previous=0;collar.position.copy(flat);return;
    }
    body.updateWorldMatrix(true,false);
    local.copy(body.matrixWorld).invert();
    fromRoot.multiplyMatrices(local,mesh.parent.matrixWorld);
    if(palm)socket.copy(palm).applyMatrix4(local);
    else socket.copy(restGrip).applyMatrix4(fromRoot);
    // The fist socket sits in the palm. Gather the fabric between the index
    // and thumb, nine centimetres inboard, away from the back of the hand.
    const m=fromRoot.elements;
    pinch.set(-.089*m[0]+.007*m[4]-.006*m[8],
      -.089*m[1]+.007*m[5]-.006*m[9],-.089*m[2]+.007*m[6]-.006*m[10]).add(socket);
    collar.position.lerpVectors(flat,socket,butcher?strength:smooth(strength,0,.19));
    if(previous===strength&&lastPinch.distanceToSquared(pinch)<1e-10)return;
    previous=strength;lastPinch.copy(pinch);
    // As the fingers open, one last wave runs out to the seam. Sampling the
    // release itself keeps the folds still during a pause or an impact hold.
    const slack=butcher?.022*sin(2.5*PI*(1-strength))*sin(PI*strength):0;
    for(let k=0;k<profile.length;k++){
      const weight=profile[k][1]*strength;
      const dx=weight*pinch.x,dy=weight*pinch.y,dz=weight*pinch.z+slack*(1-profile[k][0]);
      for(let i=k*count*3;i<(k+1)*count*3;i+=3){
        pos.array[i]=mix(points[i],gathered[i],strength)+dx;
        pos.array[i+1]=mix(points[i+1],gathered[i+1],strength)+dy;
        pos.array[i+2]=mix(points[i+2],gathered[i+2],strength)+dz;
      }
    }
    pos.needsUpdate=true;
    cloth.computeVertexNormals();
  };
}

const dir=new V(),bend=new V(),mid=new V(),delta=new V(),target=new V(),base=new V(),pole=new V(),axis=new V();
const inverse=new T.Quaternion();
const chestSpace=new T.Matrix4(),jointSpace=new T.Matrix4();
// Actor-local metres sampled from this project's Lu Zhishen rig. Carry the
// asymmetric Guard, the swept-back elbow and the Straight contact into armour.
// In order: shoulder, elbow, fist. First row = anatomical right.
const mirror=[
  [[-.36,1.492,-.156, -.564,1.248,-.207, -.564,.977,.121],
   [-.393,1.347,-.327, -.623,1.273,-.54, -.536,1.041,-.193],
   [-.049,1.455,.41, -.059,1.386,.724, .014,1.396,1.144]],
  [[.222,1.547,.105, .418,1.305,.185, .34,1.231,.598],
   [.076,1.47,.087, .222,1.24,.259, .082,1.231,.661],
   [.413,1.446,-.024, .645,1.301,-.194, .542,1.07,.149]]
];
// Sampled from the same Lu Zhishen rig as the straight. Two frames per move:
// loaded then contact. Each stores hips, chest angles, shoulder/elbow/fist for
// right and left, and both ankles. The finish of the stamp reaches farther
// across the gap between the actors' collision circles.
const combinations={
  punch:[
    [-.10,.71,-.12, 3,-44,11, ...mirror[0][1],...mirror[1][1], -.27,.11,-.18, .26,.11,.16],
    [.09,.79,.12, 14,37,-3, ...mirror[0][2],...mirror[1][2], -.27,.11,-.18, .26,.11,.16]
  ],
  hook:[
    [.074,.762,.053, 12,15,-10, -.137,1.488,.211, -.36,1.258,.243, -.17,1.369,.609,
      .45,1.34,.07, .74,1.25,-.04, .82,1.14,.37, -.26,.11,-.18, .26,.11,.18],
    [-.023,.793,.065, 12,-39,7, -.368,1.43,-.122, -.593,1.213,-.197, -.452,1.234,.204,
      .074,1.521,.325, .315,1.476,.534, .017,1.489,.838, -.26,.11,-.18, .26,.11,.18]
  ],
  stamp:[
    [-.186,.804,-.085, -4,-19,1, -.517,1.48,-.241, -.721,1.275,-.382, -.686,1.25,.042,
      .088,1.492,-.034, .387,1.376,0, .562,1.55,.347, -.26,.11,-.13, .125,.644,.321],
    [-.011,.696,.275, 17,-25,1, -.338,1.362,.251, -.547,1.338,.006, -.461,1.019,.275,
      .24,1.373,.524, .463,1.142,.501, .402,1.183,.921, -.265,.146,-.215, .215,.132,.887]
  ],
  drive:[
    [-.12,.673,-.098, 7,-44,11, -.4,1.302,-.348, -.628,1.226,-.562, -.532,1.035,-.194,
      .018,1.411,.122, .172,1.291,.378, .12,1.377,.792, -.265,.11,-.15, .23,.11,.235],
    [.103,.71,.181, 20,43,-6, .05,1.381,.517, -.018,1.281,.815, .006,1.299,1.24,
      .454,1.344,.029, .7,1.328,-.178, .523,.992,.016, -.236,.19,-.147, .24,.11,.28]
  ]
};
// A deep rear-leg load for the long approach. The terminal pose is still
// the same right drive that ends both fighters' four-stroke sequence.
const rushDrive=[
  [-.139,.553,-.165, 19,-49,13, -.428,1.174,-.427, -.646,1.088,-.642, -.552,.941,-.29,
    .023,1.272,.091, .173,1.201,.354, .087,1.326,.714, -.274,.11,-.241, .26,.11,.281],
  combinations.drive[1]
];
// The end of each J stroke is the next stroke's starting pose. These
// samples keep the right fist forward after the jab, cross the left on
// recovery and chamber the right at the ribs as the stamping heel plants.
const links={
  punch:[.035,.814,.058, 8,12,-4, -.23,1.52,.18, -.4,1.25,.24, -.236,1.258,.636,
    .39,1.47,.04, .53,1.42,-.25, .596,1.176,.094, -.26,.11,-.13, .26,.11,.16],
  hook:[-.061,.764,.061, 14,-39,8, -.41,1.39,-.1, -.63,1.23,-.28, -.453,1.021,.051,
    .06,1.48,.31, .11,1.22,.5, -.262,1.315,.68, -.26,.11,-.13, .26,.11,.16],
  stamp:[.012,.787,.046, 6,-25,5, -.33,1.44,-.07, -.53,1.27,-.25, -.46,1.095,.134,
    .25,1.5,.21, .45,1.25,.23, .355,1.28,.641, -.265,.11,-.15, .215,.11,.31]
};
const releaseAt={punch:.29,hook:.368,stamp:.31,drive:.197};
function paired(keys,i,rest,load,hit,link){
  if(link)rest=link[i];
  return rest+(keys[0][i]-rest)*load+(keys[1][i]-rest)*hit;
}
function mirrorArm(bones,s,wind,strike,impact,stride,keys,link,cover=0,block=0) {
  const [ready,draw,punch]=mirror[s<0?0:1];
  const n=i=>keys?paired(keys,i+(s<0?6:15),ready[i],wind,strike,link):
    ready[i]+(draw[i]-ready[i])*wind+(punch[i]-ready[i])*strike;
  const dy=-.04*Math.abs(stride)-.036*impact;
  base.set(n(0),n(1)+dy,n(2)-.13*impact);
  target.set(n(6)+s*.147*impact,n(7)+dy+.164*impact,n(8)-s*.083*stride-.1*impact);
  mid.set(n(3)+s*.096*impact,n(4)+dy+.108*impact,n(5)-.105*impact);
  if(cover){
    // Front forearm across the chest, rear fist at the cheek. The hands
    // yield towards the chin on contact without opening the guard.
    base.lerp(delta.set(s*.337,1.427+s*.018,s*.076-.026*block),cover);
    mid.lerp(delta.set(s*.315,1.158,.312+s*.055-.062*block),cover);
    target.lerp(delta.set(s<0?-.166:-.047,s<0?1.679:1.491,
      (s<0?.359:.531)-.085*block),cover);
  }
  if(keys===combinations.hook&&s>0){
    const arc=4*wind*strike;
    target.x+=.147*arc;target.z+=.117*arc;
    mid.x+=.158*arc;mid.y+=.144*arc;
  }
  // Solve in metres before applying the scales of the segmented armour.
  // This keeps the two bone lengths constant throughout the turn.
  const a=bones['arm'+s],b=bones['wrist'+s],palm=bones['palm'+s];
  const upper=.322, fore=.427;
  const reach=Math.min(upper+fore,Math.max(fore-upper,base.distanceTo(target)));
  const projection=(upper*upper-fore*fore+reach*reach)/(2*reach);
  dir.subVectors(target,base).normalize();
  target.copy(base).addScaledVector(dir,reach);
  pole.subVectors(mid,base);
  pole.addScaledVector(dir,-dir.dot(pole)).normalize();
  mid.copy(base).addScaledVector(dir,projection)
    .addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-projection*projection)));
  base.applyMatrix4(chestSpace);
  mid.applyMatrix4(chestSpace);
  target.applyMatrix4(chestSpace);
  placeSegments(a,b,palm,base,target,.318,.303);
  const striking=keys===combinations.hook?s>0:s<0&&keys!==combinations.stamp;
  palm.rotation.set(-.45-(striking?.82:.17)*strike,s*.72,-s*.32);
  if(cover)palm.rotation.x+=1.01*cover;
}
function placeSegments(a,b,end,k,goal,l1,l2) {
  a.position.copy(k); b.position.copy(mid); end.position.copy(goal);
  a.quaternion.setFromUnitVectors(down,delta.subVectors(mid,k).normalize());
  b.quaternion.setFromUnitVectors(down,delta.subVectors(goal,mid).normalize());
  a.scale.y=mid.distanceTo(k)/l1;
  b.scale.y=mid.distanceTo(goal)/l2;
}
// Both segments share their parent's space. The bend pole keeps elbows outside
// the torso and knees in front even as a foot switches from contact to swing.
function solve(a,b,end,k,goal,guide,l1,l2) {
  dir.subVectors(goal,k);
  const distance=Math.max(.001,dir.length());
  dir.multiplyScalar(1/distance);
  bend.copy(guide).addScaledVector(dir,-guide.dot(dir)).normalize();
  const travel=Math.min(distance,l1+l2);
  const along=(l1*l1-l2*l2+travel*travel)/(2*travel);
  const height=Math.sqrt(Math.max(0,l1*l1-along*along));
  mid.copy(k).addScaledVector(dir,along*distance/travel).addScaledVector(bend,height);
  placeSegments(a,b,end,k,goal,l1,l2);
}

// The monk is a two-point load. The left grip gathers his right lapel and
// the other takes his belt. Fit the *rigid* trunk in actor space, keeping the
// residual motion inside the loose folds rather than stretching the spine.
function carriedMonk(mesh,bones,collar,offset) {
  const {hip,body,head,weapon}=bones;
  const neck=new V(-.114,.506,.123),waist=new V(.117,.080,.125);
  const centre=new V().lerpVectors(neck,waist,.5);
  const line=new V().subVectors(neck,waist).normalize();
  const origin=new V(),left=new V(),right=new V(),grasp=new V(),off=new V(),gravity=new V();
  const launch=new T.Quaternion(),tilt=new T.Quaternion(),rest=new T.Quaternion();
  const released=new V(),feet=new V(),hand=new V(),axis=new V();
  const back=new V(0,0,1);
  let hasGrip=false,flight=null;
  function fit(a,flying,t) {
    const f=flying?a.flight:null;
    if(flying&&flight===f&&hasGrip&&a.t>0)return true;
    if(!a.grip?.left||!a.grip?.right)return hasGrip;
    const src=f?.start??a;
    origin.set(src.x,src.y,src.z);
    const turn=-(f?.yaw??a.yaw);
    left.copy(a.grip.left).sub(origin).applyAxisAngle(up,turn).divide(mesh.scale);
    right.copy(a.grip.right).sub(origin).applyAxisAngle(up,turn).divide(mesh.scale);
    axis.subVectors(left,right);
    if(axis.lengthSq()<.001)return false;
    axis.normalize();
    launch.setFromUnitVectors(line,axis);
    // Roll slightly onto the supporting forearm as the bearer changes hands'
    // relative height. Preserve a facing even when the two fists are level.
    const roll=.22*smooth(t,.19,.37)-.36*smooth(t,.39,.52);
    launch.premultiply(tilt.setFromAxisAngle(axis,roll));
    released.lerpVectors(left,right,.5).sub(off.copy(centre).applyQuaternion(launch));
    grasp.copy(left).sub(released).applyQuaternion(tilt.copy(launch).invert());
    hasGrip=true;
    flight=f;
    return true;
  }
  return (a,u)=>{
    const flying=a.action==='fly';
    if(!flying&&a.action!=='carry'){
      if(hasGrip)collar.position.set(.139,.505,.12);
      hasGrip=false;flight=null;
      return false;
    }
    const t=flying?.52:a.t;
    if(!fit(a,flying,t))return false;
    const v=flying?u:0;
    const lift=smooth(t,.165,.306),fling=smooth(t,.326,.52);
    const loose=smooth(v,.015,.417),land=smooth(v,.49,.98);
    const side=sin(offset);
    // The release is sampled once in the flight's original frame, so the
    // world-space arc can start on the very same pose with no root snap.
    weapon.scale.setScalar(.00001);
    collar.position.lerpVectors(grasp,neck,loose);
    hip.position.copy(released);
    hip.position.x*=1-v;hip.position.z*=1-v;
    hip.position.y=mix(released.y,.169+(side<0?.218:.167)*side*side,v);
    rest.setFromEuler(hip.rotation.set(-1.57,side*.98,0));
    hip.quaternion.copy(launch).slerp(rest,v*(1.12-.12*v));
    hip.quaternion.multiply(tilt.setFromAxisAngle(back,.69*sin(PI*v)));
    body.rotation.set(.123*sin(PI*v)+(.068+.194*side)*land,.16*side*land,-.07*sin(PI*v));
    head.position.set(0,.698,.023);
    head.rotation.set(mix(.13+lift*.155-.267*fling+.245*sin(PI*v),-.54*body.rotation.x+.271*side,land),
      mix(.24-.53*lift+.17*fling,-.68*body.rotation.y+.037*side,land),
      (.15*lift-.12*fling+.24*sin(PI*v))*(1-land));
    inverse.copy(hip.quaternion).invert();
    gravity.copy(down).applyQuaternion(inverse);
    for(const s of sides){
      base.set(s*.098,0,0);
      // The shoes initially stay against the flagstones. They trail behind
      // during the lift, then bend separately as the hips turn in the air.
      feet.set(s*.158,.081+(a.bearer?.y??a.y)-a.y,s*.062)
        .sub(hip.position).applyQuaternion(inverse);
      target.set(s*.178,-.544+.052*s,-.079+s*.114)
        .addScaledVector(gravity,.244-.106*fling)
        .lerp(feet,1-lift);
      target.z+=s*.107*sin(TAU*v);
      if(s>0){
        // Keep the left knee behind the throwing forearm during the heave.
        target.y-=.14*fling*(1-loose);
        target.z-=.19*fling*(1-loose);
      }
      target.lerp(off.set(s*.162,-.683+.045*s*side,.046+s*.047*side),land);
      delta.subVectors(target,base).clampLength(.34,.808);target.copy(base).add(delta);
      pole.set(s*mix(.35,.26,land),0,1);
      const foot=bones['foot'+s];
      solve(bones['thigh'+s],bones['shin'+s],foot,base,target,pole,.405,.405);
      bones['robe'+s].quaternion.identity().slerp(bones['thigh'+s].quaternion,.87);
      foot.rotation.set(mix(.39*lift+.25*fling*s,-.18,land),s*.18,.17*s*lift*(1-land));
      base.set(s*.207,.479,0);
      hand.set(s*.298,-.044,.12);
      if(s<0)target.set(-.183,.271+.14*fling,.23-.053*fling);
      else target.set(.394,.131,.13).addScaledVector(gravity,.174);
      target.lerp(hand,1-lift);
      target.lerp(off.set(s*.562,.38+s*.19,.14),loose)
        .lerp(off.set(s*.198,.256+.119*s,.205+.1*side*s),land);
      pole.set(s*.78,-.71,-.57);
      solve(bones['arm'+s],bones['wrist'+s],bones['palm'+s],base,target,pole,.318,.303);
      bones['palm'+s].rotation.set(-.14,s*.7,s*.21);
    }
    return true;
  };
}

// Actor-space keys keep the iron head on its own arc as the shoulders turn.
// Each row is time, pelvis XYZ, trunk pitch/yaw/bank, grip XYZ, shaft direction
// and half the distance between the palms. Distances precede the 1.97 scale.
const parasolSlam=[
  [0,     0,.824,    0,  .045,    0,    0,     0,1.200,.462, .574, .801, .170,.208],
  [.16, .05,.726,-.048,  .158,-.235, .048,  .117,1.037,.412, .712, .657, .241,.212],
  [.34, .04,.809,-.065, -.123,-.191, .047,  .133,1.497,.314, .438, .843,-.302,.209],
  [.45, .01,.865,-.079, -.159,-.096, .022,  .049,1.767,.037, .253, .186,-.950,.167],
  [.519,  0,.854,-.053, -.128,-.043,    0,  .025,1.758,.087, .212, .303,-.919,.156],
  [.572,-.02,.783,.003,  .049,-.048,-.022, -.027,1.615,.379, .203, .967,-.162,.157],
  [.609,-.04,.704,.056,  .332,-.044,-.035, -.126,1.219,.624, .306, .185, .945,.132],
  [.64,-.057,.622,.075,  .621, .107,-.055, -.258,1.063,.489, .207,-.852, .483,.175],
  [.675,-.06,.568,.079,  .689, .122,-.062, -.258,1.063,.489, .207,-.852, .483,.175],
  [.743,-.06,.615,.066,  .626, .113,-.053, -.211,1.082,.593, .202,-.848, .490,.176],
  [.84,-.031,.708,.015,  .305,-.064,-.081, -.095,1.125,.556, .461,-.571, .680,.195],
  [.94, .02,.804,-.018,  .055,-.133,-.043,  .045,1.177,.489, .867, .263, .424,.208]
];
const swordCut=[
  [0,     0,.824,    0,  .045,    0,    0,     0,1.062,.456, .876, .429, .241,.208],
  [.16, .05,.715,-.032,  .189, .353,-.035,  .093, .999,.441, .935, .344,-.078,.208],
  [.35, .06,.791,-.053, -.081, .937,-.139,  .354,1.459,.217, .668, .517,-.532,.208],
  [.435,.07,.785,-.066, -.092,1.023,-.181,  .369,1.468,.171, .565, .505,-.653,.202],
  [.494,.05,.743, .027,  .133, .729,-.096,  .525,1.323,.396, .937, .221, .269,.177],
  [.537,.02,.703, .078,  .338, .245,-.004,  .400,1.083,.631, .453,-.229, .862,.153],
  [.57,   0,.662, .103,  .487,-.052, .032,  .169, .914,.700,-.248,-.570, .783,.137],
  [.628,-.05,.594,.081,  .546,-.557, .121, -.327, .719,.577,-.752,-.649, .183,.104],
  [.704,-.06,.626,.063,  .475,-.495, .127, -.304, .756,.525,-.743,-.668,-.070,.107],
  [.814,-.04,.703,.026,  .294,-.343, .082, -.177, .871,.514,-.199,-.880, .430,.122],
  [.928,-.02,.781,.005,  .109,-.155, .035, -.015, .971,.524, .795,-.421, .438,.192]
];

// Pierce chambers the point beside the hip, then plants the leading foot
// under the grip. The simulation owns the forward step of the whole statue.
const swordPierce=[
  swordCut[0],
  [.19,-.041,.747,-.034, .139,-.31,.048, -.177,.967,.462,.718,.123,.68,.181],
  [.37,-.092,.653,-.115, .124,-.602,.107, -.397,.801,.315,.327,-.101,.939,.16],
  [.47,-.107,.62,-.123, .156,-.654,.11, -.436,.744,.291,.343,-.081,.936,.149],
  [.534,-.061,.596,-.04, .279,-.403,.061, -.308,.756,.366,.276,-.128,.952,.138],
  [.589,-.01,.589,.058, .407,-.19,.032, -.11,.797,.494,.12,-.174,.978,.126],
  [.62,.027,.574,.096, .531,.087,-.022, .157,.793,.586,-.169,-.195,.966,.117],
  [.646,.027,.574,.096, .531,.087,-.022, .157,.793,.586,-.169,-.195,.966,.117],
  [.736,.046,.598,.104, .572,.151,-.042, .179,.738,.514,-.221,-.224,.949,.124],
  [.878,-.016,.731,-.006, .193,-.124,.015, -.154,.903,.423,.501,-.122,.857,.174]
];
// The reverse sweep begins on the opposite side to the high diagonal.
// Keep the edge low as it passes from local -X to +X, once only.
const swordCross=[
  swordCut[0],
  [.16,-.046,.747,.013, .21,-.358,.046, -.095,.889,.358,.584,.263,.767,.166],
  [.32,-.109,.633,-.057, .416,-.815,.096, -.408,.671,.329,-.388,-.073,.919,.129],
  [.465,-.108,.566,-.013, .637,-1.13,.149, -.569,.488,.201,-.948,-.078,.308,.106],
  [.55,-.094,.537,.016, .744,-1.17,.168, -.577,.446,.165,-.984,-.062,.164,.106],
  [.614,-.06,.512,.047, .724,-.727,.135, -.387,.5,.432,-.716,-.163,.678,.117],
  [.68,0,.515,.084, .752,.076,-.043, 0,.56,.53,0,-.186,.983,.131],
  [.691,0,.515,.084, .752,.076,-.043, 0,.56,.53,0,-.186,.983,.131],
  [.748,.058,.569,.063, .693,.837,-.13, .463,.566,.411,.771,-.177,.611,.139],
  [.801,.094,.61,.032, .508,1.084,-.136, .545,.64,.204,.978,-.185,-.094,.139],
  [.904,.062,.72,.012, .248,.543,-.071, .301,.859,.399,.934,.175,.312,.185]
];

// The parasol rests forward of the crossbeam until the statue jumps.
const statueElevation=.81, statueHeading=.529;
// Seconds on the gate clock. Position and rotation of the hips/chest, then
// the centre and direction of the two-handed grip, palm spacing and gaze.
// Keep the iron low enough on departure to clear the beam above the plinth.
function stoneLeap(red,w,offset){
  const lead=red?1:-1;
  function rest(t,breath){
    const pitch=.045+.014*breath,elevation=red?(t?.94:statueElevation):.453;
    const heading=red&&!t?statueHeading:.23;
    const y=.258+(red?.139:0)+.015*breath,z=.286*w+.025;
    const ay=sin(elevation),az=cos(elevation)*sin(heading);
    return [t,0,.824,0,pitch,0,0,0,.824+y*cos(pitch)-z*sin(pitch),z*cos(pitch)+y*sin(pitch),
      cos(elevation)*cos(heading),ay*cos(pitch)-az*sin(pitch),az*cos(pitch)+ay*sin(pitch),
      .208,t?.031*breath-.54*pitch:.168,.037*breath];
  }
  const rows=red?[
    rest(0,0),
    [.108,-.012,.805,-.012,.069,.12,.051, -.059,1.124,.472,.548,.691,.448,.209,-.095,.303],
    [.236,-.078,.651,-.053,.329,.244,.102, -.108,.897,.527,.448,.673,.589,.217,-.238,.235],
    [.323,-.068,.846,.082,.19,.127,.043, -.139,1.11,.603,.537,.476,.717,.199,-.087,.264],
    [.49, .018,.821,.052,.058,-.226,-.131, -.186,1.329,.522,.688,.418,.568,.203,.097,.466],
    [.704,-.002,.757,-.037,-.051,-.341,-.121, -.139,1.401,.434,.721,.59,.351,.216,.278,.395],
    [.884,.011,.773,-.085,.079,-.228,-.093, -.089,1.239,.477,.711,.614,.346,.22,.187,.215],
    [.98,.086,.802,-.029,.191,-.157,-.13, -.034,1.16,.517,.683,.552,.479,.22,-.006,.103],
    [1.063,.105,.592,.092,.543,-.04,-.195, .052,.841,.691,.773,.071,.641,.215,-.219,.021],
    [1.113,.074,.633,.076,.447,.096,-.11, .102,.773,.683,.749,-.191,.633,.228,-.187,-.094],
    [1.195,.017,.794,.023,.113,.054,-.018, .049,1.101,.508,.68,.609,.413,.211,-.041,-.031],
    rest(1.25,sin(offset))
  ]:[
    rest(0,0),
    [.11,.025,.793,-.006,.094,-.162,-.023, -.023,1.02,.481,.919,-.081,.362,.211,.068,-.329],
    [.231,.091,.629,-.066,.412,-.366,-.11, -.074,.794,.518,.791,-.35,.561,.228,-.212,-.219],
    [.32,.072,.84,.074,.288,-.274,-.079, -.044,1.044,.659,.841,-.128,.523,.23,-.17,-.137],
    [.523,-.005,.786,.04,.195,.198,.086, .171,1.135,.629,.938,.298,.132,.245,-.062,-.412],
    [.717,.022,.727,-.012,.23,.388,.144, .279,1.198,.576,.853,.472,-.211,.232,-.016,-.407],
    [.884,.017,.744,-.096,.291,.202,.153, .197,1.069,.561,.927,.333,.163,.221,-.111,-.201],
    [.98,-.091,.791,-.046,.342,.141,.146, .115,1.021,.605,.917,.263,.291,.213,-.173,-.153],
    [1.058,-.119,.566,.064,.614,-.101,.187, -.046,.882,.715,.914,-.133,.383,.22,-.338,.125],
    [1.102,-.072,.601,.08,.551,-.196,.109, -.097,.76,.695,.841,-.321,.43,.228,-.243,.169],
    [1.202,-.021,.778,.012,.15,-.057,.032, -.038,.998,.498,.961,-.068,.257,.22,-.068,.051],
    rest(1.25,sin(offset))
  ];
  // Interpolate moving joints through the key poses. At an extremum a joint
  // must stop, but the torso and weapon reach their low points separately.
  function sample(pose,t){
    let j=1;
    while(j<rows.length-1&&t>rows[j][0])j++;
    const a=rows[j-1],b=rows[j],p=rows[j-2]||a,q=rows[j+1]||b;
    const span=b[0]-a[0],k=sat((t-a[0])/span),r=1-k;
    for(let i=1;i<a.length;i++){
      const d=b[i]-a[i];
      let v0=(a[i]-p[i])*d>0?span*(b[i]-p[i])/(b[0]-p[0]):0;
      // At footfall the world root stops. Carry its downward and forward
      // velocity through the pelvis while the planted leg takes the load.
      if(a[0]===.98){
        if(i===2)v0=-2.12*span;
        if(i===3)v0=2.91*span;
      }
      const v1=(q[i]-b[i])*d>0?span*(q[i]-a[i])/(q[0]-a[0]):0;
      pose[i]=a[i]+k*k*(1+2*r)*d+k*r*(r*v0-k*v1);
    }
  }
  function boot(t,s,foot,goal){
    const first=s===lead;
    const land=first?.98:1.065;
    const lift=smooth(t,first?.214:.32,first?.532:.568);
    const flight=lift*(1-smooth(t,first?.687:.808,land));
    const kick=first?smooth(t,.385,.783)*(1-smooth(t,.783,land)):0;
    const drag=first?0:lift*(1-smooth(t,.691,land));
    const rock=first?0:smooth(t,.248,.38)*(1-smooth(t,.434,.667));
    const toe=first?-.209*flight-.121*kick:.316*rock+.534*drag;
    // As the trailing heel rises, pivot around the tip of the shoe.
    const roll=.197*(1-cos(toe))+.081*sin(toe);
    const height=.081*cos(toe)+(toe>0?.197:-.077)*sin(toe);
    goal.set(s*(.238+.054*flight),height+(first?.318:.113)*flight,
      s*.057+roll+(first?.112*flight+.236*kick:-.373*drag));
    foot.rotation.set(toe,s*(.18+.121*flight),s*.089*flight);
  }
  return {sample,boot};
}

// The longer slam has a distinct overhead hold. Rejoin the authored
// downswing at .519 so the ferrule still reaches the floor at .64.
function parasolClock(u){
  if(u<.16||u>=.519)return u;
  return u<.36?mix(.16,.45,(u-.16)/.2):mix(.45,.519,smooth(u,.36,.519));
}
// Both long weapons follow the same rhythm. The giant must sink much
// lower to catch a fist at chest height. Store the last sample so an
// interruption during the lift never jumps to the fully raised stance.
function crossGuard(pose,home,bar,load,push,recoil,open){
  const from=bar.slice();
  let last='';
  function blend(lo,hi,k){
    for(let i=1;i<pose.length;i++)pose[i]=mix(lo[i],hi[i],k);
  }
  return (a,u)=>{
    const {action,t=0}=a;
    const block=action==='guard'&&a.pushGuard;
    const broken=action==='stagger'&&a.guardBroken;
    if(!block&&!broken&&action!=='shove'){last='';return false}
    if(action!==last&&!block){
      for(let i=1;i<pose.length;i++)from[i]=last?pose[i]:bar[i];
    }
    last=action;
    if(block){
      blend(home,bar,smooth(t,0,.157)*(1-smooth(u,.85,1)));
    }else if(broken){
      // Kick throws the tip up, then the hands drop outside one knee.
      blend(from,recoil,smooth(t,0,.151));
      blend(pose,open,smooth(t,.151,.392));
      blend(pose,home,smooth(u,.753,1));
    }else{
      const hit=a.moment??.5;
      blend(from,load,smooth(u,0,hit*.48));
      blend(pose,push,smooth(u,hit*.48,hit));
      blend(pose,home,smooth(u,hit+.062,1));
    }
    return true;
  };
}
// Plant the lead foot just ahead of impact. Each planted foot cancels
// the root motion in Stage.shove, then the rear boot catches up.
function pushStep(a,u,s,scale,goal){
  if(a.action!=='shove'||!a.advance)return;
  const phase=s>0?smooth(u,.094,.453):smooth(u,.273,.582);
  goal.z+=a.advance*(phase-smooth(u,.18,a.moment))/scale;
  goal.y+=Math.min(.115,a.advance*.44)*sin(PI*phase)/scale;
}
function guardianPose(bones,red,w,offset) {
  const {hip,body,head,weapon}=bones, keys=red?parasolSlam:swordCut, home=keys[0];
  const pose=home.slice(),from=home.slice();
  // Lead with the canopy-side shoulder. Turning the shaft in the
  // horizontal plane keeps the two grips visible from the gate steps.
  const brace=red&&crossGuard(pose,home,
    [0,0,.651,-.032, .282,-.303,0, -.018,.724,.435, .883,.114,.455,.182],
    [0,-.028,.592,-.084, .195,-.346,.039, -.032,.692,.329, .878,.138,.458,.182],
    [0,.014,.593,.064, .418,-.229,-.027, 0,.717,.727, .918,.094,.386,.182],
    [0,.036,.718,-.086, -.12,-.185,.106, .044,1.068,.393, .846,.574,-.176,.222],
    [0,-.065,.522,-.05, .631,.349,-.178, .254,.656,.454, .841,-.426,-.253,.222]);
  const leap=stoneLeap(red,w,offset);
  const euler=new T.Euler(0,0,0,'YXZ'),grip=new V(),shaft=new V(),release=new V();
  const rotation=new T.Quaternion();
  let previous='',swingTime=0,checked=false;
  function sample(u,stroke=keys){
    let j=1;
    while(j<stroke.length&&u>stroke[j][0])j++;
    const lo=stroke[j-1],hi=stroke[j]||home;
    // Let the weapon gain speed through the passing poses. Brake at impact.
    const k=(u-lo[0])/((hi[0]||1)-lo[0]);
    const passing=stroke===swordPierce?u>.47&&u<=.62:stroke===swordCross?u>.55&&u<=.801:
      u>(red?.519:.435)&&u<=(red?.64:.628);
    const v=passing?k:k*k*(3-2*k);
    for(let i=1;i<pose.length;i++)pose[i]=mix(lo[i],hi[i],v);
  }
  const kneel=[0,0,.496,-.023,1.074,0,0,-.085,.478,.629,.941,-.262,-.214,.197];
  // Turn the weapon past the guard. The sloping haft puts the finial
  // (1.248 m) or blade (.938 m) on the stone outside the leading knee.
  const grounded=red
    ?[0,.064,.513,.029,.864,.303,-.163,.135,.639,.622,.807,-.512,.293,.166]
    :[0,-.064,.513,.029,.864,-.303,.163,-.135,.569,.622,-.736,-.607,.301,.132];
  return (a,u)=>{
    const attack=a.action==='attack', stagger=a.action==='stagger', breakage=a.action==='shatter';
    const waking=a.action==='wakeStone';
    const bracing=brace&&brace(a,u);
    const pierce=!red&&a.move==='pierce',sweep=!red&&a.move==='cross';
    if(!bracing&&!waking&&!attack&&!stagger&&!breakage){previous='';return false}
    const t=a.t||0;
    const leg=breakage&&(a.lastStrike==='kick'||a.lastStrike==='stamp');
    const stamp=leg&&a.lastStrike==='stamp';
    const side=stamp||a.lastStrike==='hook'?-1:1;
    const jaw=breakage&&(a.lastStrike==='swing'||a.lastStrike==='hook');
    const jolt=breakage?smooth(t,0,.16)*(1-smooth(u,.32,.81)):0;
    const crumble=breakage?smooth(u,.26,.973):0;
    const slip=breakage?smooth(t,.159,.296)*(1-smooth(u,.49,.81)):0;
    const free=breakage?smooth(t,.009,.17):0;
    const plant=stamp?smooth(t,0,.144):0;
    const stand=breakage?smooth(t,0,.129):0;
    if(waking)leap.sample(pose,t);
    else if(attack){
      swingTime=red?parasolClock(u):u;
      sample(swingTime,pierce?swordPierce:sweep?swordCross:keys);
      if(!pierce&&!sweep)gateStroke(pose,swingTime,red);
    }
    else if(stagger&&!bracing){
      if(previous!=='stagger'){
        if(previous==='attack'&&a.deflected){
          if(pierce)sample(.62,swordPierce);
          if(sweep)sample(.68,swordCross);
        }
        checked=red&&previous==='attack'&&swingTime>.62&&swingTime<=.64
        // A checked slam pivots on the guard rather than continuing through it.
        if(checked){
          sample(.637)
          // The new slam already brings the shaft back to 2.15 m. Leave
          // only the remaining correction for the forearm on a check.
          pose[7]-=.004
          pose[8]+=.012
          pose[9]-=.004
          pose[12]-=.14
        }
        for(let i=1;i<pose.length;i++)from[i]=previous==='attack'?pose[i]:home[i]
      }
      const buckle=smooth(t,0,.211),recover=smooth(u,.726,1);
      const down=a.deflected?grounded:kneel;
      for(let i=1;i<pose.length;i++)pose[i]=mix(mix(from[i],down[i],buckle),home[i],recover);
      if(a.deflected){
        const arc=sin(PI*smooth(t,0,.211));
        pose[8]+=.119*arc;
        pose[10]+=(red?.27:-.27)*arc;
        pose[6]+=(red?-.108:.108)*arc;
      }else if(checked){
        const bounce=sin(PI*smooth(t,0,.171))
        pose[9]-=.148*bounce
        pose[8]+=.067*bounce
        pose[10]+=.24*bounce
      }
    }else if(breakage){
      // A planted heel fails inwards, a body blow opens the ribcage, and a
      // hook turns the head ahead of the trunk. The freeze uses t=.16 exactly.
      if(previous!=='shatter')for(let i=1;i<pose.length;i++)from[i]=previous?pose[i]:home[i];
      pose[1]=side*((leg?-.144:.058)*slip+.089*crumble);
      pose[2]=.824-(leg?.184:.052)*slip-.569*crumble;
      pose[3]=(leg?0:.017)*jolt-(leg?.043:.103)*slip-.425*crumble;
      pose[4]=.045+(leg?.263:jaw?-.209:-.443)*jolt-1.511*crumble;
      pose[5]=side*((jaw?.681:leg?-.251:.123)*jolt+.115*crumble);
      pose[6]=side*((leg?.315:jaw?-.244:.056)*jolt+.231*crumble);
      for(let i=1;i<=6;i++)pose[i]=mix(from[i],pose[i],stand);
    }
    previous=a.action;
    hip.position.set(pose[1],pose[2],pose[3]);hip.quaternion.identity();
    body.quaternion.setFromEuler(euler.set(pose[4],pose[5],pose[6]));
    head.position.set(0,.698,.023);
    head.rotation.set(.081-.62*pose[4]-(leg?-.11:.34)*jolt-.663*crumble,
      -.59*pose[5]+(jaw?.978:0)*side*jolt,-.27*pose[6]-(jaw?.33:0)*side*jolt);
    if(waking)head.rotation.set(pose[14],pose[15],-.39*pose[6]);
    inverse.copy(body.quaternion).invert();
    if(!breakage){
      grip.set(pose[7],pose[8],pose[9]);
      shaft.set(pose[10],pose[11],pose[12]).normalize();
    }else{
      // The hands open and the iron drops away on its own path.
      grip.set(.942*smooth(t,0,.211),home[8]+.169*jolt,home[9]-1.036*smooth(t,.036,.236));
      grip.y=mix(grip.y,red?.172:.143,smooth(t,.117,.59));
      shaft.set(home[10],home[11],home[12]).lerp(release.set(.762,.004,-.647),smooth(t,.028,.293)).normalize();
      grip.lerp(release.set(from[7],from[8],from[9]),1-stand);
      shaft.lerp(release.set(from[10],from[11],from[12]),1-stand).normalize();
    }
    weapon.position.copy(grip).sub(hip.position).applyQuaternion(inverse);
    axis.copy(shaft).applyQuaternion(inverse);
    // Project the whole shaft back within reach rather than allowing either
    // wrist to slip on the haft when the hands pass the far shoulder.
    if(!breakage)for(const s of sides){
      base.set(s*.207*w,.479,0);
      delta.copy(weapon.position).addScaledVector(axis,s*pose[13]).sub(base);
      const reach=delta.length();
      if(reach>.619)weapon.position.addScaledVector(delta,.619/reach-1);
    }
    if(waking)weapon.quaternion.setFromUnitVectors(up,axis);
    else weapon.quaternion.copy(inverse).multiply(rotation.setFromUnitVectors(up,shaft));
    weapon.scale.setScalar(1);
    // Hold the planted boot through a parry, then draw it under the knee.
    const checkedStep=stagger&&a.deflected,stepHome=checkedStep?smooth(t,.04,.315):0;
    const advancing=pierce&&(attack||checkedStep),braced=sweep&&(attack||checkedStep);
    const forward=checkedStep?1:smooth(u,.39,.62),back=checkedStep?stepHome:smooth(u,.735,.941);
    for(const s of sides){
      base.set(s*.098*w,0,0);
      const buckle=s===side&&leg?slip:0;
      const stride=s<0?plant:0;
      target.set(s*.238-s*.069*buckle,.081+buckle*(stamp?0:.131)+.047*sin(PI*stride),s*.057+.226*stride-buckle*(stamp?0:.177))
        .sub(hip.position);
      if(advancing){
        const drive=forward-back;
        target.z+=s*.183*drive;
        target.y+=s>0?.137*sin(PI*forward)+.084*sin(PI*back):.073*drive;
      }else if(braced){
        const brace=checkedStep?1-stepHome:smooth(u,.14,.369)*(1-smooth(u,.79,.98));
        target.x+=s*.072*brace;
        target.y+=.077*sin(PI*brace);
      }
      pole.set(s*(.26-.74*buckle),.88*crumble,1);
      const foot=bones['foot'+s];
      if(waking){
        leap.boot(t,s,foot,target);
        target.sub(hip.position);
      }
      if(bracing)pushStep(a,u,s,1.97,target);
      solve(bones['thigh'+s],bones['shin'+s],foot,base,target,pole,.405,.405);
      bones['robe'+s].quaternion.identity().slerp(bones['thigh'+s].quaternion,.87);
      if(!waking)foot.rotation.set(.34*buckle*(stamp?0:1),s*(.18-.249*stride-.34*buckle),.19*s*buckle);
      if(advancing&&s<0)foot.rotation.x=.32*(forward-back);
      base.set(s*.207*w,.479,0);
      target.copy(weapon.position).addScaledVector(axis,s*(breakage?from[13]:pose[13]));
      if(breakage){
        target.lerp(release.set(s*.709,.186+.13*side*s+(jaw?.116*jolt:0),.052),free);
        target.sub(base).clampLength(.103,.619).add(base);
      }
      pole.set(s*(waking?.78:.83),-.71,-.57);
      const palm=bones['palm'+s];
      solve(bones['arm'+s],bones['wrist'+s],palm,base,target,pole,.318,.303);
      palm.quaternion.copy(weapon.quaternion);
      if(breakage)palm.quaternion.slerp(rotation.setFromEuler(euler.set(-.26,s*.77,.37*s)),free);
    }
    return true;
  };
}

// Reactions in the monk's own frame. The first displacement is at the
// point of contact. The hips, head, hands and shoes follow on separate beats.
//                  belt XYZ        chest XYZ         neck XYZ      staff: rise, pitch, turn    boot lift
const monkBlows={
  punch:[ .008,-.048,-.037,  -.321, .104, .072,   -.296,.15, .113,    .092, .147, .099, .016],
  hook: [ .051,-.071,-.013,  -.141, .613,-.245,   -.166,.477,-.219,   .036,-.236,-.314, .084],
  stamp:[-.069,-.244,-.021,   .408,-.154, .322,    .213,.138,-.114,  -.131, .253, .246, .126],
  kick: [ .014,-.019,-.196,   .72, -.042,-.113,    .297,.162, .087,  -.065,-.446, .126, .211],
  drive:[-.022, .049,-.067,  -.581,-.149, .094,   -.361,.173, .104,   .199, .201, .278, .198],
  swing:[ .091,-.197,-.047,   .345,-.631, .549,   -.164,.592,-.461,   .013,-.124,-.148, .133]
};
function monkImpact(bones,offset){
  const {hip,body,head,weapon}=bones;
  const chest=new T.Quaternion(),toChest=new T.Quaternion(),angle=new T.Euler(0,0,0,'YXZ');
  const shoe=new T.Quaternion(),grip=new V(),stick=new V(),goal=new V(),open=new V();
  const finish=new V(),flight=new V(),start=new V(),end=new V(),world=new V(),local=new V();
  const rest=sin(offset);
  let source=null,oldAction='',lastTime=0,contact,loose=false,droppedBy=null;
  function capture(a){
    source={};
    for(const k of joints){
      const bone=bones[k];
      source[k]={p:bone.position.clone(),q:bone.quaternion.clone()};
    }
    source.chest=hip.quaternion.clone().multiply(body.quaternion);
    stick.copy(up).applyQuaternion(weapon.quaternion);
    for(const s of sides){
      const arm=source['arm'+s],palm=source['palm'+s],leg=source['thigh'+s];
      palm.grip=delta.subVectors(palm.p,weapon.position).dot(stick);
      arm.bend=source['wrist'+s].p.clone().sub(arm.p);
      leg.bend=source['shin'+s].p.clone().sub(leg.p);
    }
    source.x=a.x||0;source.z=a.z||0;
    contact=a.contact;loose=false;
  }
  function react(a,u){
    const fall=a.action==='fall',t=a.t||0;
    const kind=a.lastStrike,blow=monkBlows[kind];
    if(!blow||(!fall&&a.action!=='hit')||a.flag==='captured'){
      oldAction='';
      return false;
    }
    if(oldAction!==a.action||t<lastTime||contact!==a.contact)capture(a);
    oldAction=a.action;lastTime=t;
    if(!t)return true; // Preserve the exact contact pose throughout hit stop.
    const kick=kind==='kick',drive=kind==='drive',stamp=kind==='stamp';
    const swing=kind==='swing',hook=kind==='hook';
    const side=stamp||drive?-1:1;
    const yaw=a.yaw||0,direction=(a.pushYaw??(yaw+PI))-yaw;
    const flank=sin(direction),power=sat(a.lastPower||0);
    const strength=1+.16*power;
    const take=smooth(t,0,swing||hook?.094:kick?.079:.067);
    const draw=(fall?1-smooth(u,.259,.651):1-smooth(u,.295,.959))*strength;
    const snap=(fall?1-smooth(u,.17,.551):1-smooth(u,.196,.747))*strength;
    const recoil=fall?0:sin(PI*smooth(u,.317,.933));
    const landing=stamp?.633:swing?.664:drive?.731:kick?.713:.691;
    const floor=fall?smooth(u,landing-.438,landing):0;
    const bounce=fall?sin(PI*smooth(u,landing,landing+.217)):0;
    const arch=kick?smooth(t,.093,.203)*(1-smooth(u,.504,.845)):0;
    const drift=fall?sin(PI*smooth(u,.064,.77)):0;
    const sideFall=fall&&(swing||hook)?smooth(u,.331,.617)*(1-smooth(u,.726,1)):0;
    const turn=(swing||hook?.341:.137)*drift+.482*sideFall;
    const lean=flank*.29*draw;
    const tilt=blow[4]*draw+turn-.214*flank*draw;
    const bank=blow[5]*draw-lean+(swing?-.162*drift:0);
    const idle=.068+.014*rest;
    const pitch=mix(idle+blow[3]*draw-(kick?.632*arch:0)+(drive?.188:.108)*recoil,-1.507,floor)
      +.117*bounce;
    hip.position.set(blow[0]*draw+.068*flank*draw,
      mix(.862+blow[1]*draw-(stamp?.061:.109)*recoil+.036*drift,.181,floor)+.041*bounce,
      blow[2]*draw+(kick?.112*arch:0));
    hip.position.lerp(source.hip.p,1-take);
    hip.rotation.set(-1.534*floor,0,0);
    hip.quaternion.slerp(source.hip.q,1-take);
    inverse.copy(hip.quaternion).invert();
    chest.setFromEuler(angle.set(pitch,tilt,bank)).slerp(source.chest,1-take);
    toChest.copy(chest).invert();
    body.quaternion.copy(inverse).multiply(chest);
    head.rotation.set(blow[6]*snap+.157*recoil+.201*bounce-.54*idle+.031*rest,
      blow[7]*snap+.273*flank*draw+.095*drift,blow[8]*snap-.105*flank*draw);
    head.quaternion.slerp(source.head.q,1-smooth(t,0,hook?.045:.071));

    const arms=draw*smooth(t,.018,.087);
    grip.set(-.06*flank*arms,.258+.015*rest+blow[9]*arms,.286+.108*arms);
    const elevation=.256+blow[10]*arms,heading=.23+blow[11]*arms;
    stick.set(cos(elevation)*cos(heading),sin(elevation),cos(elevation)*sin(heading));
    const catchUp=smooth(t,.006,.115);
    weapon.position.copy(grip).lerp(source.weapon.p,1-catchUp);
    weapon.quaternion.setFromUnitVectors(up,stick).slerp(source.weapon.q,1-catchUp);
    weapon.scale.setScalar(a.unarmed?.00001:1);
    stick.copy(up).applyQuaternion(weapon.quaternion);
    const release=fall?smooth(t,.071,.177):0;
    // Arrest a downward staff on the stone even if the interrupted attack
    // was mid-chop. Project both grips together so the palms stay attached.
    if(!loose&&!a.unarmed){
      local.copy(up).applyQuaternion(toChest);
      const dy=stick.dot(local);
      for(let pass=0;pass<2;pass++){
        const low=hip.position.y+weapon.position.dot(local)+Math.min(-.86*dy,.95*dy);
        if(low<.032)weapon.position.addScaledVector(local,.032-low);
        for(const s of sides){
          base.set(s*.207,.479,0);
          const gripAt=mix(source['palm'+s].grip,s*.247,catchUp);
          delta.copy(weapon.position).addScaledVector(stick,gripAt).sub(base);
          const reach=delta.length();
          if(reach>.619)weapon.position.addScaledVector(delta,.619/reach-1);
        }
      }
    }
    const retreat=(source.x-(a.x||0))*sin(yaw)+(source.z-(a.z||0))*cos(yaw);
    for(const s of sides){
      // Let the sole briefly stay behind when the waist takes a kick. A
      // ground stamp traps one boot and folds its knee inwards instead.
      const lead=s===side,buckle=stamp&&lead;
      const follow=fall?1-smooth(u,.366,.632):1-smooth(u,.359,.792);
      const lift=smooth(t,lead?.023:.054,lead?.129:.183)*follow;
      const push=buckle?0:Math.min(.281,Math.max(0,retreat))*follow;
      const step=fall?smooth(u,.263,.726):0;
      const sweep=fall?sin(PI*smooth(u,lead?.236:.334,lead?.913:.821)):0;
      const toe=mix((buckle?.055:lead?-.177:.284)*lift,-1.408,step);
      const sole=.081*cos(toe)+(toe>0?.197:-.077)*sin(toe);
      const rise=buckle?0:blow[12]*strength*(lead?1:.691)*lift;
      const height=sole+.004*step+rise+(lead?.263:.142)*sweep;
      goal.set(s*.162+(swing?.139*lift:0),height,
        mix(.057*s+push+(lead?.036:-.087)*lift,.733+.05*s,step));
      goal.sub(hip.position).applyQuaternion(inverse);
      const leg=bones['thigh'+s],shin=bones['shin'+s],foot=bones['foot'+s];
      base.set(s*.098,0,0);
      local.copy(source['foot'+s].p).applyQuaternion(source.hip.q).add(source.hip.p)
        .sub(hip.position).applyQuaternion(inverse);
      goal.lerp(local,1-take);
      delta.subVectors(goal,base).clampLength(.153,.809);
      target.copy(base).add(delta);
      pole.set(s*(.26-(buckle?.831*draw:0)),delta.z,-delta.y);
      if(!fall)pole.lerp(open.set(s*.26,0,1),smooth(u,.764,.994));
      pole.lerp(source['thigh'+s].bend,1-take);
      solve(leg,shin,foot,base,target,pole,.405,.405);
      bones['robe'+s].quaternion.identity().slerp(leg.quaternion,.87);
      foot.quaternion.copy(inverse).multiply(shoe.setFromEuler(angle.set(toe,s*.18,0)));
      foot.quaternion.slerp(source['foot'+s].q,1-take);

      const arm=bones['arm'+s],elbow=bones['wrist'+s],palm=bones['palm'+s];
      base.set(s*.207,.479,0);
      target.copy(weapon.position).addScaledVector(stick,mix(source['palm'+s].grip,s*.247,catchUp));
      if(fall){
        // The kick folds the hands against the belly. A chest blow flings
        // them outwards and the descending left sends one shoulder down.
        const land=smooth(u,lead?.411:.491,lead?.679:.755);
        const reach=kick?.321:hook&&lead?.383:drive?.837:.748;
        const high=kick?.091:stamp?.482+s*.105:drive?.563-s*.151:swing?.258+s*.292:.187+s*.172;
        open.set(s*mix(reach,.536,land),mix(hip.position.y+high,.094+.04*sideFall,land)+.095*bounce,
          mix(drive?.009:kick?.416:.339,-.392+s*.121,land));
        open.sub(hip.position).applyQuaternion(toChest);
        target.lerp(open,release);
      }
      target.sub(base).clampLength(.069,.62).add(base);
      pole.set(s*.78,-.71,-.57).lerp(open.set(s*.43,-.964,.272),floor)
        .lerp(source['arm'+s].bend,1-take);
      solve(arm,elbow,palm,base,target,pole,.318,.303);
      palm.quaternion.copy(weapon.quaternion);
      if(fall)palm.quaternion.slerp(shoe.setFromEuler(angle.set(-.24,s*.99,-s*.29)),release);
    }
    return true;
  }
  // The discarded staff stays on the terrace while its owner gets up.
  // Transform it back into the animated chest frame only after posing.
  function drop(a){
    const t=a.t||0,fall=a.action==='fall'&&monkBlows[a.lastStrike];
    const stays=a.action==='roll'&&!a.flight&&!a.settled&&droppedBy===a.id;
    if(!stays&&!fall&&a.action!=='rise'&&!(a.action==='run'&&a.flag==='running')){
      loose=false;return;
    }
    if(fall&&!loose&&t>=.071&&!a.unarmed){
      loose=true;
      droppedBy=a.id;
      weapon.getWorldPosition(start);
      weapon.localToWorld(flight.copy(up)).sub(start);
      const yaw=a.yaw||0,side=sin(offset)<0?-1:1;
      finish.set(.276*side,0,.23).applyAxisAngle(up,yaw).add(start);
      finish.y=(a.y||0)+.031;
      end.set(flight.x,0,flight.z);
      if(end.lengthSq()<.03)end.set(cos(yaw),0,-sin(yaw));
      end.normalize().applyAxisAngle(up,side*.423);
    }
    if(!loose)return;
    const k=fall?sat((t-.071)/.43):1;
    const sink=a.action==='run'?smooth(t,.16,.852):0;
    if(sink>=1){loose=false;return}
    world.lerpVectors(start,finish,k);
    local.lerpVectors(flight,end,smooth(k,.011,.951));
    local.setLength(mix(flight.length(),1,k));
    world.y=Math.max(finish.y+Math.max(.86*local.y,-.95*local.y),
      mix(start.y,finish.y,k*k)+.054*sin(PI*k));
    if(fall)world.y+=.035*sin(PI*smooth(t,.501,.572));
    world.y-=.058*sink;
    local.add(world);
    body.worldToLocal(world);body.worldToLocal(local);
    local.sub(world);
    weapon.position.copy(world);
    weapon.scale.set(1,local.length(),1);
    weapon.quaternion.setFromUnitVectors(up,local.normalize());
  }
  return {react,drop};
}

// In the return shot, both shoulders, knees and the loose robe can take
// turns bearing weight. Project the skinned vertices onto the floor normal
// only, using the bones' Y rows (the rig has an identity bind pose).
function settleOnStone(mesh,hip){
  const {position,skinIndex,skinWeight}=mesh.geometry.attributes;
  const p=position.array,j=skinIndex.array,w=skinWeight.array,b=mesh.skeleton.bones;
  mesh.updateMatrixWorld(true);
  let low=Infinity;
  for(let i=0,k=0;i<p.length;i+=3,k+=4){
    let y=0;
    for(let h=k;h<k+4;h++){
      if(!w[h])continue;
      const m=b[j[h]].matrixWorld.elements;
      y+=w[h]*(m[1]*p[i]+m[5]*p[i+1]+m[9]*p[i+2]+m[13]);
    }
    low=Math.min(low,y);
  }
  hip.position.y+=mesh.matrixWorld.elements[13]+.002-low;
}

const restLean=[.06,-.18,.22,-.09,.15,-.21];
const restTurns=[1.26,1.38,1.19,1.28,1.14,1.33];
// After the abbot calls out, one shoulder curls first, the hip rolls,
// then the trailing leg pulls up. The release retraces a different arc.
function woundedMonk(mesh,bones,a,floorNormal){
  const {hip,body,head,weapon}=bones,i=a.rest,side=a.rollSide===-1?-1:1;
  const force=sat(a.wince||0),u=sat(a.painPhase??.5),lag=force*sin(TAU*u);
  const clutch=sat(force+.43*lag),draw=sat(force-.42*lag);
  const angle=mix(restLean[i],side*restTurns[i],force);
  const q=sin(angle),rib=sin((a.t||0)*2.74+i)*.012;
  const h=.159+.102*q*q;
  hip.position.set(.21*angle,h,.048*draw);
  hip.rotation.set(-PI/2,angle,0);
  body.rotation.set(.075+rib+clutch*(i%2?.31:.23),side*lag*.27,q*.024);
  head.position.set(0,.698,.023);
  head.rotation.set(.054+.31*clutch,-restLean[i]+side*lag*.55,-q*.105);
  weapon.position.set(0,.26,.2);weapon.scale.setScalar(.00001);
  for(const s of sides){
    const shoe=bones['foot'+s],thigh=bones['thigh'+s],shin=bones['shin'+s];
    const upper=side!==s,fold=s===((i%2)?1:-1)?.115:.014;
    const tuck=draw*(upper?.332:.205)+fold*(1-draw);
    base.set(s*.098,0,0);
    target.set(s*(.149-.055*draw),-.764+tuck,.03+.112*draw+.075*lag);
    pole.set(s*.21,0,1);
    // Keep the heel on the ground until the other knee crosses over.
    floorNormal.copy(up).applyQuaternion(inverse.copy(hip.quaternion).invert());
    const height=.082+(upper?.195*force+.09*draw:0);
    target.addScaledVector(floorNormal,height-h-target.dot(floorNormal));
    solve(thigh,shin,shoe,base,target,pole,.405,.405);
    bones['robe'+s].quaternion.identity().slerp(thigh.quaternion,.8);
    shoe.rotation.set(-.13+.45*draw,s*(.19-.2*draw),0);
    const arm=bones['arm'+s],elbow=bones['wrist'+s],palm=bones['palm'+s];
    base.set(s*.207,.479,0);
    // Lead with the forearm when rolling over; the wrist clears the cheek
    // in an arc before the hand comes down on the head or abdomen.
    const cover=upper&&(i===0||i===2||i===5);
    const guard=i===2&&s>0||i===5&&s<0;
    const hold=i===1||i===4&&s<0;
    delta.set(s*.153,-.265,.022);
    if(guard)delta.set(s*.076,.05,.28);
    if(hold)delta.set(s*.057,-.257,.172);
    if(cover)delta.lerp(pole.set(s*.097,.106,.284),clutch);
    else delta.lerp(pole.set(s*(upper?.09:-.034),-.254,.184),clutch);
    mid.copy(base).add(delta.setLength(.318));
    target.set(s*.239,i===0&&s>0?.13:-.164,.054);
    if(guard)target.set(-s*.223,.154,-.08);
    if(hold)target.set(-s*.25,-.054,.063);
    if(cover)target.lerp(pole.set(-s*.258,.171,-.052),clutch);
    else target.lerp(pole.set(-s*.245,upper?-.057:.071,.052),clutch);
    target.z+=.136*sin(PI*clutch);
    target.setLength(.303).add(mid);
    floorNormal.applyQuaternion(inverse.copy(body.quaternion).invert());
    const diff=.07-h-target.dot(floorNormal);
    if(diff>0){
      const lift=Math.max(-.302,Math.min(.302,.07-h-mid.dot(floorNormal)));
      target.sub(mid);
      target.addScaledVector(floorNormal,-target.dot(floorNormal))
        .setLength(Math.sqrt(.303*.303-lift*lift)).addScaledVector(floorNormal,lift).add(mid);
    }
    placeSegments(arm,elbow,palm,base,target,.318,.303);
    palm.rotation.set(-.28,s*.68,s*.29);
  }
  settleOnStone(mesh,hip);
}

// A single roll onto the wounded side, then a much smaller attempt to get
// an elbow underneath. Don't restart the fall when the courtyard returns.
function turnOver(a,offset){
  const thrown=!!a.flight,seed=sin(offset),hand=a.lastStrike==='swing'||a.lastStrike==='hook'?-1:1;
  const side=thrown?(seed<0?-1:1):hand;
  const t=a.t*(1+.146*seed);
  const rest=side*(.44+.18*seed);
  if(a.settled)return rest;
  const land=thrown?seed:0;
  const turn=smooth(t,thrown?.07:.046,thrown?.71:.54);
  const tryUp=sin(PI*smooth(t,.718,1.36));
  const easeOff=smooth(t,1.34,2.19);
  return mix(mix(land,.895*side,turn)-.263*side*tryUp,rest,easeOff);
}

// Support heights from the robe, outer arm and hip at five turns on
// either side. Left and right grips pull the two sleeves differently.
function restHeight(side){
  const k=sat(Math.abs(side))*5, i=Math.min(4,Math.floor(k));
  const support=side<0?[.159,.158,.169,.246,.326,.388]:[.159,.157,.163,.194,.268,.331];
  return mix(support[i],support[i+1],k-i);
}

// From the final frame on the back, roll over one elbow, draw the far
// knee under the belt, and push the shoulder off the flagstones. The same
// hand position appears across four keys: the planted palm cannot slide.
// Time, hips XYZ and pitch, torso pitch/yaw/bank, head pitch/yaw, supporting
// and free hands XYZ, then forward position and pitch of each shoe.
const scrambleKeys=[
  [0,     0,.169,    0,-1.57,-1.50,    0,    0, .016,    0, .593,.38,-.54,-.593,.36,-.21, .797,-1.75,.681,-1.75],
  [.105,.027,.177,.024,-1.32,-1.31,-.236,-.064, .425,-.113, .561,.18,-.25,-.491,.456,-.217,.608,-1.14,.615,-1.47],
  [.207,.055,.18, .034,-1.14,-1.01,-.27,-.217, .56, .113, .421,.043,.083,-.389,.561,-.085,.397,-.39,.528,-1.16],
  [.332,.057,.216,.066,-.802,-.571,-.58,-.378, .63, .243, .421,.043,.083,-.314,.587,.107,.261,-.053,.358,-.66],
  [.46,.063,.252,.062,-.43, .043,-.391,-.512, .624,.18,  .421,.043,.083,-.391,.482,.295,.219,0,.123,-.28],
  [.555,.061,.307,.045,-.134,.554,-.232,-.681, .397,.114, .421,.043,.083,-.444,.498,.37,.219,0,.008,.37],
  [.614,.063,.397,.018,-.022,.881,-.239,-.546, .296,.016, .421,.043,.083,-.52,.685,.54,.219,0,-.044,.413],
  [.739,.026,.563,.012,    0,.936,-.179,-.29, .163,-.126, .461,.272,.157,-.604,.83,.533,.219,0,-.138,.23],
  [.88,-.077,.704,.038,    0,.651,.096, .09, .322,-.189, .511,.604,.212,-.667,.951,.371,.21,0,-.163,.074],
  [1,-.072,.718,.022,      0,.464,.171, .127,.246,-.13, .527,.801,.285,-.642,.937,.338,.194,0,-.163,0]
];
const stumbleKeys=[
  [0,...scrambleKeys.at(-1).slice(1,16)],
  [.137,.039,.744,.047,0,.618,.269,-.089,.186,-.341, .619,.789,.527,-.465,.572,.062],
  [.254,.102,.676,.034,0,.738,.13,-.228,.083,-.526, .615,.653,.576,-.579,.709,.169],
  [.395,-.034,.782,.021,0,.394,-.284,.047,-.126,-.483, .386,.614,.102,-.563,1.133,.576],
  [.511,-.082,.71,.019,0,.551,-.153,.112,-.262,-.157, .332,.792,-.045,-.366,1.182,.609],
  [.59,.013,.76,0,0,.427,.245,.043,-.27,.041, .29,.833,-.10,-.192,1.164,.626]
];
function mountainMonk(mesh,bones,variant){
  const {hip,body,head,weapon}=bones;
  const side=variant%2?-1:1;
  const frame=scrambleKeys[0].slice(),angles=new T.Euler(0,0,0,'YXZ');
  const trunk=new T.Quaternion(),fromTrunk=new T.Quaternion(),hand=new T.Quaternion();
  const footTarget=new V(),gravity=new V(),counter=new V(),armTarget=new V();
  let previous='',entry=null;
  function sample(keys,u){
    let j=1;
    while(j<keys.length-1&&u>keys[j][0])j++;
    const a=keys[j-1],b=keys[j],k=smooth(u,a[0],b[0]);
    for(let i=1;i<a.length;i++)frame[i]=mix(a[i],b[i],k);
  }
  function onGround(pitch){
    return Math.max(.077,.081*cos(pitch)+(pitch>0?.197:-.077)*sin(pitch));
  }
  // B_Out in Wutai.obj. The route follows a ramp between the two landings.
  // Sample each shoe on the stone treads, rounding only the edge of a riser.
  function tread(depth){
    const q=10*sat((depth+.052)/4),i=Math.floor(q);
    return .15*(i+smooth(q-i,0,.22));
  }
  function pose(a,u){
    const rising=a.action==='rise',run=a.action==='run';
    const arriving=run&&a.flag==='arrival',leaving=run&&a.flag==='running';
    const retreat=run&&a.flag==='retreat',t=a.t||0;
    const pivot=retreat&&t<.135;
    if(previous==='rise'&&!rising){
      bones['palm'+side].scale.setScalar(1);
      entry=null;
    }
    const joining=(a.action==='walk'||a.action==='idle')&&a.flag==='enemy'&&(a.t||0)<.145;
    if((rising&&previous==='fall')||(joining&&previous==='arrival')||(pivot&&previous==='idle')){
      entry=joints.filter(k=>!pivot||k!=='weapon').map(k=>{
        const b=bones[k];
        return {b,p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()};
      });
    }
    if(!joining&&!rising&&!pivot)entry=null;
    previous=arriving?'arrival':a.action;
    if(!rising&&!arriving&&!leaving&&!retreat)return false;
    const race=arriving||retreat?1:leaving?smooth(t,.59,.739):0;
    const depth=-a.z-37;
    const steps=run&&depth>-.7&&depth<4.7&&a.x>12.25&&a.x<15.75;
    const rise=steps?1.5*sat(depth/4):0;
    const climb=steps?smooth(depth,-.45,.34)*(1-smooth(depth,3.64,4.36)):0;
    const clock=arriving||retreat?t+.057*(variant%3):Math.max(0,t-.59);
    const lap=arriving?.496:retreat?.48:.471,cycle=(clock/lap)%1;
    const phase=cycle*TAU,swing=cos(phase-.71);
    // Their eyes stay on Lu while their feet are already turning for the gate.
    const glance=retreat?1-smooth(t,.123,.346+.06*(variant%3)):0;
    const bob=sin(2*phase-.74);
    const press=rising?smooth(u,.105,.207)*(1-smooth(u,.614,.743)):0;
    if(rising)sample(scrambleKeys,u);
    else sample(stumbleKeys,Math.min(t,.59));
    hip.position.set(side*mix(frame[1],.041*swing,race),mix(frame[2],.761-.038*bob,race)+.034*climb,
      mix(frame[3],0,race)).divide(mesh.scale);
    hip.rotation.set(frame[4],0,0);
    const pitch=mix(frame[5],(arriving?.314-.078*climb:.431+.084*climb)+.048*bob,race);
    const turn=side*mix(frame[6],(arriving?.082:.296)*swing,race)+.326*glance;
    const bank=side*mix(frame[7],.078*sin(phase),race);
    trunk.setFromEuler(angles.set(pitch,turn,bank));
    inverse.copy(hip.quaternion).invert();
    body.quaternion.copy(inverse).multiply(trunk);
    fromTrunk.copy(trunk).invert();
    head.position.set(0,.698,.023);
    head.rotation.set(mix(frame[8],-.677*pitch,race),mix(frame[9]*side,-.86*turn,race)+1.201*glance,-.36*bank);
    if(arriving){
      // A light diagonal across both hands leaves the knees clear on descent.
      weapon.position.set(-.043+.037*side*swing,.262-.029*bob,.339+.021*bob);
      axis.set(.795,.326+.071*bob,.521-.113*side*swing).normalize();
      weapon.quaternion.setFromUnitVectors(up,axis);
      weapon.scale.setScalar(1);
    }else weapon.scale.setScalar(.00001);
    for(const s of sides){
      const lead=s===side;
      base.set(s*.098,0,0);
      let toe,heel,reach;
      if(rising){
        const i=lead?16:18;
        reach=frame[i];toe=frame[i+1];heel=onGround(toe);
      }else{
        // One short catching step, followed by a longer one. Measure against
        // the same 2.15 m/s as the route so neither planted foot skates.
        const beat=Math.min(.59,t);
        const step=lead?smooth(beat,.237,.59):smooth(beat,0,.253);
        reach=(lead?mix(.194,1.625,step):mix(-.163,.886,step))-2.15*beat;
        toe=(lead?.346:.509)*sin(PI*step);
        heel=onGround(toe)+(lead?.071:.12)*sin(PI*step);
        const k=(cycle+(lead?0:.5))%1;
        const air=sat((k-.301)/.699),arc=sin(PI*air);
        const length=arriving?.07465*(4.62-.13*(a.trailSlot||0)):retreat?.5*lap*.301*4.3:.361;
        const stretch=k<.301?length*(1-2*k/.301):mix(-length,length,smooth(air,0,1))-.143*sin(TAU*air);
        const angle=.353*smooth(k,.173,.318)*(1-smooth(k,.38,.877))+.41*arc;
        reach=lead&&t>=.59?stretch:mix(reach,stretch,race);
        heel=mix(heel,onGround(angle)+.24*sin(PI*air**.793),race);
        toe=mix(toe,angle,race);
        if(steps){
          const yaw=a.yaw||0;
          const onStone=depth-reach*cos(yaw)+(arriving?.05:.102)+s*.118*sin(yaw);
          const ramp=1.5*sat((onStone+.19)/4);
          heel+=mix(tread(onStone),ramp,smooth(arc,0,.42))-rise;
        }
      }
      footTarget.set(s*(rising?.162:mix(.162,.118,race)),heel,reach).divide(mesh.scale).sub(hip.position);
      delta.subVectors(footTarget,base).clampLength(.123,.809);
      // Keep the knee in front as the ankle slips under the seated body.
      // The bend direction follows the shin through the near-folded pose.
      pole.set(s*.194*delta.length(),delta.z,-delta.y).applyQuaternion(inverse);
      target.copy(base).add(delta.applyQuaternion(inverse));
      const foot=bones['foot'+s];
      solve(bones['thigh'+s],bones['shin'+s],foot,base,target,pole,.405,.405);
      bones['robe'+s].quaternion.copy(bones['thigh'+s].quaternion).slerp(hand.identity(),.13);
      foot.quaternion.copy(inverse).multiply(hand.setFromEuler(angles.set(toe,s*(.153-.091*race),0)));
      base.set(s*.207,.479,0);
      if(arriving){
        target.copy(weapon.position).addScaledVector(axis,s*.248);
        pole.set(s*.83,-.72,-.481);
      }else{
        armTarget.fromArray(frame,lead?10:13);armTarget.x*=side;
        const pump=s*side*swing;
        counter.set(s*(.298+.086*pump),1.008-.173*pump,.287-.393*pump);
        if(retreat){
          counter.x+=s*(.075*glance-.022);
          counter.z-=.133*s*glance;
        }
        armTarget.lerp(counter,race);
        target.copy(armTarget).divide(mesh.scale).sub(hip.position).applyQuaternion(fromTrunk);
        // Use the planted elbow pole from the start of the roll. Interpolating
        // through the line from shoulder to wrist would flip a bent arm.
        const push=lead&&rising?1-smooth(u,.61,.84):0;
        gravity.set(s*.92,-.24,-.45).applyQuaternion(fromTrunk);
        pole.set(s*(retreat?.48:.78),-.71,-.57).lerp(gravity,push);
        delta.subVectors(target,base).clampLength(.083,.62);target.copy(base).add(delta);
      }
      const palm=bones['palm'+s];
      solve(bones['arm'+s],bones['wrist'+s],palm,base,target,pole,.318,.303);
      if(arriving)palm.quaternion.copy(weapon.quaternion);
      else{
        palm.rotation.set(-.14,s*.7,s*.21);
        if(lead){
          palm.quaternion.slerp(hand.copy(fromTrunk),press);
          palm.scale.set(1+.066*press,1-.29*press,1+.31*press);
        }
      }
    }
    if(entry&&rising&&u<.148)pose.settle(u/.148);
    if(pivot){
      pose.settle(t/.135);
      // In the first turn the hands change sides rapidly. Refit the joints
      // after the blend so a cuff never moves past the fist it belongs to.
      for(const s of sides){
        const arm=bones['arm'+s],palm=bones['palm'+s];
        const leg=bones['thigh'+s],foot=bones['foot'+s];
        pole.set(s*mix(.78,.48,smooth(t,0,.135)),-.71,-.57);
        solve(arm,bones['wrist'+s],palm,arm.position,palm.position,pole,.318,.303);
        pole.set(s*.232,0,1);
        solve(leg,bones['shin'+s],foot,leg.position,foot.position,pole,.405,.405);
        bones['robe'+s].quaternion.identity().slerp(leg.quaternion,.87);
      }
    }
    return true;
  }
  pose.settle=k=>{
    if(!entry)return;
    const weight=1-smooth(k,0,1);
    for(const {b,p,q,s} of entry){
      b.position.lerp(p,weight);b.quaternion.slerp(q,weight);b.scale.lerp(s,weight);
    }
  };
  return pose;
}

// Infantry and the monks share the same weapon line and two-handed grip.
// Rows: time, hip XYZ, chest angles, shaft origin and direction, two grips,
// then forward travel and lift of the two boots (left, right). Metres.
const sentry=[0,0,.862,0,.058,-.12,.014,.124,1.088,.292,.241,.966,.099,-.155,.232,.084,-.084,0,0];
const blockRoad=[0,0,.862,0,.068,0,0,0,1.1,.306,.941,.238,.238,-.247,.247,.057,-.057,0,0];
// A high two-handed crossbar reads differently from the loosely carried
// staff. The kick folds the waist first. Only then do the feet scramble
// back under the hips and the weapon start to come down.
const crossbar=[0,.018,.773,.006,.121,.044,-.026,0,1.286,.36,.997,.079,.013,-.259,.26,.164,-.139,0,0];
const buckle=[
  crossbar,
  [.091,-.031,.716,-.068,.42,-.09,.102,-.018,1.32,.454,.94,.291,.164,-.253,.236,.31,-.066,.041,.026],
  [.183,-.055,.652,-.106,.73,-.219,.138,-.039,.95,.539,.899,.304,.244,-.234,.209,.326,-.247,.006,.088],
  [.309,-.085,.677,-.11,.579,-.221,.091,-.112,.765,.493,.851,.392,.348,-.227,.203,.18,-.29,.101,0],
  [.461,.045,.704,-.05,.692,-.127,-.046,-.08,.728,.447,.885,.371,.264,-.229,.207,.077,-.212,0,.075],
  [.612,.012,.726,-.044,.512,-.084,-.054,-.034,.827,.416,.946,.247,.205,-.232,.219,.08,-.168,0,0],
  [.789,.031,.797,.024,.342,-.117,-.033,-.011,.937,.367,.946,.23,.227,-.244,.223,.116,-.094,.033,0],
  [1,...blockRoad.slice(1)]
];
const level=[0,-.026,.782,-.027,.14,-.58,.043,-.241,1.029,.356,.123,.047,.991,-.456,.133,.188,-.179,0,0];
const raisePole=[
  level,
  [.37,-.026,.783,-.047,-.063,-.213,.049,-.091,1.382,.393,.278,.947,.165,-.334,.089,.179,-.177,0,0],
  [.76,.011,.849,-.052,-.121,-.092,.038,.018,1.737,.262,.192,.864,-.464,-.243,.063,.131,-.162,.047,0],
  [1,.015,.858,-.036,-.136,-.087,.022,.025,1.824,.068,.213,.237,-.948,-.186,.128,.143,-.159,.019,0]
];
const poleAttacks={
  thrust:[
    level,
    [.235,-.051,.746,-.076,.136,-.647,.068,-.281,.973,.216,.147,.088,.985,-.471,.172,.216,-.226,.02,0],
    [.415,-.063,.697,-.086,.187,-.755,.052,-.303,.92,.135,.156,.104,.982,-.453,.162,.221,-.247,.084,0],
    [.501,-.044,.686,.039,.231,-.785,.014,-.327,.99,.445,.196,.073,.978,-.517,.052,.332,-.261,.086,0],
    [.58,-.008,.691,.168,.293,-.768,-.037,-.32,1.036,.793,.19139,.06818,.97915,-.563,-.044,.401,-.269,0,.045],
    [.625,-.006,.677,.183,.327,-.793,-.045,-.312,1.027,.808,.187,.075,.98,-.573,-.04,.401,-.257,0,.062],
    [.745,-.021,.702,.082,.226,-.633,.012,-.304,.965,.403,.181,.046,.982,-.515,.086,.372,-.138,.004,.069],
    [.844,-.043,.741,-.019,.172,-.517,.039,-.28,.968,.209,.146,.085,.986,-.457,.143,.261,-.14,.069,0]
  ],
  sweep:[
    blockRoad,
    [.23,.033,.759,-.05,.129,.635,-.047,.394,1.075,.306,.893,.132,-.433,-.303,.195,.101,-.15,0,0],
    [.386,.052,.718,-.061,.115,.907,-.126,.434,1.049,.209,.74,.097,-.665,-.378,.143,.137,-.155,.043,0],
    [.497,.029,.703,.045,.138,.24,-.035,.087,1.127,.531,.946,.026,.323,-.42,.064,.229,-.195,.072,0],
    [.58,-.039,.737,.123,.199,-.705,.047,-.273,1.165,.649,.287,-.101,.953,-.476,-.081,.284,-.196,0,.024],
    [.683,-.078,.702,.098,.165,-1.067,.115,-.569,1.062,.422,-.237,-.183,.954,-.461,-.115,.284,-.081,0,.063],
    [.811,-.032,.784,.047,.111,-.57,.056,-.347,.991,.461,.306,-.285,.908,-.355,.016,.218,-.073,.018,0]
  ],
  chop:[
    [.405,...raisePole.at(-1).slice(1)],
    [.47,-.004,.832,.028,.002,-.063,-.014,.012,1.751,.278,.118,.914,-.387,-.199,.078,.253,-.175,.144,0],
    [.532,-.005,.741,.073,.172,-.201,-.044,-.196,1.478,.601,.223,.408,.885,-.44,-.088,.34,-.224,.102,.014],
    [.58,-.019,.684,.155,.353,-.376,-.05,-.307,1.184,.673,.18361,-.29545,.93755,-.505,-.085,.395,-.254,0,.031],
    [.662,-.039,.605,.171,.501,-.412,-.094,-.325,1.044,.637,.189,-.582,.791,-.457,-.061,.395,-.252,0,.059],
    [.762,-.045,.631,.159,.474,-.425,-.092,-.309,1.038,.64,.193,-.562,.804,-.428,-.051,.395,-.225,0,.031],
    [.875,-.039,.721,.033,.248,-.514,-.034,-.286,.983,.491,.206,-.211,.956,-.391,.061,.283,-.147,.075,.003]
  ]
};

// Secondary weight shifts only. Both hands keep the original shaft, grip,
// target and timing. Never accumulate these offsets into the guard pose.
function loadAndSettle(pose,u,move,weight) {
  const chop=move==='chop',sweep=move==='sweep';
  const load=smooth(u,.04,.29)*(1-smooth(u,.35,.535));
  const follow=smooth(u,.61,.685)*(1-smooth(u,.708,.886));
  const settle=smooth(u,.764,.879)*(1-smooth(u,.89,1));
  const rear=weight*load,front=weight*follow;
  // The hips draw back before a thrust. On the sweep the ribs open to
  // show the full wind-up. Catch the falling weight before raising the pole.
  pose[1]+=(sweep?.031:-.019)*rear-(sweep?.026:.01)*front;
  pose[2]-=(chop?.014:.031)*rear+(chop?.021:.014)*front+.018*settle*weight;
  pose[3]-=.023*rear-.018*front;
  pose[4]+=(chop?-.057:.031)*rear+(chop?.053:.032)*front-.026*settle*weight;
  pose[5]+=(sweep?.117:chop?.056:-.064)*rear-(sweep?.078:.017)*front;
  pose[6]+=(sweep?-.045:.034)*rear+(sweep?.035:-.012)*front;
}

// The staff passes flat across the chest. Mixing X first, then solving
// for the other two components gives the wrong pole when Z crosses zero.
// Work in azimuth and elevation between the two existing keyed directions.
function sweepAngles(key,impact){
  const x=impact?-key[7]/.95:key[10]
  const scale=Math.sqrt(1-x*x)/Math.hypot(key[11],key[12])
  return [Math.atan2(key[12]*scale,x),Math.asin(key[11]*scale)]
}
const sweepLoad=sweepAngles(poleAttacks.sweep[2],false)
const sweepTarget=sweepAngles(poleAttacks.sweep[4],true)
function monkSweep(pose,u){
  const keys=poleAttacks.sweep,a=keys[2],b=keys[3],c=keys[4]
  if(u<=a[0]||u>=c[0])return
  const span=c[0]-a[0],phase=(u-a[0])/span
  const early=u<b[0],from=early?a:b,to=early?b:c
  const dt=to[0]-from[0],k=(u-from[0])/dt
  // Carry trunk speed through the passing pose. Avoid overshooting a
  // local extremum, e.g. the leading knee at the top of its lift.
  for(let i=1;i<pose.length;i++){
    if(i>=10&&i<=12)continue
    const left=(b[i]-a[i])/(b[0]-a[0]),right=(c[i]-b[i])/(c[0]-b[0])
    const tangent=left*right>0?2*left*right/(left+right):0
    const start=early?0:tangent,finish=early?tangent:i>=15?0:.76*right
    pose[i]=mix(from[i],to[i],k*k*(3-2*k))+dt*k*(1-k)*(start*(1-k)-finish*k)
  }
  // Initiate the turn with the hips and ribs. The far end of the stick
  // trails the hands, then runs through without a vertical flick.
  const drive=sin(PI*phase)**2
  pose[1]-=.013*drive
  pose[3]+=.018*drive
  pose[5]-=.104*drive
  const arc=phase*phase*(2.36-1.36*phase)
  const yaw=mix(sweepLoad[0],sweepTarget[0],arc),rise=mix(sweepLoad[1],sweepTarget[1],arc)
  pose[10]=cos(yaw)*cos(rise);pose[11]=sin(rise);pose[12]=sin(yaw)*cos(rise)
}

// The patrol monk gathers a short wooden pole with both hands. The tip
// rolls behind him while the rear foot loads. The elbows fold before the
// forward step opens them out. Preserve the original contact and recovery.
const monkLift=[
  [0,...level.slice(1)],
  [.142,-.026,.783,-.047,-.063,-.213,.049,-.091,1.382,.393,.278,.947,.165,-.334,.089,.179,-.177,0,0],
  [.239,.006,.842,-.05,-.116,-.105,.036,.006,1.698,.243,.196,.852,-.48,-.236,.076,.14,-.162,.043,0],
  [.353,.017,.868,-.041,-.165,-.115,.031,-.017,1.753,.069,.238,.26,-.931,-.17,.124,.135,-.158,.081,0],
  [.405,.013,.86,-.027,-.136,-.098,.018,-.01,1.766,.089,.2,.359,-.903,-.162,.129,.153,-.16,.106,0],
  [.47,-.004,.832,.028,.002,-.063,-.014,-.014,1.719,.315,.087,.94,-.304,-.221,.068,.253,-.175,.144,0],
  [.532,-.005,.741,.073,.172,-.201,-.044,-.196,1.478,.601,.211,.408,.885,-.44,-.088,.34,-.224,.102,.014],
  [.58,-.019,.684,.155,.353,-.376,-.05,-.307,1.184,.673,.307/.95,-.29545,.93755,-.505,-.085,.395,-.254,0,.031]
].map(key=>{
  key[11]=Math.atan2(key[11],key[12])
  return key
})
// The middle file enters with the long spear already overhead. On a
// second pass he starts down at guard. Both routes meet above his helmet
// before the forward stride. The longer blade needs room to turn earlier.
const fallingSpear=[
  [.305,.021,.859,-.054,-.153,-.159,.029,-.006,1.743,.072,.236,.397,-.885,-.158,.128,.139,-.172,.044,0],
  [.376,.011,.849,-.025,-.101,-.135,.018,-.008,1.753,.174,.187,.727,-.66,-.161,.108,.187,-.168,.118,0],
  [.439,-.005,.818,.022,.006,-.116,.003,-.054,1.696,.329,.138,.96,-.222,-.238,.058,.254,-.188,.14,0],
  [.502,-.014,.766,.077,.122,-.208,-.039,-.159,1.527,.522,.143,.754,.641,-.352,-.016,.34,-.219,.117,.012],
  [.546,-.019,.718,.12,.256,-.315,-.053,-.248,1.345,.634,.165,.21,.963,-.458,-.078,.378,-.242,.046,.025],
  poleAttacks.chop[3]
]
function spearAngles(keys){
  return keys.map(row=>{
    const k=row.slice()
    k[10]/=Math.hypot(k[10],k[11],k[12])
    k[11]=Math.atan2(k[11],k[12])
    return k
  })
}
const spearRise=spearAngles([
  level,
  [.118,-.027,.79,-.061,-.048,-.235,.049,-.136,1.418,.371,.262,.887,.382,-.31,.094,.176,-.179,0,0],
  [.204,.008,.848,-.058,-.106,-.115,.04,.012,1.708,.247,.203,.882,-.425,-.213,.079,.139,-.163,.032,0],
  ...fallingSpear
])
const spearHigh=spearAngles([
  [0,...raisePole.at(-1).slice(1)],
  [.17,.025,.845,-.065,-.166,-.164,.054,-.008,1.747,.064,.252,.172,-.952,-.158,.137,.131,-.184,.016,0],
  ...fallingSpear
])
function chopCurve(pose,u,keys){
  let j=1
  while(j<keys.length-1&&u>keys[j][0])j++
  const a=keys[j-1],b=keys[j],dt=b[0]-a[0]
  const t=sat((u-a[0])/dt)
  const left=keys[j-2],right=keys[j+1]
  // Let the wrist pass through the intermediate poses. Reverse the pole
  // once at the top and carry its speed right up to the impact hold.
  for(let i=1;i<pose.length;i++){
    if(i===12)continue
    const m=(b[i]-a[i])/dt
    const pre=left?(a[i]-left[i])/(a[0]-left[0]):m
    const post=right?(right[i]-b[i])/(right[0]-b[0]):i>14?0:m
    const m0=pre*m>0?2*pre*m/(pre+m):0
    const m1=post*m>0?2*post*m/(post+m):0
    pose[i]=mix(a[i],b[i],t*t*(3-2*t))+dt*t*(1-t)*(m0*(1-t)-m1*t)
  }
  const radius=Math.sqrt(1-pose[10]**2),pitch=pose[11]
  pose[11]=radius*sin(pitch)
  pose[12]=radius*cos(pitch)
}

function poleFighter(mesh,bones,soldier,variant){
  const {hip,body,head,weapon}=bones;
  const guard=soldier?level:blockRoad,pose=guard.slice(),start=guard.slice();
  const axisLocal=new V(),origin=new V(),rotation=new T.Euler(0,0,0,'YXZ');
  const fallback=soldier?'thrust':['chop','sweep','thrust'][Math.abs(variant)%3];
  let previous='',initialLift=0,checkedAt=null,shift=0,brokenSpear=false;
  function blend(from,to,k){
    for(let i=1;i<pose.length;i++)pose[i]=mix(from[i],to[i],k);
  }
  function sample(keys,u){
    let j=1;
    while(j<keys.length&&u>keys[j][0])j++;
    const from=keys[j-1],to=keys[j]||guard;
    const k=sat((u-from[0])/((to[0]||1)-from[0]));
    const passing=from[0]>.35&&to[0]>.45&&to[0]<=.58;
    blend(from,to,passing?k:k*k*(3-2*k));
  }
  // Contact points along the formation's actual two advances. A boot stays
  // in world space through stance. Only the unweighted leg passes the other.
  function marchStep(a,u){
    const distance=a.group===2?2.88:3.38;
    const travel=a.muster?sat(Math.hypot(a.x-a.muster.x,a.z-a.muster.z)/distance):u*u*(3-2*u);
    const left=smooth(travel,.173,.419),pass=smooth(travel,.663,.935);
    const right=smooth(travel,.023,.166),next=smooth(travel,.415,.656),close=smooth(travel,.915,.991);
    blend(level,level,0);
    pose[15]=mix(mix(.188,distance*.541,left),distance+.188,pass)-distance*travel;
    pose[16]=mix(mix(mix(-.179,distance*.292,right),distance*.785,next),distance-.179,close)-distance*travel;
    pose[17]=.146*(sin(PI*left)+sin(PI*pass));
    pose[18]=.136*(sin(PI*right)+sin(PI*next))+.091*sin(PI*close);
    const wave=sin(PI*travel);
    const support=pose[17]+pose[18];
    pose[2]+=(.388*support-.059*wave);
    pose[4]+=.115*wave;
    pose[5]+=.079*(pose[16]-pose[15]+.367)*wave;
    pose[8]+=.173*support-.033*wave;
    pose[9]+=.046*wave;
  }
  function lungeStep(a,u){
    const lunge=a.lunge,advance=lunge.advance-(lunge.catch||0);
    if(!(advance>.13))return;
    // Close the trailing boot before the leap. Its toe pushes off first,
    // the front sole catches the weight and stays put until the withdrawal.
    const weight=smooth(advance,.13,.741);
    const travel=advance*(smooth(u,.24,.58)-.48*smooth(u,.68,1));
    const lead=smooth(u,.342,.58),recover=smooth(u,.701,.888);
    const brace=smooth(u,.137,.347),jump=smooth(u,.408,.642),step=smooth(u,.887,1);
    const forward=advance+(a.chop?.395:.401);
    const left=mix(mix(.188,forward,lead),.52*advance+.188,recover);
    const toe=mix(-.179,.314*advance-.096,brace);
    const right=mix(mix(toe,advance-.297,jump),.52*advance-.179,step);
    pose[15]=mix(pose[15],left-travel,weight);
    pose[16]=mix(pose[16],right-travel,weight);
    pose[17]=mix(pose[17],.146*sin(PI*lead)+.102*sin(PI*recover),weight*smooth(u,0,.12));
    pose[18]=mix(pose[18],.116*sin(PI*brace)+.131*sin(PI*jump)+.077*sin(PI*step),weight);
  }
  function pace(a,raised){
    const stride=a.pace;
    const front=stride.z,side=stride.x;
    const wave=sin(stride.phase),strideX=cos(stride.phase);
    const amp=sat(.8*stride.v),roll=wave*amp;
    const depth=sat(Math.abs(front)*.67);
    const width=sat(Math.abs(side)*.81);
    const lunge=.122*front*strideX;
    shift=.075*Math.sign(side)*width*strideX;
    pose[1]+=.037*roll;
    pose[2]+=(.034*wave*wave-.03)*amp;
    pose[4]+=.017*front;
    pose[5]+=.061*strideX*amp;
    pose[6]+=.041*roll;
    pose[7]+=.031*roll;
    pose[8]+=(.027*wave*wave-.017)*amp;
    pose[9]+=.019*strideX*amp;
    pose[15]=mix(pose[15],.079,depth)+lunge;
    pose[16]=mix(pose[16],-.079,depth)-lunge;
    pose[17]=(.096*depth+.074*width)*Math.max(0,-wave);
    pose[18]=(.096*depth+.074*width)*Math.max(0,wave);
    if(!raised)return;
    // Give each blocked stroke a distinct line of resistance, keeping
    // grip offsets fixed in the shaft's frame through the recoil.
    const b=a.bar;
    if(!b)return;
    const f=smooth(b.t,0,.064)*(1-smooth(b.t,.092,.348));
    const load=(.37+.89*b.push)*f;
    const hook=b.kind==='hook'||b.kind==='swing',low=b.kind==='stamp';
    pose[2]-=(low?.184:.099)*load;
    pose[3]-=.106*load;
    pose[4]+=(low?.132:-.227)*load;
    pose[5]+=hook?.34*load:0;
    pose[6]-=hook?.176*load:0;
    pose[7]+=hook?.174*load:0;
    pose[8]-=(low?.34:.068)*load;
    pose[9]-=.181*load;
    pose[11]+=(hook?-.43:.125)*load;
    pose[12]-=hook?.337*load:0;
    pose[16]-=.143*load;pose[18]+=.081*load;
  }
  return (a,u)=>{
    const action=a.action||'idle',t=a.t||0;
    const attack=action==='attack',ready=action==='ready',march=action==='march',walk=action==='walk';
    const raised=action==='guard'&&!a.evade;
    const broken=action==='stagger';
    const moving=walk&&a.pace;
    shift=0;
    if(a.unarmed||(!attack&&!raised&&!broken&&!moving&&(!soldier||(!ready&&!march&&!walk&&action!=='idle')))){
      previous='';return false;
    }
    if(previous!==action){
      const from=previous?pose:soldier?sentry:guard;
      for(let i=1;i<pose.length;i++)start[i]=from[i];
      brokenSpear=soldier&&broken&&a.lastStrike==='kick'&&!a.pull;
      if(attack)initialLift=sat(a.lift||0);
      checkedAt=null;
    }
    const move=a.move||(a.chop?'chop':fallback);
    if(attack){
      const clock=u;
      // A 30 Hz tick can land just beyond the collision time. Keep the
      // contact pose through that sample, before the missed blow falls low.
      if(u>.58)u=.58+.42*sat((u-.608)/.392);
      const lifting=!soldier&&move==='chop'&&u<.58;
      if(lifting)chopCurve(pose,u,monkLift);
      else if(soldier&&move==='chop'&&u<.58){
        chopCurve(pose,u,initialLift>.5?spearHigh:spearRise)
      }else sample(poleAttacks[move]||poleAttacks.thrust,u);
      // The wooden staff is shorter. Steer its tip, leaving the rear grip
      // beside the hip instead of aiming with an invisible spear extension.
      if(!lifting&&(!soldier||move==='sweep')){
        const align=smooth(u,move==='sweep'?.537:.412,.579)*(1-smooth(u,.61,.735));
        const x=mix(pose[10],-pose[7]/(soldier?1.672:.95),align);
        const ratio=Math.sqrt((1-x*x)/(pose[11]**2+pose[12]**2));
        pose[10]=x;pose[11]*=ratio;pose[12]*=ratio;
      }
      if(!soldier&&move==='sweep')monkSweep(pose,u);
      if(u<.215)blend(start,pose,smooth(u,0,.215));
      if(soldier&&a.lunge)lungeStep(a,clock);
      loadAndSettle(pose,u,move,soldier?.6:1);
    }else if(broken){
      sample(buckle,u);
      if(brokenSpear){
        // The boot kicks one end of the shaft above the helmet. The
        // front knee gives way before the back foot catches his weight.
        const jolt=smooth(t,0,.104)*(1-smooth(t,.128,.392));
        const collapse=smooth(t,.126,.396)*(1-smooth(u,.59,.899));
        pose[4]-=.37*jolt-.15*collapse;pose[5]-=.27*(jolt+collapse);
        pose[6]+=.159*collapse;pose[2]-=.078*collapse;
        pose[7]-=.128*jolt;pose[8]+=.295*jolt-.106*collapse;
        pose[10]-=.466*jolt;pose[11]+=.795*jolt-.469*collapse;
        pose[16]-=.111*jolt;pose[18]+=.119*jolt;
      }
      if(u<.087)blend(start,pose,smooth(u,0,brokenSpear?.027:.087));
    }else if(raised||moving){
      if(raised)blend(crossbar,crossbar,0);
      else if(soldier)blend(level,sentry,a.flag==='crowd'?.82:.28);
      else blend(blockRoad,sentry,a.flag==='crowd'?.22:0);
      if(a.pace)pace(a,raised);
      if(!soldier&&!raised&&a.highBlock){
        pose[8]+=.251*a.highBlock;pose[9]+=.032*a.highBlock;
        pose[11]-=.107*a.highBlock;
      }
      blend(start,pose,smooth(t,0,raised?.13:.167));
    }else if(ready){
      const lift=move==='chop'?sat(a.lift||0):0;
      sample(raisePole,lift);
      if(lift===0)blend(start,pose,smooth(t,0,.437));
    }else if(march){
      marchStep(a,u);
      if(a.checked){
        checkedAt??=t;
        blend(pose,level,smooth(t-checkedAt,0,.164));
      }
    }else if(walk){
      const phase=7.92*t+variant*2.39996;
      const wave=sin(phase),stride=cos(phase);
      blend(level,sentry,.31);
      pose[2]-=.038*wave*wave;pose[4]+=.019;pose[5]+=.095*wave;
      pose[8]-=.034*wave*wave;pose[9]+=.037*stride;
      pose[15]=.232*stride;pose[16]=-.232*stride;
      pose[17]=.106*Math.max(0,-wave);pose[18]=.106*Math.max(0,wave);
      blend(start,pose,smooth(t,0,.171));
    }else{
      blend(start,sentry,smooth(t,0,.297));
      pose[8]+=.007*sin(2.67*t+.17*variant);
    }
    previous=action;
    if(!soldier&&moving&&!raised){
      // Individual guard lines: the rangy one stands up, his broader
      // partner sits into the hips. Fade to the same prescribed attack.
      const cut=Math.abs(variant)%3,k=smooth(t,0,.24);
      pose[2]-=k*[.016,.067,.034][cut];
      pose[5]+=k*[.12,-.13,.045][cut];
      pose[8]+=k*[.047,-.061,.011][cut];
      pose[11]+=k*[.13,-.29,-.114][cut];
    }
    hip.position.fromArray(pose,1).divide(mesh.scale);
    hip.quaternion.identity();
    body.quaternion.setFromEuler(rotation.set(pose[4],pose[5],pose[6]));
    head.position.set(0,.698,.023);
    head.rotation.set(.063-.67*pose[4],-.83*pose[5],-.43*pose[6]);
    inverse.copy(body.quaternion).invert();
    origin.fromArray(pose,7).divide(mesh.scale).sub(hip.position).applyQuaternion(inverse);
    axisLocal.fromArray(pose,10).normalize().divide(mesh.scale).applyQuaternion(inverse);
    weapon.position.copy(origin);
    weapon.scale.set(1,axisLocal.length(),1);
    weapon.quaternion.setFromUnitVectors(up,axis.copy(axisLocal).normalize());
    for(const s of sides){
      const left=s>0,lift=pose[left?17:18];
      base.set(s*.098,0,0);
      target.set(s*(.174+shift),.081+lift,pose[left?15:16]).divide(mesh.scale).sub(hip.position);
      delta.subVectors(target,base).clampLength(.254,.809);target.copy(base).add(delta);
      pole.set(s*.245,0,1);
      const foot=bones['foot'+s];
      solve(bones['thigh'+s],bones['shin'+s],foot,base,target,pole,.405,.405);
      bones['robe'+s].quaternion.identity().slerp(bones['thigh'+s].quaternion,.87);
      foot.rotation.set(Math.min(.429,lift*3.43),s*(left?.059:.239),0);
      base.set(s*.207,.479,0);
      target.copy(origin).addScaledVector(axisLocal,pose[left?14:13]);
      pole.set(s*.819,-.686,-.331);
      const palm=bones['palm'+s];
      solve(bones['arm'+s],bones['wrist'+s],palm,base,target,pole,.318,.303);
      palm.quaternion.copy(weapon.quaternion);
    }
    return true;
  };
}

// Lu Da's staff. Keys in actor metres: time, belt XYZ, chest angles, grip
// centre, direction towards the tip, then right and left grip distances.
const staffReady=[0,0,.904,0,.068,-.113,0,-.05,1.153,.452,.63,.655,.397,-.328,.328];
const staffActions={
  thrust:[
    staffReady,
    [.27,-.066,.769,-.089,.074,-.491,.074,-.355,1.073,.412,.265,.19,.945,-.571,.16],
    [.418,-.081,.722,-.096,.123,-.512,.057,-.398,1.081,.333,.224,.137,.964,-.602,.173],
    [.58,-.014,.736,.152,.236,-.673,-.035,-.255,1.17,1.02,.203,.082,.976,-.788,-.145],
    [.649,-.02,.733,.146,.256,-.702,-.036,-.248,1.162,1.025,.189,.064,.980,-.791,-.145],
    [.798,-.043,.792,.038,.109,-.472,.033,-.364,1.111,.595,.339,.13,.936,-.609,.025]
  ],
  sweep:[
    staffReady,
    [.235,.084,.787,-.063,.156,.725,-.057,.518,1.18,.316,.889,.103,-.446,-.309,.223],
    [.372,.079,.737,-.081,.137,.955,-.123,.555,1.145,.22,.745,.081,-.663,-.374,.172],
    [.487,.041,.709,.052,.188,.222,-.026,.091,1.199,.676,.946,.032,.323,-.469,.014],
    [.58,-.054,.758,.132,.218,-.762,.046,-.346,1.247,.695,.275,-.086,.958,-.526,-.061],
    [.692,-.097,.718,.104,.208,-1.03,.116,-.685,1.133,.475,-.251,-.152,.956,-.487,-.095],
    [.818,-.038,.767,.061,.143,-.561,.061,-.386,1.021,.531,.291,-.314,.904,-.369,.012]
  ],
  chop:[
    staffReady,
    [.239,.034,.84,-.027,-.06,.206,-.076,.095,1.722,.357,.368,.908,-.21,-.295,.206],
    [.387,.013,.907,-.044,-.133,.093,-.055,.073,2.003,.135,.229,.418,-.879,-.187,.156],
    [.465,.01,.896,-.02,-.024,.085,-.024,.041,2.008,.298,.235,.871,-.43,-.201,.111],
    [.534,.015,.781,.06,.202,-.058,-.033,-.204,1.672,.693,.261,.294,.921,-.455,-.082],
    [.58,-.02,.674,.143,.401,-.215,-.051,-.329,1.20,.71,.262,-.459,.849,-.545,-.092],
    [.654,-.011,.648,.139,.42,-.201,-.065,-.345,1.146,.729,.26,-.702,.663,-.523,-.092],
    [.815,-.048,.77,.055,.205,-.199,.03,-.294,1.109,.567,.418,-.252,.876,-.373,.097]
  ]
};

function officerStaff(mesh,bones,w){
  const {hip,body,head,weapon}=bones;
  const shaft=new V(),centre=new V(),grip=new V(),chest=new T.Matrix4();
  const freedCentre=new V(),freedAxis=new V();
  let released=false;
  const handTurn=new T.Euler();
  const previous=[0,1,2].map(()=>({p:new V(),q:new T.Quaternion(),s:new V()}));
  const pose=staffReady.slice(),ready=staffReady;
  const brace=crossGuard(pose,ready,
    [0,0,.792,-.027, .141,-.052,0, 0,1.26,.505, 1,0,0,-.348,.348],
    [0,-.035,.727,-.089, .101,-.156,.044, -.029,1.222,.373, 1,.026,0,-.348,.348],
    [0,.021,.743,.163, .311,.029,-.029, 0,1.24,1.019, 1,0,0,-.348,.348],
    [0,-.022,.828,-.08, -.143,-.261,.147, .063,1.54,.408, .797,.551,-.185,-.348,.348],
    [0,-.041,.676,-.084, .415,.368,-.155, .256,.87,.502, .866,-.49,-.252,-.348,.348]);
  function read(move,u){
    const keys=staffActions[move]||staffActions.thrust;
    let j=1;
    while(j<keys.length&&keys[j][0]<u)j++;
    const lo=keys[j-1],hi=keys[j]||ready;
    const q=(u-lo[0])/((hi[0]||1)-lo[0]);
    const k=j>2&&hi[0]>=.48&&hi[0]<=.58?q:q*q*(3-2*q);
    for(let i=1;i<pose.length;i++)pose[i]=mix(lo[i],hi[i],k);
    loadAndSettle(pose,u,move,.91);
  }
  function lock(a,t,lost){
    const k=smooth(t,0,.36),press=smooth(t,.399,.696)*(1-smooth(t,.709,1.059));
    const jerk=smooth(t,.944,1.07);
    // After release the hands travel with the retreating officer. The last
    // world-space staff position no longer anchors him to the battlefield.
    if(lost&&released){
      centre.copy(freedCentre);shaft.copy(freedAxis);
    }else{
      centre.copy(a.bind.center).sub(mesh.parent.position).applyAxisAngle(up,-(a.yaw||0));
      shaft.copy(a.bind.axis).negate().applyAxisAngle(up,-(a.yaw||0)).normalize();
      if(lost){freedCentre.copy(centre);freedAxis.copy(shaft);released=true}
    }
    pose[1]=.041*k-.087*press-.043*jerk;pose[2]=.904-.118*k-.067*press+.068*jerk;
    pose[3]=.053*k+.056*press+.032*jerk;
    pose[4]=.068+.105*k+.104*press-.109*jerk;
    pose[5]=-.113+.178*k-.178*press+.165*jerk;pose[6]=.056*k-.098*press;
    pose[7]=centre.x;pose[8]=centre.y;pose[9]=centre.z;
    pose[10]=shaft.x;pose[11]=shaft.y;pose[12]=shaft.z;
    pose[13]=-.222;pose[14]=.306;
    const reach=smooth(t,.025,.311);
    for(let i=7;i<pose.length;i++)pose[i]=mix(ready[i],pose[i],reach);
  }
  return (a,u)=>{
    const locked=a.bind&&a.action==='guard'&&!a.unarmed;
    const lost=a.bind&&a.action==='hit'&&a.unarmed;
    const attack=a.action==='attack'&&!a.unarmed;
    const bracing=!locked&&!a.unarmed&&brace(a,u);
    if(!lost)released=false;
    if(!(locked||lost||attack||bracing))return false;
    const t=a.t||0;
    if(attack){
      // Raise early, hold the rod overhead, then keep the same contact time.
      if(a.disarmReady&&a.move==='chop'&&u<.465){
        u=u<.28?.387*smooth(u,0,.28):.387+.078*smooth(u,.372,.465);
      }
      read(a.move,u);
    }else if(!bracing)lock(a,lost?1.07:t,lost);
    // When the staff comes free both palms keep travelling for a beat.
    // Catch the retreat on the rear heel, then step into the bare guard.
    const snap=lost?smooth(u,0,.219)*(1-smooth(u,.251,.772)):0;
    const plant=lost?smooth(u,.209,.467)*(1-smooth(u,.515,.934)):0;
    const reset=lost?smooth(u,.388,.989):0;
    hip.position.set(mix(pose[1]+.125*snap-.145*plant,-.032,reset),
      mix(pose[2]+.039*snap-.188*plant,.836,reset),mix(pose[3]-.264*snap,-.024,reset)).divide(mesh.scale);
    hip.quaternion.identity();
    body.position.set(0,.045,0);body.scale.set(1,1.095,1.18);
    body.rotation.set(mix(pose[4]-.333*snap+.413*plant,.037,reset),
      mix(pose[5]+.407*snap-.605*plant,-.422,reset),mix(pose[6]-.222*snap+.124*plant,.085,reset),'YXZ');
    head.position.set(0,lost?.673+.026*reset:.673,.023);
    head.scale.set(1.087,1.012,.965);
    head.rotation.set(.062-.54*body.rotation.x-.165*snap,-.92*body.rotation.y+.271*snap,-.46*body.rotation.z);
    mesh.updateMatrix();hip.updateMatrix();body.updateMatrix();
    jointSpace.multiplyMatrices(mesh.matrix,hip.matrix);
    chest.multiplyMatrices(jointSpace,body.matrix);chestSpace.copy(chest).invert();
    centre.set(pose[7],pose[8],pose[9]);shaft.set(pose[10],pose[11],pose[12]).normalize();
    weapon.position.copy(centre).applyMatrix4(chestSpace);
    // Cancel the armour's non-uniform scale along the rod so the two grips
    // coincide with the same world-space line through the entire contest.
    axis.copy(centre).add(shaft).applyMatrix4(chestSpace).sub(weapon.position);
    weapon.scale.set(1,1.12*axis.length(),1);
    weapon.quaternion.setFromUnitVectors(up,axis.normalize());
    if(lost)weapon.scale.setScalar(.00001);
    // The armoured fighter briefly lifts his leading boot during the
    // wind-up, sets it before impact, then pushes back into his guard.
    const drive=attack?smooth(u,.29,.558)*(1-smooth(u,.713,.974)):0;
    const lift=attack?sin(PI*smooth(u,.29,.558))+.68*sin(PI*smooth(u,.713,.974)):0;
    for(const s of sides){
      const rear=s<0;
      base.set(s*.098*w,0,0);
      const step=lost?sin(PI*smooth(u,rear?.08:.422,rear?.515:.911)):rear?0:lift*.56;
      const stride=rear?snap:plant;
      target.set(s*(.26+.078*step),.091+.147*step,s*.155-.064*stride-.091*step+.025*s*reset+(rear?0:.136*drive))
        .divide(mesh.scale).sub(hip.position);
      if(bracing)pushStep(a,u,s,mesh.scale.z,target);
      delta.subVectors(target,base).clampLength(.249,.758);target.copy(base).add(delta);
      pole.set(s*.26,0,1);
      const foot=bones['foot'+s];
      solve(bones['thigh'+s],bones['shin'+s],foot,base,target,pole,.379,.379);
      bones['thigh'+s].scale.y*=.379/.405;bones['shin'+s].scale.y*=.379/.405;
      bones['robe'+s].quaternion.identity().slerp(bones['thigh'+s].quaternion,.87);
      foot.rotation.set(.413*step,s*.18+(rear?-.13:0)*drive,0);
      base.set(s*.207*w,.479,0);
      grip.copy(centre).addScaledVector(shaft,pose[rear?13:14]);
      if(lost){
        const ready=mirror[rear?0:1][0];
        grip.x+=s*(.346*snap+.158*plant);
        grip.y+=(rear?.377:.261)*snap-.392*plant;
        grip.z-=.468*snap+.163*plant;
        grip.lerp(target.fromArray(ready,6),reset);
      }
      target.copy(grip).applyMatrix4(chestSpace);
      pole.set(s*.78,-.71,-.57);
      const palm=bones['palm'+s];
      if(lost){
        delta.subVectors(target,base).clampLength(.09,.628);target.copy(base).add(delta);
      }
      solve(bones['arm'+s],bones['wrist'+s],palm,base,target,pole,.318,.303);
      palm.quaternion.copy(weapon.quaternion);
      if(lost){
        palm.quaternion.slerp(inverse.setFromEuler(handTurn.set(-.45,s*.72,-s*.32)),smooth(u,.01,.39));
        if(reset>0){
          // Let the elbow fold into the very same guard that will own the
          // next frame, rather than popping from shaft IK to fist IK.
          const chain=[bones['arm'+s],bones['wrist'+s],palm];
          for(let i=0;i<3;i++){
            const {p,q,s}=previous[i],bone=chain[i];
            p.copy(bone.position);q.copy(bone.quaternion);s.copy(bone.scale);
          }
          mirrorArm(bones,s,0,0,0,0);
          for(let i=0;i<3;i++){
            const {p,q,s}=previous[i],bone=chain[i];
            bone.position.lerp(p,1-reset);bone.quaternion.slerp(q,1-reset);bone.scale.lerp(s,1-reset);
          }
        }
      }
    }
    return true;
  };
}

// Start at the actual end of Lu Da's exchange. The last frame is exactly the
// resting pose used by the collar lift, even if the player arrives late.
function rivalFall(bones,w){
  const {hip,body,head}=bones;
  const start=joints.map(k=>({bone:bones[k],p:new V(),q:new T.Quaternion(),s:new V()}));
  const atRest=new V(),heel=new V(),restRotation=new T.Quaternion();
  let active=false;
  function capture(dropping){
    if(dropping&&!active)for(const {bone,p,q,s} of start){
      p.copy(bone.position);q.copy(bone.quaternion);s.copy(bone.scale);
    }
    active=dropping;
  }
  function sample(u,kind){
    if(u>=1)return;
    const side=kind==='hook'||kind==='stamp'?-1:1;
    const buckled=kind==='kick'||kind==='stamp';
    const dip=smooth(u,.03,.265),seat=smooth(u,.218,.641),back=smooth(u,.242,.766);
    const brace=sin(PI*smooth(u,.025,.743)),spread=sin(PI*smooth(u,.026,.985));
    const bounce=sin(PI*smooth(u,.746,.98));
    const settle=1-smooth(u,.645,.991);
    atRest.copy(hip.position);restRotation.copy(hip.quaternion);
    hip.position.set(side*.059*brace,mix(mix(.747,buckled?.497:.611,dip),atRest.y,seat)+.008*bounce,
      mix(-.109*dip,atRest.z,seat));
    hip.rotation.set(-.262*dip-1.308*back-.062*bounce,side*.184*brace,side*.088*brace);
    body.rotation.x+=.205*brace+.101*bounce;
    body.rotation.y+=side*(kind==='swing'?.52:.264)*brace;
    body.rotation.z+=side*.085*brace;
    head.rotation.x+=-.39*brace+.204*bounce;
    head.rotation.y-=side*.38*spread;
    head.rotation.z+=side*.15*spread;
    inverse.copy(hip.quaternion).invert();
    for(const s of sides){
      base.set(s*.098*w,0,0);
      const foot=bones['foot'+s];
      heel.copy(foot.position).applyQuaternion(restRotation).add(atRest);
      target.set(s*.232,.081+(buckled&&s===side?.079:0)*brace,s*.139)
        .lerp(heel,smooth(u,.102,.784)).sub(hip.position).applyQuaternion(inverse);
      delta.subVectors(target,base).clampLength(.235,.808);
      target.copy(base).add(delta);
      pole.set(s*(.26+.13*brace),0,1);
      solve(bones['thigh'+s],bones['shin'+s],foot,base,target,pole,.405,.405);
      bones['robe'+s].quaternion.identity().slerp(bones['thigh'+s].quaternion,.87);
      foot.rotation.x+=.18*settle+.281*brace;
      const palm=bones['palm'+s];
      base.set(s*.207*w,.479,0);
      target.copy(palm.position).lerp(delta.set(s*.601,.334+.097*side*s,.148),spread);
      pole.set(s*.95,-.45,-.19);
      solve(bones['arm'+s],bones['wrist'+s],palm,base,target,pole,.318,.303);
      palm.rotation.z+=s*.39*spread;
    }
    const startWeight=1-smooth(u,0,.255);
    if(startWeight>0)for(const {bone,p,q,s} of start){
      if(bone===bones.weapon&&s.x>.001)continue;
      bone.position.lerp(p,startWeight);bone.quaternion.slerp(q,startWeight);bone.scale.lerp(s,startWeight);
    }
  }
  return {capture,sample};
}

// A single blend shape lifts one corner of the clay mouth, pulls up the
// matching cheek and narrows the eyes. Each instance owns its own weight.
function sculptSmirk(geo){
  const {position,skinIndex}=geo.attributes;
  const shift=new T.BufferAttribute(new Float32Array(position.count*3),3);
  const head=joints.indexOf('head');
  for(let i=0;i<position.count;i++){
    if(skinIndex.getX(i)!==head)continue;
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const side=Math.abs(x),front=smooth(z,.068,.098);
    const corner=smooth(side,.007,.041)*(1-smooth(side,.043,.083));
    const cheek=corner*(1-smooth(Math.abs(y+.067),.01,.044))*front;
    const eye=(1-smooth(Math.abs(y-.005),.006,.017))*smooth(side,.023,.04)*front;
    shift.setXYZ(i,.009*Math.sign(x)*cheek,
      cheek*(x>0?.023:.013)-eye*(y-.005)*.53,.004*cheek);
  }
  geo.morphTargetsRelative=true;
  geo.morphAttributes.position=[shift];
}

// Relaxed and startled poses share the same pupil and nose anchors. The
// lower jaw carries the beard with it, while the upper teeth stay fixed.
function fearShape(geo,masks){
  const {position,skinIndex}=geo.attributes
  const layer=()=>new T.BufferAttribute(new Float32Array(position.count*3),3)
  const shift=layer(),shut=layer(),wince=layer(),look=layer()
  const bell=(x,r)=>Math.exp(-(x*x)/(r*r))
  for(let i=0;i<position.count;i++){
    if(skinIndex.getX(i)!==joints.indexOf('head'))continue
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i),side=Math.abs(x)
    const front=smooth(z,.042,.096)
    const jaw=smooth(-y,.073,.104)*(1-smooth(side,.026,.094))*front
    const brow=smooth(y,.015,.025)*(1-smooth(y,.04,.053))*(1-smooth(side,.024,.082))*front
    const cheek=bell(y+.035,.023)*bell(side-.062,.032)*front
    const fold=bell(y-.036,.018)*bell(side-.023,.032)*front
    shift.setXYZ(i,.002*jaw,.018*jaw-.005*brow,.001*jaw)
    wince.setXYZ(i,-.002*fold*Math.sign(x),.005*cheek-.004*fold,.003*cheek+.001*fold)
  }
  for(const [start,end] of masks.orbs)for(let j=start;j<end;j++){
    shift.setXYZ(j,0,0,0)
    wince.setXYZ(j,0,0,0)
  }
  for(const [j,dy,dz] of masks.rim){
    shift.setXYZ(j,0,0,0)
    wince.setXYZ(j,0,0,0)
    shut.setXYZ(j,0,dy,dz)
  }
  for(const [start,end,s] of masks.pupils)for(let j=start;j<end;j++){
    const t=(s*position.getX(j)-.043)/.026
    const dx=-.0041,du=s*dx/.026
    look.setXYZ(j,dx,.00184,-.0098*du-.0153*du*(2*t+du))
  }
  for(const [start,end] of masks.brows)for(let j=start;j<end;j++){
    const x=position.getX(j),pull=1-smooth(Math.abs(x),.014,.085)
    wince.setXYZ(j,-Math.sign(x)*.003*pull,-.0078*pull,.0008)
    shift.setXYZ(j,0,-.005*pull,.0003*pull)
  }
  // Relight the new folded eyelid without changing the rest of the head.
  const closed=geo.clone(),pos=closed.attributes.position
  for(const [j,dy,dz] of masks.rim)pos.setXYZ(j,pos.getX(j),pos.getY(j)+dy,pos.getZ(j)+dz)
  closed.computeVertexNormals()
  const slope=layer(),n=closed.attributes.normal,base=geo.attributes.normal
  for(const [j] of masks.rim)slope.setXYZ(j,n.getX(j)-base.getX(j),n.getY(j)-base.getY(j),n.getZ(j)-base.getZ(j))
  const still=layer()
  geo.morphTargetsRelative=true
  geo.morphAttributes.position=[shift,shut,wince,look]
  geo.morphAttributes.normal=[still,slope,still,still]
}

// Drag on the tassel is driven by the socket's actual world velocity.
// Resolve gravity and lag in shaft space. Each lock can open away from
// the shaft, or stream around its side, but cannot fold through the wood.
function spearSilk(bones){
  const weapon=bones.weapon
  const parts=Array.from({length:locks},(_,i)=>{
    const a=TAU*i/locks,x=sin(a),z=cos(a)
    return {x,z,base:bones['silk'+2*i],tip:bones['silk'+(2*i+1)],
      root:new V(x*.034,1.342,z*.034),joint:new V(x*.042,1.257,z*.042),
      length:.94+.12*sin(7*i+1)}
  })
  const pin=new V(),last=new V(),force=new V(),v=new V()
  const dir=new V(),inner=new V(),outer=new V(),q=new T.Quaternion()
  const spring=(w,damping)=>{
    const p=new V(),speed=new V(),a=new V()
    return (goal,dt,init)=>{
      if(init){speed.setScalar(0);return p.copy(goal)}
      // A fixed upper bound on the step keeps the two bends stable when
      // the render cadence changes during the charge.
      const n=Math.ceil(dt*180),h=dt/n
      for(let i=0;i<n;i++){
        a.subVectors(goal,p).multiplyScalar(w*w).addScaledVector(speed,-2*damping*w)
        speed.addScaledVector(a,h)
        p.addScaledVector(speed,h)
      }
      return p
    }
  }
  const stem=spring(58,.73),tail=spring(36,.61)
  let owner,active=false
  function aim(part,f,bone,pivot,k,base){
    const {x,z,length}=part
    const outward=f.x*x+f.z*z
    const lateral=f.x*z-f.z*x
    const spread=Math.max(-.008,Math.min(1.18,k*length*(.15+.75*outward+.24*f.y)))
    const curl=k*.66*Math.tanh(lateral)
    dir.set(spread*x+curl*z,-1,spread*z-curl*x).normalize()
    bone.quaternion.setFromUnitVectors(down,dir)
    if(base)bone.quaternion.premultiply(q.copy(base.quaternion).invert())
    bone.position.copy(pivot).applyQuaternion(bone.quaternion).negate().add(pivot)
  }
  return (a,dt)=>{
    if(weapon.scale.y<.05){active=false;return}
    if(active&&owner===a.id&&!(dt>0))return
    weapon.localToWorld(pin.set(0,1.35,0))
    const reset=!active||a.id!==owner||!(dt>0)||dt>.09||last.distanceToSquared(pin)>2.25
    if(reset)v.setScalar(0)
    else v.subVectors(pin,last).multiplyScalar(1/dt).clampLength(0,28)
    last.copy(pin);owner=a.id;active=true
    // Along the pole, a thrust flattens the tufts. The return opens them.
    force.copy(v).multiplyScalar(-.096)
    force.y-=.83
    force.clampLength(0,2.45)
    inner.copy(stem(force,dt,reset))
    outer.copy(tail(inner,dt,reset))
    weapon.getWorldQuaternion(q).invert()
    inner.applyQuaternion(q)
    outer.applyQuaternion(q)
    for(const part of parts){
      aim(part,inner,part.base,part.root,.49,null)
      aim(part,outer,part.tip,part.joint,1.48,part.base)
    }
  }
}

export function createActor(kind,variant=0,hero=null) {
  const p=costume(kind,variant);
  p.portrait=p.officer&&!!hero;
  const shape=p.portrait?'luda-portrait':p.monk?kind+p.cut:kind;
  if(!shapes.has(shape)) {
    const g=sculpt();
    carveHead(g,p); carveBody(g,p); carveLimbs(g,p); carveWeapon(g,p);
    const geometry=g.result();
    if(p.blue)sculptSmirk(geometry);
    if(p.red)foldParasol(geometry,joints.indexOf('weapon'));
    if(p.butcher)fearShape(geometry,g.zhengMasks);
    shapes.set(shape,geometry);
  }
  const root=new T.Group(), bones={};
  const mesh=new T.SkinnedMesh(shapes.get(shape),p.deity?fired:(p.monk||p.soldier)?shades[Math.abs(variant)%4]:paint);
  const {deity,red,blue,officer,soldier,butcher,wood,monk,elder,w}=p;
  root.name=kind;
  root.add(mesh);
  const skeleton=new T.Skeleton((soldier?spearRig:joints).map((k,index)=>{
    const bone=new T.Bone();
    bone.name=k;
    bones[k]=bone;
    const fringe=index-joints.length
    const parent=fringe>=0?(fringe%2?bones[spearRig[index-1]]:bones.weapon):
      k==='hip'?mesh:k==='body'||/^(thigh|shin|foot|robe)/.test(k)?bones.hip:bones.body;
    parent.add(bone);
    return bone;
  }));
  mesh.bind(skeleton);
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  mesh.boundingSphere=new T.Sphere(new V(0,.84,0),2.55);
  const scale=deity?1.97:officer?1.12:butcher?1.025:elder?.975:1;
  mesh.scale.set(scale*(1+.008*sin(variant)),scale,scale);
  const {hip,body,head,weapon}=bones;
  const face=new T.Object3D(),collar=new T.Object3D();
  face.position.set(0,-.015,.119); head.add(face);
  collar.position.set(.139,officer?.511:.505,officer?.203:.12*w); body.add(collar);
  const lapel=butcher||officer?makeLapel(p,body,mesh,collar):null;
  const expression=p.portrait?fitPortrait(head,hero):null;
  const drop=officer?rivalFall(bones,w):null;
  const staff=officer?officerStaff(mesh,bones,w):null;
  const offset=(variant*2.39996)%TAU;
  const carried=monk?carriedMonk(mesh,bones,collar,offset):null;
  const impactPose=monk?monkImpact(bones,offset):null;
  const horsehair=soldier?spearSilk(bones):null
  const polearm=soldier||monk?poleFighter(mesh,bones,soldier,variant):null;
  const scramble=monk?mountainMonk(mesh,bones,variant):null;
  const guardian=deity?guardianPose(bones,red,w,offset):null;
  let lying=null,lastActor,lastMove,fearTime=0,foldAtCheck=.22;
  let winceRound=0,winceAge=10,priorFist=null,entry=null
  let crossed=false
  const floorNormal=new V();
  function pose(a,dt) {
    root.position.set(a.x??0,a.y??0,a.z??0);
    root.rotation.y=a.yaw??0;
    const action=a.action||'idle', t=a.t||0, u=sat(t/(a.duration||1));
    if(monk&&action==='roll'&&a.rest!=null)return woundedMonk(mesh,bones,a,floorNormal);
    if(blue){
      const q=a.challenge||0;
      mesh.morphTargetInfluences[0]=smooth(q,2.89,3.27)-smooth(q,3.8,4.38);
    }
    if(scramble?.(a,u))return;
    if(carried?.(a,u))return;
    if(red){
      // Capture the folds at interruption, including early player counters.
      // Reopen with the recoil instead of snapping back on the hit-stop frame.
      if(action==='stagger' && lastMove!=='stagger')foldAtCheck=mesh.morphTargetInfluences[0];
      mesh.morphTargetInfluences[0]=action==='stagger'
        ?mix(foldAtCheck,.22,smooth(t,.006,.193)):silkLift(a,action==='attack'?parasolClock(u):u);
      if(action==='guard'&&a.pushGuard)
        mesh.morphTargetInfluences[0]=mix(.22,-.67,smooth(t,0,.157)*(1-smooth(u,.85,1)));
      if(action==='shove')mesh.morphTargetInfluences[0]=mix(-.67,.22,smooth(u,.562,1));
    }
    if(guardian?.(a,u))return;
    if(polearm?.(a,u)){scramble?.settle(t/.145);return;}
    if(impactPose?.react(a,u))return;
    const attack=action==='attack', statue=action==='statue', guard=action==='guard';
    const run=action==='run', walk=action==='walk', move=run||walk;
    const dropping=officer&&action==='fall';
    drop?.capture(dropping);
    if(staff?.(a,u)){lapel(0);return}
    const fall=action==='fall'&&!dropping,rise=action==='rise',roll=action==='roll';
    const held=action==='held'||dropping, fly=action==='fly', downed=action==='down';
    const pull=action==='held'?sat(a.grabStrength??1):0;
    const ground=fall||rise||held||roll||downed||fly;
    const firm=officer&&!ground;
    const bare=firm&&a.unarmed;
    const cover=bare&&guard?smooth(t,0,.128)*(1-smooth(u,.86,1)):0;
    const block=cover&&a.blockAt!=null?sin(PI*smooth(t-a.blockAt,0,.184)):0;
    const rush=bare&&attack&&a.rush&&a.move==='drive';
    const orbit=firm&&walk&&a.orbiting?a.orbitSide:0;
    const keys=rush?rushDrive:bare&&attack?combinations[a.move]:null;
    if(!keys)priorFist=null;
    else if(priorFist!==a.move){
      entry=links[priorFist];
      priorFist=a.move;
    }
    const link=keys&&!rush&&(u<.58?entry:links[a.move]);
    const limp=roll||downed||held?1:fall?smooth(u,.1,.93):rise?1-smooth(u,.06,.8):0;
    const impact=action==='hit'||officer&&action==='stagger'?sin(PI*Math.sqrt(u)):0;
    // The fist touches the undisturbed face first. The head yields after
    // contact, with a short sideways turn then a deeper second blow.
    const second=a.round===2;
    const hit=butcher&&held&&(a.round===1||second)?sat(a.recoil||0):0;
    const recoil=hit?sin(PI*smooth(1-hit,0,second?.99:.83)):0;
    const twist=(second?1:-1)*recoil;
    // Stagger the load, never the hit. Hold contact across the first tick
    // beyond .58 so even the shortest stroke is readable during hit stop.
    const release=rush?.48:keys?releaseAt[a.move]:.4;
    const send=attack?smooth(u,release,rush?.72:.58):0;
    const wind=keys?smooth(u,0,rush?.34:release*.87)*(1-send):attack?smooth(u,0,.38)*(1-smooth(u,.39,.585)):0;
    const strike=send*(1-smooth(u,rush?.744:keys?.615:.66,keys===combinations.hook?.83:1));
    const swing=attack?smooth(u,.35,.6)*(1-smooth(u,.6,1)):0;
    const lurch=rise?sin(u*PI)*.85:0;
    const landing=fly?smooth(u,.71,1):0;
    const time=t*(orbit?9.2:run?12:elder?4.6:firm?6.25:7.2)+offset, stride=move?sin(time):0;
    const quiet=roll&&(a.settled||t>2.49);
    const breath=statue||held?0:sin(t*2.65+offset)*(soldier?1-limp:quiet?(a.slot===2||a.slot===3?.51:0):1);
    const panic=roll&&monk?turnOver(a,offset):roll?sin(t*5.1+offset):sin(offset)*landing;
    // Keep the final tableau choreographed. During combat the last contact
    // determines which area the fallen monk protects on the paving.
    const struck=monk&&roll?({swing:2,hook:5,kick:1,drive:3,punch:5,stamp:4})[a.lastStrike]:null
    const injury=a.rest??struck??(variant%6),still=a.rest!=null&&(injury===0||injury>=4)
    const ache=a.rest!=null?(a.wince||0)*(still?.46:1):Math.pow(Math.max(0,sin(t*(1.94+.17*injury)+offset)),4)
    const sideRest=[.04,-.61,.42,-.28,.12,.64][injury]
    const step=run?.327:elder?.106:wood?.298:.21;
    const baseY=(bare?.836/scale:firm?.807:.862)-(deity?.038:0)-(guard?.051*(bare?cover:1):0)-(run?.088:walk&&!elder?.034:0);
    const lyingY=held?.14:deity?.307:officer?.198:.169;
    const hipY=mix(baseY-(elder?.01:.058)*stride*stride-(bare?.091:.061)*wind-(bare?.045:.084)*strike-.046*impact,lyingY,limp)
      -lurch*.269*smooth(u,.18,.58);
    // As the monk rolls, the supporting point moves from his spine to the
    // outside of his shoulder. Lift the pelvis just enough for that change.
    const sideLift=monk&&roll?restHeight(panic)-lyingY:(panic<0?.218:.167)*panic*panic;
    hip.position.set(0,(fly?mix(.53-.19*u,lyingY,landing):hipY)+sideLift,.084*strike-.044*wind);
    // The taller officer has a longer neck-to-belt distance. Match the face
    // at the cut to the butcher without scaling his head or shoulders.
    if(held&&officer)hip.position.z=mix(.06452,.07650,pull);
    hip.rotation.set(fly?-1.57*smooth(u,0,.94):-1.57*limp,fly?2.5*u*(1-landing)+panic*.98:panic*.98,
      fly?1.8*sin(PI*u)*(1-landing):.052*stride+.123*lurch);
    body.rotation.set(held?(officer?mix(.03508,.21618,pull):mix(.091,.292,pull)-(second?.068:.033)*recoil):
      (wood?.24:elder?.119:deity?.045:.068)+.014*breath+(run?.245:0)+.19*strike-.13*wind-.39*impact+.74*lurch+.18*panic,
      held?.052*twist:.094*stride+.38*wind-.39*strike+.31*impact+.16*panic,
      held?-.038*twist:.047*stride-.12*wind+.11*swing+.157*impact-.123*lurch);
    if(roll&&monk)body.rotation.x+=.11*Math.abs(panic)+.019*breath;
    if(officer) {
      body.position.y=firm?.045:0;
      body.scale.set(1,firm?1.095:1,firm?1.18:1);
      head.scale.set(1.087,firm?1.012:1.07,firm?.965:1.07);
      if(bare){
        hip.position.x=(-.032-.057*wind+.119*strike)/scale;
        hip.position.z=(-.024-.086*wind+.14*strike)/scale;
        body.rotation.set(.037+.086*strike-.27*impact,
          -.422-.28*wind+1.185*strike+.23*impact,.085+.055*wind-.189*strike,'YXZ');
        if(cover){
          body.rotation.x+=(.105-.065*block)*cover;
          body.rotation.y+=.203*cover;
          body.rotation.z-=.066*cover;
        }
        if(keys){
          const sample=(i,rest)=>paired(keys,i,rest,wind,strike,link);
          hip.position.set(sample(0,-.032),sample(1,.836),sample(2,-.024)).divide(mesh.scale);
          body.rotation.set(sample(3,2.12)*PI/180,sample(4,-24.18)*PI/180,sample(5,4.87)*PI/180,'YXZ');
        }
        mesh.updateMatrix();hip.updateMatrix();body.updateMatrix();
        jointSpace.multiplyMatrices(mesh.matrix,hip.matrix);
        chestSpace.multiplyMatrices(jointSpace,body.matrix).invert();
      }else {
        body.rotation.order='XYZ';
        if(firm)body.rotation.y-=.113;
      }
    }
    head.position.set(0,.698,.023);
    head.rotation.set(held?mix(.055,-.19,pull)-(second?.332:.169)*recoil:statue?.168:breath*.031-.54*body.rotation.x+impact*-.23+.24*panic,
      -.68*body.rotation.y+(statue?0:.037*breath)+(second?.37:.47)*twist,-.46*body.rotation.z-.15*twist);
    if(roll){
      body.rotation.x=.045+(injury===1?.33:injury===2?.2:.05)+ache*.09
      head.rotation.x=.09+ache*.17;head.rotation.y=-.36*sideRest
    }
    if(wood){
      const yieldToLu=a.yielding||0;
      body.rotation.x=.29+.034*cos(time*2)-.064*yieldToLu;
      body.rotation.z=.048*stride-.14*yieldToLu;
      body.rotation.y=.129*stride+.087*yieldToLu;
      head.rotation.x=-.207-.105*yieldToLu+.026*breath;
      head.rotation.y+=.55*yieldToLu;
    }
    if(elder){
      // Quiet upper body. The heavy sleeves travel less than the pelvis.
      hip.rotation.z*=.28;
      body.rotation.y*=.36;
      body.rotation.z*=.32;
      head.rotation.x=.024+.022*breath+(p.attendant?.115:0);
      head.rotation.y=-body.rotation.y+.019*breath;
      if(!p.attendant){
        // Look down at the disciples in the courtyard. One blink at
        // the threshold, then lift the gaze to the man across the yard.
        if(a.id!==lastActor)crossed=false
        if(walk)crossed=true
        const settle=!walk&&crossed,look=settle?smooth(t,.245,.89):0
        const lower=walk?smooth(t,.25,1.54):settle?1:0
        head.rotation.x=.015+.119*lower-.256*look-.007*breath
        head.rotation.y=-body.rotation.y+.145*lower-.273*smooth(look,0,.77)
        head.rotation.z=-.51*body.rotation.z+.032*lower*(1-look)
        mesh.morphTargetInfluences[0]=settle?smooth(t,.142,.226)*(1-smooth(t,.248,.396)):0
        mesh.morphTargetInfluences[2]=settle?smooth(t,.18,.96):0
        mesh.morphTargetInfluences[1]=.41+.54*lower-.9*(settle?smooth(t,.32,1.05):0)
      }
    }
    if(a.challenge){
      const q=a.challenge
      head.rotation.x+=.16*sin(q*13)*(smooth(q,2.83,3.08)-smooth(q,3.58,3.98))
      head.rotation.z-=.15*(smooth(q,2.83,3.25)-smooth(q,3.58,3.98))
    }
    if(butcher&&held){
      fearTime+=dt||0;
      const fright=a.read||0, tense=smooth(fright,.54,1);
      const gasp=.075*sin(fearTime*6.1)+.048*sin(fearTime*35);
      // Keep the original face socket and head turn. A clipped breath,
      // one blink as he recognises Lu, then a separate flinch for each
      // of the two registered blows. This clock freezes on hit-stop.
      const round=a.round||0
      if(round===0){winceAge=10;winceRound=0}
      else if(round!==winceRound){winceAge=0;winceRound=round}
      else winceAge+=dt||0
      const blink=smooth(fright,.792,.858)*(1-smooth(fright,.864,.958))
      const close=1-smooth(winceAge,second?.177:.112,second?.437:.286)
      const pain=1-smooth(winceAge,second?.17:.084,second?.67:.452)
      const breathIn=1-smooth(fright,.853,.991)
      const wary=round===2?.12:round===1?.044:0
      mesh.morphTargetInfluences[0]=sat(.79-.66*tense+gasp+.18*breathIn+.79*pain)
      mesh.morphTargetInfluences[1]=sat(Math.max(blink,close)+wary*(1-close))
      mesh.morphTargetInfluences[2]=sat(.28*blink+pain+.45*wary)
      mesh.morphTargetInfluences[3]=sat((smooth(fright,.823,.956)-.36*smooth(fright,.957,1))*(1-pain)+.05*sin(fearTime*5.2))

      head.rotation.y+=.045*(1-fright)-.023*fright+.007*tense*sin(fearTime*26);
      head.rotation.x+=.052*fright+.006*tense*sin(fearTime*19);
    }
    if(butcher&&!held){
      winceAge=10;winceRound=0
      mesh.morphTargetInfluences.fill(0)
    }
    if(lapel)lapel(pull,a.palm);
    if(firm){
      head.position.y=bare?.699:.673;
      head.rotation.y=-body.rotation.y*.92;
      head.rotation.x+=.062;
    }
    const equip=(monk||soldier||deity||officer)&&!a.unarmed&&!ground&&!run;
    const wide=deity?.208:officer?.277:.247;
    const overhead=deity||(monk&&variant%3===0)||(soldier&&a.chop);
    const sweep=blue||monk&&variant%3===1||officer;
    const elevation=(red?(statue?statueElevation:.94):blue?.453:soldier?.39:officer?.72:.256)*(1-strike-wind)
      +(overhead?1.18:sweep?.28:.07)*wind+(deity?-.46:sweep?.03:.191)*strike;
    const heading=(soldier?.95:officer?.34:red&&statue?statueHeading:.23)*(1-strike-wind)+(sweep?-.375:.69)*wind+(sweep?1.81:1.43)*strike;
    axis.set(cos(elevation)*cos(heading),sin(elevation),cos(elevation)*sin(heading));
    weapon.position.set(-.11*wind-.115*strike,.258+(red?.139:0)+.015*breath+(guard?.07:0)
      +wind*(overhead?.451:.063)+strike*(deity?.026:.064),.286*w+.036*stride+(deity?.025:0)-.082*wind+.129*strike);
    if(monk&&a.highBlock&&equip){
      weapon.position.y+=.251*a.highBlock;
      weapon.position.z+=.032*a.highBlock;
      axis.lerp(pole.set(.961,.131,.244),a.highBlock).normalize();
    }
    if(firm&&!bare) {
      // The staff settles between both chests while Lu Zhishen closes in.
      const bind=guard?smooth(u,.02,.27):0;
      const heave=bind*sin(9*u);
      weapon.position.set(.065*bind+.03*wind,.187+.053*bind+.041*heave+.064*strike+.012*breath,
        .333+.073*bind+.016*stride-.117*wind+.12*strike);
      axis.lerp(pole.set(.847,-.471+.151*heave,.268),bind).normalize();
    }
    if(a.challenge){
      const q=a.challenge, lift=smooth(q,4.63,5.43),cut=smooth(q,5.68,6.04),deflect=smooth(q,6.056,6.34)
      const hold=1-smooth(q,6.57,7.39)
      const v=lift*hold
      weapon.position.lerp(pole.set(-.02+.08*cut+.13*deflect,.77-.657*cut-.16*deflect,.45+.079*cut-.19*deflect),v)
      axis.lerp(pole.set(.075+1.22*deflect,.96-1.32*cut-.84*deflect,.24+.68*cut-.62*deflect).normalize(),v).normalize()
      body.rotation.x+=.21*cut*hold
    }
    weapon.quaternion.setFromUnitVectors(up,axis);
    weapon.scale.setScalar(equip?1:.00001);
    if(firm&&equip)weapon.scale.y=.949;
    if(wood)carryLoad(weapon,time,walk,a.yielding||0)
    for(const s of sides) {
      const legLift=move?Math.max(0,s*(orbit||1)*cos(time)):0;
      const side=s*(deity?.238:firm?.26/scale:guard?.216:elder?.096:.162);
      base.set(s*.098*w,0,0);
      const knee=roll?(s===(injury%2?1:-1)?.055:.012)+ache*.05:limp*(.03+.045*(1+s*panic));
      target.set(side+s*.043*wind, mix(.081-hipY+legLift*(run?.22:.115),-.758+knee,limp),
        mix((move?stride*s*step:s*(guard?.133:.057))+s*.135*strike,.046+s*.047*panic,limp));
      if(elder&&walk&&!p.attendant){
        // Five steps over the existing 1.2 m threshold crossing.
        // Advance one foot while keeping the other fixed on the stones.
        const x=5*smooth(t,0,1.76);
        const first=s>0?0:1,k=smooth(x,first,first+1),l=smooth(x,first+2,first+3);
        const m=s>0?smooth(x,4,5):0;
        const travel=s>0?.057+(.36/.975-.057)*k+.48/.975*l+(.36/.975+.057)*m:
          -.057+(.60/.975+.057)*k+(.60/.975-.057)*l;
        target.z=travel-.24/.975*x;
        target.y=.081-hipY+.077*(sin(k*PI)+sin(l*PI)+sin(m*PI));
      }
      if(roll&&monk){
        const bend=(s*panic>0?.14:.034)*Math.abs(panic);
        target.y+=bend;target.z+=.44*bend;
        // Keep the heels on the paving while one knee folds up.
        floorNormal.copy(up).applyQuaternion(inverse.copy(hip.quaternion).invert());
        target.addScaledVector(floorNormal,(.102-hip.position.y-target.dot(floorNormal))*smooth(t,0,.35));
      }
      if(firm) {
        target.x=side-hip.position.x;
        target.z=(move&&!orbit?stride*s*.257:s*(bare?.18:.155)/scale)-hip.position.z;
        if(orbit){
          // Stay square to the player; lift the foot travelling outwards
          // and let the planted shoe pass sideways under the hip.
          target.x+=s*.154*stride/scale;
          target.y-=.034*legLift;
        }
        if(keys){
          const i=s<0?24:27;
          target.set(paired(keys,i,s*.26,wind,strike,link),paired(keys,i+1,.091,wind,strike,link),
            paired(keys,i+2,s*.18,wind,strike,link));
          if(rush){
            // Two running plants while the controller closes the gap.
            const first=smooth(u,.48,.596),second=smooth(u,.596,.72);
            const drive=first-second;
            target.z-=s*.434*drive;
            target.y+=.189*sin(PI*(s<0?first:second));
          }
          if(keys===combinations.stamp&&s>0)
            target.y+=.369*wind*strike+.139*sin(PI*smooth(u,.679,.979));
          target.divide(mesh.scale).sub(hip.position);
        }
      }
      if(fall||rise||soldier&&downed) {
        // Keep heels planted as the trunk tips. Pull one foot underneath
        // before straightening the knee and starting the uphill scramble.
        const reach=limp*.739+s*.058;
        target.set(side,.082-hipY,reach).applyQuaternion(inverse.copy(hip.quaternion).invert());
      }
      if(fly)target.set(side,mix(-.632+.18*s*sin(u*PI),-.694,landing),mix(s*.229,.046+s*.047*panic,landing));
      pole.set(s*.26,0,1);
      const foot=bones['foot'+s];
      const leg=firm?.379:.405;
      solve(bones['thigh'+s],bones['shin'+s],foot,base,target,pole,leg,leg);
      if(firm){
        bones['thigh'+s].scale.y*=leg/.405;
        bones['shin'+s].scale.y*=leg/.405;
      }
      const flap=bones['robe'+s];
      if(!elder)flap.quaternion.identity().slerp(bones['thigh'+s].quaternion,.87);
      else flap.rotation.x=-.41*target.z;
      foot.rotation.set(legLift*(run?.61:.22)-limp*.18,s*.18,0);
      if(elder&&walk&&!p.attendant)foot.rotation.x=Math.max(0,target.y+hipY-.081)*2.2;
      if(bare){
        if(keys===combinations.stamp&&s>0)foot.rotation.set(.132*wind,.057,-.071*wind);
        if((keys===combinations.drive||rush)&&s<0)foot.rotation.x=.393*strike;
        mirrorArm(bones,s,wind,strike,impact,stride,keys,link,cover,block);
        continue;
      }
      base.set(s*.207*w,.479,0);
      if(elder&&!p.attendant){
        const lift=mesh.morphTargetInfluences[2]
        const join=smooth(lift,.22,1)
        target.set(s*mix(.063,.0248,join),.186+.128*lift,.301+.044*lift+.015*sin(PI*lift))
        pole.set(s*.74,-.9,-.31)
        const palm=bones['palm'+s]
        solve(bones['arm'+s],bones['wrist'+s],palm,base,target,pole,.318,.303)
        palm.rotation.set(mix(.97,.043,lift),0,s*mix(.204,.025,join),'XYZ')
        continue
      }
      if(wood){
        const give=a.yielding||0
        const palm=bones['palm'+s]
        if(s>0){
          target.copy(loadGrip).applyQuaternion(weapon.quaternion).add(weapon.position)
          pole.set(.72,-.87,-.58)
        }else{
          const swing=move?sin(time-.19):0
          target.set(-.269-.129*give-.019*swing,-.043+.044*swing*swing+.074*give,.02+.243*swing)
          pole.set(-.45,-.55,-.87)
        }
        solve(bones['arm'+s],bones['wrist'+s],palm,base,target,pole,.318,.303)
        if(s>0)palm.quaternion.copy(weapon.quaternion)
        else palm.rotation.set(-.14-.39*stride,.18+.33*give,-.08-.16*give)
        continue
      }
      if(equip)target.copy(weapon.position).addScaledVector(axis,s*wide);
      else if(held){
        const brace=butcher?smooth(a.read||0,.24,.88)*(1-recoil):0;
        target.set(s*(.318+.052*recoil+.046*brace),.144+.051*s+.06*twist*s+.049*brace,
          .066+.052*s+.071*recoil+.084*brace);
      }
      else if(roll){
        if(injury===1||injury===3&&s>0)target.set(.077*s,.15+.06*s,.238)
        else if(injury===2||injury===5&&s<0)target.set(.096*s,.626-.045*ache,.194)
        else if(injury===3||injury===4)target.set(.43*s,.21,-.05)
        else target.set(s*.54,.37+.22*s,-.045)
        target.lerp(pole.set(s*.198,.256+.119*s,.205+.1*sin(offset)*s),1-smooth(t,.04,.46));
        floorNormal.applyQuaternion(inverse.copy(body.quaternion).invert());
        target.addScaledVector(floorNormal,Math.max(0,.074-hip.position.y-target.dot(floorNormal)));
      }
      else if(soldier&&(fall||rise)){
        // A surviving spearman can lie still between falling and rising.
        // Fold the arms into that exact rest pose before pushing off.
        const rest=fall?smooth(u,.63,.96):1-smooth(u,.05,.49);
        if(fall)target.set(s*.593,.388+.164*s,.17);
        else target.set(s*.34,.036,.255+.049*s);
        target.lerp(pole.set(s*.198,.256+.119*s,.205),rest);
      }
      else if(downed)target.set(s*.198,.256+.119*s,.205+.1*panic*s);
      else if(fly||fall)target.set(s*mix(.593,.198,landing),mix(.388+.164*s,.256+.119*s,landing),.17+.035*landing);
      else if(rise)target.set(s*.34,.036,.255+.049*s);
      else if(elder)target.set(s*.032,.27+.035*s+.008*breath,.284+.017*s);
      else if(butcher)target.set(s*.252,.131,.108);
      else if(officer)target.set(s*.157,.292+.107*s+.168*strike,.317+.112*s+(s<0?.307*strike-.119*wind:-.101*strike));
      else target.set(s*.294,-.073+.108*Math.abs(stride),.104-s*stride*.328);
      if(roll&&monk&&s*panic<=0)pole.set(s*.312,-.87,-.417);
      else if(roll&&monk)pole.set(s*.85,-.43,.18);
      else if(held)pole.set(s*.95,-.45,-.19);
      else pole.set(s*.78,-.71,-.57);
      const palm=bones['palm'+s];
      solve(bones['arm'+s],bones['wrist'+s],palm,base,target,pole,.318,.303);
      if(roll){
        const depth=.074-hip.position.y-bones['wrist'+s].position.dot(floorNormal);
        if(depth>0){
          pole.addScaledVector(floorNormal,depth*5.2);
          solve(bones['arm'+s],bones['wrist'+s],palm,base,target,pole,.318,.303);
        }
      }
      if(equip)palm.quaternion.copy(weapon.quaternion);
      else palm.rotation.set(-.14,s*.7,s*.21);
    }
    if(dropping)drop.sample(u,a.lastStrike);
    scramble?.settle(t/.145);
  }
  function update(a,dt){
    if(monk&&a.action==='roll'&&a.id===lastActor&&(lastMove==='fall'||lastMove==='fly')){
      lying=joints.filter(k=>k!=='weapon').map(k=>{
        const b=bones[k];
        return {b,p:b.position.clone(),q:b.quaternion.clone()};
      });
    }else if(a.action!=='roll'||a.id!==lastActor||a.t>=.347)lying=null;
    pose(a,dt);
    if(lying){
      const tail=1-smooth(a.t,0,.347);
      for(const {b,p,q} of lying){
        b.position.lerp(p,tail);
        b.quaternion.slerp(q,tail);
      }
    }
    if(expression)expression(a)
    if(horsehair)horsehair(a,dt)
    lastMove=a.action;lastActor=a.id;
    impactPose?.drop(a);
  }
  function point(name){
    // Midpoint of the two pupils, in the same local coordinates as carveHead.
    if(name==='eyes')return head.localToWorld(new V(0,.004,.11));
    if((soldier||monk)&&(name==='spearBase'||name==='spearTip'))
      return weapon.localToWorld(new V(0,name==='spearBase'?(soldier?-.65:-.86):(soldier?1.672:.95),0));
    if(officer&&(name==='staffBase'||name==='staffTip'))
      return weapon.localToWorld(new V(0,name==='staffBase'?-1.04:1.122,0));
    const anchor=name==='face'?face:name==='lapel'?collar:bones[name]||root;
    return anchor.getWorldPosition(new V());
  }
  update({action:deity?'statue':'idle'},0);
  return {root,update,face,collar,point};
}
