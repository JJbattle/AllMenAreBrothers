// Local +Z faces the arriving player. The lane narrows past the vendors;
// beyond the open foreground, a two-storey gate spans the old cart road.
import * as T from 'three';
import {hipRoof} from './templeRoof.js';
import {stoneRelief} from './relief.js';

const {PI,sin,cos,abs,max}=Math;
const wood=0,stone=1,tile=2,cloth=3;
const ink=0x4a3934,umber=0x875642,ochre=0xb47952,vermilion=0xa84d37;
const chalk=0xffecc8,slate=0x89898a;
const signs=['酒','茶','布','米'];

// Outlines independent of host fonts. Each list gives a brush path through
// (x,y,pressure) in a 100 unit square. A few dry tips split off each mark.
const strokes=[
  [[7,12,2,17,16,6,19,21,1],[3,36,1,13,39,6,16,44,2],
   [5,70,1,12,73,5,26,50,1,17,81,5,17,89,2],[27,16,1,36,17,4,84,10,5,93,13,1],
   [30,36,2,34,43,5,33,90,4,36,92,1],[32,39,2,83,31,5,89,34,5,86,82,5,82,91,1],
   [47,17,2,51,20,4,50,48,3,41,61,1],[64,16,2,66,19,4,65,50,4,71,54,4,82,52,1],
   [41,67,2,49,68,3,77,63,4,79,65,1],[35,85,1,46,85,4,83,80,4]],
  [[8,24,2,17,25,4,82,17,4,91,20,1],[26,6,1,33,10,5,37,32,3],
   [66,4,2,72,8,5,60,31,1],[46,29,2,52,33,5,33,49,4,5,62,1],
   [50,34,3,72,46,5,87,51,6,98,51,1],[22,62,1,29,64,4,70,58,4,79,61,1],
   [45,47,2,52,51,5,51,87,5,49,95,1],[33,69,2,35,73,4,23,82,4,9,87,1],
   [63,69,2,79,75,6,85,82,2]],
  [[8,26,1,17,27,4,85,18,5,93,21,1],[44,5,3,50,10,6,38,32,5,24,51,4,3,64,1],
   [29,49,2,33,54,5,32,82,3],[33,51,2,75,46,5,82,50,5,80,73,5,75,80,4,67,72,1],
   [50,33,2,56,36,5,55,87,4,53,95,1]],
  [[17,16,2,25,20,5,31,30,3],[73,10,2,79,13,5,60,33,1],
   [8,46,2,18,47,4,83,38,5,92,41,1],[43,4,2,51,8,6,50,87,5,47,96,1],
   [44,44,4,30,63,6,8,81,1],[52,46,3,75,68,6,88,74,6,98,74,1]]
];
function bannerMap(rand){
  const c=document.createElement('canvas');c.width=1024;c.height=512;
  const g=c.getContext('2d');
  signs.forEach((_,i)=>{
    const [back,line]=[['#a9432c','#fbe7b7'],['#e7d3a5','#283d3c'],['#426261','#efd7a2'],['#f1d9ab','#522f28']][i];
    g.save();g.translate(i*256,0);g.fillStyle=back;g.fillRect(0,0,256,512);
    g.strokeStyle=line;g.lineWidth=4;g.strokeRect(11,12,234,485);
    g.lineWidth=2;g.strokeRect(18,18,220,472);
    g.fillStyle=line;
    for(const y of [79,428]){
      g.fillRect(69,y,118,2);
      for(let k=0;k<4;k++){
        g.beginPath();const a=k*PI/2;
        g.ellipse(128+cos(a)*10,y+sin(a)*10,9,4,a,0,PI*2);g.fill();
      }
    }
    for(const path of strokes[i])for(let k=3;k<path.length;k+=3){
      const [x,y,r,X,Y,R]=path.slice(k-3,k+3);
      for(let l=0;l<=35;l++){
        const t=l/35,q=(r+(R-r)*t)*(.9+.2*rand());
        g.beginPath();g.ellipse(19+(x+(X-x)*t)*2.2,129+(y+(Y-y)*t)*2.54,q*2.4,q*2,.38,0,PI*2);g.fill();
      }
    }
    for(let j=0;j<1500;j++){
      g.fillStyle=j%2?'#452a2190':'#ffe8ba90';g.globalAlpha=.1+.22*rand();
      g.fillRect(rand()*256,rand()*512,1+rand()*9,rand()*2+.3);
    }
    g.restore();
  });
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

function cartRoad(root,soil){
  // Wheel tracks break on stones; a little loose earth catches at both
  // edges. Shading is in lane coordinates so it follows the street.
  const grain=stoneRelief();
  const mat=new T.MeshLambertMaterial({color:0xf5d9b5});
  mat.defines={USE_UV:''};
  mat.onBeforeCompile=s=>{
    s.uniforms.road={value:grain};s.uniforms.paper={value:soil};
    s.fragmentShader='uniform sampler2D road,paper;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      vec2 p=(vUv-.5)*vec2(112.,-112.);
      vec4 dust=texture2D(road,p*.195);
      vec4 n=texture2D(road,p*.91+dust.gr*.017);
      float wash=texture2D(road,p*.063).a;
      float path=p.x-.57+.49*sin(p.y*.42-1.1)+dust.r*.06;
      float wheel=abs(abs(path)-.825);
      float rut=(1.-smoothstep(.003,.084,wheel))*(.52+.48*n.g)*smoothstep(.08,.63,dust.a);
      float ridge=(1.-smoothstep(.03,.14,abs(wheel-.11)))*dust.a;
      float clay=.23*dust.a+.14*n.a+.28*wash+.06*(dust.g+n.r);
      vec3 color=mix(vec3(.36,.24,.167),vec3(.94,.84,.728),clay);
      float shade=1.-.37*smoothstep(3.5,7.,abs(p.x)+.48*dust.a);
      vec3 stain=texture2D(paper,p*.186).rgb;
      vec3 fibre=texture2D(paper,mat2(.86,.51,-.51,.86)*p*.496).rgb;
      color*=mix(vec3(1.),stain*vec3(1.35,1.62,1.91),.74)*(.70+.45*fibre.r);
      diffuseColor.rgb=color*shade*(1.-.33*rut+.094*ridge-.31*(1.-n.b)+.14*(n.g-.5));
    `);
  };
  const road=new T.Mesh(new T.PlaneGeometry(112,112).rotateX(-PI/2),mat);
  road.name='菜市口 · 旧车辙';road.position.y=-.008;road.receiveShadow=true;root.add(road);
}

export function makeMarketLane(root,pavilion,soil){
  cartRoad(root,soil);
  let seed=9962;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Reuse the three hand-painted washes. All street architecture including
  // the lanterns is batched by material. The fluttering silk uses one atlas.
  const bins=Array.from({length:4},()=>({p:[],c:[],uv:[],idx:[]}));
  const shade=new T.Color();
  let X=0,Z=0,C=1,S=0;
  function frame(x,z,angle=0){X=x;Z=z;C=cos(angle);S=sin(angle)}
  function vert(b,[x,y,z],u,v,tint,f=1){
    const a=bins[b];a.p.push(X+C*x+S*z,y,Z+C*z-S*x);a.uv.push(u,v);
    shade.setHex(tint);a.c.push(shade.r*f,shade.g*f,shade.b*f);
    return a.p.length/3-1;
  }
  function triangle(b,i,j,k){bins[b].idx.push(i,j,k)}
  function quad(b,i,j,k,l){bins[b].idx.push(i,j,k,i,k,l)}
  function pane(b,a,c,d,e,col,w,h,f=1){
    const u=rand(),v=rand(),k=vert(b,a,u,v,col,f);
    vert(b,c,u+w,v,col,f);vert(b,d,u+w,v+h,col,f);vert(b,e,u,v+h,col,f);
    quad(b,k,k+1,k+2,k+3);
  }
  function strut(b,A,B,w,h,col){
    const a=new T.Vector3(...A),axis=new T.Vector3(...B).sub(a),l=axis.length();
    axis.normalize();
    const u=new T.Vector3().crossVectors(abs(axis.y)>.98?new T.Vector3(1,0,0):new T.Vector3(0,1,0),axis).normalize();
    const v=new T.Vector3().crossVectors(axis,u);
    const section=o=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>
      new T.Vector3(...o).addScaledVector(u,w*i*.5).addScaledVector(v,h*j*.5).toArray());
    const p=section(A),q=section(B),f=.88+.2*rand();
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      pane(b,p[i],p[j],q[j],q[i],col,i%2?h:w,l*.54,f);
    }
    pane(b,...p.reverse(),col,w,h,f*.79);pane(b,...q,col,w,h,f*.79);
  }
  const beam=(x,y,z,w,h,d,col,b=wood)=>{
    if(w>=max(h,d))strut(b,[x-w/2,y,z],[x+w/2,y,z],d,h,col);
    else if(h>=d)strut(b,[x,y-h/2,z],[x,y+h/2,z],d,w,col);
    else strut(b,[x,y,z-d/2],[x,y,z+d/2],w,h,col);
  };
  const roof=(...args)=>hipRoof({vert,pane,quad,triangle,strut,rand},...args);
  // Red ribbed paper lantern, two black lacquer fittings and a silk tassel.
  function lantern(x,y,z,r=.23){
    const rows=[[-2.55,.11,0xc35033],[-1.52,.05,0xd49655],[-1.48,.44,ink],[-1.26,.5,ink],
      [-1.2,.55,0xf2b975],[-.86,.88,0xda5336],[0,1,0xec7144],[.88,.87,0xe15931],[1.21,.58,0xf4b56c],
      [1.25,.51,ink],[1.45,.48,ink],[1.5,.06,ochre],[2.37,.041,ochre]];
    rows.forEach(([h,w,tint],i)=>{
      for(let j=0;j<=12;j++){
        const a=j*PI/6;
        const k=vert(wood,[x+w*r*cos(a),y+h*r,z+w*r*sin(a)],j/12,h*r,tint,j%2?1:.79);
        if(i&&j)quad(wood,k-14,k-1,k,k-13);
      }
    });
  }
  // Directly fluted gable roof. A shallower pitch projects over the
  // first-floor galleries; the upper roofs meet at raised lime ridges.
  function awning(w,z,y,depth,rise,colour,near){
    const n=Math.ceil(w*2/(near?.244:.37)),m=near?5:3;
    const profile=(u,v)=>y+rise*v*(.54+.46*v)+.18*u**6*(1-v);
    const tones=Array.from({length:n+1},()=>.86+rand()*.23);
    const stride=n*3+1;
    for(let j=-1;j<=m;j++){
      const t=max(0,j/m);
      for(let i=0;i<=3*n;i++){
        const u=i*2/(3*n)-1,k=Math.floor(i/3);
        const high=i%3===0,h=profile(u,t)+(j<0?-.097:high?.062:0);
        const a=vert(tile,[w*u,h,z-depth*t],i*.013,t,j<0?0x6f6055:colour,tones[k]*(high?1.15:i%3===1?.72:.92));
        if(j>=0&&i)quad(tile,a-stride-1,a-stride,a,a-1);
      }
    }
    for(let i=0;i<8;i++){
      const u=i*.25-1,v=u+.25;
      const a=[u*w,profile(u,0)-.12,z-.06],b=[v*w,profile(v,0)-.12,z-.06];
      strut(wood,a,b,.145,.145,umber);
      pane(wood,a,b,[v*w,y+rise-.08,z-depth],[u*w,y+rise-.08,z-depth],ink,.42,.81);
    }
    for(const s of [-1,1]){
      const edge=t=>[s*w,profile(1,t)+.045,z-depth*t];
      for(let i=0;i<4;i++)strut(stone,edge(i*.25),edge((i+1)*.25),.142,.158,0xb2a792);
    }
    if(near)for(let i=0;i<n;i++){
      const u=(2*i+1)/n-1;
      beam(u*w,profile(u,0)-.213,z-.21,.078,.085,.27,ochre);
    }
  }
  function windowBay(x,y,width,h,bars,tint,upper){
    beam(x,y,-.014,width,h,.092,upper?0xd5bc93:0x49332b);
    const stiles=Math.ceil(width/bars);
    for(let i=1;i<stiles;i++)
      beam(x+(i/stiles-.5)*width,y,.055,.04,h,.05,i%5?umber:ochre);
    for(const u of [-.5,0,.5])beam(x,y+u*h,.086,width,.066,.069,tint);
  }
  function shop(side,z,distance,w,id,upper){
    const near=abs(z)<14;
    const tint=[0xb16c4c,0x906051,0xa96342,0x976d51][id%4];
    frame(side*distance,z,-side*PI*.5);
    const eave=3.34+.32*rand(),top=upper?eave+2.52:eave;
    const pitch=upper?1.76:1.43,colour=id%2?0x979a9c:0x878a8a;
    beam(0,.13,-1.95,w*2,.34,5,0xc1b7a8,stone);
    beam(0,top*.5,-2.27,2*w-.03,top,4.38,id%3===2?0xf7d6ae:0xfceacb,stone);
    const N=near?3:2;
    for(let i=0;i<=N;i++){
      const x=(i*2/N-1)*(w-.095);
      beam(x,top*.5,0,.171,top,.18,tint);
      beam(x,eave*.5,.683,.155,eave,.16,tint);
      beam(x,.214,.683,.277,.424,.274,0xd3c7b8,stone);
      beam(x,eave-.55,.683,.318,.173,.283,umber);
      beam(x,eave-.383,.68,.536,.16,.344,tint);
      strut(wood,[x,eave-.881,.64],[x,eave-.268,1.25],.115,.115,umber);
      if(i===N)continue;
      const mid=x+(w-.095)/N,span=2*(w-.095)/N-.162;
      if(i===1||!near){
        beam(mid,1.436,-.033,span,2.24,.085,0x3a2a25);
        if(near)for(const j of [-1,1]){
          beam(mid+j*span*.39,1.452,.064,span*.21,2.257,.084,tint);
          for(const k of [.48,1.26,2.4])beam(mid+j*span*.39,k,.124,span*.207,.095,.044,ochre);
        }
      }else{
        windowBay(mid,1.789,span,1.409,.162,tint,false);
        beam(mid,.718,.034,span,.691,.117,0xa27c61);
        beam(mid,1.035,.124,span,.109,.25,umber);
      }
      if(upper){
        windowBay(mid,eave+1.42,span,1.22,near?.155:.31,tint,true);
        if(near){
          beam(mid,eave+.338,.065,span,.528,.19,0xad7255);
          for(let j=-3;j<=3;j++)beam(mid+j*span/7,eave+.414,.742,.062,.72,.066,umber);
        }
      }
    }
    beam(0,eave-.275,.72,w*2.05,.275,.289,tint);
    beam(0,eave-.426,.861,w*2.04,.033,.043,ochre);
    beam(0,top-.12,.18,w*2,.199,.43,tint);
    if(upper){
      awning(w+.08,1.54,eave,1.42,.606,colour,near);
      beam(0,eave+.84,.761,w*2,.096,.097,tint);
      beam(0,eave+.12,.415,w*2,.132,.87,tint);
    }
    awning(w+.105,1.27,top,3.76,pitch,colour,near);
    beam(0,top+pitch,-2.49,2*w+.42,.22,.28,0xbfae98,stone);
    for(const s of [-1,1]){
      const x=w*s;
      strut(stone,[x,top+pitch,-2.49],[1.08*x,top+pitch+.38,-2.49],.199,.198,slate);
      pane(stone,[x,top-.1,.29],[x,top+pitch,-2.48],[x,top+pitch,-2.52],[x,top-.1,-4.47],chalk,1.5,1.24);
      if(near)lantern(s*(w-.49),eave-.983,1.02,id%2?.245:.193);
    }
  }
  // Narrow slivers of the roofs of the next street, above the near eaves.
  for(const s of [-1,1]){
    let z=18.2;
    const spans=s===1?[3.61,3.95,3.89,3.44,3.31,3.37,3.15]:[4.21,3.78,3.64,3.4,3.18,3.38,3.39];
    for(const [i,w] of spans.entries()){
      const distance=(i<4?7.35:i===4?5.11:4.39)+rand()*.18;
      shop(s,z-w,distance,w,i+(s>0?0:1),i%3!==(s>0?0:1));
      z-=2*w+.093;
    }
  }
  function tower(z,angle){
    frame(.41,z,angle);
    for(const s of [-1,1])for(const k of [-1,1]){
      for(const x of [2.74,4.71]){
        beam(s*x,2.22,k*1.41,.391,4.54,.384,vermilion);
        beam(s*x,.378,k*1.41,.58,.82,.58,0xafa79b,stone);
        beam(s*x,3.63,k*1.41,.631,.24,.588,umber);
        beam(s*x,3.845,k*1.41,1,.18,.775,ochre);
      }
      lantern(s*2.265,3.254,k*1.41,.254);
    }
    for(const k of [-1,1])beam(0,4.08,k*1.41,10.74,.43,.532,0xb26246);
    roof(5.99,2.79,0,4.48,1.24,3.68,.57,1);
    beam(0,6.02,0,7.28,2.93,2.67,0xbd6948);
    beam(0,6.42,1.34,7.3,1.38,.088,ink);
    for(let i=-4;i<=4;i++)beam(i*.87,6.41,1.422,.114,1.54,.158,0xda8852);
    for(const h of [5.78,7.06])beam(0,h,1.43,7.38,.118,.255,ochre);
    roof(5.12,2.83,0,7.58,2,3,.82,1);
    // Recessed buildings behind the tower complete the view through it.
    frame(-1.51,z*1.22,angle);
    beam(0,2,-2.2,19,4.12,4.36,0xe4c2a2,stone);
    for(let i=-6;i<=6;i++)beam(i*1.48,1.573,0,1.28,3.18,.22,0x754e42);
    awning(9.77,1.37,3.83,3.82,1.61,slate,false);
  }
  tower(-23.8,0);tower(21.5,PI);

  // Side standards project over the street, turning to meet the eye.
  frame(0,0);
  function flag(side,z,high,reach,width,id){
    const x=side*reach;
    strut(wood,[side*7.36,high-.3,z],[x-side*(width*.62),high+.075,z],.068,.072,umber);
    strut(wood,[side*7.33,high-1.27,z],[side*(reach+.56),high-.098,z],.054,.053,ink);
    const n=6,m=14;
    for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
      const u=j/n,v=i/m;
      const p=[x+(u-.5)*width+.13*v*v,high-(u-.5)*.081*side-width*1.978*v,
        z+.057*sin(u*11+2*v)*(.26+v)+.136*v*v];
      const k=vert(cloth,p,(id+.012+.976*u)/4,.997-.994*v,0xfffbed,.97+.16*sin(u*11+v));
      if(i&&j)quad(cloth,k-n-2,k-n-1,k,k-1);
    }
  }
  flag(-1,-6.17,5.78,4.62,1.021,0);
  flag(1,-2.68,4.74,4.27,.913,1);
  flag(1,-8.88,4.41,4.56,.89,2);
  flag(-1,-10.66,4.39,3.88,.812,3);
  flag(-1,6.08,4.94,5.09,.888,2);
  flag(1,8.45,5.45,4.86,1.005,0);

  // Worn broken edging, old straw and a scattering of dry leaves.
  for(const side of [-1,1])for(let i=-24;i<=24;i++){
    const z=i*.544;
    for(let j=0;j<2;j++){
      const x=side*(5.83+.61*j+.125*rand()),q=.17+rand()*.095;
      if(j===0&&rand()<.22)continue;
      pane(stone,[x-.33,.013,z-q],[x+.31,.018,z-q+.028],[x+.27,.026,z+q],[x-.268,.008,z+q-.031],
        rand()<.4?0xb2a497:0xc2b1a4,.46,.62);
    }
  }
  for(let i=0;i<650;i++){
    const x=(i%2?1:-1)*Math.pow(rand(),.66)*6.54,z=rand()*17.32-9.02;
    const n=rand()<.2?6:1;
    for(let j=0;j<n;j++){
      const X=x+.21*rand(),Z=z+.128*rand(),size=.014+.088*rand()**2;
      const col=n===1?(i%3===0?0xc9a065:0x967962):0xdbb777;
      const k=vert(stone,[X-size,.004,Z],0,0,col);
      vert(stone,[X+size,.006,Z+size*(rand()-.48)],.2,.1,col);
      vert(stone,[X,.01,Z+(n===1?.049:.016)*rand()],.21,.2,col);
      triangle(stone,k,k+1,k+2);
    }
  }
  const clock={value:0};
  ['朱木梁架','石座与屋脊','筒瓦','布幌'].forEach((name,i)=>{
    const b=bins[i],g=new T.BufferGeometry();
    for(const [key,array,size] of [['position',b.p,3],['color',b.c,3],['uv',b.uv,2]])
      g.setAttribute(key,new T.Float32BufferAttribute(array,size));
    g.setIndex(b.idx);g.computeVertexNormals();
    const map=i===cloth?bannerMap(rand):pavilion?.getObjectByName(name)?.material.map||null;
    const mat=new T.MeshLambertMaterial({map,side:T.DoubleSide,vertexColors:true});
    if(i===cloth)mat.onBeforeCompile=s=>{
      s.uniforms.breeze=clock;
      s.vertexShader='uniform float breeze;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float wind=(1.-uv.y)*(1.-uv.y);
        transformed.z+=wind*(.186*sin(uv.y*4.+1.87*breeze+position.x)+.069*cos(uv.x*36.+breeze*3.));
        transformed.x+=wind*.078*sin(2.1*breeze+position.z);
      `);
    };
    const batch=new T.Mesh(g,mat);batch.name='菜市口 · '+name;
    batch.castShadow=batch.receiveShadow=true;root.add(batch);
  });
  return time=>{clock.value=time};
}
