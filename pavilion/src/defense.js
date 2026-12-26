// Timings are in simulation seconds. Hit stop pauses both the response
// window and the recovery. Each opening is spent on a single action.
export const burstTime=.42,burstContact=.10,stepTime=.26;
const names=['直拳','左摆','踏击','冲拳'];
export function offer(b,beat,seconds){
 b.resume=beat;b.replyTime=seconds;b.chain=0;
}
export function spend(b){
 b.resume=null;b.replyTime=b.pressure=0;
}
export function canBurst(b){
 return b.guard&&b.pressure>0&&!b.cool&&!b.burst;
}
export function response(b){
 if(b.lost||b.done||b.landing||b.clash||b.burst||b.grapple||b.punch||b.step)return '';
 if(b.guard)return canBurst(b)?'迸发':'';
 return b.replyTime>0?names[b.resume]:'';
}
export function reaction(b){
 if(b.burst)return '迸发';
 if(canBurst(b))return '迸发 · 松架接左摆';
 if(b.guard&&b.replyTime&&b.resume===1)return '松架接左摆';
 if(b.guard||!b.replyTime||b.punch||b.step)return '';
 return '接'+names[b.resume];
}
export function canStep(b,dt=0){
 return !b.grapple&&!b.step&&b.cool<=dt&&(!b.punch||b.charge>0);
}
// Integrate the easing curve, including fractional last frames.
export function advanceStep(b,h,dt){
 const from=b.step,to=Math.min(1,from+dt/stepTime);
 const d=(Math.cos(Math.PI*from)-Math.cos(Math.PI*to))*1.192/2;
 h.x+=Math.sin(b.stride)*d;h.n+=Math.cos(b.stride)*d;
 b.step=to===1?0:to;
}
