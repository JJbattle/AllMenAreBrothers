import * as T from 'three';

const {sin,cos,min,max}=Math;
const ease=T.MathUtils.smoothstep;

// Both motifs are built once with the street. One draw per active motif.
// Work in a vertical plane angled toward the stall camera, with depth for
// the folds. The origin stays at the world-space contact as Zheng retreats.
export function marketInk(root,reduced){
 const material=()=>new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
 const drop=new T.SphereGeometry(1,7,6);
 const v=drop.attributes.position,shades=[];
 for(let i=0;i<v.count;i++){
  const y=v.getY(i),k=1+.51*y;
  const light=v.getX(i)<-.19&&y>.35?1:y<-.22?.5:.84;
  shades.push(light,light,light);
  v.setXYZ(i,v.getX(i)*k,y,v.getZ(i)*k);
 }
 drop.setAttribute('color',new T.Float32BufferAttribute(shades,3));
 const oil=new T.InstancedMesh(drop,material(),42);
 const palette=[0x582613,0xf5a225,0xffe7a7,0x9d4b0c,0xffc348,0x341b13];
 for(let i=0;i<oil.count;i++)oil.setColorAt(i,new T.Color(palette[i%palette.length]));
 const piece=new T.Object3D();
 function splash(t){
  for(let i=0;i<oil.count;i++){
   const a=i*2.39996+.23*sin(3*i),speed=1.32+.36*(i%8)+.46*cos(i*3.25);
   const vx=cos(a)*speed,vy=1.01+sin(a)*speed*.8;
   const r=(.011+.004*(i%6))*(1-ease(t,.19+.023*(i%5),.47));
   const drag=(1-Math.exp(-2.6*t))/2.6;
   const height=vy*drag-4.905*t*t;
   const grounded=height<=.007-oil.position.y;
   piece.position.set(vx*drag,max(.007-oil.position.y,height),.04+drag*(.52+.62*sin(i*7)));
   piece.rotation.z=Math.atan2(-vx*Math.exp(-2.6*t),vy*Math.exp(-2.6*t)-9.81*t);
   piece.scale.set(r,r*(1.32+2.24*(1-ease(t,0,.21))),r);
   if(grounded){
    piece.rotation.z=0;
    piece.scale.set(1.4*r,.16*r,1.4*r);
   }
   piece.updateMatrix();oil.setMatrixAt(i,piece.matrix);
  }
  oil.instanceMatrix.needsUpdate=true;
 }

 // A folded, gold-edged strip trails each leading tip. Share the same
 // vertices between adjacent segments so the folds never split open.
 const dyes=[0x1b8380,0xe8a033,0xa53143,0x335488,0xdb6941,0x5a986d,0x903e65];
 // Leave the lower right open for the face as it recoils. Offset
 // the lengths of neighbouring strips so their tips separate.
 const angles=[.79,1.14,1.98,2.39,3.63,4.58,5.19];
 const bands=[-1,-.75,.75,1],steps=18;
 const geo=new T.BufferGeometry(),indices=[],colors=[];
 const pos=new T.BufferAttribute(new Float32Array(dyes.length*(steps+1)*bands.length*3),3);
 pos.setUsage(T.DynamicDrawUsage);
 for(const dye of dyes){
  for(let j=0;j<=steps;j++)for(let k=0;k<4;k++){
   const n=colors.length/3;
   const c=new T.Color(k===0||k===3||j===steps-1?0xffdf87:dye);
   c.multiplyScalar(.8+.2*sin(j*1.2));
   colors.push(c.r,c.g,c.b);
   if(j&&k)indices.push(n-5,n-4,n,n-5,n,n-1);
  }
 }
 geo.setAttribute('position',pos);geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);
 const silk=new T.Mesh(geo,material());
 function flutter(t){
  const spread=1-Math.exp(-6*t),shrink=ease(t,.22,.54);
  let n=0;
  for(let i=0;i<dyes.length;i++){
   const a=angles[i],c=cos(a),s=sin(a);
   const length=(.82+.137*((i*3)%4))*(1+.12*min(0,s));
   for(let j=0;j<=steps;j++){
    const u=j/steps,along=.16+.84*(u+shrink*(1-u));
    const d=length*spread*along;
    const wave=u*7.4+i*3.6-11*t;
    const bend=.105*spread*sin(wave)*along;
    const width=(.036+.012*(i%3))*min(1,t*21)*(1-shrink)*(.62+.38*u);
    for(const band of bands){
     const cross=bend+band*width*cos(wave*.66);
     pos.setXYZ(n++,d*c-s*cross,d*s+c*cross+.52*t-2.6*t*t,
       .065-.23*d+.11*spread*cos(wave)+band*width*sin(wave*.66));
    }
   }
  }
  pos.needsUpdate=true;
 }
 oil.name='油酱铺';silk.name='彩帛铺';
 for(const m of [oil,silk]){
  m.visible=false;m.frustumCulled=false;m.rotation.y=.99;root.add(m);
 }
 return b=>{
  oil.visible=silk.visible=false;
  const hit=b.impact;
  if(!hit||b.finished)return;
  const t=b.age-hit.at,first=hit.accent==='oil';
  if(t>=(reduced ? .19 : first ? .47 : .54))return;
  const m=first?oil:silk;
  m.visible=true;m.position.set(hit.x,hit.y-root.position.y,hit.z);
  m.scale.setScalar(reduced ? .61*(1-ease(t,.09,.19)) : 1);
  (first?splash:flutter)(reduced ? .136 : max(.023,t));
 };
}
