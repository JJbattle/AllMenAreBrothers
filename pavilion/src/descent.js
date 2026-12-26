// Each landing's south-west corner and finished height in plan coordinates.
// The whole bend is scenery beyond the current walking boundary.
// W, E, S, N mark the edges with raised coping.
export const landings=[
  [-6.5,-12,-1.5,'WS'],[1.3,-12,-3.3,'NE'],[1.3,-18.2,-4.5,'WS'],
  [10.7,-18.2,-6.9,'NE']
];
// Start at the west or north end of each run, then descend in 40 × 15 cm steps.
export const flights=[
  [-3.5,-12,-1.5,12,'E'],[1.3,-12,-3.3,8,'S'],[4.3,-18.2,-4.5,16,'E'],
  [10.7,-18.2,-6.9,8,'S']
];
export function lowerBend(slab,block,grass,range,plant=()=>{}){
  function paver(x,n,w,l,z){
    slab(x,n,w,l,z-.44,.44,range(.85,1.09),.019);
  }
  function coping(x,n,w,l,z){
    slab(x,n,w,l,z-.69,range(.79,.84),.86);
  }
  for(const [x,n,z,edges] of landings){
    for(let row=0;row<4;row++){
      const off=row*.75;
      let start=0;
      for(const end of [range(.68,1.19),range(1.72,2.32),3]){
        paver(x+start,n+off,end-start-.005,.746,z);
        start=end;
      }
      coping(x+(edges.includes('W')?-.22:3),n+off,.22,.747,z);
      coping(x+off,n+(edges.includes('S')?-.22:3),.747,.22,z);
    }
  }
  for(const [x,n,top,count,dir] of flights){
    const east=dir==='E';
    for(let i=0;i<count;i++){
      const h=top-.15*(i+1),off=.4*i,join=range(.94,2.13);
      function cross(start,width){
        if(east)paver(x+off,n+start,.4,width,h);
        else paver(x+start,n-off-.4,width,.4,h);
      }
      if(top<=-4.5)cross(0,3);
      else {cross(0,join-.005);cross(join,3-join)}
      if(i%2===0)for(const side of [-.22,3]){
        if(east)coping(x+off,n+side,.797,.22,h);
        else coping(x+side,n-off-.8,.22,.797,h);
      }
      if(top>-4.5){
        const side=range(0,1)>.38?.04:2.96;
        if(east)grass(x+off+.2,n+side,h-.037,range(.18,.42));
        else grass(x+side,n-off-.2,h-.037,range(.17,.44));
      }
    }
  }

  // West of the first turn. Leave the standing camera clear of the rim.
  for(let i=0;i<7;i++){
    const n=-13.2+i*1.16;
    block(-7.63,n,-6.05,range(.87,1.19),range(1.11,1.56),range(4.93,5.52),-.14,-.08);
    block(-9.34,n-1.45,-11.2,range(1.78,2.41),range(1.91,2.54),range(7.41,9.08),.35,.11,.89);
  }
  // Low outer bank on the first traverse, never a dam across the tread.
  for(let i=0;i<10;i++){
    const x=-7.38+i*.81,grade=Math.max(0,x+3.5)*.375;
    block(x,-13.06,-7.5,1.04,1.07,range(6.06,6.85)-grade,-.1,-.12,.95);
    block(x-1.2,-14.9,-11.3,1.81,1.82,range(8.42,9.91)-grade,-.26,-.19,.91);
  }
  // The inner cliff rises towards the east, away from the first stair.
  for(let i=0;i<12;i++){
    const x=-2.38+i*.9;
    block(x,-7.64,-6.6,1.12,1.28,range(5.08,5.94)+.17*Math.max(x,0),.14,.13,.98);
  }
  for(let i=0;i<7;i++){
    const n=-8.7-.81*i;
    block(5.64,n,-7.9,1.4,1.52,range(5.33,7.09),.19,.15,.97);
    block(7.75,n+.4,-9.81,2.06,1.83,range(7.36,9.31),.28,.21,.94);
    if(i>=4)block(.15,n-3.25,-9.42,1.16,1.62,range(4.99,5.67),-.16,-.1,.92);
  }
  // The second traverse can be glimpsed through scattered mountain pines.
  for(let i=0;i<10;i++){
    const x=.65+i*.97,grade=Math.max(0,x-4.3)*.375;
    block(x,-19.45,-12.4,1.12,1.24,range(7.79,8.62)-grade,-.08,-.25,.92);
    block(x-1.35,-21.09,-16.24,2.16,2.34,range(9.55,11.55)-grade,-.15,-.16,.86);
    block(x+7.56,-13.18,-12.52,1.78,1.73,range(8.91,11.06),.13,.27,.94);
  }
  for(let i=0;i<5;i++){
    const n=-16.65-1.4*i;
    block(15.8,n,-14.7,2.22,1.99,range(9.2,12.06),.23,.3,.94);
    if(i>=2)block(8.81,n,-14.72,1.82,1.42,range(7.82,9.09),-.17,-.15,.88);
  }
  for(let i=0;i<18;i++){
    const x=range(-6.42,-3.61);
    grass(x,range(-12,-11.82),-1.52,range(.2,.56));
    const n=range(-11.86,-5.17),z=Math.max(-1.5,Math.ceil((n+5)/.4)*.15);
    grass(i%3||n< -9?-6.46:-3.55,n,z-.04,range(.24,.63));
  }
  // Use one instanced variant. The first crown appears beyond the outer
  // curb, while the other two frame the turn above the next flight.
  plant(-.82,-13.45,-3.2,.59,-.8,1);
  plant(5.74,-11.8,-3.03,.88,2.43,1);
  plant(6.28,-14.17,-3.28,.71,-1.32,1);
}
