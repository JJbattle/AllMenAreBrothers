import * as T from 'three'

// GreyRobe uses tiled clay. Map the ink in the unposed body frame before
// skinning so shoulder roll and the first-person arm use exactly the same ink.
export function peonyScroll(){
  const paper=document.createElement('canvas')
  paper.width=1440; paper.height=640
  const c=paper.getContext('2d')
  c.lineJoin=c.lineCap='round'
  let seed=1874
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const paint=(p,fill,stroke,w=3)=>{
    const path=new Path2D(p)
    if(fill){c.fillStyle=fill;c.fill(path)}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(path)}
  }
  const local=(x,y,r,s,f)=>{c.save();c.translate(x,y);c.rotate(r);c.scale(s,s);f();c.restore()}
  const dark='#111f24',pine='#273e3d',light='#ffffff'
  const dot=(x,y,r,col=dark)=>{c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=col;c.fill()}
  const wash=(x,y,u,v,...stops)=>{
    const g=c.createLinearGradient(x,y,u,v)
    stops.forEach((a,i)=>g.addColorStop(i/(stops.length-1),a));return g
  }
  c.fillStyle=light;c.fillRect(0,0,1440,640)
  function leaf(x,y,r,s){
    local(x,y,r,s,()=>{
      paint('M-5 0 Q0 -18 -38 -35 Q-39 -49 -22 -56 Q-57 -64 -32 -94 Q-17 -107 -22 -119 Q-14 -119 -7 -111 Q-13 -132 22 -162 Q10 -136 30 -121 Q46 -106 24 -87 Q53 -94 37 -64 Q12 -41 27 -38 Q0 -19 -5 0Z',wash(0,0,0,-154,dark,pine,'#687566',dark),dark,4)
      paint('M-4 -2 Q-5 -93 17 -151 Q-3 -85 1 -23ZM0 -55 Q12 -75 35 -82 Q14 -73 0 -46 M3 -85 Q-7 -105 -19 -111 Q-3 -98 1 -76 M-3 -41 Q-10 -57 -33 -69 Q-12 -53 -3 -33 M6 -100 Q15 -115 28 -116 Q17 -114 6 -93','#e9e1c8')
      for(let i=0;i<9;i++){let x=rand()*36-16,y=-42-rand()*68;dot(x,y,rand()*1.8,'#cabb9d99')}
    })
  }
  function curl(x,y,r,s){
    local(x,y,r,s,()=>{
      paint('M0 0 C68 3 95 -66 56 -93 C10 -126 -38 -74 -5 -43 C12 -28 37 -40 34 -58 C32 -75 14 -76 9 -63 Q19 -70 21 -58 C22 -43 -3 -48 -4 -66 C-4 -93 33 -104 51 -84 C79 -52 54 -11 0 0Z',dark)
      paint('M18 4 C59 -3 85 -40 71 -73 M-16 -39 C-25 -57 -24 -83 -6 -97',null,pine,3)
      dot(13,-62,6)
    })
  }
  // Hand-shaped, scalloped outer petals with darker roots and skin breaks.
  function petal(angle,size,width,offset,inner){
    local(0,0,angle,size,()=>{
      c.scale(width,1);c.translate(0,-offset)
      const edge=rand()*16-8
      const path='M0 7 C-3 -16 -55 -35 -62 -67 Q-73 -83 -48 -88 Q-42 -105 -18 -97 Q-5 -110 8 -96 Q30 -115 43 -96 Q68 -98 61 -77 C58 -43 14 -27 0 7Z'
      c.transform(1,edge/100,edge/75,1,0,0)
      paint(path,wash(0,-4,8,-98,dark,inner?'#2d3230':'#223534',
        inner?'#695749':'#546261',inner?'#c6a283':'#b7b3a0','#fdf9ed',light),dark,inner?5.7:5.25)
      // A narrow wash on the turning lip. Leave a skin-width crescent
      // instead of a uniform contour between each row of petals.
      paint('M-57 -77 Q-28 -59 -8 -74 Q16 -84 46 -68 Q23 -86 8 -83 Q-36 -72 -57 -77','#20353699')
      paint('M-36 -92 Q-30 -97 -17 -94 Q-2 -103 9 -93 Q25 -103 36 -95 Q23 -98 8 -88 Q-5 -99 -13 -91 Q-27 -93 -36 -92',light)
      paint('M-46 -86 Q-31 -78 -20 -83 Q-2 -91 2 -83 Q28 -91 47 -89 Q30 -85 23 -78 Q-6 -82 -13 -78 Q-32 -73 -46 -86',pine)
      for(let k=-2;k<=2;k++){
        let tx=k*17+rand()*9-6,ty=-58-rand()*20
        paint(`M0 -4 Q${tx*.53-8} -45 ${tx} ${ty} Q${tx*.5-2} -40 0 -4`,k%2?'#fdf2d7cc':'#1d292acc')
      }
    })
  }
  function flower(x,y,r,s){
    local(x,y,r,s,()=>{
      c.scale(1.08,.92)
      for(let i=0;i<8;i++)petal(i*.785+rand()*.14,1.32+rand()*.26,.86+rand()*.24,7,false)
      for(let i=0;i<6;i++)petal(i*1.047+.39,1+rand()*.15,1.05,2,true)
      for(let i=0;i<5;i++)petal(i*1.257+.13,.63+rand()*.12,1.22,1,false)
      dot(0,0,33,dark)
      for(let i=0;i<21;i++)local(0,0,i*2.4,1,()=>{let h=9+rand()*26;paint('M0 0 Q8 -10 0 -'+h,null,'#b08d62',1.9);dot(0,-h,3.5+rand()*2.2,light)})
    })
  }
  // One diagonal spray, from beneath the left lapel around the bared right shoulder.
  paint('M38 185 Q182 88 351 218 Q515 354 650 225 T960 265 Q777 133 656 244 Q480 394 332 224 Q211 106 38 185',dark)
  for(const a of [[282,239,-1.25,1.14],[258,229,-.86,.96],[242,221,-1.73,.89],[325,255,-2.13,1.2],[401,340,2.97,1.24],[408,340,2.27,1.23],[472,268,.91,1.4],[463,228,.37,.93],[550,264,1.53,1.11],[560,264,2.18,.96],[774,301,-2.35,1.14],[792,317,2.8,.96],[842,234,.98,1.09],[865,222,.32,.72],[907,215,1.68,1.07],[829,235,-.43,.98],[965,228,.54,.69]]) leaf(...a)
  for(const a of [[204,172,-1.38,.74],[154,234,-1.87,.73],[469,187,.1,.87],[515,360,2.45,.8],[612,227,.34,.89],[618,306,2.08,.76],[663,278,-.25,.59],[866,298,1.82,.82],[947,195,.33,.5]])curl(...a)
  flower(371,266,-.28,1)
  flower(805,266,.92,.66)
  // On a front view the sleeve hides the far half of the back piece.
  // Turn one thinner stem over the shoulder. A half-open bud stops on
  // the right pectoral, short of the sternum. Let bare skin separate it
  // from the shoulder bloom in the small full-figure silhouette.
  function bud(x,y,r,s){
    local(x,y,r,s,()=>{
      const bowl=wash(-8,-24,18,-113,dark,'#3f4a49','#958b77','#f7f2de',light)
      const heart=wash(-10,-41,7,-112,pine,'#645449','#c6a789','#fffae9')
      paint('M-4 -14 C-49 -19 -69 -59 -57 -84 Q-58 -99 -40 -94 Q-41 -114 -25 -106 Q-12 -123 1 -113 Q18 -133 28 -109 Q55 -119 51 -90 Q71 -85 58 -62 C64 -36 24 -14 -4 -14Z',bowl,dark,5.3)
      paint('M-44 -52 Q-53 -97 -29 -99 Q-22 -105 -17 -94 Q-13 -111 8 -103 Q28 -111 30 -90 Q51 -91 42 -56 L5 -25Z',heart,dark,4)
      paint('M-25 -75 Q-17 -94 -4 -91 Q9 -101 19 -80 Q24 -71 14 -65 L-4 -54Z',bowl,dark,4)
      paint('M-51 -91 C-21 -82 17 -81 27 -47 L13 -16 Q-39 -24 -51 -91Z',bowl,dark,4.6)
      paint('M54 -93 Q53 -47 24 -26 Q9 -17 -14 -21 Q-3 -72 54 -93Z',bowl,dark,4.8)
      paint('M-40 -79 Q-6 -70 6 -36 Q-15 -68 -40 -79 M-31 -64 Q-8 -53 1 -31 Q-17 -51 -31 -64 M47 -81 Q13 -64 4 -36 Q21 -59 47 -81 M44 -66 Q21 -49 17 -31 Q20 -57 44 -66',pine)
      paint('M0 3 Q-12 -21 -46 -26 L-38 -31 Q-54 -36 -69 -62 Q-44 -45 -24 -50 Q-13 -32 -4 -28 L-8 -72 Q0 -70 11 -50 L13 -35 Q34 -48 68 -58 Q60 -36 37 -29 L40 -24 Q18 -22 0 3Z',wash(-49,-49,56,-22,dark,'#576655',dark),dark,4)
      paint('M-1 -3 Q-16 -37 -54 -51 Q-20 -34 -1 -12 M1 -9 Q1 -26 -3 -58 Q7 -32 1 -9 M7 -13 Q20 -37 52 -46 Q29 -32 7 -13',light)
      dot(-9,-25,2.4,'#c1ae90')
      dot(14,-28,1.9,'#c1ae90')
    })
  }
  paint('M919 226 C1022 144 1032 221 1118 271 Q1146 297 1183 279 Q1157 309 1120 284 Q1084 270 1038 226 Q993 181 919 239Z',dark)
  paint('M969 204 Q1010 180 1051 226 Q1090 265 1123 277 Q1076 253 1055 223 Q1010 173 969 204',pine)
  paint('M1088 261 C1153 344 1229 379 1312 339 Q1245 391 1156 341 Q1112 315 1088 261Z',pine)
  leaf(1078,257,.02,.57)
  leaf(1091,266,.53,.46)
  leaf(1118,286,2.92,.66)
  leaf(1132,299,2.38,.59)
  leaf(1177,349,1.37,.64)
  curl(1214,355,1.15,.54)
  bud(1177,284,.48,.91)
  // Subtle skips in the pigment; these average out in the distant mip levels.
  for(let i=0;i<22300;i++)dot(90+rand()*1240,90+rand()*430,rand()*1.3,'#ffffff38')
  return paper
}

