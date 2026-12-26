// Metres in the same east/north plane as Boxing. With the view looking
// west, decreasing north is the player's left.
const {sin,cos,atan2,hypot,min,max}=Math;
export const commit=.32,contact=.62,period=1.3,reach=2.27,halfLane=.48;
export function ranks(stage,x,n){
 if(stage==='line')return [-1.92,-.64,.64,1.92].map(z=>[x-5.6,n+z]);
 return [[x-1.1,n-4.8],[x-1.1,n+4.8],[x-5.6,n-.79],[x-5.6,n+.79]];
}
// The first wave can end anywhere. Keep both wings on their respective
// screen sides and face into the arena if the usual westward view will
// not fit. Narrow the fan near a corner before bringing anyone closer.
export function flankEntry(h,x,n){
 const slots=ranks('flank',0,0);
 for(const spread of [1,.69,.48]){
  for(const octant of [0,1,-1,2,-2,3,-3,4]){
   const yaw=Math.PI/2+octant*Math.PI/4;
   const spots=slots.map(([u,v],i)=>{
    if(i<2){u-=4.6*(1-spread);v*=spread}
    return [h.x+sin(yaw)*u+cos(yaw)*v,h.n-cos(yaw)*u+sin(yaw)*v];
   });
   if(spots.every(([a,b])=>Math.abs(a-x)<=7.32&&Math.abs(b-n)<=7.32))return {spots,yaw};
  }
 }
 return {spots:ranks('flank',x,n),yaw:Math.PI/2};
}
export function drum(b){
 b.volleyCount++;b.volley+=3.45;
 for(const a of b.enemies){
  if(!a.hp||a.fly||a.held||a.grounded||a.hurt||a.swing||a.stun>0)continue;
  const front=b.stage==='line';
  a.pending=front?.001:[.001,.49,.98,.98][a.i];
  a.variant=front||a.i<2?0:2;
 }
}
// Advance in formation. After the first pass, survivors regroup around
// the player. A staggered or thrown unit must never make up a missed beat.
export function muster(a,h,b,dt){
 const dx=h.x-a.x,dn=h.n-a.n,d=hypot(dx,dn);
 const first=b.volleyCount===0;
 if(first&&b.stage==='line'){
  if(dx>3.85)a.x+=min(dx-3.85,1.09*dt);
  return;
 }
 const gap=first?3.7:a.pending?3.12:2.52;
 const travel=min(max(0,d-gap),(first?1.24:2.38)*dt);
 if(travel){a.x+=travel*dx/d;a.n+=travel*dn/d}
}
export function prepare(a,h,b){
 const dx=h.x-a.x,dn=h.n-a.n;
 // Retain four separate lanes on the first charge. At the last instant
 // of tracking store a fixed travel budget independent of later movement.
 const offset=b.stage==='line'&&b.volleyCount===1?(a.i-1.5)*.84:0;
 a.dir=atan2(dx,dn+offset);
 const along=dx*sin(a.dir)+dn*cos(a.dir);
 a.advance=min(2.62,max(0,along-1.76));
}
const phase=t=>min(1,max(0,(t-commit)/(contact-commit)));
export const remaining=a=>a.advance*(1-phase(a.swing));
export const laneWidth=a=>a.variant===2?.57:halfLane;
export function charge(a,old){
 const d=a.advance*(phase(a.swing)-phase(old));
 a.x+=sin(a.dir)*d;a.n+=cos(a.dir)*d;
}
export function inLane(a,h){
 const x=h.x-a.x,n=h.n-a.n;
 const along=x*sin(a.dir)+n*cos(a.dir),side=x*cos(a.dir)-n*sin(a.dir);
 return along>=.3&&along<=reach&&Math.abs(side)<=laneWidth(a);
}

// Fit both wings on a phone, then ease back in as the soldiers close.
// A player lock or a deliberate orbit takes precedence.
export function frameRanks(b,h,theta,cam,target,dt,manual,desired){
 const k=1-Math.exp(-dt*4.8);
 const view=b.rankView??={offset:0,strength:manual?0:1,range:desired};
 view.strength+=((manual?0:1)-view.strength)*k;
 const weight=view.strength*min(1,max(0,(1.05-cam.aspect)/.5));
 if(!weight)return desired;
 cam.fov+=weight*16;
 const half=Math.tan(cam.fov*Math.PI/360)*cam.aspect;
 const across=a=>(a.x-h.x)*cos(theta)+(a.n-h.n)*sin(theta);
 const toward=a=>(a.x-h.x)*sin(theta)-(a.n-h.n)*cos(theta);
 // Lead the throw. Tracking only the current position can lose a fast
 // body over the edge of a portrait screen just before it lands.
 const points=b.enemies.filter(a=>a.hp||a.fly);
 for(const a of points)if(a.fly&&a.path){
  const {x,n,dx,dn,length}=a.path;
  view.landing={x:x+dx*length,n:n+dn*length,life:.32};
 }
 if(view.landing&&(view.landing.life-=dt)>0)points.push(view.landing);
 let left=0,right=0;
 for(const a of points){
  left=min(left,across(a));right=max(right,across(a));
 }
 view.offset+=(max(-1.25,min(1.25,(left+right)/2))-view.offset)*k;
 const shift=view.offset*weight;
 target.x+=cos(theta)*shift;
 target.z-=sin(theta)*shift;
 let range=desired;
 for(const a of points){
  range=max(range,(Math.abs(across(a)-shift)+.43)/half+toward(a)+.4);
 }
 view.range+=(min(13,range)-view.range)*k;
 return desired+weight*(view.range-desired);
}
