import {ramp} from './contest.js';

// Preserve the stopped strike through the opaque part of the cut. The
// abbot is behind the closed leaves until the central opening is clear.
export const callEnd=.81;
export const echoSmoke=t=>1.49*ramp(t,.44,callEnd);
export const clearSmoke=t=>1.49*(1-ramp(t,.04,1.06));
export const doorsAt=t=>ramp(t,.68,2.05);
// Temple origin X = -12.5. The middle sill is 21.02 m inside the gate.
export const sillX=-12.5-21.02;
export const onThreshold=sillX+.32;
export const closeCut=3.34;
export function abbotAt(t){
 const distance=1.20*ramp(t,1.46,3.22);
 return {x:onThreshold-1.20+distance,distance,
  run:.38*ramp(t,1.46,1.99)*(1-ramp(t,2.72,3.22)),gather:ramp(t,3.46,4.62)};
}
export function wakePose(t,stop){
 const pivot=ramp(t,.73,1.73);
 return { ...stop,relax:ramp(t,.52,1.94),listen:1-pivot,
  pivot,yaw:-1.16-.54*pivot,nod:ramp(t,1.74,2.44)*(1-ramp(t,2.65,3.36)) };
}
// Stagger the fallen monks, leaving the threshold, central aisle, censer
// and the space under the player's feet unoccupied. Temple coordinates.
export const fallen=[
 [-4.8,6.3,.65],[-1.2,5.1,-.9],[2.42,6.76,.57],[5.6,5.22,-.88],
 [-5.8,10.91,1.78],[3.82,10.35,-1.35],[6.16,13.15,-.43],
 [-3.05,13.14,-.84],[1.29,14.1,-1.37],[-6.44,16.12,2.36],
 [4.66,17.15,1.15],[-2.88,17.91,1.13]
];
export function frameWake(cam,t,reduced){
 // Cut on the raised gaze. Moving the camera all the way across the court
 // would pass straight through the hero, the censer and the fallen monks.
 if(t>=closeCut){
  const settle=reduced?1:ramp(t,closeCut,5.28);
  const phone=Math.max(0,Math.min(1,(1.3-cam.aspect)/.70));
  cam.position.set(-28.38-.35*settle,10.26,-44.91);
  cam.fov=36+phone*6+Math.max(0,.57/cam.aspect-1)*25;
  cam.lookAt(-33.30,10.14,-44.04);
  cam.updateProjectionMatrix();cam.updateMatrixWorld();
  return;
 }
 const lift=reduced?1:ramp(t,.68,3.26);
 const narrow=Math.max(0,Math.min(1,(1.15-cam.aspect)/.68));
 const retreat=Math.max(0,.49/cam.aspect-1)*6.2+.76*narrow;
 // Keep the censer clear of the monk's shoulder as he lowers his fist.
 cam.position.set(-17.44-.20*lift+retreat,12.77+.5*lift+1.07*narrow,-45.7+(.38+1.23*narrow)*lift);
 cam.fov=49+28*narrow;
 cam.lookAt(-24.06-1.53*lift,9.82+.20*lift,-43.05-.14*narrow+(.34*narrow-.29)*lift);
 cam.updateProjectionMatrix();cam.updateMatrixWorld();
}

// Hold the pair in frame as the captain's head moves away from the player.
// Approach the nearest side of the line of action without crossing it.
export function frameFall(cam,base,look,theta,hero,foe,t){
 const k=ramp(t,0,.82);
 const dx=foe.x-hero.x,dn=foe.n-hero.n,dir=Math.atan2(dx,dn);
 const delta=Math.atan2(Math.sin(theta+dir),Math.cos(theta+dir));
 const yaw=theta+k*((delta<0?-1:1)*1.13-delta);
 const span=Math.hypot(dx,dn)+1.54*foe.down;
 const half=span*.5;
 const lens=cam.aspect<1?71:49;
 const d=Math.max(4.1,(half+.66)/(cam.aspect*Math.tan(lens*Math.PI/360)));
 const distance=Math.hypot(base.x-look.x,base.z-look.z);
 const reach=distance+(d-distance)*k;
 const height=base.y-look.y;
 look.x+=(hero.x+Math.sin(dir)*half-look.x)*k;
 look.y+=(9.87-look.y)*k;
 look.z+=(-hero.n-Math.cos(dir)*half-look.z)*k;
 base.set(look.x+Math.sin(yaw)*reach,look.y+height+(2.36-height)*k,look.z+Math.cos(yaw)*reach);
 cam.fov+=(lens-cam.fov)*k;
}
