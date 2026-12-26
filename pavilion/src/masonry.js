import * as T from 'three';

// Masonry has its own grain at two scales: rubbed faces and pick-dressed returns.
// Keep both in the same atlas so all the footings and benches can be batched.
function sequence(seed) {
  return () => (seed = (Math.imul(1664525,seed)+1013904223)>>>0) / 4294967296;
}
export function stoneTexture(){
  const c=document.createElement('canvas');
  c.width=c.height=1024;
  const g=c.getContext('2d'),r=sequence(83921);
  g.fillStyle='#e2e4e1';g.fillRect(0,0,1024,1024);
  // Broken, granular shapes instead of continuous marble veins.
  function mark(x,y,w,h,ink,alpha,slant=0){
    g.globalAlpha=alpha;g.fillStyle=ink;
    g.beginPath();
    g.moveTo(x-w,y-h*.3-slant);
    g.lineTo(x-w*r(),y-h);
    g.lineTo(x+w*.7,y-h*.51+slant);
    g.lineTo(x+w,y+slant);
    g.lineTo(x+w*r(),y+h);
    g.lineTo(x-w*.8,y+h*r()-slant);
    g.fill();
  }
  const light='#fffef1', dark='#4a5258';
  const ink=['#adada6','#acbdc0','#f1deb7','#bac2bb',light,light,'#99a2a5'];
  for(let i=0;i<610;i++){
    const x=r()*1024,y=r()*1024,w=15+r()*92,h=w*(.26+.59*r()),color=ink[i%ink.length];
    for(let k=0;k<6;k++){
      mark(x+w*(r()-.5), y+h*(r()-.5), w*r(), h*r(), color,.04+.16*r(),w*(r()-.5)*.52);
    }
  }
  for(let i=0;i<780;i++){
    const x=r()*1024,y=r()*1024,n=i%6?14:37;
    const size=1+r()**2*6;
    for(let j=0;j<n;j++){
      const dx=(r()-.5)*76, u=x+dx,v=y+dx*.12+(r()-.5)*42;
      const w=.4+r()*size;
      mark(u,v,w,w*(.38+r()*.52),r()<.48?dark:light,.08+r()*.31,-w*.2);
    }
  }
  // A short run of parallel pick strokes changes direction at each tool pass.
  for(let i=0;i<460;i++){
    const chipped=i<295,x=r()*1024,y=chipped?730+r()*294:r()*710;
    const len=chipped?3+7*r():2+4*r(),tilt=.10+r()*.55;
    for(let k=0;k<12;k++){
      const u=x+k*(3.9+1.5*r())+r()*2,v=y+(r()-.5)*29,h=len*(.38+.69*r());
      mark(u,v,.75+r()*2.3,h,dark,(chipped?.27:.155)*(.48+r()),-h*tilt);
      mark(u+2,v+1,1.2,h*.85,light,.48,-h*tilt);
    }
  }
  for(let i=0;i<8800;i++){
    const x=r()*1024,y=r()*1024,d=.5+r()**3*2.5;
    mark(x,y,d,d*.64,dark,.08+r()*.62);
    if(d>1.75)mark(x-1,y+2,d*.73,.72,light,.9);
  }
  const tex=new T.CanvasTexture(c);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

// Chisel pits affect the diffuse light. No specular lobe on old fieldstone.
export function shadeStone(mat){
  mat.bumpMap=mat.map;
  mat.bumpScale=.26;
  mat.customProgramCacheKey=()=>'pavilion-dressed-stone-v1';
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 rockP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      rockP=position;
    `);
    // Local AO fades from the four plinths and from each pair of seat supports.
    // rockP is in the baked pavilion mesh frame: x east, -z north in metres.
    s.fragmentShader='varying vec3 rockP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(rockP.y < .4){
        vec2 p=vec2(rockP.x,-rockP.z);
        vec2 post=abs(abs(p-vec2(2.,4.))-1.8);
        vec2 west=vec2(p.x-.565, abs(p.y-3.97)-.864);
        vec2 east=vec2(p.x-3.435, abs(p.y-3.83)-.7744);
        vec2 north=vec2(abs(p.x-2.165)-.7776,p.y-5.49);
        float foot=min(min(length(west),length(east)),length(north));
        float base=min(foot,length(post)-.063);
        float ao=1.-smoothstep(.116,.38,base);
        float low=1.-smoothstep(.08,.27,rockP.y);
        float recess=smoothstep(.17,.4,rockP.y);
        diffuseColor.rgb*=1.-low*(ao*.53+.13*(1.-smoothstep(.32,.73,base)))-.20*recess;
      }
    `);
  };
}

