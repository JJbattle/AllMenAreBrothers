import {origin,benches,jarSpot,atPavilion} from './terrace.js';
export {seat} from './terrace.js';
export const trail=[[10,6,3],[12,5.3,3.6],[14,4.15,3.3],[16,4.35,3],[18,5.15,2.75],[20,5.85,2.5],[21,6,2.5],[23,6,3]];
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const end=16.35;
export function lane(n) {
  const i=trail.findIndex(t=>t[0]>=n);
  if(i<=0)return [4.5,7.5];
  const [a,x,w]=trail[i-1], [b,y,v]=trail[i];
  const t=(n-a)/(b-a), c=x*(1-t)+t*y, s=(w*(1-t)+v*t)/2;
  return [c-s,c+s];
}
export function height(x,n) {
  if(n>6)return Math.min(1.5,(n-6)*.375+.064);
  if(n< -5)return Math.min(0,(n+5)*.375+.064);
  x-=origin.x;n-=origin.n;
  return .08*clamp(7*Math.min(x,4-x,n-2,6-n),0,1);
}
const objects=[{...jarSpot,r:.24}];
for(const x of [.2,3.8])for(const n of [2.2,5.8])objects.push({...atPavilion(x,n),r:.17});
export function clear(x,n) {
  if(n> end||n< -8.25||x< -6.35||x>7.12)return false;
  if(n>5.65){const [a,b]=lane(n); if(x<a+.32-1e-8||x>b-.32+1e-8)return false}
  if(n< -4.65&&(x< -6.17||x> -3.83))return false;
  const dx=x-origin.x,dn=n-origin.n;
  for(const [a,b,c,d] of benches)if(Math.hypot(dx-clamp(dx,a,b),dn-clamp(dn,c,d))<.31)return false;
  for(const {x:u,n:v,r} of objects)if((x-u)**2+(n-v)**2<(r+.31)**2)return false;
  return true;
}
export function translate(p,dx,dn){
  if(clear(p.x+dx,p.n+dn)){p.x+=dx;p.n+=dn;return}
  if(clear(p.x+dx,p.n))p.x+=dx;
  if(clear(p.x,p.n+dn))p.n+=dn;
}
// Navigation for click-to-walk and the guided ascent. Only accept an edge if
// the character can walk it, including the diagonal part at each corner.
function reachable(a,b){
  const count=Math.ceil(Math.hypot(b.x-a.x,b.n-a.n)/.055);
  for(let i=1;i<=count;i++)if(!clear(a.x+(b.x-a.x)*i/count,a.n+(b.n-a.n)*i/count))return false;
  return true;
}
export function pathTo(p,dest) {
  const h=.23, key=(i,j)=>i+256*j;
  if(clear(dest.x,dest.n)&&reachable(p,dest))return [dest];
  const first={x:p.x,n:p.n,i:0,j:0},list=[first],seen=new Set([0]);
  const err=a=>Math.hypot(a.x-dest.x,a.n-dest.n);
  let best=first;
  for(let k=0;k<list.length;k++){
    const q=list[k];if(err(q)<err(best))best=q;
    if(err(q)<h && clear(dest.x,dest.n)&&reachable(q,dest)){best={...dest,parent:q};break}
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
