import {soilHeight} from './soil.js';
import {origin,benches,jarSpot,atPavilion} from './terrace.js';
export {seat} from './terrace.js';
import {trail,lane,flightWidth,trailBody,trailContact,lampSite,pineSite} from './pathSurface.js';
export {trail,lane,flightWidth} from './pathSurface.js';
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Northern edge of the elbow, before the route turns west.
export const end=45.18;
// Each ten-step flight has 40 cm treads and 15 cm risers. Follow the
// slope with the body, but put the two feet on the actual stone steps.
function rise(n,start){
  return Math.min(1.5,(n-start)*.375+.064);
}
// Face west at the elbow. The second coordinate is now lateral and
// overlaps the northern edge of the pass, so never classify by n alone.
const west=(x,n)=>(x<12.5&&n>=41)||(x<=8.5&&n>=39.5)||(x<=-2.5&&n>34);
export const incense={x:-23.5,n:41.8,r:.9};
export function height(x,n) {
  if(west(x,n)){
    if(x<=-2.5)return 9;
    if(x<5.5)return Math.min(9,6+(5.5-x)*.375+.064);
    return 4.5+rise(-x,-12.5);
  }
  if(n>37)return 3+rise(n,37);
  if(onTrail(n))return trailBody(x,n);
  if(n>23)return 1.5+rise(n,23);
  if(n>6)return rise(n,6);
  if(n< -5)return Math.min(0,(n+5)*.375+.064);
  const soil=soilHeight(x,n);
  x-=origin.x;n-=origin.n;
  return soil+.08*clamp(7*Math.min(x,4-x,n-2,6-n),0,1);
}
export function onSteps(n,x=14){
  if(west(x,n))return x>8.5||(x<5.5&&x> -2.5);
  return n< -5||(n>=6&&n<10)||(n>=23&&n<27)||(n>=37&&n<41);
}
const onTrail=n=>(n>=10&&n<23)||(n>=27&&n<37);
export function footHeight(x,n){
  if(west(x,n)){
    if(!onSteps(n,x))return height(x,n);
    const high=x<5.5;
    return (high?6:4.5)+Math.ceil(((high?5.5:12.5)-x)*2.5-1e-9)*.15;
  }
  if(onTrail(n))return trailContact(x,n);
  if(!onSteps(n))return height(x,n);
  const base=n>=37?37:n>=23?23:n>=6?6:-5;
  const h=base===37?3:base===23?1.5:0;
  return h+Math.ceil((n-base)*2.5-1e-9)*.15;
}
const objects=[[jarSpot.x,jarSpot.n,.24]];
for(const x of [.2,3.8])for(const n of [2.2,5.8]){
  const post=atPavilion(x,n);
  objects.push([post.x,post.n,.17]);
}
// On either side of the climb the two banks advance diagonally with
// the path. Seal the gaps behind the retaining stones and the pines.
const fixtures=[[pineSite.x,pineSite.n,pineSite.r],[11.66,36.95,.49],[17.39,36.03,.75],[lampSite.x,lampSite.n,lampSite.r]];
const outcrops=[[1,4.01,27,27.55],[1,2.81,27,37],[1,3.28,31.58,37],[1,3.74,34,37],
  [1,11.88,35.94,37],[8.09,19,27,27.61],[12.37,19,27,28.02],
  [15.95,19,27,30.11],[16.84,19,27,31.66],[17.04,19,27,37],[15.99,19,36.06,37]];
