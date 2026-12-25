import * as T from 'three';

// One fixed local wash for the terrace and path. The map stays in world space.
// Red stores light at points of contact. Green stores broad scattered stains.
export function groundWash(random) {
  const c=document.createElement('canvas');
  c.width=1024;c.height=1536;
  const g=c.getContext('2d');
  g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
  g.setTransform(51.2,0,0,-51.2,9*51.2,21*51.2);
  function stain(x,n,w,h,p,ink='0,255,255',angle=0){
    g.save();g.translate(x,n);g.rotate(angle);g.scale(w,h);
    const a=g.createRadialGradient(0,0,0,0,0,1);
    a.addColorStop(0,'rgba('+ink+','+p+')');
    a.addColorStop(.54,'rgba('+ink+','+p*.48+')');
    a.addColorStop(1,'rgba('+ink+',0)');
    g.fillStyle=a;g.fillRect(-1,-1,2,2);g.restore();
  }
  // The stone bench feet and the little jar each need a narrow dark contact.
  for(const [x,n] of [[-1.47,2.265],[-.40,2.265],[-.22,1.59]]){
    stain(x,n,.55,.47,.52);
    stain(x,n,.27,.26,.86);
  }
  for(const x of [.18,3.83])for(const n of [2.14,5.83])stain(x,n,.89,.65,.68);
  for(let i=0;i<11;i++){
    stain(-6.67,i-4.56,.71,1.04,.43);
    if(i<5)stain(i,2.07,1.12,.27,.45);
    if(i<5)stain(.05,i+2.21,.19,1.16,.45);
    if(i<5)stain(3.92,i+2.21,.31,1.16,.47);
  }
  // Flat stains, broken contours and dots collect at the margins of the path.
  for(let i=0;i<230;i++) {
    const x=-6.65+random()*14,n=-4.92+random()*10.6;
    const edge=Math.min(x+6.75,7.36-x,5.8-n,n+4.76);
    if(edge>1.25&&random()<.73)continue;
    const theta=random()*3.14,r=.045+random()**2*.44;
    stain(x,n,r*2,r,.14,'255,0,255',theta);
    for(let j=0;j<32;j++){
      const u=(random()-.5)*r*3,v=(random()-.5)*r;
      const t=random()*.062+.008;
      g.fillStyle='rgba(85,74,255,'+(random()*.23)+')';
      g.beginPath();g.ellipse(x+u*Math.cos(theta)-v*Math.sin(theta),n+v*Math.cos(theta)+u*Math.sin(theta),t,t*.58,theta,0,6.283);g.fill();
    }
  }
  return {map:new T.CanvasTexture(c),stain};
}

// Give the rock's broad brush strokes a consistent direction. A second, smaller
// sample supplies the dry ink that collects in cracks and at the edge of the wash.
export function surface(rock,soil,kind,shade,clock,ground) {
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  mat.customProgramCacheKey=()=>kind;
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{wash:{value:rock},soil:{value:soil},canopy:{value:shade},season:clock,contact:{value:ground}});
    s.vertexShader='varying vec3 q; varying vec3 slope; varying vec2 joint; attribute vec2 wear;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      q=position; slope=normal; joint=wear;
    `);
    s.fragmentShader=`
      varying vec3 q; varying vec3 slope; varying vec2 joint;
      uniform sampler2D wash,soil,canopy,contact;
      uniform float season;
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 d=pow(abs(slope),vec3(4.)); d/=max(.001,d.x+d.y+d.z);
      vec2 top=q.xz*.2;
      vec3 colors=texture2D(soil,top).rgb;
      vec3 grain=texture2D(soil,q.xz*.085+q.y*vec2(.103,.173)).rgb;
      vec2 pool=1.-texture2D(contact,(vec2(q.x,-q.z)+vec2(9.,9.))/vec2(20.,30.)).rg;
      float dust=grain.r;
      float rim=min(min(joint.x,joint.y),1.-max(joint.x,joint.y));
      float pen=1.-smoothstep(0.,.018+fwidth(rim),rim);
      float cover=texture2D(canopy, q.xz/17.+.5+vec2(.0025*sin(season*.8+q.z),.0005*cos(season+q.x))).r;
      float screenShade=mix(1.,smoothstep(.22,.95,cover),.94*d.y);
      vec3 paint;
      #ifdef EARTH
        vec3 paper=texture2D(soil,mat2(.872,.489,-.489,.872)*q.xz*.48).rgb;
        float weariness=pool.r*(.82+.4*(1.-colors.r));
        paint=colors*(.73+.32*paper)*(.80+.26*dust);
        paint*=mix(vec3(1.),vec3(.29,.33,.34),weariness);
        paint*=mix(vec3(1.),vec3(.58,.60,.44),pool.g);
        paint*=mix(vec3(.65,.735,.84),vec3(1.12,1.09,1.06),screenShade);
      #else
        // Warping and a crushed middle tone break up the broad marble-like planes.
        vec2 bend=vec2(colors.r-.73,grain.g-.67)*.035;
        vec2 u=(q.zy+q.x*vec2(.16,.23))*.164;
        vec2 v=top*.95;
        vec2 w=(q.xy+q.z*vec2(.27,.19))*.158;
        vec3 pigment=texture2D(wash,u+bend).rgb*d.x
                    +texture2D(wash,v+bend).rgb*d.y
                    +texture2D(wash,w+bend).rgb*d.z;
        vec3 fine=texture2D(wash,(q.xy+q.zy*vec2(.67,.21)+q.xz*vec2(.15,.44))*.49).rgb;
        float flecks=1.-smoothstep(.33,.7,fine.g);
        float crack=1.-smoothstep(.16,.495,pigment.g);
        float seam=smoothstep(.10,.59,flecks+.34*crack);
        #ifdef CLIFF
          float floorLevel=clamp((-q.z-6.)*.375,0.,1.5);
          float damp=1.-smoothstep(.05,1.32,q.y-floorLevel);
          float patina=smoothstep(.53,.84,1.-.65*grain.g-.23*fine.g+.125*damp);
          paint=mix(pigment,vec3(.59,.64,.69),.15);
          paint*=mix(vec3(.69,.75,.80),vec3(1.03,.998,.97),smoothstep(.35,.8,pigment.g));
          paint*=mix(vec3(1.),vec3(.46,.56,.46),patina*.86);
          paint*=1.-.21*flecks-.25*crack-.22*pen*seam;
          paint*=mix(vec3(1.),vec3(.62,.67,.69),damp*(.35+.65*pool.r));
          paint*=mix(vec3(.64,.72,.79),vec3(1.07,1.04,1.01),screenShade);
        #else
          paint=mix(colors,pigment,.62)*(.7+.32*grain.g);
          paint*=mix(vec3(.69,.735,.84),vec3(1.16,1.13,1.07),screenShade);
          paint*=1.-.29*flecks-.26*crack-.35*pool.r;
          // A pale sunlit bevel and an interrupted ink line beneath it.
          paint*=1.-pen*(.13+.42*seam);
          paint*=mix(vec3(.71,.735,.76),vec3(1.),d.y);
        #endif
      #endif
      diffuseColor.rgb*=paint;
    `);
  };
  mat.defines={...mat.defines,[kind.toUpperCase()]:1};
  return mat;
}
