// The paint is attached to the predicted contact lane, not to the camera.
// Thin gold while tracking. The two edges close in red once aim is fixed.
import * as T from 'three';
import {commit,contact,reach,remaining,laneWidth} from './formation.js';
export function spearMarks(scene){
 const v=[];
 function strip(x0,z0,x1,z1,r){
  v.push(x0-r,0,z0,x0+r,0,z0,x1+r,0,z1,x0-r,0,z0,x1+r,0,z1,x1-r,0,z1);
 }
 for(const s of [-1,1]){
  strip(.96*s,.18,.96*s,.92,.035);
  strip(.96*s,.92,0,1,.048);
  strip(.48*s,.72,0,.87,.069);
 }
 strip(0,0,0,.87,.031);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
 const pool=Array.from({length:4},()=>{
  const mark=new T.Mesh(geo,new T.MeshBasicMaterial({transparent:true,depthWrite:false,
   side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1}));
  mark.name='枪路';mark.visible=false;scene.add(mark);
  return mark;
 });
 return {
  clear(){for(const m of pool)m.visible=false},
  show(a){
   if(!a.hp||a.held||a.fly||a.swing<=0||a.swing>=contact)return;
   const m=pool[a.i],fixed=a.swing>=commit;
   m.visible=true;
   m.position.set(a.x,9.028,-a.n);
   m.rotation.y=Math.PI-a.dir;
   m.scale.set(laneWidth(a)*(fixed?1:.48),1,remaining(a)+reach);
   m.material.color.setHex(fixed?0xff4925:0xffd683);
   m.material.opacity=fixed?.94:Math.min(.64,a.swing*4);
  }
 };
}