function hitsBox(x,n,boxes){
  for(const [a,b,c,d] of boxes){
    if((x-clamp(x,a,b))**2+(n-clamp(n,c,d))**2<.31**2)return true;
  }
  return false;
}
export function clear(x,n) {
  if(west(x,n)||x<12.82&&n>=41){
    const across=Math.abs(n-44);
    if(x< -32.08)return false;
    if(x<=-12.85)return across<=8.59&&Math.hypot(x-incense.x,n-incense.n)>=incense.r+.34;
    if(x<=-8.12)return across<=1.49;
    if(x<=-2.86)return across<=6.32;
    if(x<=5.5)return across<=3.65;
    if(x<8.5)return across<=1.18+(8.5-x)*(3.65-1.18)/3;
    return across<=1.18+1e-8;
  }
  if(n>end||n< -8.25)return false;
  if(n>=41)return Math.abs(x-14)<=1.18+1e-8;
  if(n>36.68)return Math.abs(x-14)<=flightWidth/2-.32+1e-8;
  if(n>=27.32){
    if(x<1.32||x>18.68||hitsBox(x,n,outcrops))return false;
    for(const [u,v,r] of fixtures)if((x-u)**2+(n-v)**2<(r+.31)**2)return false;
    return true;
  }
  if(n>=23)return Math.abs(x-6)<=flightWidth/2-.32+1e-8;
  if(n>5.65){
    const [a,b]=lane(n);
    return x>=a+.32-1e-8&&x<=b-.32+1e-8;
  }
  if(x< -6.35||x>7.12)return false;
  if(n< -4.65&&(x< -6.17||x> -3.83))return false;
  // The projecting shoulder rounds only the unused SE corner. Its
  // convex boundary keeps swept paths valid and the practice floor open.
  if(x>4.55 && n< -4.65+.38*(x-4.55)+.32*(x-4.55)**2)return false;
  if(hitsBox(x-origin.x,n-origin.n,benches))return false;
  for(const [u,v,r] of objects)if((x-u)**2+(n-v)**2<(r+.31)**2)return false;
  return true;
}
export function translate(p,dx,dn){
  if(clear(p.x+dx,p.n+dn)){p.x+=dx;p.n+=dn;return}
  if(clear(p.x+dx,p.n))p.x+=dx;
  if(clear(p.x,p.n+dn))p.n+=dn;
}
// Navigation for click-to-walk and the guided ascent. Only accept an edge if
// the character can walk it, including the diagonal part at each corner.
const joins=[-4.65,5.65,...trail.map(([n])=>n),27.32,36.68,41];
function corners(boxes,x,n){
  return boxes.flatMap(([l,r,b,t])=>[[x+l,n+b,0],[x+r,n+b,0],[x+l,n+t,0],[x+r,n+t,0]]);
}
const lowRounds=objects.concat(corners(benches,origin.x,origin.n));
const highRounds=fixtures.concat(corners(outcrops,0,0));
function grazes(a,dx,dn,rounds){
  const len2=dx*dx+dn*dn;
  for(const [u,v,r] of rounds){
    const x=u-a.x,n=v-a.n,t=x*dx+n*dn;
    if(t>0&&t<len2&&(x*dn-n*dx)**2<(r+.31)**2*len2)return true;
  }
  return false;
}
function reachable(a,b){
  const dx=b.x-a.x,dn=b.n-a.n,lo=Math.min(a.n,b.n),hi=Math.max(a.n,b.n);
  // A narrow cut across a corner can slip between evenly spaced samples.
  // Where the width changes abruptly test both sides of the join.
  if(dn)for(const n of joins){
    if(n<lo||n>hi)continue;
    const x=a.x+dx*((n-a.n)/dn);
    if((n>lo&&!clear(x,n-1e-9))||(n<hi&&!clear(x,n+1e-9)))return false;
  }
  // Check both sides of the arch, rail ends, the splayed approach
  // and both corners of the elbow, even for a shallow diagonal.
  if(hi>36.68&&dx){
    for(const x of [-12.85,-8.12,-2.86,5.5,8.5,12.82]){
      const t=(x-a.x)/dx;
      if(t<0||t>1)continue;
      const n=a.n+dn*t,eps=Math.sign(dx)*1e-9;
      if((t>0&&!clear(x-eps,n))||(t<1&&!clear(x+eps,n)))return false;
    }
  }
  if(Math.min(a.x,b.x)<-22&&grazes(a,dx,dn,[[incense.x,incense.n,incense.r+.03]]))return false;
  if((lo>5.65&&hi<27.32)||lo>36.68)return true;
  // Test the closest approach to round posts and corners exactly. A segment
  // crossing the solid part of a box is inside the margin for at least 62 cm.
  if(lo<=5.65&&grazes(a,dx,dn,lowRounds))return false;
  if(hi>=27.32&&grazes(a,dx,dn,highRounds))return false;
  const count=Math.ceil(Math.hypot(dx,dn)/.31);
  for(let i=1;i<count;i++)if(!clear(a.x+dx*i/count,a.n+dn*i/count))return false;
  return true;
}
export function pathTo(p,dest) {
  const h=.23, key=(i,j)=>i+256*j;
  if(clear(dest.x,dest.n)&&reachable(p,dest))return [dest];
  const first={x:p.x,n:p.n,i:0,j:0},list=[first],seen=new Set([0]);
  const err=a=>Math.hypot(a.x-dest.x,a.n-dest.n);
  const exact=clear(dest.x,dest.n);
  let best=first;
  for(let k=0;k<list.length;k++){
    const q=list[k];if(err(q)<err(best))best=q;
    // Give a legal target behind a tight corner a clear last segment
    // even when there is no grid point in the sliver beside the bench.
    if(exact&&err(q)<h*4&&reachable(q,dest)){best={...dest,parent:q};break}
    for(let i=q.i-1;i<=q.i+1;i++)for(let j=q.j-1;j<=q.j+1;j++){
      const id=key(i,j); if(seen.has(id))continue;
      const t={i,j,x:p.x+i*h,n:p.n+j*h,parent:q};
      if(!clear(t.x,t.n)||!reachable(q,t))continue;
      seen.add(id);list.push(t);
    }
  }
  const out=[];
  while(best.parent){
    out.unshift({x:best.x,n:best.n});
    let s=best.parent;
    while(s.parent&&reachable(best,s.parent))s=s.parent;
    best=s;
  }
  return out;
}
