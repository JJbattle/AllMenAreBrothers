// B shares the last two metres of its approach with the pavilion section.
// East, north, height in metres. Treat a flight and its support as one unit.
import {stoneCourt,lampSite,pineSite} from './stoneCourt.js';
import {carvedFlight} from './oldStairs.js';
import {lane,flightWidth,trailContact} from './pathSurface.js';

export const upperRuns=[[6-flightWidth/2,23,1.5],[14-flightWidth/2,37,3]];
export function buildPass({block,slab,plant,grass,range,ground,earth,paving,leaves,mul}){
  const pick=range;
  function soil(x,n,X,N,z,Z=z,shade=.66){
    earth.face([[x,n,z],[X,n,z],[X,N,Z],[x,N,Z]],mul(0xd2d8d3,shade));
  }
  // The rock pass shares the old scenery seed with the tufts. Retain its
  // sequence across the two changed flights so the cliffs stay put.
  function skip(count){for(let j=0;j<count;j++)pick(0,1)}
  const materials={paving,earth,mul,ground};
  for(const [x,n,z] of upperRuns){
    soil(x-2.7,n,x+flightWidth+2.7,n+4,z-.046,z+1.454);
    carvedFlight(materials,x,n,z,flightWidth);
    for(let i=0;i<10;i++){
      const h=z+.15*(i+1),back=n+.4*i;
      // Two/three old slabs, one joint between each, two curbs on alternate rows.
      skip((i%3?11:7)+(i%2?0:4));
      for(const s of [-1,1]){
        const offset=.27+.103*Math.sin(i*1.9+s*2.5);
        const u=x+(s<0?0:flightWidth)+s*offset,v=back+.2+.124*Math.sin(i*2.3+s);
        const clump=.64+.44*Math.cos(i*1.3+s*1.8);
        grass(u,v,h-.08-.16*(1-clump),pick(.18,.58));
        block(u+s*.23,v,h-.38,.24,pick(.2,.38),pick(.27,.52)*(.76+.31*clump),0,.05,.84);
      }
    }
  }
  // The tread ends exactly on the court. Dirt fills all gaps under its rim.
  soil(-1,27,21,37,2.92);
  soil(-1,24,2.04,27,1.7,2.94);
  soil(10.06,24,21,27,1.7,2.94);
  soil(-1,37,9.93,41,2.94,4.26);
  soil(18.07,37,21,41,2.94,4.26);
  soil(6,41,22,48,4.453);
  stoneCourt(paving,mul,earth,ground,leaves);
  for(let j=0;j<6;j++){
    let p=0;
    for(const q of (j%2?[.69,2.01,3]:[1.38,3])){
      slab(12.5+p,41+j*.75,q-p-.006,.746,4.12,.38,pick(.88,1.03),.015);
      p=q;
    }
  }
  // Leave enough level ground to turn before the last narrow flight.
  carvedFlight(materials,12.5,42.5,4.5,3,10,'W');
  skip(30); // Ten western steps and ten coping blocks.
  // The cuts enclose three sides of the terrace. Vary the dip, height and
  // aspect of each shoulder. The high masses also screen the gate.
  function crag(x,n,rx,rn,top,dx,dn,tone=.94,base=-2){
    block(x,n,base,rx,rn,top-base,dx,dn,tone);
  }
  for(const spec of [
    [.12,23.45,3.05,3.35,8.32,.18,-.16],[-3.71,24.12,3.56,3.15,9.17,.28,-.11],
    [2.13,24.28,1.68,2.48,6.93,-.38,-.04],[10.54,23.86,2.42,2.61,8.16,.39,-.15],
    [13.45,23.68,4.7,3.46,10.35,.19,-.22],[16.7,24.7,4.86,2.68,8.2,.34,-.6],
    [-1.31,28.8,3.14,3.41,9.87,.12,.04],[-1.32,33.2,3.36,3.56,12.12,.14,.04],
    [-.81,36.5,3.32,2.27,12.05,.21,.01],[3.51,38.58,5.27,1.53,13.71,-.33,-.16],
    [7.48,38.14,3.09,1.26,10.28,-.32,.13],[10.56,39.33,2.05,2.74,13.38,-.35,.04],
    [11.80,39.35,.50,2.95,8.8,-.35,-.06],
    [20.24,28.54,3.61,3.65,11.87,.57,.12],[21.34,33.5,3.47,4.38,13.74,.52,-.28],
    [20.9,38.15,3.57,3.23,10.92,.43,.04],[22.42,43.81,3.53,4,12.3,.43,.06],
    [14.21,48.73,4.6,3.36,11.85,.24,.52],[8.64,50.87,3.5,2.73,12.1,-.3,.38],
    [3.51,38.21,3.42,1.14,8.4,-.11,-.19]
  ])crag(...spec);
  // Secondary ridgeline, glimpsed between closer rock faces.
  for(let i=0;i<6;i++){
    const rear=i>=3;
    crag(-3.1,rear?21+i*3:26+i*4,2.42,rear?3:5.7,Math.min(9.4+i*1.32,pick(13,17)),.21,.11,.84,-6);
    crag(i>2?24.54:22.93,24+i*4.5,5.3,5.4,pick(13,17),.67,.27,.88,-6);
  }

  // Split the sunlit slanting slab into a few broad, leaning flanks.
  // Its foot stays behind the edge of the 11 x 7 m encounter area.
  for(const spec of [
    [1.21,28.81,1.04,2.31,6.87,-.74,.4],[1.16,31.6,1.11,2.13,5.86,-.44,.37],
    [1.81,35.4,1.42,2.05,6.31,-.41,.46],[4.07,37.86,2.74,.95,5.52,-.01,.46],
    [11.36,38.24,.77,1.23,6.3,-.42,-.44],
    [19.17,32.76,1.23,2.52,6.82,.58,-.43],[18.84,35.52,.81,1.55,5.14,.31,-.14]
  ])crag(...spec,1,2.52);

  // The rock beside the banks never spans the stair opening.
  for(const [left,n,z] of upperRuns)for(const sign of [-1,1]){
    for(let j=0;j<5;j++){
      const h=z+.3*j;
      const x=left+(sign<0?0:flightWidth)+sign*1.30;
      crag(x,n+.43+.8*j,1.03,j===4?.49:.83,h+pick(.65,2.21),sign*.34,.18,.91,h-1.1);
    }
  }
  for(const x of [11.46,16.57]){
    // A low run of rocks marks the edge. Let the follow camera pass
    // over them when facing west at the top of the turn.
    for(let i=0;i<(x<12?1:4);i++)crag(x,41.56+i*1.25,1.19,1.04,x<12?6.16:4.72,x<12?-.33:.41,.09);
  }
  for(let i=0;i<8;i++)crag(8.78+i,46.89,1.16,1.11,pick(7,8.2),-.23,.34);

  // Roots on actual ledges. Local -X is the long, horizontal bough.
  plant(9.23,21.54,2.19,1.06,.33,1);
  plant(3.04,25.35,3.03,.88,2.05,0);
  plant(pineSite.x,pineSite.n,2.98,1.51,3.51,1);
  plant(11.66,36.95,2.94,.97,1.17,0);
  // Keep the low bough above the follow camera as it climbs the last risers.
  plant(17.39,36.03,2.94,1.46,.28,1);
  plant(18.13,41.51,4.43,.87,1.16,0);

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
    if(i%4===0){
      const n=pick(27,36.83);
      fringe(2.04+.119*(n-27)+f,n,3,w);
    }
    if(i%4===1){
      const n=pick(27,36.8);
      fringe(16.24+.214*(n-27)-f,n,3,w);
    }
    if(i%4===2)fringe(i%3?pick(2.7,11.95):16.16,36.96-f,3,w);
    if(i%4===3){
      const x=i%3?pick(7.94,16.53):pick(2.1,4.05);
      fringe(x,27.15+f+.55*Math.max(0,(x-10)/6),3,w*.74);
    }
  }
  for(const [x,n,z] of [[pineSite.x,pineSite.n,3],[lampSite.x,lampSite.n,3],[11.66,36.95,3],[17.39,36.03,3],[8.6,36.04,3],[10.71,36.21,3],[2.15,30.1,3],[17.53,32,3]]){
    ground.stain(x,n,1.19,.98,.71);ground.stain(x,n,.5,.45,.94);
    for(let i=0;i<12;i++){
      const u=x+pick(-.9,.9),v=n+pick(-.55,.41);
      grass(u,v,z-.049,pick(.12,.54));
    }
    for(let i=0;i<86;i++){
      const a=pick(0,6.283),d=pick(.55,2.05),u=x+Math.sin(a)*d,v=n+Math.cos(a)*d*.78;
      if(u<1.98||u>18.61||v>36.98||v<27.01)continue;
      const l=pick(.054,.16),b=pick(-.08,.05);
      const tip=(x,y)=>[x,y,trailContact(x,Math.min(y,37))+.006];
      leaves.face([tip(u,v),tip(u+b,v+l),tip(u+b+.014,v+l*.61)],mul(i%3?0x93814d:0xb58b46,pick(.72,1.36)));
    }
  }
  // Rock pockets beneath the exposed pines on the two climbs.
  crag(9.60,21.54,1.29,1.55,2.87,.2,.07,.93,.38);
  crag(2.94,25.36,1.14,1.22,3.57,-.16,.13,.91,1.27);

  // Keep the last stair bed independent of the splayed pavement beyond.

  earth.face([[8.5,41.97,5.97],[12.5,41.97,4.47],[12.5,45.98,4.47],[8.5,45.98,5.97]],mul(0xbab8a9,.7));
  for(let i=0;i<4;i++){
    skip(1);
    crag(6.6+i*1.6,39.56+Math.min(i,2)*.75,1.06,.84,7.2+i*.14,-.28,-.13);
  }
  plant(9.39,47.24,5.87,.96,1.32,1);
  for(let i=0;i<35;i++){
    const x=pick(8.58,12.52),z=4.5+.375*(12.5-x);
    const n=i%2?42.27:45.77;
    fringe(x,n,z,pick(.14,.32));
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
  for(const [x,n,s] of [[3.59,35.56,.93],[2.96,33.92,1.06],[2.36,29.31,.87],
    [6.78,36.25,1.03],[8.36,36.17,1.04],[10.7,36.18,1.02],[11.65,36.34,.87],
    [17.66,33.34,.78],[17.25,31.87,.78],[17.69,34.7,.76],[16.89,36.33,.6]])fan(x,n,3,s);
  for(const [x,n] of [[12.32,41.5],[15.63,42.2],[15.42,45.45],[13.21,45.46]])fan(x,n,4.5,.64);
  for(let i=0;i<14;i++){
    const x=pick(7.13,11.41);
    crag(x,36.62,pick(.25,.8),pick(.29,.62),pick(3.41,4.21),.08,.41,.93,2.7);
  }
  for(let i=0;i<12;i++){
    crag(17.95,pick(31.4,34.8),pick(.24,.46),.46,pick(3.3,3.85),.37,.04,.88,2.6);
    crag(pick(1.86,2.27),pick(27.61,29.65),.47,.34,pick(3.34,3.91),-.14,.05,.88,2.58);
  }
  // Close the lower corners with short, leaning footholds. The west bank
  // stands behind a course of rough seating stones, under the long bough.
  for(const args of [
    [.48,37.84,2.92,1.28,11.5,.12,.12],
    [1.81,30.79,.66,2.65,5.46,-.57,.65],
    [.93,33.63,2.03,1.34,6.2,-.02,.21],
    [16.99,28.51,1.07,2.1,5.18,.48,-.1],
    [14.84,26.59,2.64,1.23,4.48,.42,-.16],
    [11.87,26.58,2.29,1.07,3.87,.43,-.35],
    [2.84,26.85,1.21,.51,3.61,-.26,.13],
    [2.57,35.87,.79,.61,3.94,-.11,.05],
    [10.69,37.52,1.64,1.15,4.36,-.11,-.08]
  ])crag(...args,.93,1.72);
  for(const f of [[3.59,27.42,.64],[2.84,32.44,.51],[3.17,34.74,.69],
    [6.02,36.04,.47],[9.28,36.19,.61],[4.63,36.05,.57],[2.52,27.44,.66],
    [15.81,27.87,.79],[13.15,27.69,.61]])fan(f[0],f[1],3,f[2]);

  // The path turns west here. Tie the exposed east edge into the pine
  // roots and step down under the camera as it swings over the landing.
  crag(18.05,47.18,2.55,2.14,7.93,.19,.07,.94,3.28);
  crag(18.47,44.93,1.58,1.98,6.32,.35,.12,.91,3.59);
  crag(16.71,45.72,1.13,1.07,5.79,.21,.34,.92,3.81);
  crag(17.54,43.18,1.25,1.06,5.35,.42,.13,.88,3.72);
  crag(15.53,46.39,1.02,.78,5.32,.28,.12,.96,3.84);
  for(const [x,n,s] of [[14.63,45.86,.57],[15.59,45.14,.51],[15.81,44.42,.74],
    [16.33,43.61,.83],[16.39,42.32,.52],[17.32,41.83,.65]])fan(x,n,4.46,s);
}
