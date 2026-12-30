import * as T from 'three';
import {randomStream} from '../src/land.js';
import {jarSpot} from '../src/terrace.js';
const {PI,sin,cos}=Math;
// Reference prop from 0.11.10. The production entry also starts the game on import.
export function jar(){
  const c=document.createElement('canvas');c.width=512;c.height=256;
  const g=c.getContext('2d'),rnd=randomStream(336),base=g.createLinearGradient(0,0,0,256);
  for(const [y,color] of [[0,'#412820'],[.29,'#704230'],[.44,'#a7764c'],[.64,'#734733'],[1,'#342621']])base.addColorStop(y,color);
  g.fillStyle=base;g.fillRect(0,0,512,256);
  for(let i=0;i<920;i++){
    g.fillStyle=rnd()<.49?'#f8dfad':'#210e0a';g.globalAlpha=.025+rnd()*.17;
    g.fillRect(rnd()*512,rnd()*250,.5+rnd()**3*48,.36+rnd()**3*5);
  }
  g.fillStyle="#fbe4bc";g.globalAlpha=.42;
  for(let i=0;i<95;i++)g.fillRect(205+rnd()*24,86+rnd()*34,1+rnd()*6,1+rnd()*2);
  const glaze=new T.CanvasTexture(c);glaze.colorSpace=T.SRGBColorSpace;
  const a=new T.Group(), body=new T.MeshLambertMaterial({map:glaze}), red=new T.MeshLambertMaterial({color:0xaf3024}), cord=new T.MeshLambertMaterial({color:0x573c31});
  const lathe=(p,m)=>a.add(new T.Mesh(new T.LatheGeometry(p.map(x=>new T.Vector2(...x)),28),m));
  lathe([[0,0],[.114,0],[.177,.08],[.202,.205],[.195,.26],[.156,.32],[.09,.35],[.108,.37],[.102,.41]],body);
  const silk=new T.LatheGeometry([[.154,.299],[.135,.359],[.117,.394],[.136,.424],[.10,.431],[0,.43]].map(p=>new T.Vector2(...p)),60);
  const pos=silk.attributes.position;
  for(let i=0;i<pos.count;i++){
    const t=2*PI*Math.floor(i/6)/60,band=i%6;
    const fold=1+(.061*cos(t*9)+.036*sin(t*16))*(band===0?1.9:band===2?.22:.7);
    pos.setXYZ(i,pos.getX(i)*fold,pos.getY(i)+(band===0?.026:.002)*sin(t*5),pos.getZ(i)*fold);
  }
  silk.computeVertexNormals();a.add(new T.Mesh(silk,red));
  const tie=new T.Mesh(new T.TorusGeometry(.123,.012,6,24),cord);tie.rotation.x=PI/2;tie.position.y=.393;a.add(tie);
  for(const i of [-1,1]){
    const tail=new T.Mesh(new T.BoxGeometry(.045,.18,.019),red);
    tail.position.set(i*.042,.317,.157);tail.rotation.set(-.58,0,i*.38);a.add(tail)
  }
  a.traverse(o=>{o.castShadow=o.receiveShadow=true});a.position.set(jarSpot.x,0,-jarSpot.n);
  return a;
}