// For each block, subdivide only the rim. The top stays level for foot contacts.
// Each rim vertex has its own bevel width, occasional spall and return height.
export function createSlab(stone,vert,quad,V,color){
  const r=sequence(41514);
  return function slab(x,y,z,W,H,L,paint,face){
    const w=W/2,l=L/2,h=H/2, bench=Math.max(W,L)>1.3;
    const tint=color(paint).lerp(color(0xc0ccce),bench?.38:.49);
    const corners=[[-w,l],[w,l],[w,-l],[-w,-l]];
    const cuts=corners.map(()=>.01+r()**2*.042);
    const rim=[];
    for(let s=0;s<4;s++){
      const [a,b]=corners[s],[u,v]=corners[(s+1)%4];
      const len=Math.hypot(u-a,v-b),count=Math.ceil(len/(bench?.132:.18));
      for(let j=0;j<=count;j++){
        const inside=j!==0&&j!==count;
        const t=(cuts[s]+(len-cuts[s]-cuts[(s+1)%4])*(j+(inside?.48*(r()-.5):0))/count)/len;
        const chip=(inside?r()**6:r()**3)*(bench?.03:.037);
        const gap=.001+.003*r()+chip*.19;
        const bevel=.0045+.008*r()+chip;
        const dx=a+(u-a)*t,dz=b+(v-b)*t;
        const into=(p,q)=>Math.sign(p)*Math.max(0,Math.abs(p)-q);
        const p=into(dx,gap),q=into(dz,gap);
        // Keep each top vertex on the ray from the cap center to its lip.
        const factor=1-bevel/Math.max(Math.abs(p),Math.abs(q));
        const A=p*factor,B=q*factor;
        rim.push({
          low:V(x+p,y-h,z+q),
          lip:V(x+p,y+h-.006-r()*.007-chip*.69,z+q),
          cap:V(x+A,y+h,z+B),
          chip
        });
      }
    }
    const rot=bench?L>W:face%2===1;
    const sx=(face<3?1:-1)*(bench?340:410),sy=face%2?350:-350;
    const U=500+(r()-.5)*(bench?56:510),Y=352+(r()-.5)*260;
    const uv=(p,scale)=>{
      const dx=p.x-x,dz=p.z-z;
      vert(stone,p,tint,(U+sx*(rot?dz:dx))/1024,1-(Y+sy*(rot?dx:dz))/1024,scale);
    };
    const capCenter=V(x,y+h,z), bottomCenter=V(x,y-h,z);
    let dist=8+r()*36;
    const v=.035+.16*r();
    for(let i=0;i<rim.length;i++){
      const a=rim[i],b=rim[(i+1)%rim.length];
      const end=dist+395*a.low.distanceTo(b.low),k=stone.v.length/3;
      // Fine aggregate on the exposed top. The underside stays in cool shade.
      uv(capCenter,bench?1.11:1.03);uv(a.cap,.95);uv(b.cap,.95);
      uv(bottomCenter,.47);uv(b.low,.46);uv(a.low,.46);
      stone.idx.push(k,k+1,k+2,k+3,k+4,k+5);
      const wear=1.12-.32*r()-(a.chip+b.chip)*4;
      uv(a.lip,wear*.82);uv(b.lip,wear*.82);uv(b.cap,wear);uv(a.cap,wear);
      quad(stone,k+6,k+7,k+8,k+9);
      const side=.78+r()*.13;
      vert(stone,a.low,tint,dist/1024,v,.47);
      vert(stone,b.low,tint,end/1024,v,.47);
      vert(stone,b.lip,tint,end/1024,v+.052,side);
      vert(stone,a.lip,tint,dist/1024,v+.052,side);
      quad(stone,k+10,k+11,k+12,k+13);
      dist=end;
    }
  };
}
