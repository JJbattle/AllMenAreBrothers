import {carvedFlight} from './oldStairs.js';

// Southwest drawing origins of the turns below the walking boundary.
// The last column names the outside corner. Each turn has two 3 m mouths.
export const landings=[
  [-6.5,-12,-1.5,'WS'],[1.3,-12,-3.3,'NE'],[1.3,-18.2,-4.5,'WS'],
  [10.7,-18.2,-6.9,'NE']
];
export const flights=[
  [-3.5,-12,-1.5,12,'E'],[1.3,-12,-3.3,8,'S'],[4.3,-18.2,-4.5,16,'E'],
  [10.7,-18.2,-6.9,8,'S']
];

// The long axes of the flags turn with the traveller. A patch of bare
// earth on the outside of the bend separates the road from the outcrop.
const turnStones=[
  [[.23,2.42],[1.24,2.33],[1.47,2.94],[.41,2.99],[.21,2.84]],
  [[1.32,2.35],[2.31,2.04],[2.48,2.54],[2.37,2.96],[1.56,2.94]],
  [[.25,1.88],[1.02,1.56],[1.28,2.25],[.33,2.35],[.18,2.17]],
  [[1.09,1.59],[1.91,1.25],[2.23,1.99],[1.34,2.28]],
  [[.59,1.32],[1.17,.81],[1.59,1.32],[.56,1.75],[.42,1.65]],
  [[1.21,.77],[1.96,.37],[2.16,.38],[2.34,1.01],[1.66,1.29]],
  [[1.98,1.22],[2.53,1.08],[2.67,1.85],[2.34,1.94]],
  [[2.25,.34],[2.81,.16],[2.98,.28],[2.97,1.02],[2.44,1.02]],
  [[2.61,1.09],[2.98,1.09],[2.99,2.33],[2.79,2.38]]
];

function turn({paving,earth,mul,ground,block,grass,range},x,n,z,corner){
  // Rotate alternate turnouts through 180 degrees, preserving winding.
  const sign=corner==='WS'?1:-1;
  const point=(u,v,h)=>[x+1.5+sign*(u-1.5),n+1.5+sign*(v-1.5),z+h];
  const rim=[[3,3],[0,3],[-.22,2.65],[-.29,1.88],[-.11,1.13],
    [.22,.61],[.64,.21],[1.19,-.11],[2.12,-.28],[2.78,-.17],[3,0]]
    .map(([u,v],i)=>point(u,v,i===0||i===1||i===10?-.012:range(-.013,.037)));
  const core=point(1.6,1.58,-.023);
  for(let i=0;i<rim.length;i++){
    const a=rim[i],b=rim[(i+1)%rim.length],shade=mul(0xd9cdbf,.86);
    earth.face([core,a,b],[mul(0xe6dfd7,1),shade,shade]);
  }
  // Seal the slope under the rounded shoulder into the supporting shelf.
  const foundation=rim.map(([u,v])=>[u,v,z-.62]);
  earth.connect(foundation,rim,mul(0xa29c8e,.78));
  earth.face([point(-.18,-.18,-.096),point(1.53,-.18,-.096),
    point(1.53,1.62,-.096),point(-.18,1.62,-.096)],mul(0xb6aa96,.7));

  for(const outline of turnStones){
    const u=outline.reduce((a,p)=>a+p[0],0)/outline.length;
    const v=outline.reduce((a,p)=>a+p[1],0)/outline.length;
    const lift=range(-.003,.013),pitch=range(-.024,.024);
    const tint=mul(0xdee1d9,range(.81,1.08));
    const top=outline.map(([a,b])=>point(a,b,lift+(a-u)*pitch));
    const edge=outline.map(([a,b])=>point(a+.039*(a-u),b+.039*(b-v),lift+(a-u)*pitch-.018));
    paving.connect(edge.map(([a,b])=>[a,b,z-.115]),edge,mul(0x998d78,.79));
    paving.connect(edge,top,tint);
    paving.face(top,tint);
    const [px,pn]=point(u,v,0);
    ground.stain(px,pn,.64,.54,.38);
  }

  // Partly buried sloping plates break up the old square outside corner.
  // Keep their upper edges below knee level so the next steps stay in view.
  for(const [u,v,w,d,h] of [[-.36,1.45,.56,.83,.21],[.06,.32,.88,.57,.36],
    [.64,.03,.63,.33,.18],[1.64,-.29,.73,.45,.19],[2.51,-.22,.35,.26,.08],
    [2.93,2.98,.36,.43,.24]]){
    const [px,pn]=point(u,v,0);
    block(px,pn,z-1.36,w,d,1.36+h,-.18*sign,-.09*sign,.89);
    ground.stain(px,pn,w*1.26,d*1.32,.76);
  }
  for(const [u,v,s] of [[.11,1.8,.39],[.68,.82,.24],[1.19,.41,.32],[2.32,.12,.18],[2.62,2.58,.23]]){
    for(let j=0;j<4;j++){
      const [px,pn]=point(u+range(-.12,.12),v+range(-.09,.09),0);
      grass(px,pn,z-.035,s*range(.55,1.28));
    }
  }
}

export function lowerBend(ctx){
  const {block,grass,range,plant=()=>{}}=ctx;
  for(const spec of landings)turn(ctx,...spec);
  for(const [x,n,top,count,dir] of flights)carvedFlight(ctx,x,n,top,3,count,dir);

  // West of the first turn. Leave the standing camera clear of the rim.
  for(let i=0;i<7;i++){
    const n=-13.2+i*1.16;
    const toe=.34*Math.sin(n*1.3);
    block(-7.86+toe,n,-6.05,range(1.04,1.29),range(1.11,1.56),range(4.36,5.33),-.14,-.08);
    block(-9.34,n-1.45,-11.2,range(1.78,2.41),range(1.91,2.54),range(7.41,9.08),.35,.11,.89);
  }
  // Low outer bank on the first traverse, never a dam across the tread.
  for(let i=0;i<10;i++){
    const x=-7.38+i*.81,grade=Math.max(0,x+3.5)*.375;
    const toe=.21*Math.sin(x*1.45);
    block(x,-13.1+toe,-7.5,range(.98,1.41),1.23,range(5.92,6.41)-grade,.17,-.06,.95);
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
  // Leave the wider breaks in the rim and the view around the turn open.
  for(const [x,n,h] of [[-6.46,-7.61,.48],[-3.54,-6.32,.24],[-6.37,-5.5,.32],[-3.52,-8.78,.48]]){
    for(let i=0;i<5;i++){
      const v=n+range(-.15,.15),z=Math.ceil((v+5)/.4)*.15;
      grass(x+range(-.09,.09),v,z-.047,range(.44,1.25)*h);
    }
  }
  // The first crown appears beyond the outer bank. The other two frame
  // the turn above the next flight.
  plant(-.82,-13.45,-3.2,.59,-.8,1);
  plant(5.74,-11.8,-3.03,.88,2.43,1);
  plant(6.28,-14.17,-3.28,.71,-1.32,1);
}
