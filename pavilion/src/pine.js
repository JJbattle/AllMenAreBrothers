import * as THREE from 'three';

const V=THREE.Vector3, tau=Math.PI*2;
function randomFor(seed) {
  let a=(seed*8191+4789)>>>0;
  return () => ((a=Math.imul(1664525,a)+1013904223>>>0)/4294967296);
}
function paint(w,h,brush) {
  const c=document.createElement('canvas'); c.width=w;c.height=h;
  brush(c.getContext('2d'));
  const t=new THREE.CanvasTexture(c);
  t.colorSpace=THREE.SRGBColorSpace;
  t.anisotropy=2;
  return t;
}

// A long-grain wash, split into the rough, scaly flakes of a mature pine.
// Each stalk gets a different section. Geometry twists the grain around knots.
function barkMap(){
  const r=randomFor(41);
  const t=paint(384,768,ctx=>{
    ctx.fillStyle='#bfac9b';ctx.fillRect(0,0,384,768);
    for(let i=0;i<900;i++){
      const x=r()*384,y=r()*768, len=8+r()*220,width=(r()**3)*20+.6;
      const ink=['#50413a','#ba9c85','#e2c3a6','#443735','#ffe4c7','#e8c2a0','#94877b','#6d6661'][i%8];
      ctx.globalAlpha=.16+r()*.72;ctx.fillStyle=ink;
      const path=[];
      for(let k=0;k<7;k++){
        const py=y+len*k/6;
        const px=x+Math.sin(py*tau/384+x*.09)*6+Math.sin(py*tau/192+x*.03)*3+r()*3;
        path.push([px,py,width*(.6+r()*.6)*Math.sin(k*Math.PI/6)]);
      }
      const shape=new Path2D();
      for(const [px,py,w] of path)shape.lineTo(px+w,py);
      for(const [px,py,w] of path.reverse())shape.lineTo(px-w,py);
      for(const dx of x>350?[0,-384]:x<30?[0,384]:[0]){
        ctx.setTransform(1,0,0,1,dx,0);ctx.fill(shape);
        if(y+len>768){ctx.translate(0,-768);ctx.fill(shape);}
      }
      ctx.resetTransform();
    }
    for(let i=0;i<140;i++) {
      const x=r()*384,y=r()*768,h=5+r()**2*84,w=1+r()*10;
      ctx.globalAlpha=.6+r()*.4;ctx.fillStyle=i%6?'#403936':'#faf0d6';
      ctx.beginPath();
      for(let k=0;k<8;k++) ctx.lineTo(x+w*r()+Math.sin(k*.6)*5,y+h*k/7);
      for(let k=7;k>=0;k--) ctx.lineTo(x-w*r()+Math.sin(k*.6)*5,y+h*k/7);
      ctx.fill();
    }
    for(let i=0;i<11;i++){
      const x=r()*384,y=r()*768;
      ctx.globalAlpha=.92;
      for(let j=0;j<4;j++){
        ctx.fillStyle=j%2===0?'#5d4942':'#dcc2a5';
        ctx.beginPath();ctx.ellipse(x,y,14-j*3.5,23-j*6,.2*Math.cos(i),0,tau);ctx.fill();
      }
    }
    for(let i=0;i<2600;i++){
      const x=r()*384,y=r()*768,d=(r()**3)*5+.4;
      ctx.globalAlpha=.25+r()*.45;ctx.fillStyle=i%5===0?'#f2cb9b':i%4===0?'#b3b497':'#403835';
      ctx.beginPath();ctx.ellipse(x,y,d,d*(r()*2+.4),r(),0,tau);ctx.fill();
    }
  });
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  return t;
}

