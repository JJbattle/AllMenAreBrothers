import * as T from 'three';
import {buildTempleWood} from './templeWood.js';
import {buildTempleArt} from './templeArt.js';
import {incenseTips} from './censer.js';
import {assembly} from './assembly.js';
import {watchmen} from './gateMonks.js';

// Smoke starts on the actual joss sticks. The centreline moves in world
// space; only the width of a wisp faces the lens.
export function incenseSmoke(clock){
  const geometry=new T.PlaneGeometry(1,1,1,56);
  const uniform={t:clock};
  const material=new T.ShaderMaterial({
    uniforms:uniform,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      uniform float t;
      varying vec2 v;
      void main(){
        v=uv;
        float h=uv.y;
        float a=h*9.-t*1.32;
        vec3 p=vec3(h*h*.55+h*sin(a)*.15,1.78*h,.26*smoothstep(0.,.17,h)+.14*sin(1.45*a)*h);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        mv.x+=position.x*(.031+(.42+.13*sin(a*2.))*h);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float t;varying vec2 v;
      void main(){
        float x=v.x-.5,y=v.y,phase=20.*y-2.7*t;
        float lane=x+.16*sin(phase*.65)+.06*sin(phase*1.17);
        float threads=.34*exp(-lane*lane*150.)+.32*exp(-x*x*19.);
        float opacity=threads*(.7+.26*sin(phase+9.*x))*(1.-smoothstep(.18,1.,y));
        gl_FragColor=vec4(.97,.96,.9,opacity);
        #include <colorspace_fragment>
      }`
  });
  const group=new T.Group();
  for(const s of [-1,0,1]){
    const w=new T.Mesh(geometry,material);
    w.scale.setScalar(1-.22*Math.abs(s)+.09*s);
    w.rotation.y=.36*s;w.frustumCulled=false;
    const [x,y,z]=incenseTips[s+1];
    w.position.set(-2.2+x,y,-11+z);
    group.add(w);
  }
  return group;
}

export function mountTemple(scene,pavilion,clock,gate,patrol,fight){
  const temple=new T.Group();
  temple.name='文殊寺';
  temple.position.set(-12.5,9,-44);
  temple.rotation.y=Math.PI/2;
  const {shell,doors,closePassages}=buildTempleWood(pavilion);
  const art=buildTempleArt(),actors=watchmen(),smoke=incenseSmoke(clock);
  temple.add(shell,art,...doors,smoke,...actors.map(a=>a.root));
  scene.add(temple);
  const terrain=scene.getObjectByName('TempleTerrain');
  // A few coarse hulls cost much less per camera query than the lattice
  // windows, individual roof caps, folded drapery and lotus petals.
  const stops=[],mat=new T.MeshBasicMaterial({side:T.DoubleSide,visible:false});
  function hull(parent,x,y,z,w,h,d){
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
    m.position.set(x,y,z);parent.add(m);stops.push(m);return m;
  }
  hull(temple,0,5.61,2,15.6,2.84,5.2);
  for(const s of [-1,1]){
    hull(temple,s*4.56,2,2,5.17,4.5,4.12);
    hull(temple,s*9.38,2.1,-10.2,1,4.9,20.4);
    hull(temple,s*8.6,1.4,.1,3.3,3,.3);
    hull(temple,s*6.85,.4,7,.31,.89,6);
  }
  const leaves=doors.map((door,i)=>hull(door,i?-1:1,2.1,0,2,4.2,.24));
  hull(temple,0,2.45,-22,19.1,5.15,4.18);
  hull(temple,-2.2,.9,-11,.66,1.82,.66);
  const alphaMap=shadowMap();
  const artShadows=art.children.slice(0,3).map((m,i)=>{
    const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
      transparent:true,opacity:.44,depthWrite:false,color:0x36231e,
      alphaMap,polygonOffset:true,polygonOffsetFactor:-1
    }));
    shadow.rotation.x=-Math.PI/2;
    shadow.position.set(i===2?-2.2:i===0?-4.5:4.5,.024,i===2?-11:2.5);
    shadow.scale.setScalar(i===2?1.16:4.3);
    return shadow;
  });
  temple.add(...artShadows);
  const arrivals=assembly(scene,temple,alphaMap,patrol,fight);
  function update(p,dt){
    const moving=arrivals.update(p,gate.opened,dt,clock.value);
    const show=p.n>35;
    terrain.visible=show;
    temple.visible=show;
    if(!show)return moving;
    closePassages(fight.doors);
    smoke.visible=p.x< -6;
    for(let i=0;i<2;i++){
      doors[i].rotation.y=(i?-1:1)*Math.PI*.5*gate.swing;
      leaves[i].updateWorldMatrix(true,false);
    }
    for(const actor of actors){
      actor.root.visible=gate.elapsed<2.63;
      if(actor.root.visible)actor.update(gate.elapsed);
    }
    return moving||gate.elapsed>=0&&gate.elapsed<2.63;
  }
  return {shell,art,temple,smoke,arrivals,artShadows,update,stops,leaves,reset(p){arrivals.reset();fight.reset(p);closePassages(0)}};
}
function shadowMap(){
  const c=document.createElement('canvas');c.width=c.height=96;
  const g=c.getContext('2d'),fill=g.createRadialGradient(48,48,0,48,48,48);
  fill.addColorStop(0,'#fff');fill.addColorStop(.57,'#ddd');fill.addColorStop(1,'#000');
  g.fillStyle=fill;g.fillRect(0,0,96,96);return new T.CanvasTexture(c);
}
