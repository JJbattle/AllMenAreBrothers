import {origin,benches} from './terrace.js';
import {stoneTexture,createSlab,shadeStone} from './masonry.js';
// The timber frame and benches share their footprint with Wutai.obj.
// Local origin below the roof centre. x east, z south, y up, all in metres.
import * as T from 'three';

const PI = Math.PI;
const {sin, cos, abs, min, max} = Math;
const signs = [-1,1];

// Brush marks live in the material UVs. Keep their seed independent of the geometry.
function wash(kind) {
  let seed=283176;
  const r=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  const canvas=document.createElement('canvas');
  const wood=kind==='wood',tile=kind==='tiles';
  const w=canvas.width=tile?1024:512;
  const h=canvas.height=tile?640:kind==='ends'?512:1024;
  const c=canvas.getContext('2d');
  c.fillStyle=wood?'#e6dad3':tile?'#e7e6e2':'#ffffff';
  c.fillRect(0,0,w,h);
  const pick=colors=>colors[Math.floor(colors.length*r())];
  function stroke(x,y,X,Y,ink,weight=1,opacity=.6) {
    c.beginPath();c.strokeStyle=ink;c.globalAlpha=opacity;c.lineWidth=weight;
    c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
  }
  // Uneven angular silhouettes with occasional dry flicks at the edge.
  function fleck(x,y,a,b,ink,opacity,turn=0) {
    const S=sin(turn),C=cos(turn);
    c.beginPath();c.fillStyle=ink;c.globalAlpha=opacity;
    for(let i=0;i<12;i++){
      const t=PI*i/6, u=cos(t)*a*(.32+.85*r()),v=sin(t)*b*(.6+.6*r());
      c.lineTo(x+u*C-v*S,y+v*C+u*S);
    }
    c.fill();
  }
  if(wood){
    // Faded lacquer separates in long strips along the grain.
    for (let k=0;k<280;k++){
      const x=w*r(),y=h*r(),d=1+31*r()**2;
      const pigment=pick(['#a3847b','#fdf5e6','#a8908d','#ba9f92','#a7675a','#dbbbb0']);
      fleck(x,y,d,80+130*r(),pigment,.12+r()*.16);
    }
    for (let i=0;i<29;i++){
      const x=r()*w,y=r()*h,a=5+16*r(),b=8+a*(1+r()*2.7);
      const tint=pick(['#b7b4a9','#fafbf8','#d5cbc2','#b0aba8','#ede8da']);
      for(let j=0;j<32;j++){
        const t=(r()-.5)*2, u=x+(r()-.5)*2*a*(1-.79*t*t),v=y+t*b;
        if(j%3===0)fleck(u-1,v+2,2+a*.31,.17*b,'#745f58',.58);
        fleck(u,v,2+a*.42,.34*b,tint,.37+r()*.58);
        stroke(u,v,u+r()*2,v+b*r(),pick(['#917972','#fffdf1']),r()*2,.46);
      }
    }
    // Growth rings bend near knots. Branch scars are asymmetric and sparse.
    function grain(x,y,t){
      return x+3*sin(y/76+t)+1.5*sin(y/29+t)+.7*sin(y/13)+.23*sin(y/4);
    }
    for(let i=0;i<1230;i++){
      const x=w*r(),y=h*r(),len=7+245*r()**3;
      const tone=pick(['#6d5c54','#fff5ea','#fffcf0','#8f6a5d','#684e41']);
      const width=.3+r()**4*2.6,alpha=.08+r()*.31;
      c.beginPath();c.globalAlpha=alpha;c.strokeStyle=tone;c.lineWidth=width;
      for(let j=0;j<=10;j++) c.lineTo(grain(x,y+len*j/10,x*.07),y+len*j/10);
      c.stroke();
    }
    for(let i=0;i<12;i++){
      const x=w*r(),y=h*r(),a=1+r()*4;
      for(let j=1;j<=6;j++){
        c.beginPath(); c.lineWidth=.6+r(); c.globalAlpha=.17+r()*.23;
        c.strokeStyle=j%2?'#644336':'#fffbe6';
        c.ellipse(x,y,a+j*1.6,a*2.5+j**2*1.13,.04,r()*PI,1.78*PI);
        c.stroke();
      }
      fleck(x,y,a,a*1.85,'#5d493e',.73);
    }
    // Grain-aligned split lacquer. Small bare streaks break up the wash
    // only around large strips, leaving continuous clean timber in between.
    for(let i=0;i<46;i++){
      const x=r()*w,y=r()*h,length=42+264*r(),width=1+13*r();
      const tint=pick(['#fff4dd','#ebcfab','#a38874','#7b6557','#fff2d6']);
      const t=PI*r();
      for(let j=0;j<24;j++){
        const off=r(),a=x+4*sin(t+off*1.2)+(r()-.5)*width,b=y+length*off;
        const l=length*(.02+r()*.21);
        stroke(a,b,a+.6,b+l,'#594537',1.7,.18);
        stroke(a+1,b,a+1.4,b+l,tint,.9+2*r(),.18+.44*r());
      }
    }
  }
  if(tile){
    // The whole slope uses one painting. Kiln and moss stains span runs
    // of neighbouring tiles; each small joint has its own broken brush edge.
    const inks=['#657885','#74767d','#9babae','#606166','#81796b','#faf7e9'];
    for(let i=0;i<150;i++){
      const x=w*r(),y=h*r(),a=25+r()*140,b=a*(.18+.76*r());
      const pigment=pick(inks);
      for(let j=0;j<4;j++)fleck(x+a*(r()-.5),y+b*(r()-.5),a,b,pigment,.05+.075*r(),-.36);
    }
    for(let i=0;i<27;i++){
      const x=i*w/27,y0=h*(.26+.5*r()),n=10+Math.floor(4*r());
      let edge=0;
      for(let j=0;j<n;j++){
        const y=h*(j+1)/n+(j===n-1?0:16*(r()-.5)),dx=w/27;
        const albedo=pick(inks);
        c.fillStyle=albedo;c.globalAlpha=.04+.14*r();
        c.fillRect(x,edge,dx,y-edge);
        // The cover tiles turn pale on the sun-facing side in patches.
        const lit=Math.max(0,1-Math.abs(y-y0)/210)*r();
        for(let k=0;k<7;k++){
          const u=x+dx*(r()-.5)*.42,v=edge+(y-edge)*r();
          fleck(u,v,2+6*r(),(y-edge)*.47,'#fffdf4',lit*.61,.13);
        }
        const dy=(r()-.5)*3;
        stroke(x+dx*.05,y,x+dx*.96,y+dy,'#524e4e',2.1,.16+.4*r());
        stroke(x+dx*.15,y+1,x+dx*.88,y+dy+1,'#fff8e9',1.5,.12+.29*r());
        for(let k=0;k<9;k++){
          const u=x+dx*r();
          fleck(u,y-1+r()*3,2+4*r(),.48+2*r(),pick(['#333840','#425460','#ebe5d4']),.19+.35*r());
        }
        edge=y;
      }
    }
    for(let j=0;j<3900;j++){
      const x=w*r(),y=h*r(),d=.5+r()**3*6;
      fleck(x,y,d,d*(.43+r()),pick(inks),.24+r()*.41,-.18);
    }
  }
  if(kind==='ends'){
    // Lotus relief on the end tiles. The corners are left white for the other trim.
    c.save();c.translate(w/2,h/2);
    for(const [radius,ink] of [[240,'#414046'],[225,'#7b7875'],[207,'#9d9b94'],[194,'#5f5f61'],[180,'#747473']]){
      c.beginPath();c.fillStyle=ink;c.arc(0,0,radius,0,2*PI);c.fill();
    }
    for(let j=0;j<8;j++){
      c.rotate(PI/4);
      c.beginPath();c.moveTo(0,29);c.bezierCurveTo(-30,47,-61,92,0,163);
      c.bezierCurveTo(57,104,38,52,0,29);c.fillStyle='#85847e';c.fill();
      c.lineWidth=10;c.strokeStyle='#656160';c.stroke();
      stroke(0,55,0,139,'#726b65',12,.77);
      c.globalAlpha=1;
    }
    c.fillStyle='#999792';c.beginPath();c.arc(0,0,36,0,PI*2);c.fill();
    for(let i=0;i<270;i++)fleck(410*r()-205,410*r()-205,3+r()*15,3+r()*6,pick(['#fff7e6','#484549']),.08+.32*r());
    c.restore();
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.anisotropy=4;
  return texture;
}

export function makePavilion() {
  const group=new T.Group();
  group.name='半山酒亭';
  group.position.set(origin.x,0,-origin.n);
  let seed=4216;
  const rand=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  const color=(v,f=1)=>new T.Color(v).multiplyScalar(f);
  const batches=[];
  function batch(name,texture=null){
    const b={name,texture,v:[],idx:[],uv:[],rgb:[]};
    batches.push(b);return b;
  }
  const wood=batch('朱木梁架',wash('wood'));
  const tile=batch('筒瓦',wash('tiles'));
  const stone=batch('石座与屋脊',stoneTexture());
  const trim=batch('梁枋彩线',wash('ends'));
  function vert(b,p,c,u,v,scale=1){
    b.v.push(p.x,p.y,p.z);
    b.uv.push(u,v);
    b.rgb.push(c.r*scale,c.g*scale,c.b*scale);
  }
  function quad(b,i,j,k,l){b.idx.push(i,j,k,i,k,l)}
  // Round or rectangular beams with deterministic grain offsets.
  function rod(b,from,to,r,sides,tint,r2=r,rect=0){
    const axis=to.clone().sub(from),len=axis.length();
    axis.normalize();
    const ref=abs(axis.y)>.98 ? V(1,0,0):V(0,1,0);
    const a=V(0,0,0).crossVectors(axis,ref).normalize();
    const d=V(0,0,0).crossVectors(a,axis);
    const base=b.v.length/3, vo=rand(), uo=rand(), c=color(tint,.95+.1*rand());
    const n=rect?4:sides;
    for(let j=0;j<=n;j++){
      const angle=j*PI*2/n+PI/4;
      const x=rect?Math.sign(cos(angle)):cos(angle);
      const y=rect?Math.sign(sin(angle)):sin(angle);
      const p=from.clone().addScaledVector(a,x*r).addScaledVector(d,y*(rect||r));
      const q=to.clone().addScaledVector(a,x*r2).addScaledVector(d,y*(rect||r2));
      const shade=.98+rand()*.04;
      const u=uo+j/n*max(.35,r*5);
      if(b===trim){
        vert(b,p,c,0,0,shade);
        vert(b,q,c,0,0,shade);
      }else{
        vert(b,p,c,u,vo,shade);
        vert(b,q,c,u,vo+len*(b===wood ? .42 : .64),shade);
      }
      if(j) {
        const i=base+2*j;
        quad(b,i-2,i-1,i+1,i);
      }
    }
    for(let j=1;j<n-1;j++){
      b.idx.push(base,base+2*j,base+2*j+2,base+1,base+2*j+3,base+2*j+1);
    }
  }
  // A continuous moulding has no joint caps, even on curving ridges.
  function moulding(b,points,r,sides,paint){
    const base=b.v.length/3;
    const c=color(paint);
    let distance=0;
    for(let i=0;i<points.length;i++){
      const axis=points[min(i+1,points.length-1)].clone().sub(points[max(i-1,0)]).normalize();
      const a=V(0,0,0).crossVectors(axis,V(0,1,0)).normalize();
      const d=V(0,0,0).crossVectors(a,axis);
      if(i>0)distance+=points[i].distanceTo(points[i-1]);
      for(let j=0;j<sides;j++){
        const angle=j*PI*2/sides;
        vert(b,points[i].clone().addScaledVector(a,r*cos(angle)).addScaledVector(d,r*sin(angle)),c,j/sides,distance);
        if(i){
          const u=base+i*sides;
          const k=u+j, l=u+(j+1)%sides;
          quad(b,k-sides,k,l,l-sides);
        }
      }
    }
  }
  function beam(b,p,q,width,height,tint){rod(b,p,q,width/2,4,tint,width/2,height/2)}
  function box(b,x,y,z,w,h,l,tint){
    if(w>=max(l,h)) beam(b,V(x-w/2,y,z),V(x+w/2,y,z),l,h,tint);
    else if(l>=h) beam(b,V(x,y,z-l/2),V(x,y,z+l/2),w,h,tint);
    else beam(b,V(x,y-h/2,z),V(x,y+h/2,z),l,w,tint);
  }
  const column=(b,x,z,y,Y,r,R,mat)=>rod(b,V(x,y,z),V(x,Y,z),r,16,mat,R);
  const stones=[0xe7dfd3,0xded9d2,0xe1ded5,0xf2e8d8,0xe6ddd1];
  const choose=a=>a[Math.floor(rand()*a.length)];
  const dark=0x664c43, red=0xad7766, pink=0xe3ad88, cinnabar=0xd49472;
  const slab=createSlab(stone,vert,quad,V,color);
  // One smooth post shaft with faded chalk near its foot and ink beneath the bracket.
  function shaft(x,z){
    const start=wood.v.length/3, n=20, phase=rand();
    for(const [i,[y,tint]] of [[.246,0x8e766b],[.396,0xc8ada0],[.726,0xe5b4a4],
                               [1.25,0xeca990],[2.07,0xcc9581],[2.44,0xb68674],[2.82,0x77554b]].entries()){
      const radius=.137-.013*((y-.246)/2.574);
      for(let j=0;j<=n;j++){
        const a=j*2*PI/n;
        const f=j/n;
        const Y=i===1||i===2?y+.16*(rand()-.5):y;
        const p=V(x+radius*cos(a),Y,z+radius*sin(a));
        vert(wood,p,color(tint),f+phase,Y*.35,.89+rand()*.17);
        const k=start+i*(n+1)+j;
        if(j&&i)quad(wood,k-n-2,k-1,k,k-n-1);
      }
    }
  }
  // Thin grout and dressed slabs. Avoid extending the step into the up-trail.
  box(stone,0,.024,0,3.97,.085,3.97,0x8c857b);
  for(let row=0;row<6;row++){
    let u=-2;
    while(u<1.999){
      let e=u+(row%2&&u===-2?.5:1);
      if(e>1.93)e=2;
      slab((u+e)*.5,.022,row*2/3-5/3,e-u-.008,.116+rand()*.003,2/3-.008,choose(stones),Math.floor(rand()*6));
      u=e;
    }
  }
  for (const [a,b,c,d] of benches){
    const x=(a+b)/2-2,z=4-(c+d)/2,w=b-a,l=d-c;
    for(const s of [-1,1]){
      const X=x+s*.32*(w>l?w:0),Z=z+s*.32*(l>w?l:0);
      if(a<0)box(stone,X,.043,Z,.345,.09,.345,0x9a9180);
      box(stone,X,.119,Z,.28,.079,.28,0xcec7be);
      column(stone,X,Z,.145,.36,.138,.113,0xd5cec3);
      box(stone,X,.36,Z,.29,.084,.29,0xb8afa4);
    }
    slab(x,.462,z,w,.12,l,0xe1ded5,Math.floor(rand()*6));
  }
  for (const i of signs) for(const j of signs){
    const x=i*1.8,z=j*1.8;
    box(stone,x,.093,z,.404,.049,.404,0xb6ac9e);
    for(const [y,Y,r,R,tint] of [
        [.112,.148,.213,.213,0xe1d7c8],[.148,.178,.196,.183,0xada69e],
        [.178,.218,.186,.175,0xded6c9],[.218,.256,.161,.155,0xaca49e]]){
      column(stone,x,z,y,Y,r,R,tint);
    }
    shaft(x,z);
    // Worn lime and faded red lacquer, shade beneath the roof.
    for(const [y,h,c] of [[.25,.034,0x877469],[.282,.014,0xe6c7ad],[2.44,.16,0xaf735b],
                          [2.59,.026,dark],[2.61,.048,red],[2.66,.056,0x864e3e]]){
      column(wood,x,z,y,y+h,y<1 ? .141 : .132,y<1 ? .141 : .132,c);
    }
    for(let n=0;n<30;n++){
      const a=rand()*2*PI, h=.24+rand()*2.07, H=min(h+.025+.45*rand(),2.49);
      const at=y=>V(x+cos(a)*(.139-.005*(y-.25)),y,z+sin(a)*(.139-.005*(y-.25)));
      rod(trim,at(h),at(H),.002+rand()*.003,3,choose([0x88624f,0xf1c6ad,0xb37660]),.0006);
    }
    box(wood,x,2.71,z,.285,.125,.285,0xa4624d);
    box(wood,x,2.795,z,.402,.081,.402,0x99593e);
    box(wood,x,2.98,z,.47,.089,.47,dark);
    // Corner dougong. Broad arms perpendicular to one another at each course.
    for(const axis of [0,1]){
      const at=(u,h,v=0)=>axis?V(x+i*v,h,z+j*u):V(x+i*u,h,z+j*v);
      for(const side of signs){
        beam(wood,at(side*.085,2.824),at(side*.34,2.99),.097,.084,red);
        beam(wood,at(side*.11,2.938),at(side*.4,3.049),.088,.056,cinnabar);
        for(const [y,w,h] of [[3,.132,.056],[3.049,.18,.062]]){
          const p=at(side*.335,y);
          box(wood,p.x,p.y,p.z,w,h,w,y>3.01?red:dark);
        }
      }
      // Openwork fret at the inside of each post.
      beam(wood,at(-.06,2.574),at(-.37,2.574),.068,.039,red);
      beam(wood,at(-.35,2.557),at(-.35,2.795),.056,.041,red);
      beam(wood,at(-.15,2.465),at(-.25,2.465),.05,.049,cinnabar);
      beam(wood,at(-.235,2.442),at(-.235,2.638),.05,.039,red);
      beam(wood,at(-.245,2.656),at(-.48,2.656),.057,.039,red);
      beam(wood,at(-.46,2.634),at(-.46,2.783),.052,.046,red);

      // Repeated bracket ends on the outward axis.
      for(const s of signs) {
        const p=at(.301,3.022,s*.145);
        box(wood,p.x,p.y,p.z,.146,.119,.139,red);
      }
    }
    beam(wood,V(x-.07*i,2.976,z-.07*j),V(i*2.56,3.427,j*2.56),.139,.158,0x885740);
  }
  // Side hipped surfaces meet a pair of vertical gables facing north and south.
  const A=2.64, G=1.14, pitch=1.58;
  const height=(u,v)=>3.22+pitch*max(0,1-v/A)**2.16+.46*(abs(u)*v/(A*A))**3.6;
  const slate=0x969896;
  for(const side of signs) for(const gable of [true,false]){
    const at=(u,v,h=0)=>gable?V(u,h,side*v):V(side*v,h,u);
    const point=(u,v,h=0)=>at(u,v,height(u,v)+h);
    for (const [h,depth,width,span,c] of [
      [2.776,1.8,.174,4.108,0xd3a18c],[2.898,1.8,.21,4.29,0x845342],
      [2.974,1.8,.22,4.312,0xa86149],[3.09,2.114,.103,4.35,0x8b5845]]){
      beam(wood,at(-span/2,depth,h),at(span/2,depth,h),width,h===2.776?.173:.084,c);
    }
    beam(trim,at(-1.76,1.891,2.704),at(1.76,1.891,2.704),.007,.014,pink);
    beam(trim,at(-1.63,1.898,2.854),at(1.63,1.898,2.854),.013,.02,dark);
    for(const s of signs){
      for(const v of [-.08,.08]){
        for(const h of [2.726,2.822]){
          const p=at(s*1.53+v,1.881,h),q=at(s*1.53+v,1.906,h);
          rod(trim,p,q,.016,7,0x624841);
        }
      }
    }
    const inner=gable?G:0;
    // v follows the fall of the roof. The corner seam u=v is common to both sides.
    // Both faces sample the same ten points along the hip to prevent
    // pinholes when seen from below. The long face adds six rows to the ridge.
    for(const bottom of [0,-.119]){
      const layer=bottom?wood:stone;
      let k=layer.v.length/3;
      const n=22,m=gable?10:16;
      for(let i=0;i<=m;i++){
        const v=!gable&&i<6 ? G*i/6 : G+(A-G)*(i-(gable?0:6))/10;
        const w=max(v,G);
        for(let j=0;j<=n;j++){
          const u=w*(2*j/n-1);
          vert(layer,point(u,v,bottom),color(bottom?0x886151:0x808c98),u*.6,v*.55);
          if(i&&j)quad(layer,k-n-2,k-n-1,k,k-1);
          k++;
        }
      }
    }
    // Grey ceramic pan tiles, round rolls, terracotta rafters and a broad fascia.
    const n=27, step=2*A/n;
    // The end caps, flashing and channels share the same upturn. An
    // unbroken return beneath the tiles closes the eave in a low view.
    const seams=Array.from({length:n+1},(_,i)=>-A+i*step+((i&&i<n)?(rand()-.5)*.018:0));
    const sheet=tile.v.length/3, facePaint=color(0x918979);
    for(let i=0;i<=n;i++){
      const a=seams[i];
      for(const [dv,dy] of [[-.01,-.089],[.076,-.034],[.076,.023],[-.023,.026]]){
        vert(tile,point(a,A+dv,dy),facePaint,i/n,.991);
      }
      if(i)for(let j=0;j<3;j++){
        const p=sheet+i*4+j;
        quad(tile,p-4,p-3,p+1,p);
      }
    }
    const palette=[0xa9b5bb,0xbac4c8,0xacb9c2,0xc1c5c4,0xabb6c1];
    const reverse=gable!==(side>0);
    const uvX=(i)=>reverse?1-i/n:i/n;
    const roofLight=(x,v)=>{
      const mid=.69*v-.64;
      const d=(x-mid)**2*.41+(v-2.1)**2*.56;
      const sun=gable&&side>0 ? 1.04 : side>0 ? .26 : .085;
      return (.88+.17*v/A+sun*Math.exp(-d))*(1-.15*abs(x/A)**6);
    };
    for(let i=0;i<n;i++){
      const a=seams[i],b=seams[i+1];
      // A bent fascia follows the same seams rather than exposing a
      // different end-grain cap on every rafter.
      const base=wood.v.length/3;
      for(const x of [a,b]){
        for(const [dv,dy,c] of [[.055,-.139,0x774f44],[.055,-.121,0xd39177],[.055,-.043,0xbb7963],[.055,.009,0x865345],[-.062,.009,0x845342],[-.062,-.139,0x794d3a],[.055,-.139,0x794d3a]]){
          vert(wood,point(x,A+dv,dy),color(c),.58+dy*.57,.4*x+.31*side);
        }
      }
      for(let j=0;j<6;j++){
        const k=base+j;
        quad(wood,k,k+1,k+8,k+7);
      }
      const u=(a+b)/2;
      const start=max(inner,abs(u)<G&&!gable?0:abs(u));
      const tint=color(choose(palette),.99+rand()*.12);
      const sections=max(2,Math.ceil((A-start)*5));
      const endV=A+.08+.013*rand(), lift=(rand()-.5)*.006;
      for(const roll of [true,false]){
        const startHere=roll?max(inner,abs(a)<G&&!gable?0:abs(a)):start;
        // The rounded cover and lower, broader channel overlap. Flatten the
        // crown and darken the underlap, leaving no continuous painted glint.
        const profile=roll?[[-.043,.018,.68],[-.032,.044,.94],[.003,.054,1.05],[.029,.047,.99],[.042,.019,.76]]
                          :[[-.5,.034,.69],[-.28,.022,.94],[.08,.014,1],[.28,.02,.98],[.50,.035,.67]];
        let k=tile.v.length/3;
        for(let j=0;j<=sections;j++){
          const v=startHere+(endV-startHere)*j/sections;
          const sun=roofLight(u,v)*(.959+rand()*.082);
          const shift=.003*sin(12*v+3*i), lap=lift+.003*cos(19*v+2*i);
          for(let s=0;s<profile.length;s++){
            const [dx,dy,shade]=profile[s];
            const x=roll?a+dx+shift:u+dx*(b-a);
            const d=max(v,abs(x)<G&&!gable?0:abs(x));
            const p=point(x,d,dy+lap);
            vert(tile,p,tint,uvX(i+(x-a)/(b-a)),.01+.98*(endV-d)/(A+.09),
              shade*sun*(roll?1.045:.98));
            if(j&&s)quad(tile,k-profile.length-1,k-profile.length,k,k-1);
            k++;
          }
        }
      }
      const u0=min(A-.094,max(start,1.81));
      beam(wood,point(u,u0,-.132),point(u,A,-.138),.074,.081,0x764b3d);
      beam(wood,point(u,A-.012,-.138),point(u,A+.034,-.138),.069,.065,0xb37b60);
      if(i>0){
        const y=height(a,endV)+.008+lift, radius=.0415+.004*rand();
        const center=at(a,endV+.013,y);
        const pigment=color(0xe8e4d9,.93+rand()*.25);
        const end=trim.v.length/3;
        vert(trim,center,pigment,.5,.5);
        for(let j=0;j<=12;j++){
          const angle=2*PI*j/12, c=cos(angle), s=sin(angle);
          const x=a+radius*c;
          vert(trim,at(x,endV+.012,y+radius*s),pigment,.5+.46*c,.5+.46*s);
          // Keep a sharp rim between the relief and the cylinder wall;
          // no radial cut through the lotus motif on the underside.
          vert(trim,at(x,endV+.012,y+radius*s),color(0x786f67),0,0);
          vert(trim,at(x,A+.023,y+radius*s-.013),color(0x5c5450),0,0);
          if(j){
            const k=end+3*j+1;
            trim.idx.push(end,k-3,k);
            quad(trim,k-2,k-1,k+2,k+1);
          }
        }
      }
      // A shallow, irregular drip edge is attached to the flashing below
      // the pans. The central projection is rounded and mostly in shadow.
      const q=tile.v.length/3;
      const lip=.018+.009*rand(),baseTint=color(0xb2afaa,.87+rand()*.18);
      for(const t of [-1,-.68,-.19,0,.19,.68,1]){
        const x=u+t*.075;
        const depth=lip*(1-t*t)+.004;
        vert(tile,point(x,A+.073,.021+t*t*.006),baseTint,uvX(i+.5+t*.36),.022);
        vert(tile,point(x,A+.081, .007-depth),baseTint,uvX(i+.5+t*.36),.009,.8);
        const k=tile.v.length/3-2;
        if(k>q)quad(tile,k-2,k-1,k+1,k);
      }
    }
    if(gable) {
      // Triangular infill with king post and decorative gable braces.
      const h0=height(0,G)-.033;
      // Close the joint inside the gable where the roof bed meets its infill.
      beam(wood,at(-G-.04,G-.071,h0-.103),at(G+.04,G-.071,h0-.103),.164,.115,0x724a38);
      for(let i=-9;i<=9;i++){
        const x=i*.105;
        const y=height(G,abs(x))-.05;
        beam(wood,at(x,G-.134,h0-.08),at(x,G-.134,y),.098,.098,choose([0x905d49,0xa5735a,0x996b57]));
      }
      beam(wood,at(-G,G-.06,h0+.06),at(G,G-.06,h0+.06),.119,.125,0xaa7156);
      beam(wood,at(0,G-.055,h0),at(0,G-.055,4.78),.12,.14,red);
      for(const i of signs){
        beam(wood,at(i*.07,G-.06,h0+.1),at(i*.58,G-.06,h0+.276),.077,.057,pink);
        // Raised barge tiles accentuate both sides of the gable.
        for(let j=0;j<12;j++){
          const v=j*G/12,v1=(j+1)*G/12;
          const p=at(i*v,G,height(G,v)),q=at(i*v1,G,height(G,v1));
          beam(wood,p.clone().add(V(0,-.109,0)),q.clone().add(V(0,-.109,0)),.168,.137,cinnabar);
          rod(stone,p,q,.092,8,slate);
          rod(trim,p.clone().add(new T.Vector3(0,.081,0)),q.clone().add(new T.Vector3(0,.081,0)),.026,6,0xd9cbb3);
        }
        // Paired ridges turn sharply upwards at all four corners.
        for(const [offset,r,c] of [[.036,.103,0x73716c],[.115,.071,0xb4ac9f],[.172,.026,0xe2d5c0]]){
          const chain=Array.from({length:18},(_,j)=>{
            const u=G+(A-G)*j/17;
            return point(i*u,u,offset);
          });
          moulding(stone,chain,r,8,c);
        }
        // A solid block ties the two curved fascia boards into the hip.
        const y=height(A,A);
        beam(wood,at(i*(A-.085),A-.085,y-.146),at(i*(A+.078),A+.078,y+.025),.156,.134,0x885440);
        const p=at(i*A,A,y+.083);
        rod(stone,p,at(i*(A+.1),A+.1,y+.225),.115,10,0x8e8577,.08);
        rod(stone,at(i*(A+.095),A+.095,y+.21),at(i*(A+.155),A+.155,y+.418),.083,10,slate,.025);
      }
    }
  }
  // Central ridge and two inward curls.
  for(const [y,r,tint] of [[4.789,.151,0x7b7a76],[4.875,.087,0xbab09f],[4.945,.056,0x7b7872]]){
    const chain=Array.from({length:23},(_,j)=>{
      const u=-G+2*G*j/22;
      return V(0,y+.061*(u/G)**4,u);
    });
    moulding(stone,chain,r,10,tint);
  }
  for(const s of signs) {
    const curve=new T.CatmullRomCurve3([V(0,4.91,s*.98),V(0,5.045,s*G),V(0,5.21,s*1.167),V(0,5.293,s*1.036),V(0,5.254,s*.978),V(0,5.195,s*1.037)]);
    const points=curve.getPoints(18);
    for(let j=0;j<18;j++) {
      const p=points[j],q=points[j+1];
      rod(stone,p,q,.122-.0047*j,9,0x9d9688,.125-.0047*(j+1));
      for(const i of signs){
        const d=V(i*(.12-.0047*j),0,0);
        rod(trim,p.clone().add(d),q.clone().add(d),.017,5,0xd4c4a7);
      }
    }
  }
  // Four material batches, avoiding one draw call per tile or bracket.
  for(const b of batches){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(b.v,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(b.rgb,3));
    g.setIndex(b.idx);
    g.computeVertexNormals();
    g.translate(2,0,-4);
    const m=new T.MeshLambertMaterial({map:b.texture,vertexColors:true,side:T.DoubleSide});
    if(b===stone)shadeStone(m);
    m.shadowSide=T.DoubleSide;
    const mesh=new T.Mesh(g,m);
    mesh.name=b.name;
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  }
  // Keep the stone stools and footings at their surveyed heights. The
  // struck corner gives first, then the roof drops as a single mass.
  const pieces=group.children.map(mesh=>{
    const pos=mesh.geometry.attributes.position;
    mesh.geometry.computeBoundingSphere();
    return {mesh,pos,rest:pos.array.slice()};
  });
  const chips=new T.InstancedMesh(new T.BoxGeometry(1,1,1),
    new T.MeshLambertMaterial({color:0xffffff}),48);
  chips.name='亭前碎瓦';chips.visible=false;chips.frustumCulled=false;
  chips.castShadow=true;group.add(chips);
  const debris=Array.from({length:chips.count},(_,i)=>{
    chips.setColorAt(i,color(i%4?0x615854:0x9b5944,.73+rand()*.46));
    return {x:.16+rand()*3.72,z:-2.31-rand()*.44,d:rand()*1.18,
      delay:rand()*.31,r:rand()*6.28,w:.09+rand()*.18};
  });
  const bit=new T.Object3D();
  let last=-1;
  group.collapse=age=>{
    const t=Math.min(1.35,Math.max(0,age));
    if(t===last)return;
    last=t;chips.visible=t>.1;
    const q=T.MathUtils.smoothstep(t,.09,.86),kick=sin(PI*T.MathUtils.smoothstep(t,.73,1.09));
    for(const {mesh,pos,rest} of pieces){
      for(let i=0;i<rest.length;i+=3){
        const x=rest[i],y=rest[i+1],z=rest[i+2];
        if(y<.56)continue;
        const height=T.MathUtils.clamp((y-.56)/2.46,0,1);
        const drop=height*(2.34*q+.088*(2-x)*sin(q*PI)+.052*(2-x)*q-.09*kick);
        pos.array[i]=x+height*(.28*q-.06*kick);
        pos.array[i+1]=y-drop;
        pos.array[i+2]=z-height*.17*q;
      }
      pos.needsUpdate=true;
      mesh.geometry.computeBoundingSphere();
      if(t===0||t===1.35)mesh.geometry.computeVertexNormals();
    }
    if(!chips.visible)return;
    debris.forEach(({x,z,d,delay,r,w},i)=>{
      const f=T.MathUtils.clamp((t-delay-.1)/.79,0,1);
      const bounce=.13*sin(PI*T.MathUtils.smoothstep(f,.83,1));
      bit.position.set(x+.32*f*cos(r),.117+2.95*Math.max(0,1-(f/.83)**2)+bounce,z+d*f);
      bit.rotation.set(f*PI*2+.086,r+f*2,.093*sin(r));
      bit.scale.set(w,.038,w*.61);bit.updateMatrix();chips.setMatrixAt(i,bit.matrix);
    });
    chips.instanceMatrix.needsUpdate=true;
  };
  return group;
}
