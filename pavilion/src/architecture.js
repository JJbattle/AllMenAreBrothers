// The timber frame and benches share their footprint with Wutai.obj.
// Local origin below the roof centre. x east, z south, y up, all in metres.
import * as T from 'three';

const PI = Math.PI;
const {sin, cos, abs, min, max} = Math;
const signs = [-1,1];

function wash(kind, random) {
  const canvas = document.createElement('canvas');
  const w=canvas.width=kind==='wood'?256:512, h=canvas.height=512;
  const c=canvas.getContext('2d');
  c.fillStyle='#e9e6e3';
  c.fillRect(0,0,w,h);
  // Several densities of dry brush: broad stains, chips, broken fibres.
  for(let pass=0;pass<3;pass++){
    const size=[36,7,1.3][pass];
    for(let i=0;i<[340,2500,8900][pass];i++){
      const x=random()*w, y=random()*h, r=size*(.07+random());
      const wood=kind==='wood';
      const dx=wood?.12*r:r*1.5,dy=r*(wood?4.5:1);
      c.fillStyle=random()<.45?'#796761':random()<.65?'#fcfaf3':'#aaacae';
      c.globalAlpha=random()*(pass===0?.14:pass===1?.21:.48);
      c.beginPath();
      c.moveTo(x-dx,y);
      c.lineTo(x,y-dy);
      c.lineTo(x+dx,y+dy*random());
      c.lineTo(x+dx*.35,y+dy);
      c.fill();
    }
  }
  if(kind==='wood') {
    // Hairline cracks and pale, flaking lacquer.
    for(let i=0;i<23;i++) {
      let x=random()*w, y=random()*h;
      c.strokeStyle=i%3===0?'#fff7f1':'#716261';c.globalAlpha=.62;
      for(let n=0;n<10;n++){
        const x2=x+random()*6-3,y2=y+random()*10+1;
        c.lineWidth=.3+random()*1.4;
        c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();
        x=x2;y=y2;
      }
    }
    c.lineWidth=1;
    for(let i=0;i<1240;i++){
      const x=random()*w,y=random()*h;
      c.globalAlpha=random()*.41;
      c.strokeStyle=random()<.49?'#6a4c43':'#fffdf7';
      c.beginPath();c.moveTo(x,y);
      c.lineTo(x+random()*2-1,y+random()**4*150+5);
      c.stroke();
    }
  }
  if(kind==='tiles'){
    // One full cylindrical tile per U; four staggered joins per V.
    for(let i=1;i<=4;i++) {
      const y=i*h*.25;
      const g=c.createLinearGradient(0,y-24,0,y);
      g.addColorStop(0,'#796e6700');g.addColorStop(1,'#574f4a');
      c.globalAlpha=.5;c.fillStyle=g;c.fillRect(0,y-24,w,24);
      c.fillStyle='#514f4d';c.fillRect(0,y-3,w,3);
      c.fillStyle='#fff';c.globalAlpha=.9;c.fillRect(0,y%h,w,5);
    }
  }
  c.globalAlpha=1;
  const t=new T.CanvasTexture(canvas);
  t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.anisotropy=4;
  return t;
}