// Four different needle fans, painted from the centre of a tuft outwards.
// Thin brush marks also vary in opacity so the paper shows between the needles.
function fanMap(){
  const r=randomFor(660);
  return paint(1024,512,c=>{
    for(let slot=0;slot<4;slot++){
      c.save();
      c.translate((slot%2)*512,(slot>>1)*256);
      c.beginPath();c.rect(4,4,504,248);c.clip();
      const heads=[];
      for(let i=0;i<14;i++){
        const u=r()*2-1;
        const x=256+u*166,y=86+u*u*47+r()*66+u*(slot-1.5)*11;
        heads.push([x,y,36+r()*42]);
      }
      heads.sort((a,b)=>b[1]-a[1]);
      for(const [x,y,rad] of heads) {
        c.globalAlpha=.95;c.lineWidth=1+r()*2.5;c.strokeStyle='#564c42';
        c.beginPath();c.moveTo(256,229);
        c.quadraticCurveTo(x*.7+256*.3,213,x,y+16);c.stroke();
        const g=c.createRadialGradient(x,y,0,x,y,rad);
        g.addColorStop(0,'#34494aef');g.addColorStop(.52,'#4964658b');g.addColorStop(1,'#718b8e00');
        c.fillStyle=g;c.fillRect(x-rad,y-rad,rad*2,rad*2);
      }
      for(const [x,y,rad] of heads) {
        const tone=(y>135?0:y>103?1:2);
        const palette=[
          ['#4e6667','#354d4d','#445958','#617472','#687e7d'],
          ['#7b9695','#658082','#435f5e','#8c9f9e','#506d6e'],
          ['#95aeac','#78999d','#9dafac','#7d9b98','#638085']
        ][tone];
        for(let k=0;k<72;k++) {
          const ang=(r()-.5)*3.7, l=rad*(.42+r()*.96);
          const dx=Math.sin(ang)*l*1.12,dy=-Math.cos(ang)*l;
          const xx=x+(r()-.5)*15,yy=y+17+(r()-.5)*15;
          c.globalAlpha=.35+r()*.58;
          c.fillStyle=(k%31===0?'#d3bd81':palette[(r()*5)|0]);
          const w=1+r()*3.5;
          c.beginPath();c.moveTo(xx,yy);
          c.quadraticCurveTo(xx+dx*.58-w,yy+dy*.45-3,xx+dx,yy+dy);
          c.quadraticCurveTo(xx+dx*.58+w,yy+dy*.45+w,xx,yy);c.fill();
        }
      }
      c.restore();
    }
  });
}
let shared;
function paints(){
  if(!shared){
    const wood=new THREE.MeshLambertMaterial({map:barkMap(),vertexColors:true});
    const foliage=new THREE.MeshBasicMaterial({map:fanMap(),side:THREE.DoubleSide,alphaTest:.235,vertexColors:true});
    const contour=new THREE.MeshBasicMaterial({color:0x4e443f,side:THREE.BackSide});
    shared={wood,foliage,contour};
  }
  return shared;
}

