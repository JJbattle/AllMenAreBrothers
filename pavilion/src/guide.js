// A walk-through uses the normal pathfinder and can be interrupted at any
// time. No waypoint on the shaded trail between the two terraces is a stop.
import {atPavilion,returnPoint} from './terrace.js';
import {courtLine} from './stoneCourt.js';
const fromPavilion=[[5.89,.25],[6,6.5],[5.89,10],[4.17,14.28],[4.36,16.14],
  [5.85,20],[6,23],[6,27.62]].map(([x,n])=>({x,n}));
const throughCourt=[.11,.24,.36,.46,.61,.74,.86,.96].map(t=>{
  const {x,n}=courtLine(t);
  return {x,n};
});
const ascent=[...fromPavilion,...throughCourt.slice(0,4)];
const upper=[...throughCourt.slice(4),{x:14,n:41},{x:14,n:43.86}];
const descent=[...ascent,...upper.slice(0,-1)].reverse();
const scenic=[{x:-5.74,n:-2.26},{x:-4.31,n:-2.34},{x:-.8,n:-1.27}];
export function leg(n){return n<27.32?'ascent':n<41.1?'elbow':'home'}
export const labels={ascent:'沿阶上山',elbow:'再上石阶',home:'下山回亭'};
export const arrival={ascent:'已到盘山石台。右后方的石阶通向山腰。',elbow:'转过岩壁，前方通往文殊寺。本次走查到此。',home:'已回到酒亭。'};
export function itinerary(p){
  const mode=leg(p.n);
  if(mode==='home')return [...descent.filter(q=>q.n<p.n-.1),atPavilion(1.91,1.22),returnPoint];
  if(mode==='elbow')return upper.filter(q=>q.n>p.n+.05&&(q.n>36||q.x>p.x+.12));
  const first=p.n<5.6&&p.x<-.9&&p.n>-2.3?scenic:[];
  return [...first,...ascent.filter((q,i)=>i===0?p.n<5.6:q.n>p.n+.05)];
}
export function locationName(n){return n<9?'半山酒亭':n<27?'盘山道':n<37?'盘山石台':'山腰转角'}
export function guideCamera(x,n,mode,goal){
  if(mode==='home')return [n<4?1.67:n>36?Math.PI:n>27?2.53:n>21?Math.PI:n>15?2.805:n>10?3.38:Math.PI,n>21?.39:.34];
  if(mode==='elbow')return [n<34?-.85:n<40?-.03:Math.min(1.34,(n-40)*.4),n<37?.23:.34];
  if(n<5.3)return [goal.x< -1?1.11:goal.n<1?-1.10:.015,.355];
  if(n<10)return [.015,.27];
  if(n<14.6)return [.24,.265];
  if(n<19.8)return [-.235,.21];
  if(n<25.4)return [-.045,.156];
  return [n<29?-.35:-.14,.224];
}
