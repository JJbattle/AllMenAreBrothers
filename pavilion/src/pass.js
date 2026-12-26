// B shares the last two metres of its approach with the pavilion section.
// East, north, height in metres. Treat a flight and its support as one unit.
import {stoneCourt} from './stoneCourt.js';
import {lane} from './route.js';

export const upperRuns=[[4.5,23,1.5],[12.5,37,3]];
export function buildPass({block,slab,plant,grass,range,ground,earth,paving,leaves,mul}){
  const pick=range;
  function soil(x,n,X,N,z,Z=z,shade=.66){
    earth.face([[x,n,z],[X,n,z],[X,N,Z],[x,N,Z]],mul(0xd2d8d3,shade));
  }
  function stairs(x,n,z){
    // Keep the bed under the bevel. Extend it past both curbs and into
    // the cliff, including the narrow seams between neighbouring slabs.
    soil(x-2.7,n,x+5.7,n+4,z-.046,z+1.454);
    for(let i=0;i<10;i++){
      const h=z+.15*(i+1),back=n+.4*i;
      let start=0;
      const joints=i%3?[pick(.68,1.1),pick(1.61,2.24),3]:[pick(1.12,1.76),3];
      for(const end of joints){
        slab(x+start,back,end-start-.004,.407,h-.48,.48,pick(.85,1.09),pick(.012,.024));
        start=end;
      }
      if(i%2===0)for(const j of [-.22,3]){
        slab(x+j,back,.22,.799,h-.52,.655,pick(.72,.95),.023);
      }
      for(const j of [-.27,3.27]){
        const u=x+j,v=back+.2;
        grass(u,v,h-.12,pick(.18,.58));
        block(u+(j<0?-.2:.2),v,h-.38,.24,pick(.2,.38),pick(.27,.52),0,.05,.84);
      }
    }
  }
  for(const args of upperRuns)stairs(...args);
  // The tread ends exactly on the court. Dirt fills all gaps under its rim.
  soil(-1,27,19,37,2.94);
  soil(-1,24,2.04,27,1.7,2.94);
  soil(10.06,24,19,27,1.7,2.94);
  soil(-1,37,9.93,41,2.94,4.26);
  soil(18.07,37,21,41,2.94,4.26);
  soil(6,41,20,48,4.453);
  stoneCourt(paving,mul);
  for(let j=0;j<6;j++){
    let p=0;
    for(const q of (j%2?[.69,2.01,3]:[1.38,3])){
      slab(12.5+p,41+j*.75,q-p-.006,.746,4.12,.38,pick(.88,1.03),.015);
      p=q;
    }
  }
  // A glimpse of the next flight beyond the playable turn. The western
  // approach is screened by the shoulder; this is not the gate landing.
  for(let i=0;i<10;i++){
    const x=12.5-.4*(i+1),h=4.65+i*.15;
    slab(x,42.5,.405,3,h-.54,.54,pick(.86,1.06),.02);
    if(i%2===0)for(const n of [42.28,45.5])slab(x-.4,n,.8,.22,h-.42,.69,.8);
  }

  // The cuts enclose three sides of the terrace. Vary the dip, height and
  // aspect of each shoulder. The high masses also screen the future gate.
  function crag(x,n,rx,rn,top,dx,dn,tone=.94,base=-2){
    block(x,n,base,rx,rn,top-base,dx,dn,tone);
  }
  for(const spec of [
    [.12,23.7,3.05,4.6,9.58,.18,.06],[-.71,25.8,2.84,5.1,10.73,.28,.1],
    [2.56,24.28,1.83,2.48,7.2,-.38,.06],[9.94,23.86,2.62,2.61,8.16,.39,-.15],
    [13.45,23.68,4.7,3.46,10.35,.19,-.22],[16.7,24.7,4.86,3.05,8.2,.34,-.6],
    [-.24,28.8,3.14,3.41,11.48,-.12,.04],[-.71,33.2,3.36,3.56,12.04,-.28,.29],
    [-1.12,37.52,3.32,3.85,13.2,.14,.25],[3.37,40.2,4.84,3.7,12.54,-.31,.52],
    [7.1,40.5,3.27,3.9,14.32,-.36,.39],[10.66,39.55,2.15,3.1,13.38,-.44,.13],
    [12.17,39.35,.53,2.95,8.8,-.35,-.06],
    [19.5,28.54,3.61,3.65,11.87,.57,.12],[19.1,33.5,3.47,4.38,13.74,.52,-.28],
    [18.57,38.78,3.57,3.68,10.92,.43,.14],[18.43,43.81,3.53,4,12.3,.43,.06],
    [14.21,48.19,4.6,3.61,11.85,.24,.52],[8.44,48.85,4.7,3.87,13.4,-.51,.47],
    [3.51,40.12,4.05,2.72,11.9,-.16,-.19]
  ])crag(...spec);
  // Secondary ridgeline, glimpsed between closer rock faces.
  for(let i=0;i<6;i++){
    crag(-.87,26+i*4,2.42,5.7,Math.min(9.4+i*1.32,pick(13,17)),.21,.11,.84,-6);
    crag(21,24+i*4.5,5.3,5.4,pick(13,17),.67,.27,.88,-6);
  }

  // Split the sunlit slanting slab into a few broad, leaning flanks.
  // Its foot stays behind the edge of the 8 x 6 m encounter area.
  for(const spec of [
    [2.8,29.16,1.07,2.64,6.33,-.91,.4],[2.48,30.98,1.19,.92,5.08,-.44,.37],
    [2.88,35.73,1.38,1.56,5.98,-.41,.46],[5.32,37.22,2.1,1.04,4.05,-.07,.61],
    [9.04,37.45,2.68,1.75,7.97,.33,.28],[8.34,36.95,1.55,1.46,6.85,.71,.23],
    [10.37,37.37,1.25,1.44,6.65,.48,.36],[11.36,38.24,.77,1.23,6.3,-.42,-.44],
    [16.18,32.76,1.23,2.52,6.82,.58,-.43],[16.72,35.52,.81,1.55,5.14,.31,-.14]
  ])crag(...spec,1,2.52);

  // The rock immediately against the kerbs never spans the stair opening.
  for(const [left,n,z] of upperRuns)for(const sign of [-1,1]){
    for(let j=0;j<5;j++){
      const h=z+.3*j;
      const x=left+(sign<0?0:3)+sign*1.14;
      crag(x,n+.43+.8*j,1.03,j===4?.49:.83,h+pick(.65,2.21),sign*.34,.18,.91,h-1.1);
    }
  }
  for(const x of [11.46,16.57]){
    for(let i=0;i<(x<12?1:4);i++)crag(x,41.56+i*1.25,1.19,1.04,6.16,x<12?-.33:.41,.09);
  }
  for(let i=0;i<8;i++)crag(8.5+i,46.62,1.34,1.17,pick(7,8.2),-.23,.34);

  // Roots on actual ledges. Local -X is the long, horizontal bough.
  plant(8.28,21.54,2.19,1.06,.33,1);
  plant(3.33,25.35,3.03,.84,3.13,0);
  plant(4.5,35.3,2.96,1.38,3.31,1);
  plant(11.8,36.4,2.94,1.05,1.17,0);
  plant(15.55,35.6,2.94,1.11,.28,1);
  plant(16.82,42.5,5.12,.87,1.18,0);

  // Broken scree, dry blossoms, pine needles and cool moss in wall joints.
  function fringe(x,n,z,w){
    ground.stain(x,n,w*1.6,w,.55,'255,0,255',pick(0,3.14));
    block(x,n,z-w*.53,w,w*.85,w*pick(.57,1.17),.13,.1,.87);
    grass(x+pick(-.14,.14),n+pick(-.13,.13),z-.046,pick(.19,.72));
  }
  for(let j=0;j<44;j++){
    const n=pick(17,22.96),[a,b]=lane(n);
    fringe(j%2?a-.18:b+.17,n,1.50,pick(.08,.39));
  }
  for(let i=0;i<110;i++){
    const f=pick(-.08,.09),w=pick(.11,.3);
    if(i%4===0)fringe(2+f,pick(27,36.83),3,w);
    if(i%4===1)fringe(16-f,pick(27,36.8),3,w);
    if(i%4===2)fringe(i%3?pick(2.18,12.1):15.91,37-f,3,w);
    if(i%4===3)fringe(i%3?pick(7.94,15.8):pick(2.1,4.05),26.91+f,3,w*.74);
  }
  for(const [x,n,z] of [[4.5,35.3,3],[6,35.5,3],[11.8,36.4,3],[15.55,35.6,3],[8.6,35.52,3],[10.71,35.6,3],[3.66,30.1,3],[15.14,32,3]]){
    ground.stain(x,n,1.19,.98,.71);ground.stain(x,n,.5,.45,.94);
    for(let i=0;i<12;i++){
      const u=x+pick(-.9,.9),v=n+pick(-.55,.41);
      grass(u,v,z-.049,pick(.12,.54));
    }
    for(let i=0;i<86;i++){
      const a=pick(0,6.283),d=pick(.55,2.05),u=x+Math.sin(a)*d,v=n+Math.cos(a)*d*.78;
      if(u<2||u>15.74||v>36.98||v<27.01)continue;
      const l=pick(.054,.16),b=pick(-.08,.05);
      leaves.face([[u,v,z+.012],[u+b,v+l,z+.012],[u+b+.014,v+l*.61,z+.014]],mul(i%3?0x93814d:0xb58b46,pick(.72,1.36)));
    }
  }
  // Rock pockets beneath the exposed pines on the two climbs.
  crag(8.61,21.54,1.32,1.55,2.87,.2,.07,.93,.38);
  crag(3.27,25.36,1.14,1.22,3.57,-.16,.13,.91,1.27);

  // Fold the far stair behind the shoulder. The last tread meets a short
  // piece of the upper path, outside the walkable bounds of this section.
  soil(4.5,41.91,8.5,46.19,5.95);

  earth.face([[8.5,41.97,5.97],[12.5,41.97,4.47],[12.5,45.98,4.47],[8.5,45.98,5.97]],mul(0xbab8a9,.7));
  for(let i=0;i<4;i++){
    slab(7.5+i*.25,42.5,.252,3,5.6,.4,.77);
    crag(6.6+i*1.6,41.41,1.28,1.13,7.2+i*.14,-.28,-.13);
  }
  plant(9.39,46.25,5.93,.98,1.75,1);
  for(let i=0;i<35;i++){
    const x=pick(8.58,12.52),z=4.5+.375*(12.5-x);
    const n=i%2?42.27:45.77;
    fringe(x,n,z,pick(.14,.32));
  }
  // Worn, half buried flagstones emerge from the dirt near the upper flight.
  for(let i=0;i<12;i++){
    const n=16.98+i*.5,[l,r]=lane(n);
    const a=l+pick(.03,.22),b=r-pick(.03,.22);
    const divide=pick(.33,.68);
    for(const [u,v] of [[a,a+(b-a)*divide-.01],[a+(b-a)*divide,b]]){
      if(i<6&&pick(0,1)>.54)continue;
      const z=1.502+pick(.004,.014);
      const pts=[[u+.09,n],[v-.12,n],[v,n+.07],[v-.02,n+.39],[v-.08,n+.47],[u+.12,n+.49],[u,n+.42],[u+.013,n+.12]]
        .map(([x,y])=>[x,y,z+pick(-.012,.005)]);
      paving.connect(pts.map(([x,y])=>[x,y,1.478]),pts,mul(0xc1b6a3,.6));
      paving.face(pts,mul(0xd7cbb8,pick(.86,1.2)));
    }
  }

  // Clumps follow the foot of the sculpted rocks, leaving a clear centre.
  const fan=(x,n,z,s)=>{
    ground.stain(x,n,s*1.1,s*.68,.68,'255,0,255',pick(-.5,.53));
    for(let j=0;j<6;j++){
      const u=x+pick(-.56,.56)*s,v=n+pick(-.27,.27)*s;
      grass(u,v,z-.04,pick(.2,.67)*s);
      block(u,v,z-.1,.12,.13,pick(.11,.22),0,.02,.83);
    }
  };
  for(const [x,n,s] of [[4.34,34.94,.93],[3.43,33.92,1.06],[3.57,29.31,.87],
    [6.78,35.6,1.03],[8.36,35.77,1.04],[10.7,35.7,1.02],[11.65,35.84,.87],
    [15.68,33.34,.86],[15.32,31.87,1.08],[15.7,34.7,.76],[15.54,36.13,.6]])fan(x,n,3,s);
  for(const [x,n] of [[12.56,41.52],[15.63,42.2],[15.42,45.45],[13.21,45.46]])fan(x,n,4.5,.64);
  for(let i=0;i<14;i++){
    const x=pick(7.13,11.41);
    crag(x,36.17,pick(.25,.8),pick(.29,.72),pick(3.41,4.21),.08,.41,.93,2.7);
  }
  for(let i=0;i<12;i++){
    crag(15.65,pick(31.4,34.8),pick(.24,.46),.46,pick(3.3,3.85),.37,.04,.88,2.6);
    crag(pick(2.47,3.22),pick(28.19,31.7),.47,.34,pick(3.34,3.91),-.14,.05,.88,2.58);
  }
}
