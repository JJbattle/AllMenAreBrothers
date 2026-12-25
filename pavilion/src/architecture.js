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
  const wood=kind==='wood',stone=kind==='stone',tile=kind==='tiles';
  const w=canvas.width=stone?1024:tile?256:512;
  const h=canvas.height=tile?512:kind==='ends'?512:1024;
  const c=canvas.getContext('2d');
  c.fillStyle=wood?'#e6dad3':stone?'#e8e5e1':tile?'#dfdfdb':'#ffffff';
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
  }
  if(stone||tile){
    // Dilute ink washes and sparse oblique chisel strokes.
    for(let i=0;i<(stone?340:92);i++){
      const x=w*r(),y=h*r(),a=3+90*r(),b=a*(.25+.7*r());
      const shade=pick(['#9c9591','#fcfaf4','#c8bbad','#aeb4be','#ffffff']);
      for(let n=0;n<3;n++)fleck(x+r()*a*.2,y+r()*b*.2,a,b,shade,.05+.12*r(),-.35);
    }
    for(let i=0;i<(stone?1200:520);i++){
      const x=w*r(),y=h*r(),d=1+15*r()**4;
      const ink=pick(['#554f53','#918685','#626a72','#fffef3','#fff9ec']);
      fleck(x,y,d,d*.42,ink,.08+r()*.35,-.51);
    }
  }
  if(stone){
    // Six slab faces. The unused strips also provide uncluttered UVs for trim.
    for(let k=0;k<7;k++){
      const x0=k===6?10:(k%2)*512+10,y0=Math.floor(k/2)*256+10;
      c.save();c.translate(x0,y0);
      const W=k===6?1004:492,H=k===6?166:236;
      if(k===6){
        for(let i=0;i<780;i++){
          const x=r()*W, y=r()*H, l=2+12*r();
          const shade=pick(['#766b65','#fffcef','#fffef9','#aaa295']);
          stroke(x,y,x+l,y-r()*4,shade,.5+r()*1.6,.09+.33*r());
          if(i<230)fleck(x,y,2+r()*4,r()*3,shade,.52,-.3);
        }
        let x=312, y=0;
        for(let i=0;i<17;i++){
          const X=x+26*r()-6,Y=y+r()*10;
          stroke(x,y,X,Y,'#54494a',1.1+r()*1.2,.74-i*.035);
          stroke(x,y-2,X,Y-2,'#fffef1',1.7,.62);
          x=X;y=Y;
        }
      }
      for(let i=0;i<4;i++){
        c.save();
        if(i===1){c.translate(W,0);c.rotate(PI/2)}
        if(i===2){c.translate(W,H);c.rotate(PI)}
        if(i===3){c.translate(0,H);c.rotate(-PI/2)}
        const span=i%2?H:W;
        for(let j=0;j<30;j++){
          const x=r()*span, y=r()**3*10;
          stroke(x,y,x+span*.12*r(),y+r()*2,'#766f6a',.4+r()*2.6,.09+r()*.34);
          stroke(x,y+3,x+span*.15*r(),y+3,'#fffbee',1+r()*2,.54);
          if(j<7){
            const a=3+14*r();
            fleck(x,1,a,a*.8,'#686360',.38+r()*.4,.24);
            fleck(x,5,a*.8,a*.5,'#fffaf0',.58,.23);
            for(let k=0;k<8;k++) fleck(x+r()*a*2-a,r()*a,2,1,'#646060',r()*.6);
          }
        }
        if(i<2||r()<.25){
          let u=r()*span,v=0;
          for(let j=0;j<13;j++){
            const U=u+23*r()-6,V=v+r()*7;
            stroke(u,v,U,V,'#534b4d',.3+r()*1.7,.77-j*.04);
            stroke(u,v+1.8,U,V+1.8,'#fffef0',1.2,.8-j*.05);
            u=U;v=V;
          }
        }
        c.restore();
      }
      c.restore();
    }
  }
  if(tile){
    const g=c.createLinearGradient(0,0,w,0);
    for(const [t,ink] of [[0,'#292832cc'],[.11,'#53525c55'],[.29,'#a09d9f11'],[.6,'#fffef0aa'],[.95,'#51535833'],[1,'#48434a88']]){
      g.addColorStop(t,ink);
    }
    c.globalAlpha=1;c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=1;i<=4;i++) {
      const y=i*h*.25,edge=c.createLinearGradient(0,y-23,0,y);
      edge.addColorStop(0,'#796e6700');edge.addColorStop(1,'#47444a');
      c.globalAlpha=.84;c.fillStyle=edge;c.fillRect(0,y-23,w,23);
      c.fillStyle='#433f41';c.fillRect(0,y-2.8,w,2.8);
      c.fillStyle='#fff';c.globalAlpha=.95;c.fillRect(0,y%h,w,5.5);
      for(let j=0;j<30;j++) {
        const x=r()*w;
        fleck(x,y-7*r(),.8+r()*17,r()*6,pick(['#292634','#6b6867','#fff9ee']),.4+r()*.5);
        stroke(x,y%h,x+2*r(),y%h+r()*40,'#fffceb',2+5*r(),.31);
      }
    }
  }
  if(kind==='ends'){
    // Lotus relief on the end tiles. The corners are left white for the other trim.
    c.save();c.translate(w/2,h/2);
    for(const [radius,ink] of [[240,'#414046'],[225,'#a59f97'],[207,'#c6c4be'],[194,'#5f5f61'],[180,'#757376']]){
      c.beginPath();c.fillStyle=ink;c.arc(0,0,radius,0,2*PI);c.fill();
    }
    for(let j=0;j<8;j++){
      c.rotate(PI/4);
      c.beginPath();c.moveTo(0,29);c.bezierCurveTo(-30,47,-61,92,0,163);
      c.bezierCurveTo(57,104,38,52,0,29);c.fillStyle='#a4a29d';c.fill();
      c.lineWidth=10;c.strokeStyle='#514e50';c.stroke();
      stroke(0,55,0,139,'#726b65',12,.77);
      c.globalAlpha=1;
    }
    c.fillStyle='#bebeb7';c.beginPath();c.arc(0,0,36,0,PI*2);c.fill();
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
  const stone=batch('石座与屋脊',wash('stone'));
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
  // UV islands are inset from atlas borders. Edges get short hand-brushed marks.
  function slab(x,y,z,W,H,L,paint,face){
    const w=W/2,h=H/2,l=L/2;
    const bench=W>1.3||L>1.3;
    const x0=(bench?10:(face%2)*512+10)/1024;
    const y0=1-(bench?778:Math.floor(face/2)*256+10)/1024;
    const tint=color(paint);
    function surface(corners,shade=1,axis=null){
      const k=stone.v.length/3;
      corners.forEach(([a,b,d],i)=>{
        let u=i===1||i===2?1:0,v=i>1?1:0;
        if(bench&&L>W&&!axis)[u,v]=[v,u];
        if(bench&&face%2)u=1-u;
        if(bench&&face>=3)v=1-v;
        const shortSide=axis&&(axis==='x'?W:L)<1;
        const U=shortSide?u*184:(bench?1004:492)*u;
        const Vsize=axis?min(126,H*480):bench?166:236;
        vert(stone,V(x+a*w,y+b*h,z+d*l),tint,x0+U/1024,y0-v*Vsize/1024,shade);
      });
      quad(stone,k,k+1,k+2,k+3);
    }
    surface([[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]]);
    surface([[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]],.54);
    for(const s of signs){
      surface([[-s,-1,s],[s,-1,s],[s,1,s],[-s,1,s]],.86,'x');
      surface([[s,-1,s],[s,-1,-s],[s,1,-s],[s,1,s]],.9,'z');
    }
  }
  // One smooth post shaft with faded chalk near its foot and ink beneath the bracket.
  function shaft(x,z){
    const start=wood.v.length/3, n=20, phase=rand();
    for(const [i,[y,tint]] of [[.246,0x968884],[.396,0xebe4d6],[.726,0xefc3ac],
                               [1.25,0xf7beab],[2.07,0xd89f8c],[2.44,0xb68674],[2.82,0x77554b]].entries()){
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
    slab(x,.459,z,w,.1,l,0xccc1b7,Math.floor(rand()*6));
    slab(x,.511,z,w-.009,.022,l-.009,0xf3eee5,Math.floor(rand()*6));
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
      // Continuous UV across the curving eave. Hide the joints between beam sections.
      const base=wood.v.length/3;
      beam(wood,P,Q,.113,.144,0xbc8878);
      for(let j=0;j<10;j++){
        wood.uv[(base+j)*2]=.34+Math.floor(j/2)*.119;
        wood.uv[(base+j)*2+1]=.45*(j%2?b:a)+.32*side;
      }
      beam(trim,point(a,A+.051,-.137),point(b,A+.051,-.137),.018,.02,dark);
      const u=(a+b)/2;
      const start=max(inner,abs(u)<G&&!gable?0:abs(u));
      const c=color(choose([0xc0c7d1,0xd4d9df,0xc1c6cf,0xb9c2cd,0x99a0a9]),.8+rand()*.28);
      const phase=rand()*.18;
      const sections=max(2,Math.ceil((A-start)*6));
      for(const roll of [true,false]){
        const startHere=roll?max(inner,abs(a)<G&&!gable?0:abs(a)):start;
        const profile=roll?[[-.046,.004],[-.042,.042],[-.017,.063],[.017,.063],[.042,.042],[.046,.004]]
                          :[[-step*.5,.043],[-step*.27,.019],[0,.013],[step*.27,.019],[step*.5,.043]];
        let k=tile.v.length/3;
        for(let j=0;j<=sections;j++){
          const v=startHere+(A+.083-startHere)*j/sections;
          let col=roll?color(0xd1d6df,.9+.28*rand()):c;
          for(let s=0;s<profile.length;s++){
            const [dx,dy]=profile[s];
            const x=(roll?a:u)+dx;
            const d=max(v,abs(x)<G&&!gable?0:abs(x));
            const p=point(x,d,dy+(roll?.012:0));
            vert(tile,p,col,s/(profile.length-1),phase+(A-d)*1.06,(roll?1.14:.95)*(.84+.25*j/sections));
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
      const end=trim.v.length/3;
      const pigment=color(0xe9e8ea,.8+rand()*.38);
      vert(trim,at(a,A+.12,y),pigment,.5,.5);
      for(let j=0;j<=14;j++){
        const angle=2*PI*j/14, c=cos(angle), s=sin(angle);
        vert(trim,at(a+.053*c,A+.116,y+.053*s),pigment,.5+.46*c,.5+.46*s);
        if(j)trim.idx.push(end,end+j,end+j+1);
      }
      // One shallow scallop below each channel, undercut by a shadow.
      const q=trim.v.length/3;
      for(const [du,h] of [[-.068,.007],[0,-.013],[.068,.007],[0,-.052]]){
        vert(trim,point(u+du,A+.095,h),color(h<-.04?0x737174:0xbaafa1),0,0);
      }
      quad(trim,q,q+1,q+2,q+3);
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
