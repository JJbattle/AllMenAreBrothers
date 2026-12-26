// Coordinates follow B_Terrace and B_Lamp in the level survey, in metres.
// Geometry joins the existing step batch and needs no additional textures.
export const lampSite={x:6,n:35.5,r:.4};

export function stoneCourt(paving,mul){
  let seed=74061;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const between=(a,b)=>a+(b-a)*rand();
  const {x:lx,n:ln}=lampSite;

  // Small fissures on the worn face, narrowing to a hairline.
  function hairline(a,b,tint){
    const [x,n,z]=a,dx=b[0]-x,dy=b[1]-n;
    const point=(t,offset)=>[x+t*dx-offset*dy,n+t*dy+offset*dx,z+.0017];
    const colour=tint.clone().multiplyScalar(.5);
    let previous;
    for(const t of [0,.14,.27,.44,.6,.67]){
      const offset=t===0?0:between(-.047,.047);
      const next=[point(t,offset),point(t,offset+.014*(.72-t))];
      if(previous)paving.face([previous[0],next[0],next[1],previous[1]],colour);
      previous=next;
    }
  }

  // Lime and grit beneath the flags. Keep some colour in open joints.
  paving.face([[2,27,2.990],[16,27,2.990],[16,37,2.990],[2,37,2.990]],mul(0xcdcdc1,.88));
  function flag(x,n,w,h){
    const z=3+rand()*.007;
    // Stone in the middle has been walked smooth. At the perimeter the
    // corners have lost larger chips, and damp green-grey collects in hollows.
    const edge=Math.min(x+w/2-2,16-x-w/2,n+h/2-27,37-n-h/2);
    const damp=Math.max(0,1-edge/2.4);
    const colour=mul([0xeef3f4,0xf5f4ef,0xe2ebed,0xeeeff1,0xecece5][Math.floor(rand()*5)],
      between(.93,1.055)*(1-.18*damp));
    colour.lerp(mul(0xb1bca5,.9),damp*rand()*.55);
    const corners=[[x,n],[x+w,n],[x+w,n+h],[x,n+h]];
    const top=[],lip=[],tones=[];
    for(let i=0;i<4;i++){
      const [a,b]=corners[i],dx=i===0||i===3?1:-1,dy=i<2?1:-1;
      const chip=.009+(.091+.054*damp)*rand()**4;
      const cutX=chip*between(.58,1.35),cutY=chip*between(.46,1.08);
      const rim=between(.006,.014),gap=between(.001,.004);
      for(const [u,v] of (dx===dy?[[0,cutY],[cutX,0]]:[[cutX,0],[0,cutY]])){
        const X=a+dx*(u+gap),N=b+dy*(v+gap);
        // Adjacent stones share the same drift of a course or joint.
        const drift=(a===2||a===16)?0:.11*Math.sin(17*a+.33*n);
        const cant=(a-9)*.01*Math.sin((b-27)*3.5)*Math.sin((b-27)*Math.PI/10);
        const U=X+(N-n-h/2)*drift,V=N+cant;
        lip.push([U,V,2.989]);
        top.push([U+rim*dx,V+rim*dy,z]);
        const shadow=.46*Math.exp(-3*((X-lx)**2+(N-ln)**2));
        tones.push(colour.clone().multiplyScalar(between(.93,1.04)-shadow-damp*rand()*.1));
      }
    }
    paving.face(top,tones);
    if(rand()<.32){
      const i=Math.floor(rand()*4)*2;
      hairline(top[i],top[(i+4)%8],colour);
    }
    const low=colour.clone().multiplyScalar(.87);
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      paving.face([lip[i],lip[j],top[j],top[i]],[low,low,tones[j],tones[i]]);
    }
  }
  // Reclaimed lengths in staggered courses. Fit the last stone instead
  // of leaving thin slivers at the wall.
  for(let n=27;n<37;){
    const h=37-n<.95?37-n:between(.47,.62);
    for(let x=2;x<16;){
      const span=x===2?between(.46,1.26):between(.86,1.53);
      const w=16-x-span<.49?16-x:span;
      flag(x,n,w,h);
      x+=w;
    }
    n+=h;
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
