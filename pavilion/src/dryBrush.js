import * as T from 'three';

// One repeating, linear ink mask. A long dark tip, a much drier heel and
// several separated bristles share the same two bends. Leave open paper
// between groups; the shader reserves most ink for the broken faces.
export function dryBrush(){
  const canvas=document.createElement('canvas'),size=768;
  canvas.width=canvas.height=size;
  const g=canvas.getContext('2d');
  g.fillStyle='#fff';g.fillRect(0,0,size,size);
  let seed=17264;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function dab(x,y,len,width,angle,ink){
    const turn=(rand()-.38)*width*.55,k=.21+rand()*.39;
    const start=1.3+rand(),end=.35+rand();
    const hairs=[];
    for(let i=0;i<width*.94;i++){
      const t=rand()*.46;
      hairs.push([t,.48+rand()*.56,rand()**1.4,(.16+rand()*.84)*ink,.45+rand()**2*2.8]);
    }
    const c=Math.cos(angle),s=Math.sin(angle);
    const bend=t=>turn*(t<k?t/k:(1-t)/(1-k));
    const at=(t,w)=>[len*t,bend(t)+width*w*(1-t)*(.57+Math.min(1,t*7)*.43)];
    for(const X of [x-size,x,x+size])for(const Y of [y-size,y,y+size]){
      if(X< -len-width||X>size+width||Y< -width*2||Y>size+len+width)continue;
      g.setTransform(c,s,-s,c,X,Y);
      g.fillStyle='rgba(0,0,0,'+ink*.44+')';g.beginPath();
      g.moveTo(0,0);g.lineTo(...at(k,0));g.lineTo(len,0);
      g.lineTo(...at(.58,.52*end));g.lineTo(...at(.13,.5*start));g.closePath();g.fill();
      for(const [a,b,w,k0,thick] of hairs){
        g.strokeStyle='rgba(0,0,0,'+k0+')';
        g.lineWidth=thick;g.beginPath();g.moveTo(...at(a,w));
        if(a<k&&b>k)g.lineTo(...at(k,w));
        g.lineTo(...at(b,w));g.stroke();
      }
    }
  }
  for(let j=0;j<23;j++){
    const u=rand()*size,v=rand()*size,a=-.48-rand()*.56;
    const length=45+rand()**2*155;
    dab(u,v,length,length*(.14+.23*rand()),a,.23+rand()*.43);
    for(let i=0;i<6;i++){
      const t=(rand()-.51)*length,jump=length*(rand()-.38)*.4;
      const x=u+t*Math.cos(a)-jump*Math.sin(a),y=v+t*Math.sin(a)+jump*Math.cos(a);
      dab(x,y,length*(.08+rand()*.47),2+rand()**2*12,a+.44*rand()-.24,.18+.6*rand());
    }
  }
  // The broad faces under the old pines need a deliberate brush rhythm.
  // Locate groups by their feet in the oblique projection used in wash.js.
  for(const [x,n,z,a,len] of [
    [1.32,6.33,.21,-1.08,86],[2.16,6.35,.54,-.63,75],[3.44,6.45,.32,-.98,63],
    [7.69,5.87,.4,-.91,142],[8.5,6.86,1.77,-1.09,105],[8.03,8.75,1.55,-.83,93],
    [-.76,-5.55,.06,-.74,69],[6,-4.75,.27,-.65,89],[-6.63,-7,-.86,-.48,82]
  ]){
    const u=((.84*x+.54*n)*.102%1+1)%1*size;
    const v=(1-((z+.12*x-.25*n)*.102%1+1)%1)*size;
    dab(u,v,len,len*.135,a,.84);
    for(let i=0;i<8;i++){
      const t=len*(rand()-.35),w=(rand()-.3)*len*.37;
      dab(u+t*Math.cos(a)-w*Math.sin(a),v+t*Math.sin(a)+w*Math.cos(a),
        len*(.12+.64*rand()),2+rand()**2*9,a+.33*rand()-.14,.28+rand()*.57);
    }
  }
  const tex=new T.CanvasTexture(canvas);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  return tex;
}
