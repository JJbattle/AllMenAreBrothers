import * as T from 'three';
import {height} from './route.js';
import {patrol,defenders,approach,turnToward} from './encounters.js';
import {watchmen} from './gateMonks.js';

// All court movement and outcomes belong to CourtFight. The patrol still
// uses its separate roadblock, including the manual pass on the tour.
export function assembly(scene,temple,alphaMap,block,fight){
  const shadeMat=new T.MeshBasicMaterial({color:0x36231e,alphaMap,opacity:.42,
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  const disc=new T.PlaneGeometry(1.02,.77);
  function cast(parent,config){
    const actors=watchmen(config);
    for(const actor of actors){
      const shade=new T.Mesh(disc,shadeMat);
      shade.rotation.x=-Math.PI/2;
      shade.position.y=.025;
      actor.shade=shade;
      actor.root.add(shade);parent.add(actor.root);
    }
    return actors;
  }
  const bay=cast(scene,patrol),wings=cast(temple,defenders);
  return {
    bay,wings,reset(){for(const a of bay)a.yaw=null},
    update(player,opened,dt,phase){
      const {cue}=fight;
      const {x,n}=player;
      let moving=false;
      for(const [i,actor] of bay.entries()){
        const {root,brace}=actor;
        root.visible=!block.cleared&&n>18&&n<41&&x> -2.5;
        if(!root.visible){actor.yaw=null;continue}
        const p=block.pose(i,approach(patrol[i],cue.bay),x,n,dt);
        if(p.run>0)moving=true;
        const dx=x-p.x,dn=n-p.n,dist=Math.hypot(dx,dn);
        const yaw=Math.atan2(dx,-dn);
        if(actor.yaw==null)actor.yaw=yaw;
        if(dist>.28)actor.yaw=turnToward(actor.yaw,yaw,1-Math.exp(-11*dt));
        root.rotation.y=actor.yaw;
        if(block.open===1&&dist<1.14&&p.face>0){
          const off=(1.14-dist)*p.face/Math.max(.08,dist);
          p.x-=dx*off;p.n-=dn*off;
        }
        root.position.set(p.x,height(p.x,p.n)+.002,-p.n);
        brace(p.distance,p.run,phase*1.86+1.9*i);
      }
      for(const [i,{root,brace,shade}] of wings.entries()){
        const a=fight.cast[i];
        root.visible=opened&&cue.court>=defenders[i].delay;
        if(!root.visible)continue;
        root.rotation.y=a.yaw;
        root.position.set(a.x,.004+(a.lift||0),-a.n);
        shade.position.y=.025-(a.lift||0);
        shade.scale.y=1+1.6*a.down;shade.position.z=-.63*a.down;
        brace(a.distance,a.run,phase*1.86+1.9*i,a);
        if(a.run>0||a.hurt||a.swing||a.down>0&&a.down<1)moving=true;
      }
      return moving||fight.phase==='closing';
    }
  };
}
