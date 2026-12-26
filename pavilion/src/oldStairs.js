// East, north and finished height, in metres. Work in a frame facing up
// the stairs. N and W start below, E and S at the top of a scenic descent.
export function carvedFlight({paving,earth,mul,ground},left,north,base,width,count=10,dir='N'){
  const length=count*.4,down=dir==='E'||dir==='S';
  const start=down?base-(count+1)*.15:base;
  function world(u,v,z){
    if(dir==='E')return [left+length-v,north+u,z];
    if(dir==='W')return [left-v,north+u,z];
    return [left+u,north+v-(down?length:0),z];
  }
  let seed=Math.round(7194+left*431+north*273+base*117);
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const vary=r=>r*(2*rand()-1);
  const palette=[0xf3e7d9,0xdde3e1,0xe7e4db,0xd1d5d5,0xece8e0,0xe5ded1];
  const shade=mul(0xa2a3a1,.67),soil=mul(0xd7d0c9,.94);
  const phase=rand()*6.28;
  function margins(t){
    const w=.24*(1-t)**5+.06;
    const shift=.085*Math.sin(5*t+phase);
    return [shift-w+vary(.068),width+shift+w+vary(.075)];
  }
  // A narrow undercourse of earth gives every joint a dark floor.
  // Silt creeps onto the two edges independently and partly covers the tails.
  function bank(v,h,side,limit){
    const inset=.08+.085*Math.sin(phase+side*1.38*v)+vary(.046);
    const inner=limit-inset*side,outer=limit+side*(.31+vary(.09));
    const z=h+vary(.019),peak=v+.21+vary(.094);
    const [x,n]=world(limit,peak,z);
    ground.stain(x,n,.39,.31,.55,'255,0,255',phase);
    ground.stain(x,n,.31,.19,.48);
    const a=world(inner+side*.072,v,h-.115),b=world(inner,peak,z-.023);
    const c=world(inner+side*.034,v+.4,h-.006);
    const d=world(outer,v,h-.16),e=world(outer,peak,z+.028);
    const f=world(outer,v+.4,h+.037);
    earth.face([a,d,e,b],[shade,shade,soil,soil],side<0);
    earth.face([b,e,f,c],[soil,soil,soil,soil],side<0);
  }

  // Shared, slanting joints. The bevel varies along the exposed lip, with
  // a few deeper chips, a worn centre and a darker lower course.
  function stone(a,b,v,h,skew,last){
    const tint=mul(palette[Math.floor(rand()*palette.length)],.99+vary(.085));
    const mid=(a[0]+b[0])*.5,len=b[0]-a[0],heel=last?.4:.445;
    const fall=vary(.005),level=h+vary(.004);
    const gap=.005+rand()*.007;
    const front=u=>skew*(u/width-.5)+.004+vary(.009);
    const z=u=>level+fall*(u-mid)/len-.009*Math.max(0,1-((u-.48*width)/.94)**2);
    const rim=[],top=[],tones=[];
    const edge=(u,t,du,dt,loss=0)=>{
      rim.push(world(u,v+t,z(u)-.015-rand()*.01-loss));
      top.push(world(u+du,v+t+dt,z(u+du)-.12*loss));
      const dust=Math.max(0,1-Math.min(u,width-u)/.38);
      tones.push(tint.clone().lerp(soil,.56*dust).multiplyScalar(.99+vary(.055)));
    };
    const l=a[0]+gap,r=b[0]-gap;
    const lc=.024+.065*rand()**2,rc=.024+.062*rand()**2;
    edge(l,.048+lc*.38,.015,.012);
    edge(l+lc,front(l),.005,.018);
    const chip=rand()<.53;
    const center=mid+vary(.14*len);
    if(chip)edge(center-.14*len,front(center),-.004,.014);
    edge(center,front(center)+.012,0,chip?.048:.019,chip?.018+.029*rand():0);
    if(chip)edge(center+.11*len,front(center),.008,.019);
    edge(r-rc,front(r),-.006,.018);
    edge(r,.055+rc*.34,-.013,.008);
    edge(b[1]-gap,heel-.039,-.017,-.004);
    edge(b[1]-gap-.059,heel,-.01,-.012);
    edge(a[1]+gap+.047,heel,.009,-.013);
    edge(a[1]+gap,heel-.04,.019,-.004);
    const low=tint.clone().multiplyScalar(.39),high=tint.clone().multiplyScalar(.83);
    const underside=rim.map(([x,n])=>[x,n,h-.35]);
    const hub=world(mid,v+.22,z(mid));
    for(let i=0;i<rim.length;i++){
      const j=(i+1)%rim.length;
      // Triangles avoid the automatic outline on every rectangular face.
      paving.face([underside[i],underside[j],rim[j]],[low,low,high]);
      paving.face([underside[i],rim[j],rim[i]],[low,high,high]);
      paving.face([rim[i],rim[j],top[j]],[high,high,tones[j]]);
      paving.face([rim[i],top[j],top[i]],[high,tones[j],tones[i]]);
      paving.face([hub,top[i],top[j]],[tint,tones[i],tones[j]]);
    }
  }

  // Tie both landings to the side banks below the lips of chipped stones.
  // The front of a descending run is the low end in the local frame.
  const under=start-.065;
  earth.face([world(-.29,0,under),world(width+.29,0,under),
    world(width+.29,length,under+count*.15),world(-.29,length,under+count*.15)],shade);
  let prev=margins(0);
  for(let i=0;i<count;i++){
    const v=.4*i,h=start+.15*(i+1),next=margins((i+1)/count);
    const skew=vary(.027);
    const course=rand();
    const joints=course<.13?[]:course<.72?[.5+vary(.18)]:[.283+vary(.064),.694+vary(.076)];
    const cuts=[[prev[0],next[0]],...joints.map(f=>[width*f,width*f+vary(.118)]),[prev[1],next[1]]];
    for(let j=1;j<cuts.length;j++)stone(cuts[j-1],cuts[j],v,h,skew,i===count-1);
    const at=(u,t,d)=>world(u,v+t,h-d);
    const lo=Math.min(prev[0],next[0]),hi=Math.max(prev[1],next[1]);
    // Keep the backing behind even the most deeply broken corner. A
    // full-height strip of soil at the front reads as a brown patch on stone.
    const recess=.114;
    earth.face([at(lo,.02,.033),at(hi,.02,.033),at(hi,.4,.033),at(lo,.4,.033)],shade);
    paving.face([at(lo,recess,.32),at(hi,recess,.32),at(hi,recess,.033),at(lo,recess,.033)],shade);
    for(const s of [-1,1])bank(v,h,s,(prev[s<0?0:1]+next[s<0?0:1])*.5);
    prev=next;
  }
}
