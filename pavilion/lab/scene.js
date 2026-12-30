import * as T from 'three';
import {terrain} from '../src/land.js';
import {valley} from '../src/valley.js';
import {makePavilion} from '../src/architecture.js';
import {makeMonk} from '../src/monk.js';
import {footHeight,height} from '../src/route.js';
import {overlook,seat} from '../src/terrace.js';
import {jar} from './jar.js';
import {paint} from './paint.js';

// Fixed in time, including canopy light, cloth, flags, smoke and drinking pose.
// Camera changes never touch actor transforms or materials.
const {sin,cos}=Math;
const wide=new T.Vector3(...overlook.eye);
const center=wide.clone().addScaledVector(new T.Vector3(sin(overlook.yaw)*cos(overlook.pitch),
  sin(overlook.pitch),cos(overlook.yaw)*cos(overlook.pitch)),-17);
export const views=[
  {at:center.toArray(),eye:overlook.eye,fov:38,portrait:55},
  {at:[-3.69,2.17,-1.84],eye:[.14,2.36,6.29],fov:49,portrait:57},
  {at:[5.77,1.64,-6.48],eye:[1.82,1.54,-.20],fov:47,portrait:62},
  {at:[-3.18,3.67,-2.32],eye:[.97,6.24,4.17],fov:35,portrait:51},
];
function shadow(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,2,64,64,64);
  g.addColorStop(0,'rgba(38,26,24,.61)');g.addColorStop(.4,'rgba(50,40,30,.32)');g.addColorStop(1,'rgba(85,65,50,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  const disc=new T.PlaneGeometry(1.45,1.04,10,8);
  const mesh=new T.Mesh(disc,new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,
    depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
  const v=disc.attributes.position;
  for(let i=0;i<v.count;i++)v.setZ(i,footHeight(seat.x+v.getX(i),seat.n+v.getY(i)));
  mesh.rotation.x=-Math.PI/2;
  mesh.position.set(seat.x,.018,-seat.n);
  return mesh;
}

export async function setup(){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.048,150);
  const clock={value:.86},style={value:0};
  scene.background=new T.Color(0xf9f6ef);
  scene.fog=new T.FogExp2(0xfffcf8,.017);
  const sun=new T.DirectionalLight(0xffedd9,2.10);
  sun.position.set(-10.1,17,5.5);sun.target.position.set(0,0,-4);
  sun.castShadow=true;sun.shadow.mapSize.setScalar(1536);
  Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.5,far:55});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.022;sun.shadow.bias=-.00023;
  scene.add(sun,sun.target,new T.HemisphereLight(0xf0f3ff,0xdfd6cc,1.92));
  const loading=Promise.all([terrain(scene,clock),valley(scene,clock)]);
  const pavilion=makePavilion(),monk=makeMonk(),a=-.52,h=height(seat.x,seat.n);
  monk.root.position.set(seat.x,h,-seat.n);monk.root.rotation.y=a;
  monk.update(clock.value,0,1,(x,z)=>footHeight(seat.x+x*cos(a)+z*sin(a),seat.n+x*sin(a)-z*cos(a))-h);
  scene.add(pavilion,monk.root,shadow(),jar());
  await loading;
  scene.getObjectByName('TempleTerrain').visible=false;
  scene.updateMatrixWorld(true);
  paint(scene,style);
  function pose(index,aspect,yaw=0,pitch=0,zoom=1){
    const v=views[index],p=new T.Vector3(...v.at);
    const offset=new T.Vector3(...v.eye).sub(p);
    const frame=new T.Spherical().setFromVector3(offset);
    frame.theta+=yaw;frame.phi-=pitch;
    const narrow=T.MathUtils.smoothstep(1.61-aspect,0,1.1);
    if(!index) p.lerp(new T.Vector3(-2.50,2.15,-1.36),narrow);
    if(index===1)p.x-=narrow*1.09;
    cam.position.copy(p).add(offset.setFromSpherical(frame));
    cam.lookAt(p);cam.aspect=aspect;
    cam.fov=2*Math.atan(Math.tan(T.MathUtils.degToRad(T.MathUtils.lerp(v.fov,v.portrait,narrow))*.5)/zoom)*180/Math.PI;
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
  }
  pose(0,16/9);
  return {scene,cam,style,pose};
}
