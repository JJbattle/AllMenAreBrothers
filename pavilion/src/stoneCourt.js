import {lane,courtLine,flags,pineBed,courtBed,trailContact,lampSite} from './pathSurface.js';
export {courtLine,lampSite,pineSite} from './pathSurface.js';

export function stoneCourt(paving,mul,earth,ground,leaves){
  let seed=74061;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const between=(a,b)=>a+(b-a)*rand();
  const {x:lx,n:ln}=lampSite;
  pineBed.draw(earth);
  courtBed.draw(earth);
  // Cut stone, with a dark buried course, a narrow worn arris and a broad
  // tilted face. The warmest edges are where dirt overlaps the paving.
  const palette=[0xe0e4df,0xdde4e9,0xdce0df,0xd4dbe1,0xe6e4d6,0xced6d4];
  for(const {cx,cn,rim,top,outer,side,topAt} of flags){
    const base=mul(palette[Math.floor(rand()*palette.length)],between(.88,1.13));
    const tones=outer.map(out=>base.clone().lerp(mul(0xb39874,.96),out?between(.12,.66):0)
      .multiplyScalar(between(.91,1.06)));
    const dark=base.clone().multiplyScalar(.32),edge=base.clone().multiplyScalar(.78);
    paving.connect(rim.map(([x,n,z])=>[x,n,z-.14]),rim,[dark,dark,edge,edge]);
    paving.connect(rim,top,[edge,edge,base,base]);
    paving.face(top,tones);
    ground.stain(cx,cn,.9,.58,.64);
    for(let i=1;i<8;i+=2){
      const [x,n]=rim[i],[u,v]=rim[(i+1)%8];
      const outside=outer[i]&&outer[(i+1)%8];
      ground.stain((u+x)*.5,(v+n)*.5,Math.hypot(u-x,v-n)*.71,outside?.18:.084,outside?.76:.49,'0,255,255',Math.atan2(v-n,u-x));
      if(outside)ground.stain(x,n,.42,.25,.44,'255,0,255',n);
    }
    if(rand()<(side?.14:.41)&&cn>10.8&&Math.abs(cn-27)>.85&&Math.abs(cn-23)>.85&&cn<36.25){
      const j=2*Math.floor(rand()*4),[x,n]=top[j],[u,v]=top[(j+4)%8];
      let prev;
      for(const t of [0,.13,.24,.42,.56,.68]){
        const offset=t===0?0:between(-.039,.039);
        const line=[0,(.69-t)*.011].map(w=>{
          const a=x+t*(u-x)-(offset+w)*(v-n),b=n+t*(v-n)+(offset+w)*(u-x);
          return [a,b,topAt(a,b)+.0011];
        });
        if(prev)paving.face([...prev,line[1],line[0]],base.clone().multiplyScalar(.54));
        prev=line;
      }
    }
  }

  function grit(x,n,scale){
    ground.stain(x,n,scale*1.9,scale*.88,.52,'0,255,255',.32);
    const pts=[[-1,-.36],[-.12,-.7],[1,-.11],[.78,.42],[-.56,.55]]
      .map(([u,v])=>{
        const a=x+scale*u,b=n+scale*(v+.35*u);
        return [a,b,trailContact(a,b)+scale*(.072+.046*u)];
      });
    paving.connect(pts.map(([u,v,z])=>[u,v,z-.029]),pts,mul(0xb4a690,.78));
    paving.face(pts,mul(0xc6b69e,between(.78,1.16)));
  }
  // Windblown litter and flint collect unevenly against the shoulder.
  for(let i=0;i<78;i++){
    const s=i%2?1:-1,t=between(.09,.91),court=i<44;
    const p=courtLine(t),n=10+13*t,[a,b]=lane(n);
    const d=s*between(2.11,2.91);
    const x=court?p.x+p.acrossX*d:(a+b)/2+s*between(1.65,2.05);
    const y=court?p.n+p.acrossN*d:n;
    if(court&&(x<2.83||x>17.24||y>36.5||y<27.4))continue;
    ground.stain(x,y,between(.24,.66),between(.12,.34),between(.16,.41),'255,0,255',x*.7);
    for(let k=0;k<8;k++){
      const u=x+between(-.29,.29),v=y+between(-.21,.21);
      if(k<2)grit(u,v,between(.027,.11));
      else {
        const l=between(.048,.14),r=between(-.09,.07);
        const tip=(x,n)=>[x,n,trailContact(x,n)+.005];
        leaves.face([tip(u,v),tip(u+l,v+r),tip(u+l*.56,v+r*.53+.013)],mul(k%3?0x958356:0xc1a060,between(.68,1.24)));
      }
    }
  }
  // Part of a dry retaining wall doubles as a rest under the pine.
  // Face the two surviving runs into the open floor. Offset the stones
  // vertically and horizontally so a cap bridges the joints beneath it.
  function ledge(point,courses){
    for(const [low,hi,depth,cuts] of courses){
      for(let j=1;j<cuts.length;j++){
        const l=cuts[j-1]+.007,r=cuts[j]-.009;
        const face=depth+between(-.022,.018),back=face+.65;
        const chip=between(.05,.132),tip=between(.042,.084);
        const corners=[[l,face+.09],[l+tip,face],[r-chip,face+.018],[r,face+chip],
          [r,back-.074],[r-.097,back],[l+.088,back],[l,back-.11]];
        const wear=between(-.021,.017),slope=between(-.018,.018);
        const plane=(x,y)=>3+hi+wear+slope*(x-l)-.015*(y-face);
        const ring=(pad,offset)=>corners.map(([x,y])=>{
          const a=x+Math.sign((l+r)*.5-x)*pad,b=y+Math.sign((back+face)*.5-y)*pad;
          return point(a,b,offset===null?3+low:plane(a,b)+offset);
        });
        const bottom=ring(.01,null),rim=ring(0,-.029),top=ring(.032,0);
        const c=palette[Math.floor(rand()*palette.length)],shade=between(.78,1);
        const under=mul(0x7d7767,(low<0?.31:.7)*shade),mid=mul(c,.74*shade),high=mul(c,1.07*shade);
        paving.connect(bottom,rim,[under,under,mid,mid]);
        paving.connect(rim,top,[mid,mid,high,high]);
        paving.face(top,high);
        const [x,n]=point((r+l)/2,face,0);
        ground.stain(x,n,.87,.47,.77);
      }
    }
  }
  ledge((x,y,z)=>[5.41+x*.72,36.06+y+.054*x,z],[
    [-.12,.19,.04,[.57,1.44,2.46,3.14,4.21,4.93]],
    [.12,.32,.09,[.59,1.11,1.9,3.21,3.84,4.66]],
    [.25,.48,0,[.67,2.47,3.91,4.53]]
  ]);
  ledge((x,y,z)=>[2.67-y+.153*(x-30),x,z],[
    [-.1,.21,.04,[29.62,30.62,31.27,32.4,33.19,34.1]],
    [.14,.41,0,[29.74,30.17,31.71,33.36,33.95]]
  ]);

  // Flakes and pine duff follow the broken foot of the ledge. The two
  // bare patches between them remain wide enough for the fighting poses.
  for(const [a,b,spread,dir] of [[6.45,36.01,1.1,.12],[8.62,35.96,1.08,-.41],
    [3.15,31.17,1.58,1.48],[14.49,28.05,1.12,-.24],[11.4,27.82,1.32,.22],
    [3.59,34.42,1.16,-.91],[17.05,33.82,.82,1.28]]){
    for(let i=0;i<42;i++){
      const drift=between(-spread,spread),x=a+drift*Math.cos(dir)+between(-.42,.42);
      const n=b+drift*Math.sin(dir)+between(-.42,.42);
      if(x<2.41||x>17.73||n>36.63||n<27.06)continue;
      if(i%8===0){grit(x,n,between(.024,.092));continue}
      const t=dir+between(-1.8,1.8),dx=Math.cos(t),dy=Math.sin(t);
      const size=between(.052,.173),width=size*between(.045,.158);
      const point=(u,v)=>{const a=x+dx*u-dy*v,b=n+dy*u+dx*v;return [a,b,trailContact(a,b)+.004]};
      leaves.face([point(0,0),point(size*.5,-width),point(size,0),point(size*.37,width)],
        mul(i%4?0x927751:0xc1984f,between(.6,1.4)));
    }
  }
  // Hexagonal stone lantern. One face looks down the approach. Profile
  // coordinates are [height above the court, radius, light, corner lift].
  const ash=0xe6e3d7,lichen=0xc5c9b3;
  function point(side,t,r,z){
    const a=side*Math.PI/3,b=a+Math.PI/3;
    return [lx+r*((1-t)*Math.cos(a)+t*Math.cos(b)),
            ln+r*((1-t)*Math.sin(a)+t*Math.sin(b)),3+z];
  }
  function profile(rows,pigment=ash,subdivisions=1){
    let last;
    for(const [z,r,light=.55,lift=0] of rows){
      const ring=[];
      for(let i=0;i<6*subdivisions;i++){
        const t=i%subdivisions/subdivisions;
        ring.push(point(Math.floor(i/subdivisions),t,r,z+lift*(1-2*t)**2));
      }
      const tint=mul(pigment,light);
      if(last)paving.connect(last,ring,tint);
      else paving.face(ring.filter((_,i)=>i%subdivisions===0),tint,true);
      last=ring;
    }
    paving.face(last.filter((_,i)=>i%subdivisions===0),mul(pigment,1.05));
  }
  // Wide plinth, moulded foot, tapered shaft and a stepped lotus seat.
  profile([[-.02,.315],[.075,.33,.6],[.104,.30,.96],[.122,.255,.73],
    [.145,.254,.63],[.184,.26,.82],[.205,.225,1.08],[.23,.185,.88]],lichen);
  profile([[.223,.17],[.26,.163,.81],[.28,.137,1.08],[.89,.116,1],
    [.906,.14,.9],[.94,.14,1.07],[.961,.122,.63],[1.006,.208,.75],
    [1.031,.294,.64],[1.054,.33,.88],[1.104,.33,1.08],[1.13,.298,1.16],
    [1.133,.243,1],[1.166,.231,.67],[1.217,.23,.94],[1.228,.208,.72]]);
  // Six through openings with splayed stone reveals and a warm core.
  // Each jamb wraps around a corner to meet the next face.
  for(let i=0;i<6;i++){
    const jamb=z=>[[i-1,.83,.23],[i,0,.23],[i,.17,.23],[i,.19,.205],
      [i,.15,.167],[i,0,.167],[i-1,.85,.167],[i-1,.81,.205]]
      .map(([side,t,r])=>point(side,t,r,z));
    const hi=mul(ash,.96),lo=mul(ash,.51);
    paving.connect(jamb(1.217),jamb(1.406),[lo,lo,hi,hi]);
  }
  profile([[1.162,.087],[1.24,.105,1],[1.317,.112,1.58],[1.389,.099,1.36],[1.473,.073,.9]],0xd3954d);
  profile([[1.399,.207],[1.413,.23,.66],[1.47,.23,.85],[1.491,.249,.72],[1.515,.26,.92],[1.518,.313,.64]]);
  // Thin upturned eaves over a concave six-part cap, with narrow ribs.
  profile([[1.508,.285],[1.478,.423,.53,.047],[1.491,.44,.94,.05],
    [1.517,.432,1.06,.05],[1.554,.313,1.09,.026],[1.617,.201,1.03,.009],
    [1.716,.102,1.1],[1.728,.093,.86]],ash,6);
  profile([[1.719,.086],[1.74,.108,.8],[1.757,.088,1.15],[1.766,.048,.8],
    [1.795,.079,1],[1.826,.072,1.14],[1.87,.013,1.07]],0xf1e4cb);
}
