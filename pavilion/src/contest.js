// Phase times shared by combat, animation and the camera (seconds).
export const catchTime=.28, release=1.56, resetTime=2.32;
export function ramp(t,a,b){
 const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
 return u*u*(3-2*u);
}
const {sin,cos,PI}=Math;

// Slide the pair together along a fixed line. If a wall blocks one fighter,
// transfer the unused travel to the other so the wrists can still meet.
export function contest(b,h,a,dt){
 const old=b.clash||0,t=b.clash=old+dt;
 if(!old){
  const dx=a.x-h.x,dn=a.n-h.n;
  b.axis=Math.atan2(dx,dn);
  b.pair={x:(a.x+h.x)/2,n:(a.n+h.n)/2,gap:Math.hypot(dx,dn)};
  b.guard=false;b.grapple=null;b.resume=null;
  b.replyTime=b.braced=b.charge=b.chain=b.pressure=b.burst=b.cool=b.hurt=b.grace=b.slam=b.punch=b.step=0;
  a.repeat=a.fly=a.force=a.swing=a.hurt=a.run=a.parry=0;a.held=false;
 }
 const {gap}=b.pair,dx=sin(b.axis),dn=cos(b.axis);
 h.dir=b.axis;a.dir=b.axis+PI;
 const close=ramp(t,0,catchTime),recoil=ramp(t,release,resetTime-.1);
 const strain=close*(1-ramp(t,1.36,release))*sin(12*t);
 const push=.076*strain;
 const span=gap*(1-close)+1.09*close+.034*strain+.92*recoil;
 for(const [p,s] of [[h,-1],[a,1]]){
  p.x=b.pair.x+dx*(push+s*span/2);p.n=b.pair.n+dn*(push+s*span/2);
  const {x:px,n:pn}=p;
  b.limit(p);
  b.pair.x+=p.x-px;b.pair.n+=p.n-pn;
  if(p===a){h.x+=p.x-px;h.n+=p.n-pn;b.limit(h)}
 }
 if(old<catchTime&&t>=catchTime)b.emit('block',{x:(h.x+a.x)/2,n:(h.n+a.n)/2});
 if(old<release&&t>=release)b.emit('miss',a);
 if(t>=resetTime){
  b.bare=true;b.index=0;b.clash=0;a.rest=.85;b.emit('drum',h);
 }
}