let sheet
export function markSkin(mesh){
  if(mesh.material.name!=='clay')return
  if(!sheet){
    sheet=new T.CanvasTexture(peonyScroll())
    sheet.flipY=false
    sheet.anisotropy=4
  }
  const mat=mesh.material=mesh.material.clone()
  mat.customProgramCacheKey=()=> 'wutai-peony-2'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.flowerInk={value:sheet}
    shader.vertexShader='varying vec3 flowerBody;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nflowerBody=position;')
    shader.fragmentShader='uniform sampler2D flowerInk; varying vec3 flowerBody;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=flowerBody;
      float shoulder=-p.x;
      float base=.32+.19*max(1.55-p.y,0.);
      float arc=atan(p.z,max(.0001,shoulder-base));
      float u=base+.17*(arc+1.5707963)+min(0.,shoulder-base)*(p.z<0.?1.:-1.);
      // Straighten the last turn across the chest, away from the
      // shoulder seam. The back flower retains its original anchor.
      u-=2.*(base-.32)*smoothstep(.825,1.026,u);
      vec2 uvInk=vec2(u+.23,1.773-p.y)/vec2(1.44,.64);
      vec3 dye=texture2D(flowerInk,uvInk).rgb;
      float skinMask=smoothstep(1.285,1.35,p.y)*(1.-smoothstep(1.645,1.701,p.y));
      skinMask*=smoothstep(-.16,-.06,shoulder)*(1.-smoothstep(.50,.54,shoulder));
      diffuseColor.rgb*=mix(vec3(1.),dye*vec3(.76,1.02,1.29)+vec3(.002,.024,.047)*(1.-dye),skinMask*(1.-smoothstep(.97,1.,dye.r)));
    `)
  }
}
