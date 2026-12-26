// A walk-through uses the normal pathfinder and can be interrupted at any
// time. No waypoint on the shaded trail between the two terraces is a stop.
import {atPavilion,returnPoint} from './terrace.js';
import {courtLine} from './stoneCourt.js';
const fromPavilion=[[5.89,.25],[6,6.5],[5.89,10],[4.17,14.28],[4.36,16.14],
  [5.85,20],[6,23],[6,27.62]].map(([x,n])=>({x,n}));
const throughCourt=[.12,.22,.32,.46,.615,.74,.86,.96].map(t=>{
  const {x,n}=courtLine(t);
  return {x,n};
});
// Stop on the same flagstones that go through the two sentries.
const ascent=[...fromPavilion,...throughCourt.slice(0,3)];
const upper=[...throughCourt.slice(3),{x:14,n:41},{x:14,n:43.86}];
const descent=[...fromPavilion,...throughCourt,...upper.slice(-2,-1)].reverse();
const scenic=[{x:-5.74,n:-2.26},{x:-4.31,n:-2.34},{x:-.8,n:-1.27}];
const wayToGate=[{x:14,n:44},{x:8.4,n:44},{x:6.25,n:44},{x:-3.05,n:44},{x:-5.68,n:44}];
const throughGate=[{x:-7.55,n:44},{x:-13.36,n:44},{x:-19.9,n:44.92}];
export function leg(n,x){
  if(x< -12.5&&n>34)return 'home';
  if(x< -2.86&&n>34)return 'enter';
  if(n>=41.1||x<12&&n>39.5)return 'gate';
  return n<27.32?'ascent':'elbow';
}
export const labels={ascent:'沿阶上山',elbow:'再上石阶',gate:'登临山门',enter:'撞门入寺',home:'下山回亭'};
export const arrival={ascent:'巡山僧拦住了上山路。',elbow:'绕过左侧山岩，便是文殊寺。',gate:'',enter:'',home:'已回到酒亭。'};
export function itinerary(p){
  const mode=leg(p.n,p.x);
  if(mode==='home')return [{x:-14,n:44},{x:-7,n:44},...wayToGate.slice().reverse(),
    ...descent,atPavilion(1.91,1.22),returnPoint];
  if(mode==='enter')return throughGate.filter(q=>q.x<p.x-.08);
  if(mode==='gate')return wayToGate.filter(q=>q.x<p.x-.08||q.x===14&&p.n<42.95);
  if(mode==='elbow')return upper.filter(q=>q.n>p.n+.05&&(q.n>36||q.x>p.x+.12));
  const first=p.n<5.6&&p.x<-.9&&p.n>-2.3?scenic:[];
  return [...first,...ascent.filter((q,i)=>i===0?p.n<5.6:q.n>p.n+.05)];
}
export function locationName(n,x){
  if(n>34&&x< -12.5)return '文殊寺首院';
  if(n>34&&x< -2.5||n>39.5&&x<=8.5)return '文殊寺山门';
  return n<9?'半山酒亭':n<27?'盘山道':n<37?'盘山石台':'山腰转角';
}
export function guideCamera(x,n,mode,goal){
  if(mode==='gate')return [Math.PI/2,x>10?-.04:x>1?-.095:-.05];
  if(mode==='enter')return [x< -14?1.515:Math.PI/2,x> -8?-.067:x> -13?.049:.093];
  if(mode==='home'&&n>39.5&&(x<13.8||goal.n>42))return [-Math.PI/2,x< -4?.18:.38];
  if(mode==='home')return [n<4?1.67:n>36?Math.PI:n>27?2.53:n>21?Math.PI:n>15?2.805:n>10?3.38:Math.PI,n>21?.39:.34];
  if(mode==='elbow')return [n<33?-.84:n<36?-.84+(n-33)*.258:n<40?-.03:Math.min(1.58,(n-40)*.62),n<37?.23:n<41?.31:Math.max(-.055,.31-(n-41)*.19)];
  if(n<5.3)return [goal.x< -1?1.11:goal.n<1?-1.10:.015,.355];
  if(n<10)return [.015,.27];
  if(n<14.6)return [.24,.265];
  if(n<19.8)return [-.235,.21];
  if(n<25.4)return [-.045,.156];
  return [-.045-.754*Math.min(1,Math.max(0,n-25.4)/3.58),.164+Math.min(.207,Math.max(0,n-25.4)*.059)];
}