export function pine(seed=1){
  const group=new THREE.Group();
  group.name='Old pine';
  const r=randomFor(seed),s=()=>r()*2-1;
  const {wood,foliage,contour}=paints();
  const v=[],ink=[],t=[],tint=[],idx=[];
  const leaves=[],uv=[],colors=[],ids=[];
  function limb(points,n){
    if(n>=6){
      const bends=[];
      for(let j=1;j<points.length;j++) {
        const a=points[j-1], b=points[j], f=.44+r()*.12;
        bends.push(a);
        const off=Math.min(.075,a[3]*.29);
        const mid=a.map((v,k)=>v+(b[k]-v)*f+(k<3?s()*off:0));
        mid[3]*=.91+s()*.075;
        bends.push(mid);
      }
      points=bends.concat([points[points.length-1]]);
    }
    const path=points.map(p=>new V(p[0],p[1],p[2]));
    let side=new V(0,0,1),length=r()*2;
    const offset=r(),width=Math.max(1,Math.round(points[0][3]*6));
    const base=v.length/3;
    for(let i=0;i<path.length;i++){
      const p=path[i],radius=points[i][3];
      const dir=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(i-1,0)]).normalize();
      if(Math.abs(side.dot(dir))>.95) side.set(1,0,0);
      side.addScaledVector(dir,-dir.dot(side)).normalize();
      const ortho=dir.clone().cross(side);
      if(i>0)length+=p.distanceTo(path[i-1]);
      const trans=r()*.15,glow=.93+r()*.22;
      for(let k=0;k<=n;k++){
        const a=(k/n)*tau+trans, radial=side.clone().multiplyScalar(Math.cos(a)).addScaledVector(ortho,Math.sin(a));
        const rad=radius*(1+.117*Math.cos(5*a+i*.25)+.074*Math.sin(a*3+i*.32));
        const dark=.96+.17*radial.y-.08*Math.sin(a*3)+s()*.05;
        const pos=p.clone().addScaledVector(radial,rad);
        v.push(...pos.toArray());
        ink.push(...pos.addScaledVector(radial,Math.min(.009,radius*.24)).toArray());
        t.push(offset+width*k/n+i*.018,length*.67);
        tint.push(glow*dark,glow*dark*1.035,glow*dark*1.14);
        if(k<n&&i>0){
          const b=base+i*(n+1)+k;
          idx.push(b-n-1,b-n,b,b-n,b+1,b);
        }
      }
    }
    for(let j=1;j<n-1;j++){
      const e=base+(n+1)*(path.length-1);
      idx.push(base,base+j+1,base+j,e,e+j,e+j+1);
    }
  }

  // Fold the needle cards around each shoot, including an upward-facing
  // canopy plane so the branch holds its shape when seen from the path above.
  function spray(p,size,tilt,shade){
    const x=p[0],y=p[1],z=p[2];
    for(let j=0;j<3;j++){
      const az=tilt+j*1.12+s()*.21, rise=j===2?.28:.82+s()*.17;
      const d=Math.sqrt(1-rise*rise),w=size*(.83+.24*r()),f=(r()*4)|0;
      const right=new V(Math.cos(az),.15*s(),Math.sin(az)).normalize();
      const up=new V(-Math.sin(az)*d,rise,Math.cos(az)*d);
      const m=leaves.length/3;
      for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
        const pt=new V(x,y,z).addScaledVector(right,(a-.5)*w).addScaledVector(up,(b-.1)*w*.51);
        leaves.push(...pt.toArray());
        uv.push((a+(f%2))*.5,(b+(f>>1))*.5);
        const val=shade*(.82+b*.24);
        colors.push(val*1.02,val,val*.98);
      }
      ids.push(m,m+1,m+2,m,m+2,m+3);
    }
  }
  function crown(points,width=1){
    limb(points,points[0][3]>.1?8:6);
    const end=points.length-1;
    for(let i=end-2;i<=end;i++){
      const [x,y,z]=points[i], angle=r()*tau;
      for(let j=0;j<3;j++){
        const a=angle+j*2.07;
        const d=(.26+r()*.26)*width,dx=Math.cos(a)*d,dz=Math.sin(a)*d;
        const h=(.09+r()*.23)*width;
        const tip=[x+dx,y+h,z+dz,.006];
        limb([[x,y,z,.022*width],[x+dx*.54,y+h*.22,z+dz*.65,.015*width],tip],4);
        spray(tip,(.75+r()*.47)*width,a,.84+r()*.54);
      }
    }
  }

  // Sculpt the rhythm of the main silhouette explicitly. The large low
  // bough bends up and then descends towards the valley at screen left.
  limb([[0,-.43,0,.6],[0,.1,0,.5],[.18,.56,-.06,.38],[.18,1.12,-.15,.34],
    [-.02,1.49,-.17,.32],[-.49,1.83,.04,.34],[-.59,2.1,.09,.29],[-.7,2.49,.09,.29],
    [-1.04,2.81,0,.28],[-1.23,3.16,-.08,.26],[-1.22,3.65,.04,.25],
    [-1.13,3.94,.1,.23],[-1.22,4.32,.16,.205],[-1.56,4.76,.09,.184],
    [-1.57,5.13,0,.16],[-1.45,5.43,-.18,.124],[-1.53,5.77,-.12,.087]],13);
  for(let k=0;k<7;k++){
    const a=k*tau/7,dx=Math.cos(a),dz=Math.sin(a),q=.87+r()*.8;
    limb([[.08,.69,0,.19],[dx*.48,.21,dz*.48,.15],[dx*q*.64,.07,dz*q*.64,.106],[dx*q,-.14,dz*q,.025]],7);
  }
  limb([[-1.19,3.62,.04,.209],[-1.4,3.94,.21,.16],[-1.69,4.08,.19,.143],
    [-1.98,4.05,.04,.13],[-2.26,3.84,.08,.113],[-2.48,3.84,.12,.10],
    [-2.68,4.02,.21,.094],[-2.91,4.04,.22,.091],[-3.27,3.93,.21,.081],
    [-3.69,3.67,.06,.073],[-3.89,3.44,.11,.056],[-4.2,3.41,.22,.039]],9);
  crown([[-3.86,3.45,.11,.061],[-4.28,3.45,.24,.044],[-4.52,3.59,.22,.03],[-4.95,3.53,.15,.019],[-5.13,3.57,.1,.009]],.85);
  crown([[-4.15,3.41,.2,.038],[-4.38,3.22,.39,.027],[-4.65,3.26,.61,.02],[-4.85,3.12,.73,.018],[-5.01,3.18,.74,.01]],.61);
  crown([[-3.31,3.9,.22,.06],[-3.4,4.18,-.13,.05],[-3.78,4.38,-.23,.04],[-4.01,4.49,-.34,.027],[-4.38,4.56,-.37,.011]],.95);
  crown([[-2.76,4.01,.21,.065],[-2.84,4.3,.39,.047],[-3.24,4.57,.51,.03],[-3.51,4.55,.67,.02],[-3.55,4.69,.72,.01]],.87);
  crown([[-1.96,4.04,.09,.084],[-2.21,4.25,-.26,.058],[-2.19,4.55,-.6,.045],[-2.55,4.62,-.95,.029],[-2.93,4.59,-1.21,.012]],.92);
  crown([[-1.51,4.69,.11,.108],[-1.93,5.03,.38,.09],[-2.34,5.06,.47,.06],[-2.59,5.23,.45,.05],[-2.87,5.37,.35,.028],[-3.23,5.37,.32,.01]],1.08);
  crown([[-1.56,5.11,.05,.123],[-1.42,5.58,-.2,.079],[-1.58,5.84,-.07,.058],[-1.82,5.96,.08,.04],[-2.18,6.08,.18,.028],[-2.37,6.04,.12,.013]],1.12);
  crown([[-1.48,5.52,-.15,.071],[-1.36,5.68,-.18,.049],[-1.07,5.87,.04,.045],[-.79,5.88,.07,.024],[-.49,5.94,.09,.009]],1.08);
  crown([[-1.21,4.31,.12,.15],[-.94,4.79,.03,.123],[-.51,4.87,-.35,.094],[-.14,5.15,-.4,.076],[.13,5.16,-.37,.041],[.46,5.29,-.32,.021],[.71,5.3,-.29,.009]],1.10);
  crown([[-1.24,3.67,.03,.1],[-.83,3.83,-.39,.085],[-.37,3.79,-.61,.072],[-.17,3.93,-.76,.06],[.21,3.98,-.84,.038],[.53,4.26,-1.18,.028],[.91,4.31,-1.21,.008]],.96);
  crown([[-1.17,3.29,-.09,.116],[-1.53,3.48,-.37,.093],[-1.87,3.29,-.65,.07],[-2,3.4,-1.12,.062],[-2.34,3.42,-1.48,.05],[-2.47,3.25,-1.81,.036],[-2.64,3.28,-2.13,.017]],.86);
  crown([[-1.52,4.75,.09,.073],[-1.66,5.04,.62,.063],[-1.52,5.16,.98,.043],[-1.74,5.29,1.19,.028],[-1.94,5.37,1.43,.015]],1.02);
  crown([[-1.02,2.81,.0,.137],[-.77,3.03,.13,.09],[-.29,3.11,.36,.083],[.1,2.97,.67,.06],[.39,3.12,.93,.04],[.62,3.12,1.13,.025],[.98,3.23,1.14,.016]],.84);
  // Pine bark peels off along the rising rope of the trunk, forming ragged
  // ribbons of ink that follow its contour in three dimensions.
  const knots=randomFor(seed+2030);
  for(let i=0;i<91;i++){
    const row=Math.floor(knots()*28)+1, col=Math.floor(knots()*13);
    const pt=row*14+col;
    const p=new V().fromArray(v,pt*3);
    const axis=new V().fromArray(v,(pt+14)*3).sub(p);
    const cross=new V().fromArray(v,(pt+1)*3).sub(p);
    const outward=cross.clone().cross(axis).normalize().multiplyScalar(.003);
    const base=v.length/3;
    const width=.14+knots()*.31, len=.22+knots()*.54;
    const shade=i%4===0?1.9:.095+knots()*.08;
    for(let j=0;j<4;j++){
      const pos=p.clone().addScaledVector(axis,len*j/3);
      for(let side=0;side<2;side++){
        const q=pos.clone().addScaledVector(cross,(side?width*(.58+knots()*.78):0)+knots()*.14).addScaledVector(axis,knots()*.11).add(outward);
        v.push(...q.toArray());ink.push(...q.toArray());t.push(.37+j*.03,.22+side*.025);
        tint.push(shade,shade,shade);
      }
      if(j>0){
        const a=base+2*j;
        idx.push(a-2,a-1,a,a-1,a+1,a);
      }
    }
  }
  // A few dry broken tips remain visible below the pale needles.
  for(const b of [[-2.6,3.94,.19],[-3.81,3.55,.1],[-1.2,4.23,.16],[-1.06,2.92,0],[-1.47,4.74,.07]]){
    const [x,y,z]=b;
    const y1=y-.19+r()*.26;
    limb([[x,y,z,.04],[x-.13,y1,z+.21,.027],[x-.34,y1-.04,z+.47,.018],[x-.48,y1+.04,z+.64,.006]],5);
    limb([[x-.32,y1-.04,z+.44,.015],[x-.32,y1+.13,z+.5,.005]],4);
  }
  function assemble(name,mat,positions,indices,uvs,colors){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);
    if(uvs)g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    if(colors)g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    if(mat===wood)g.computeVertexNormals();
    const m=new THREE.Mesh(g,mat);
    m.name=name;m.castShadow=mat!==contour;m.receiveShadow=mat===wood;group.add(m);
  }
  assemble('Ink bark',wood,v,idx,t,tint);
  assemble('Trunk contour',contour,ink,idx);
  assemble('Needles',foliage,leaves,ids,uv,colors);
  return group;
}
