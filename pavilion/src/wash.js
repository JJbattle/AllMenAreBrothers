import {origin,jarSpot,benches} from './terrace.js';
import {dryBrush} from './dryBrush.js';
import * as T from 'three';

// One fixed local wash for the terrace and path. The map stays in world space.
// Red stores light at points of contact. Green stores broad scattered stains.
export function groundWash(random) {
  const c=document.createElement('canvas');
  c.width=1536;c.height=3072;
  const g=c.getContext('2d');
  g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
  g.setTransform(51.2,0,0,-51.2,9*51.2,51*51.2);
  function stain(x,n,w,h,p,ink='0,255,255',angle=0){
    g.save();g.translate(x,n);g.rotate(angle);g.scale(w,h);
    const a=g.createRadialGradient(0,0,0,0,0,1);
    a.addColorStop(0,'rgba('+ink+','+p+')');
    a.addColorStop(.54,'rgba('+ink+','+p*.48+')');
    a.addColorStop(1,'rgba('+ink+',0)');
    g.fillStyle=a;g.fillRect(-1,-1,2,2);g.restore();
  }
  // The stone bench feet and the little jar each need a narrow dark contact.
  const [a,b,c0,d]=benches[0],mid=(a+b)/2+origin.x,row=(c0+d)/2+origin.n;
  for(const [x,n] of [[mid-.32*(b-a),row],[mid+.32*(b-a),row],[jarSpot.x,jarSpot.n]]){
    stain(x,n,.55,.47,.52);
    stain(x,n,.27,.26,.86);
  }
  for(const x of [.18,3.83])for(const n of [2.14,5.83])stain(origin.x+x,origin.n+n,.89,.65,.68);
  for(let i=0;i<11;i++)stain(-6.67,i-4.56,.71,1.04,.43);
  for(let i=0;i<5;i++){
    stain(origin.x+i,origin.n+2.07,1.12,.27,.45);
    stain(origin.x+.05,origin.n+i+2.21,.19,1.16,.45);
    stain(origin.x+3.92,origin.n+i+2.21,.31,1.16,.47);
    stain(origin.x+i,origin.n+5.97,1.13,.28,.46);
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
export function surface(rock,soil,kind,shade,clock,ground,relief) {
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  const strokes=kind==='cliff'?dryBrush():null;
  mat.customProgramCacheKey=()=>kind;
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{wash:{value:rock},soil:{value:soil},canopy:{value:shade},season:clock,contact:{value:ground},relief:{value:relief}});
    if(strokes)s.uniforms.strokes={value:strokes};
    s.vertexShader=`varying vec3 q; varying vec3 slope; varying vec2 joint; attribute vec2 wear;
      #ifdef CLIFF
        attribute vec3 bedding; varying vec3 bed;
      #endif
    `+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      q=position; slope=normal; joint=wear;
      #ifdef CLIFF
        bed=bedding;
      #endif
    `);
    s.fragmentShader=`
      varying vec3 q; varying vec3 slope; varying vec2 joint;
      uniform sampler2D wash,soil,canopy,contact,relief;
      #ifdef CLIFF
        varying vec3 bed; uniform sampler2D strokes;
      #endif
      uniform float season;
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 d=pow(abs(slope),vec3(4.)); d/=max(.001,d.x+d.y+d.z);
      vec2 top=q.xz*.2;
      vec3 colors=texture2D(soil,top).rgb;
      vec3 grain=texture2D(soil,q.xz*.085+q.y*vec2(.103,.173)).rgb;
      vec2 pool=1.-texture2D(contact,(vec2(q.x,-q.z)+vec2(9.,9.))/vec2(30.,60.)).rg;
      pool*=smoothstep(-9.,-7.6,q.x)*(1.-smoothstep(49.6,51.,-q.z));
      float dust=grain.r;
      float rim=min(min(joint.x,joint.y),1.-max(joint.x,joint.y));
      float pen=1.-smoothstep(0.,.018+fwidth(rim),rim);
      float cover=texture2D(canopy, q.xz/17.+.5+vec2(.0025*sin(season*.8+q.z),.0005*cos(season+q.x))).r;
      float screenShade=mix(1.,smoothstep(.22,.95,cover),.94*d.y);
      vec3 paint;
      #ifdef EARTH
        // Soil keeps the soft colour of the original wash. A small, fixed
        // world-space normal sample breaks up the compressed dirt at ankle
        // height, without sliding the shadow or shifting any stone edges.
        vec4 grit=texture2D(relief,q.xz*vec2(.51,.73)+.024*grain.rb);
        float apron=1.-smoothstep(5.4,6.,-q.z)+smoothstep(9.,10.,-q.z);
        float raised=clamp(.52+min(.07,q.y)*6.0+pool.g*.4,.14,1.);
        float loose=apron*(.29+.71*raised);
        vec3 gritNormal=vec3(grit.r-.5,0.,grit.g-.5);
        vec3 paper=texture2D(soil,mat2(.872,.489,-.489,.872)*q.xz*.48).rgb;
        float weariness=pool.r*(.82+.4*(1.-colors.r));
        paint=colors*(.73+.32*paper)*(.80+.26*dust);
        // Pale high spots, cool clay in hollows, and broken dry-brush tips.
        float stroke=smoothstep(.06,.61,1.-grit.a)*loose;
        float fold=clamp(dot(slope,vec3(-.81,0.,.59)),-.17,.17);
        paint*=1.+apron*fold*2.04+loose*(.127-.43*(1.-grit.b))-.16*stroke;
        paint*=mix(vec3(1.),vec3(.76,.833,.90),apron*(1.-raised));
        paint*=mix(vec3(1.),vec3(.29,.33,.34),weariness);
        paint*=mix(vec3(1.),vec3(.58,.60,.44),pool.g);
        paint*=mix(vec3(.65,.735,.84),vec3(1.12,1.09,1.06),screenShade);
      #else
        // Reorient the relief into world space before perturbing the lit normal.
        // A taper in the mip chain keeps fine marks from sparkling far away.
        vec4 nx=texture2D(relief,(q.zy+q.xx*vec2(.22,.18))*.64);
        vec4 ny=texture2D(relief,q.xz*.69);
        vec4 nz=texture2D(relief,(q.xy+q.zz*vec2(.19,-.14))*.71);
        vec4 pit=nx*d.x+ny*d.y+nz*d.z;
        vec3 bump=vec3(0.,nx.g-.5,nx.r-.5)*d.x+
                  vec3(ny.r-.5,0.,ny.g-.5)*d.y+
                  vec3(nz.r-.5,nz.g-.5,0.)*d.z;
        vec3 lift=bump-slope*dot(bump,slope);
        float tooth=1.-pit.b;
        float dry=1.-smoothstep(.14,.74,pit.a);
        #ifdef CLIFF
          // A single geological section runs across the whole hillside.
          // Two oblique projections avoid switching projection at a mesh
          // boundary. The angle of the surface affects ink density only.
          vec2 run=vec2(.84*q.x-.54*q.z,q.y+.12*q.x+.25*q.z);
          vec2 grainUV=vec2(.5*q.x+.86*q.z,.68*q.y+.49*q.x-.16*q.z);
          vec2 skew=vec2(grain.g-.54,colors.r-.64);
          vec3 vein=texture2D(wash,run*.078+skew*.023+vec2(.53,.31)).rgb;
          vec3 veil=texture2D(wash,grainUV*.063+skew*.017+vec2(.09,.43)).rgb;
          float ink=1.-texture2D(strokes,run*.102+.013*skew).r;
          float slash=1.-texture2D(strokes,grainUV*.135+.035*skew+vec2(.41,.16)).r;
          ink=1.-(1.-ink)*(1.-.65*slash);
          vec3 pigment=mix(vein,veil,.29);
          float cut=1.-smoothstep(.29,.68,dot(vColor.rgb,vec3(.24,.56,.20)));
          float crack=1.-smoothstep(.17,.61,pigment.g+.05*pit.a);
          float fold=smoothstep(.26,.93,.66*cut+.53*crack+.23*dry+.16*(1.-d.y));
          float floorLevel=clamp((-q.z-6.)*.375,0.,1.5)+clamp((-q.z-23.)*.375,0.,1.5)+clamp((-q.z-37.)*.375,0.,1.5);
          float damp=1.-smoothstep(.05,1.14,q.y-floorLevel);
          // A pale buff wash in the sun, blue ash in deeper planes. The
          // former per-rock jitter is restricted to faint pigment variation.
          float warmth=clamp(.47+.15*(bed.y-.5)+.46*(dust-.46)+.29*slope.y-.38*cut,0.,1.);
          vec3 slate=mix(vec3(.47,.552,.588),vec3(.822,.754,.657),warmth);
          paint=mix(slate,pigment,.39+.26*fold);
          paint*=1.06-.115*dry-.116*tooth-.36*crack;
          float drag=smoothstep(.01,.95,ink);
          float mark=(drag+.16*ink)*(.626+.16*fold);
          paint*=mix(vec3(1.),vec3(.105,.14,.168),mark);
          paint*=mix(vec3(1.),vec3(.65,.744,.84),cut*(.65+.34*crack));
          paint*=mix(vec3(1.),vec3(.52,.60,.6),damp*(.17+.64*pool.r));
          paint*=mix(vec3(.73,.765,.83),vec3(1.06,1.04,1.),screenShade);
          lift*=.15+.24*fold;
        #else
          // Worked stone shows short pick marks with a rubbed walking surface.
          paint=mix(colors,vec3(.48,.54,.56),.57)*(.78+.32*grain.g);
          paint*=mix(vec3(.69,.735,.84),vec3(1.16,1.13,1.07),screenShade);
          paint*=1.08-.20*dry-.39*tooth-.49*pool.r;
          paint*=1.-pen*(.12+.26*dry);
          float track=smoothstep(9.7,10.25,-q.z)*(1.-smoothstep(36.7,37.2,-q.z));
          float gritEdge=track*clamp(pool.g*1.8+pool.r*.4,0.,1.);
          paint=mix(paint,paint*vec3(1.09,.985,.82),gritEdge);
          paint*=1.-track*(.055*pool.r+.085*dry);
          paint*=mix(vec3(.71,.735,.76),vec3(1.),d.y);
        #endif
      #endif
      // A narrow opening in the canopy lights the diagonally split rock
      // and the route out of the court. All marks stay in world space.
      float north=-q.z;
      float shadeZone=smoothstep(14.,24.,north);
      vec2 lightUV=vec2(q.x,north)-vec2(-.58,-.55)*(q.y-3.);
      vec2 axis=vec2(.84,.54);
      vec2 bank=lightUV-vec2(8.3,32.3);
      float slot=abs(dot(bank,axis)+1.9*(dust-.68)+.62*(grain.r-.53));
      float opening=1.-smoothstep(.25,3.8,slot);
      float glow=opening*smoothstep(.04,.96,cover)*shadeZone;
      paint*=mix(vec3(1.),vec3(.94,.985,1.06),shadeZone);
      paint*=1.+glow*vec3(.60,.39,.13);
      #ifdef CLIFF
        float lichen=smoothstep(.69,1.05,.29*dry+.3*dust+.16*pit.b+.33*max(0.,slope.y)+.22*damp);
        float wet=smoothstep(.14,.82,.57*dry+.29*crack+.36*pool.r+.22*damp);
        paint*=mix(vec3(1.),vec3(.47,.60,.42),lichen*(.48+.43*shadeZone)*(.31+.49*damp));
        paint*=mix(vec3(1.),vec3(.54,.65,.72),wet*shadeZone*.38);
      #endif
      diffuseColor.rgb*=max(vec3(.015),paint);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      #ifdef EARTH
        normal=normalize(normal+mat3(viewMatrix)*gritNormal*(.72*loose)*faceDirection);
      #else
        normal=normalize(normal+mat3(viewMatrix)*lift*(1.04-.42*d.y)*faceDirection);
      #endif
    `).replace('#include <opaque_fragment>',`
      #ifdef CLIFF
        float mist=smoothstep(4.4,21.,-q.y);
        outgoingLight=mix(outgoingLight,vec3(.84,.868,.89),mist);
      #endif
      #include <opaque_fragment>
    `);
  };
  mat.defines={...mat.defines,[kind.toUpperCase()]:1};
  return mat;
}
