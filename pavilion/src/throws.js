// North is +n. Preview and release share the same straight path, clipped
// against the arena and the incense burner before any hit test is made.
const {sin,cos,atan2,hypot,min,max}=Math;
export const flight=.47;
const speed=8,range=flight*speed;
const ready=a=>a.hp&&!a.grounded&&!a.fly&&!a.held;
export function aimThrow(b,h,a,direction,live){
 const other=live.find(o=>o!==a&&ready(o));
 const dir=direction??(other?atan2(other.x-a.x,other.n-a.n):h.dir);
 const dx=sin(dir),dn=cos(dir);
 const free=d=>{
  const x=a.x+d*dx,n=a.n+d*dn,point={x,n};
  b.limit(point);
  return hypot(point.x-x,point.n-n)<1e-7;
 };
 let length=range;
 for(let i=1;i<=32;i++){
  let hi=i*range/32;
  if(free(hi))continue;
  let lo=hi-range/32;
  for(let j=0;j<12;j++){
   const mid=(hi+lo)/2;
   if(free(mid))lo=mid;else hi=mid;
  }
  length=lo;break;
 }
 return {x:a.x,n:a.n,dir,dx,dn,length};
}
export function launch(b,h,a,direction,live){
 a.path=aimThrow(b,h,a,direction,live);
 a.fly=flight;a.forceDir=a.path.dir;
 a.run=a.force=0;a.struck=new Set();
}
export function advanceThrow(b,a,dt,live){
 const {x,n,dx,dn,length}=a.path;
 const old=a.fly;
 a.fly=max(0,old-dt);
 const to=min(length,(flight-a.fly)*speed),from=min(length,(flight-old)*speed);
 a.x=x+dx*to;a.n=n+dn*to;
 // Test the entire segment, including glancing collisions at low rates.
 if(!a.path.stopped)for(const o of live){
  if(o===a||!ready(o)||a.struck.has(o))continue;
  const d=max(from,min(to,(o.x-x)*dx+(o.n-n)*dn));
  if(hypot(o.x-x-d*dx,o.n-n-d*dn)<1.08){
   a.struck.add(o);b.hit(o,a,2,6);
  }
 }
 if(length<range&&to===length&&!a.path.stopped){
  a.path.stopped=true;
  b.emit('block',a);
 }
 if(b.stage!=='duel'||!a.hp)a.down=(b.stage==='duel'?1:.87)*(1-a.fly/flight);
 if(a.fly)return;
 if(b.stage!=='duel'&&a.hp)a.grounded=.86;
 b.emit('land',a);
 a.path=a.struck=null;
}
