import {flightWidth,lane} from './route.js';

// Symmetric bends with straight run-ins. The centre line and kerbs share
// cross sections, so the paving fans out without overlapping at the turns.
const radius=3.44, angle=1.41;
const arc=radius*angle, straight=(8-2*radius*(1-Math.cos(angle)))/Math.sin(angle);
const toBend=(10-2*radius*Math.sin(angle)-straight*Math.cos(angle))*.5;
const length=2*(toBend+arc)+straight;
export function courtLine(t){
  const d=length*Math.min(t,1-t),a=Math.max(0,Math.min(angle,(d-toBend)/radius));
  const u=Math.sin(a),v=Math.cos(a),extra=Math.max(0,d-toBend-arc);
  const dx=radius*(1-v)+u*extra,dn=Math.min(toBend,d)+radius*u+v*extra;
  return {x:t<.5?6+dx:14-dx,n:t<.5?27+dn:37-dn,acrossX:v,acrossN:-u};
}
export const lampSite={x:6,n:35.5,r:.4};

export function stoneCourt(paving,mul,earth,ground,leaves){
  let seed=74061;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const between=(a,b)=>a+(b-a)*rand();
  const {x:lx,n:ln}=lampSite;
  // The hard-packed surface carries all the way to the rock. Tiny colour
  // changes mark the cool hollows without drawing a second path border.
  const base=earth.p.length/3,cols=57;
  for(let j=0;j<=40;j++)for(let i=0;i<cols;i++){
    const x=2+i*.25,n=27+j*.25;
    const edge=Math.max(0,1-Math.min(x-2,16-x,n-27,37-n)/1.8);
    const ripple=Math.sin(x*2.12+n*.96)*Math.sin(n*2.61-.33*x);
    const shade=.83+.083*ripple+between(-.029,.029)-.22*edge;
    const k=base+j*cols+i;
    earth.p.push(x,2.991+.005*ripple+.006*edge,-n);
    earth.c.push(.87*shade,.83*shade,.802*shade);
    earth.wear.push(.5,.5);
    if(j<40&&i<cols-1)earth.idx.push(k,k+1,k+cols+1,k,k+cols+1,k+cols);
  }
  // Irregular runs of two to four broad flags per course. Half-buried edges,
  // short missing corners and occasional fine fractures break the silhouette.
  function stone(points,level,side){
    const chips=[],top=[],lip=[],tones=[];
    const colour=mul([0xe0e4df,0xe0e7e9,0xdfe5e6,0xd4dbe1,0xe6e7dc][Math.floor(rand()*5)],between(.91,1.12));
    const z=level+between(.001,.006);
    for(let i=0;i<4;i++){
      const q=points[i];
      const outside=side<0?(i===0||i===3):side>0&&(i===1||i===2);
      const loss=between(.015,.058)+(outside?.19:.08)*rand()**3;
      for(const prev of [-1,1]){
        const [x,n]=points[(i+4+prev)%4];
        const t=Math.min(.27,loss/Math.hypot(x-q[0],n-q[1]));
        chips.push([q[0]+t*(x-q[0]),q[1]+t*(n-q[1]),outside]);
      }
    }
    const [cx,cn]=points.reduce(([x,n],p)=>[x+p[0]*.25,n+p[1]*.25],[0,0]);
    for(const [x,n,outer] of chips){
      const r=Math.hypot(cx-x,cn-n)||1,dx=(cx-x)/r,dn=(cn-n)/r;
      lip.push([x+.004*dx,n+.004*dn,level-.038]);
      const bevel=between(.011,.022);
      const worn=outer?rand()**1.35:0;
      top.push([x+bevel*dx,n+bevel*dn,z-.014*worn]);
      tones.push(colour.clone().lerp(mul(0xb39874,.96),worn*.74).multiplyScalar(between(.92,1.06)));
    }
    paving.connect(lip,top,mul(0xa9a292,.76));
    paving.face(top,tones);
    if(!side&&rand()<.46){
      const j=2*Math.floor(rand()*4),[x,n]=top[j],[u,v]=top[(j+4)%8];
      let prev;
      for(const t of [0,.13,.24,.42,.56,.68]){
        const offset=t===0?0:between(-.039,.039);
        const line=[0,(.69-t)*.011].map(w=>[x+t*(u-x)-(offset+w)*(v-n),n+t*(v-n)+(offset+w)*(u-x),z+.0011]);
        if(prev)paving.face([...prev,line[1],line[0]],colour.clone().multiplyScalar(.54));
        prev=line;
      }
    }
  }
  function courses(line,count,z){
    let p=line(0);
    for(let j=1;j<=count;j++){
      const q=line(j/count),v=rand();
      const cuts=v<.23?[0,between(.38,.62),1]:v<.89?[0,between(.21,.40),between(.59,.77),1]:[0,.21,.44,.72,1];
      const at=(row,t)=>{
        const w=row.l+(row.r-row.l)*t;
        return [row.x+w*row.acrossX,row.n+w*row.acrossN];
      };
      // Paint a soft band under the stones. Any gap or broken corner
      // exposes actual earth, including on the tighter inner radius.
      ground.stain((p.x+q.x)*.5,(p.n+q.n)*.5,2.27,.73,.71,'0,255,255',Math.atan2(p.acrossN,p.acrossX));
      for(const edge of [0,1]){
        const [x,n]=at(p,edge),[u,v]=at(q,edge);
        ground.stain((u+x)*.5,(v+n)*.5,Math.hypot(u-x,v-n)*.98,.22,.48,'0,255,255',Math.atan2(v-n,u-x));
        ground.stain(x,n,.39,.23,.26,'255,0,255',n);
      }
      for(let k=1;k<cuts.length;k++){
        const a=cuts[k-1],b=cuts[k];
        stone([at(p,a),at(p,b),at(q,b),at(q,a)],z,k===1?-1:k===cuts.length-1?1:0);
      }
      p=q;
    }
  }
  courses(t=>{
    const row=courtLine(t),size=flightWidth*.5+.1*Math.sin(t*Math.PI);
    const drift=()=>t===0||t===1?0:between(-.135,.11);
    return {...row,l:-size+drift(),r:size+drift()};
  },23,3);

  // Between stairs the path has real earth shoulders even at its narrowest.
  courses(t=>{
    const n=10+13*t,[a,b]=lane(n);
    const w=t===0?1.5:t===1?flightWidth/2:1.37+.11*Math.cos(t*6.28);
    const drift=()=>t===0||t===1?0:between(-.145,.13);
    return {x:(a+b)*.5,n,acrossX:1,acrossN:0,l:-w+drift(),r:w+drift()};
  },20,1.5);

  function grit(x,n,z,scale){
    ground.stain(x,n,scale*1.9,scale*.88,.52,'0,255,255',.32);
    const pts=[[-1,-.36],[-.12,-.7],[1,-.11],[.78,.42],[-.56,.55]]
      .map(([u,v])=>[x+scale*u,n+scale*(v+.35*u),z+scale*(.09+.09*u)]);
    paving.connect(pts.map(([u,v])=>[u,v,z-.022]),pts,mul(0xb4a690,.78));
    paving.face(pts,mul(0xc6b69e,between(.78,1.16)));
  }
  // Windblown litter and flint collect unevenly against the shoulder.
  for(let i=0;i<78;i++){
    const s=i%2?1:-1,t=between(.09,.91),court=i<44;
    const p=courtLine(t),n=10+13*t,[a,b]=lane(n),z=court?2.992:1.501;
    const d=s*between(2.11,2.91);
    const x=court?p.x+p.acrossX*d:(a+b)/2+s*between(1.65,2.05);
    const y=court?p.n+p.acrossN*d:n;
    if(court&&(x<2.55||x>15.56||y>36.5||y<27.4))continue;
    ground.stain(x,y,between(.24,.66),between(.12,.34),between(.16,.41),'255,0,255',x*.7);
    for(let k=0;k<8;k++){
      const u=x+between(-.29,.29),v=y+between(-.21,.21);
      if(k<2)grit(u,v,z,between(.027,.11));
      else {
        const l=between(.048,.14),r=between(-.09,.07);
        leaves.face([[u,v,z+.007],[u+l,v+r,z+.007],[u+l*.56,v+r*.53+.013,z+.009]],mul(k%3?0x958356:0xc1a060,between(.68,1.24)));
      }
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