export function makePavilion() {
  const group=new T.Group();
  group.name='半山酒亭';
  let seed=4216;
  const rand=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  const color=(v,f=1)=>new T.Color(v).multiplyScalar(f);
  const batches=[];
  function batch(name,texture=null){
    const b={name,texture,v:[],idx:[],uv:[],rgb:[]};
    batches.push(b);return b;
  }
  const wood=batch('朱木梁架',wash('wood',rand));
  const tile=batch('筒瓦',wash('tiles',rand));
  const stone=batch('石座与屋脊',wash('stone',rand));
  const trim=batch('梁枋彩线');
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
      vert(b,p,c,u,vo,shade);
      vert(b,q,c,u,vo+len*.64,shade);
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
  // Thin grout and dressed slabs. Avoid extending the step into the up-trail.
  box(stone,0,.024,0,3.97,.085,3.97,0x8c857b);
  for(let row=0;row<6;row++){
    let u=-2;
    while(u<1.999){
      let e=u+(row%2&&u===-2?.5:1);
      if(e>1.93)e=2;
      box(stone,(u+e)*.5,.022,row*2/3-5/3,e-u-.008,.116+rand()*.003,2/3-.008,choose(stones));
      u=e;
    }
  }
  for (const [a,b,c,d] of [[-1.77,-.1,2.07,2.46],[.37,.76,2.62,5.32],[.95,3.38,5.30,5.68],[3.22,3.65,2.62,5.04]]){
    const x=(a+b)/2-2,z=4-(c+d)/2,w=b-a,l=d-c;
    for(const s of [-1,1]){
      const X=x+s*.32*(w>l?w:0),Z=z+s*.32*(l>w?l:0);
      if(a<0)box(stone,X,.043,Z,.345,.09,.345,0x9a9180);
      box(stone,X,.119,Z,.28,.079,.28,0xcec7be);
      column(stone,X,Z,.145,.36,.138,.113,0xd5cec3);
      box(stone,X,.36,Z,.29,.084,.29,0xb8afa4);
    }
    box(stone,x,.405,z,w-.04,.045,l-.04,0x938b84);
    box(trim,x,.407,z,w+.004,.013,l+.004,0x76655a);
    box(stone,x,.459,z,w,.10,l,0xd3c7bc);
    box(stone,x,.511,z,w-.009,.022,l-.009,0xece5d7);
  }
  for (const i of signs) for(const j of signs){
    const x=i*1.8,z=j*1.8;
    box(stone,x,.093,z,.404,.049,.404,0xb6ac9e);
    for(const [y,Y,r,R,tint] of [
        [.112,.148,.213,.213,0xe1d7c8],[.148,.178,.196,.183,0xada69e],
        [.178,.218,.186,.175,0xded6c9],[.218,.256,.161,.155,0xaca49e]]){
      column(stone,x,z,y,Y,r,R,tint);
    }
    column(wood,x,z,.246,2.82,.137,.124,0xd8a18c);
    // Water stains and sun-bleached lacquer around each plinth.
    for(let j=0;j<30;j++){
      const a=j*PI/15, b=a+PI/15;
      const k=wood.v.length/3;
      const c=color(choose([0xbfa796,0xe1c3ae,0xa3877e]),.85+rand()*.3);
      for(const [theta,y] of [[a,.262],[a,.32+rand()*.26],[b,.32+rand()*.21],[b,.262]]){
        const r=.1388-.004*(y-.25);
        vert(wood,V(x+r*cos(theta),y,z+r*sin(theta)),c,theta,y);
      }
      quad(wood,k,k+1,k+2,k+3);
    }
    // Worn lime and faded red lacquer, shade beneath the roof.
    for(const [y,h,c] of [[.25,.034,0x877469],[.282,.014,0xe6c7ad],[2.44,.16,0xaf735b],
                          [2.59,.026,dark],[2.61,.048,red],[2.66,.056,0x864e3e]]){
      column(wood,x,z,y,y+h,y<1?.141:.132,y<1?.141:.132,c);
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
      [2.776,1.8,.174,4.108,0xb88272],[2.898,1.8,.21,4.29,0x845342],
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
    for(const bottom of [0,-.119]){
      const layer=bottom?wood:stone;
      let k=layer.v.length/3;
      const n=22,m=12;
      for(let i=0;i<=m;i++){
        const v=inner+(A-inner)*i/m;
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
    const n=26, step=2*A/n;
    for(let i=0;i<n;i++){
      const a=-A+i*step,b=a+step;
      const P=point(a,A,-.062),Q=point(b,A,-.062);
      beam(wood,P,Q,.113,.144,0xb97457);
      beam(trim,point(a,A+.051,-.137),point(b,A+.051,-.137),.018,.02,dark);
      const u=(a+b)/2;
      const start=max(inner,abs(u)<G&&!gable?0:abs(u));
      const c=color(choose([0xb6bfce,0xc5c8d0,0xb4b9c1,0xb9c2cd,0x9ba6af]),.8+rand()*.28);
      const phase=rand()*.18;
      const sections=max(2,Math.ceil((A-start)*6));
      for(const roll of [true,false]){
        const startHere=roll?max(inner,abs(a)<G&&!gable?0:abs(a)):start;
        const profile=roll?[[-.046,.004],[-.042,.042],[-.017,.063],[.017,.063],[.042,.042],[.046,.004]]
                          :[[-step*.5,.043],[-step*.27,.019],[0,.013],[step*.27,.019],[step*.5,.043]];
        let k=tile.v.length/3;
        for(let j=0;j<=sections;j++){
          const v=startHere+(A+.083-startHere)*j/sections;
          let col=roll?color(0xc1c7d0,.93+.17*rand()):c;
          for(let s=0;s<profile.length;s++){
            const [dx,dy]=profile[s];
            const x=(roll?a:u)+dx;
            const d=max(v,abs(x)<G&&!gable?0:abs(x));
            const p=point(x,d,dy+(roll?.012:0));
            vert(tile,p,col,s/(profile.length-1),phase+(A-d)*1.06,roll?1:.98);
            if(j&&s)quad(tile,k-profile.length-1,k-profile.length,k,k-1);
            k++;
          }
        }
      }
      const u0=min(A-.064,max(start,1.81));
      beam(wood,point(u,u0,-.132),point(u,A,-.138),.074,.081,0x764b3d);
      beam(trim,point(u,A-.012,-.138),point(u,A+.02,-.138),.069,.065,0xc88b6b);
      const y=height(a,A+.077)+.034;
      rod(stone,at(a,A+.047,y),at(a,A+.111,y),.056,10,0x848385);
      rod(trim,at(a,A+.109,y),at(a,A+.115,y),.037,8,0x514f52);
      rod(trim,at(a,A+.114,y),at(a,A+.123,y),.019,6,0xb6afa5);
    }
    if(gable) {
      // Triangular infill with king post and decorative gable braces.
      const h0=height(0,G)-.033;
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
        const y=height(A,A);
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
    m.shadowSide=T.DoubleSide;
    const mesh=new T.Mesh(g,m);
    mesh.name=b.name;
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  }
  return group;
}
