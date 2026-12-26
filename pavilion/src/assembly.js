import * as T from 'three';
import {height} from './route.js';
import {patrol,defenders,approach,turnToward,EncounterCue} from './encounters.js';
import {watchmen} from './gateMonks.js';

// Only the mountain patrol contests passage. The inner court remains
// open for inspecting the four entrances.
export function assembly(scene,temple,alphaMap,block){
  const cue=new EncounterCue();
  const shadeMat=new T.MeshBasicMaterial({color:0x36231e,alphaMap,opacity:.42,
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  const disc=new T.PlaneGeometry(1.02,.77);
  function cast(parent,config,indoors){
    const actors=watchmen(config);
    for(const actor of actors){
      const shade=new T.Mesh(disc,shadeMat);
      shade.rotation.x=-Math.PI/2;
      shade.position.y=.025;
      actor.root.add(shade);parent.add(actor.root);
    }
    return function(time,x,n,visible,dt,phase){
      let moving=false;
      for(const [i,actor] of actors.entries()){
        const {root,brace}=actor;
        const c=config[i];
        root.visible=visible&&(!indoors||time>=c.delay);
        if(!root.visible){actor.yaw=null;continue}
        const p=approach(c,time);
        if(!indoors)block.pose(i,p,x,n,dt);
        if(p.run>0)moving=true;
        const dx=x-p.x,dn=n-p.n;
        const dist=Math.hypot(dx,dn);
        const facing=Math.atan2(dx,-dn);
        const yaw=turnToward(p.yaw,facing,!indoors?1:p.face);
        if(actor.yaw==null)actor.yaw=yaw;
        if(dist>.28)actor.yaw=turnToward(actor.yaw,yaw,1-Math.exp(-11*dt));
        root.rotation.y=actor.yaw;
        // Displace in the same plane as the floor, staying well inside the
        // walls. Leave the plinth clear even when the player brushes past.
        if((indoors||block.open===1)&&dist<1.14&&p.face>0){
          const off=(1.14-dist)*p.face/Math.max(.08,dist);
          p.x-=dx*off;p.n-=dn*off;
        }
        if(indoors){
          const u=p.x+2.2,d=p.n-11,r=Math.hypot(u,d);
          if(r<1.36){p.x=-2.2+(r?u/r:1)*1.36;p.n=11+(r?d/r:0)*1.36}
        }
        root.position.set(p.x,indoors?.004:height(p.x,p.n)+.002,-p.n);
        brace(p.distance,p.run,phase*1.86+1.9*i);
      }
      return moving;
    };
  }
  const bay=cast(scene,patrol,false),wings=cast(temple,defenders,true);
  return {
    reset(p){cue.reset(p)},
    update(p,opened,dt,phase){
      cue.step(p,opened,dt);
      const onTrail=bay(cue.bay,p.x,p.n,p.n>18&&p.n<41&&p.x> -2.5,dt,phase);
      const inCourt=wings(cue.court,p.n-44,-p.x-12.5,opened&&p.x< -3,dt,phase);
      return onTrail||inCourt;
    }
  };
}
