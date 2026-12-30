import {brushAtlas} from './brush.js';
import {inkEdges} from './edges.js';

// Every study shares the unmodified A material. Split view only changes the
// CSS clip boundary and this uniform. Colours below are artist-facing sRGB,
// converted once before Three's standard output / fog pipeline.
const parts={
  'cliff':'cliff','earth':'soil','step':'paving','朱木梁架':'timber',
  '石座与屋脊':'dressed','筒瓦':'tile','梁枋彩线':'trim',
  'Ink bark':'bark','Stonecrop':'grass','Silver grass':'grass',
  '山菊与芒草':'grass','Needles':'leaves'
};
const shared=/*glsl*/`
uniform sampler2D brushPaper;
uniform float study;
varying vec3 loc;
float valueOf(vec3 c){return dot(c,vec3(.26,.62,.12));}
float washNoise(vec2 at){return texture2D(brushPaper,at).b-.5;}
vec3 dried(vec3 old,vec3 colour,float pressure){
  return mix(old,colour,clamp(pressure,0.,1.));
}
`;
const base=/*glsl*/`
  vec3 p=loc;
  vec2 land=vec2(.85*p.x-.53*p.z,p.y+.23*p.x+.52*p.z);
  float hue=washNoise(land*.136);
  float wet=washNoise(land*.43+vec2(.38,.51));
  float fine=washNoise(land*1.3+vec2(.23,.1));
  float line=step(1.5,study);
  float broken=smoothstep(-.095,.14,wet+.63*fine+.27*hue);
  vec3 old=sRGBTransferOETF(vec4(max(vec3(0.),outgoingLight),1.)).rgb;
  vec3 colour=old;
  vec3 deep=vec3(.185,.181,.20);
  float tone=valueOf(vColor.rgb);
`;
const lit=/*glsl*/`
  // Separate directional exposure from pigment to preserve real cast shadows.
  float direct=valueOf(reflectedLight.directDiffuse/max(vec3(.002),diffuseColor.rgb));
  float sun=smoothstep(.035,.45,direct+.14*hue+.07*wet);
  vec3 N=normalize(vNormal);
  float edgeOn=1.-abs(dot(N,normalize(vViewPosition)));
  float rimInk=pow(clamp(edgeOn,0.,1.),3.)*(.16+.84*broken);
`;
const studies={
cliff:/*glsl*/`
  // Adjacent meshes share two continuous oblique projections. Preserve warm
  // paper on the crest and let cool washes run through several faces at once.
  vec2 plane=vec2(.78*p.x-.69*p.z,p.y+.27*p.z+.13*p.x);
  vec2 crosscut=vec2(.61*p.x+.83*p.z,p.y-.27*p.z-.31*p.x);
  vec3 ink=texture2D(brushPaper,plane*vec2(.168,.201)+vec2(.022*wet,.025*fine)).rgb;
  vec3 second=texture2D(brushPaper,crosscut*.213+vec2(.53,.16)+.024*vec2(hue,wet)).rgb;
  float stone=hue*.85+(second.b-.5)*.61;
  float dark=1.-smoothstep(.26,.62,tone);
  float up=abs(slope.y);
  float l=.274+.180*sun+.105*up+.36*stone+.128*wet+.094*(tone-.5)-.13*dark;
  float planeLight=.24*smoothstep(.07,.20,l)+.28*smoothstep(.29,.46,l)
    +.23*smoothstep(.47,.60,l)+.25*smoothstep(.61,.78,l);
  colour=mix(vec3(.41,.463,.50),vec3(.968,.941,.902),planeLight);
  colour+=vec3(.069,.025,-.024)*(stone+.34*sun);
  colour=mix(colour,vec3(.38,.45,.475),.22*pool.r*(1.-up));
  colour=mix(colour,old,.105);
  // Broken wedge, fine tip and pool along the foot. No repeating dark line
  // around a whole boulder.
  float side=clamp(.63+.31*(1.-sun)+.35*dark+.18*(1.-up)-.19*stone,.12,1.);
  float blade=(ink.r*1.12+ink.g*.87)+(.73*second.r+.73*second.g)*smoothstep(-.16,.13,hue);
  float drag=smoothstep(.31,.50,1.-l)*smoothstep(.05,.23,wet+.24*hue+.22*fine);
  colour=dried(colour,deep,line*side*(blade*.85+.27*drag+.26*rimInk));
  // Long oblique washes link the triangular chisel faces. The light break
  // sits above the dark plane, offset from the structurally drawn edge.
  float foldWash=washNoise(plane*vec2(.37,.091)+vec2(-.16*p.y,.17));
  float scar=foldWash+.20*wet+.22*fine+.12*stone;
  vec3 slur=texture2D(brushPaper,plane*vec2(.30,.15)+.017*vec2(fine,wet)).rgb;
  colour=dried(colour,vec3(.977,.955,.911),line*sun*.59*smoothstep(.09,.22,scar));
  colour=dried(colour,vec3(.24,.259,.29),line*side*(.26*smoothstep(.12,.28,-scar)+.30*slur.r+.32*slur.g));
  colour+=line*(.06*wet+.035*fine+.085*(ink.b-.5))*(.52+side);
  colour=mix(colour,vec3(.917,.928,.943),smoothstep(4.4,21.,-p.y));
`,
soil:/*glsl*/`
  vec2 floorUV=vec2(p.x-.71*p.z,p.z+.12*p.x);
  float cloud=washNoise(floorUV*vec2(.079,.175));
  float light=smoothstep(.50,.83,.66*sun+.36*screenShade+cloud+.075*wet);
  float poolSide=clamp(.76*pool.r+.47*pool.g,0.,1.);
  colour=mix(vec3(.745,.694,.674),vec3(.963,.876,.765),.31+.52*light+.37*cloud);
  colour+=light*vec3(.028,.048,.064);
  colour=mix(colour,vec3(.667,.668,.711),.64*(1.-sun)+.15*(1.-screenShade));
  colour=mix(colour,vec3(.48,.45,.404),poolSide*.67);
  colour=mix(colour,old,.15+.07*poolSide);
  vec3 fleck=texture2D(brushPaper,floorUV*vec2(.195,.45)+.03*vec2(fine,wet)).rgb;
  float gap=smoothstep(.086,.153,cloud+.072*wet+.12*fine)*sun*screenShade;
  colour=mix(colour,vec3(1.,.975,.926),line*gap*.84);
  colour+=line*(.066*wet+.058*cloud+.031*fine
    -(.37*fleck.r+.41*fleck.g)*(.10+.79*poolSide+.31*broken));
`,
paving:(chips='vec3 chip=texture2D(brushPaper,vec2(p.x*.25,(p.z+p.y)*.50)+.03*wet).rgb;')=>/*glsl*/`
  float rise=1.-smoothstep(.30,.89,abs(slope.y));
  float v=clamp(.45*sun+.39*(tone-.25)+.21*screenShade+.19*hue-.28*rise,0.,1.);
  colour=mix(vec3(.557,.547,.553),vec3(.956,.915,.851),v);
  colour=mix(colour,old,.19);
  colour-=vec3(.14*pool.r+.03*pool.g);
  ${chips}
  colour+=line*(.097*wet+.07*fine+.028*hue-.088*broken*rise-
    (.32*chip.r+.48*chip.g)*(.3+.7*rise));
`,
tile:/*glsl*/`
  // Paint across the entire sunny pitch. Tile rolls remain modelled and
  // their strong separation survives close to the exposed eave.
  vec2 roof=p.xz-vec2(-3.25,-2.60);
  float lip=smoothstep(2.36,2.714,max(abs(roof.x),abs(roof.y)));
  float beam=length((roof-vec2(.45,1.94))*vec2(.64,1.31));
  float shine=1.-smoothstep(.19,1.29,beam-.48*hue-.21*wet);
  float density=clamp(.27+.45*tone+.18*sun+.42*hue+.14*wet-.21*lip,0.,1.);
  colour=mix(vec3(.337,.348,.389),vec3(.768,.796,.817),density);
  colour=mix(colour,old,.33+.26*lip);
  colour=mix(colour,vec3(.99,.961,.914),shine*(.29+.47*smoothstep(.53,.98,tone)));
  vec2 run=abs(roof.x)>abs(roof.y)?roof.yx:roof;
  vec3 skip=texture2D(brushPaper,run*vec2(.74,.18)+vec2(.51,.4)).rgb;
  float splash=smoothstep(-.03,.155,wet+.58*fine+.55*hue);
  colour=mix(colour,vec3(.999,.984,.948),line*shine*splash*.78);
  float fluting=(tone-.47)*.33;
  colour+=line*(fluting*(1.-.67*shine)+wet*.138+fine*.079-(skip.r*.34+skip.g*.5)*(.87-.72*shine)-.078*lip*broken);
`,
timber:/*glsl*/`
  float value=clamp(.30*sun+.78*smoothstep(.05,.58,tone)+.29*hue,0.,1.);
  colour=mix(vec3(.35,.239,.221),vec3(.958,.732,.62),value);
  colour=mix(colour,old,.27);
  float lower=1.-smoothstep(.22,.91,p.y+.24*wet);
  vec3 stain=texture2D(brushPaper,vMapUv*vec2(1.4,.69)).rgb;
  float split=smoothstep(.48,.66,sampledDiffuseColor.r+.29*wet);
  colour=mix(colour,vec3(.95,.838,.734),line*(lower*.36+.084)*split);
  colour+=line*(.107*wet+.05*fine-.26*rimInk-.165*stain.r-.30*stain.g);
`,
dressed:/*glsl*/`
  float ridge=smoothstep(2.,3.,p.y);
  float k=clamp(.22+.35*sun+.49*(tone-.36)+.15*hue,0.,1.);
  colour=mix(vec3(.57,.553,.55),vec3(.963,.941,.896),k);
  colour=mix(colour,old,.28+.18*ridge);
  vec3 pick=texture2D(brushPaper,land*vec2(.244,.431)+.02*hue).rgb;
  colour+=line*(.086*wet+.067*fine-.225*rimInk-.21*pick.r-.48*pick.g);
`,
trim:/*glsl*/`
  colour=mix(vec3(.61,.547,.50),old,.66+.14*line);
  colour+=line*(.08*fine+.19*wet);
`,
bark:/*glsl*/`
  vec2 branch=vMapUv*vec2(1.03,.54);
  vec3 split=texture2D(brushPaper,vec2(branch.x-.59*branch.y,branch.y)).rgb;
  float band=washNoise(branch*vec2(2.5,.46));
  float k=smoothstep(.11,.91,.31+.25*sun+.34*(tone-.7)+.9*band+.34*hue);
  colour=mix(vec3(.332,.28,.268),vec3(.947,.803,.675),k);
  colour=mix(colour,old,.20+.13*line);
  float stripe=washNoise(vMapUv*vec2(7.8,.66)+.15*band);
  float seam=smoothstep(.11,.24,-stripe+.6*wet-.32*band);
  colour+=line*(.17*band+.14*wet-.38*split.r-.39*split.g-.26*rimInk-.24*seam+.083*smoothstep(.08,.19,stripe));
`,
leaves:/*glsl*/`
  float k=clamp(.36+.47*valueOf(old)+.72*hue+.33*wet,0.,1.);
  colour=mix(old,mix(vec3(.107,.218,.227),vec3(.63,.744,.689),k),.46);
  colour+=line*(.18*wet+.07*fine);
`,
grass:/*glsl*/`
  colour=mix(old,vec3(.846,.792,.616),.245);
  colour+=line*(.136*wet+.062*fine);
`
};
// The lab sets a varying study index. The playable route always uses C and
// supplies its own grade for the climb and the flagstones inside the gate.
export function paint(scene,style,route=null){
  const art=route?.atlas??brushAtlas(),seen=new Set(),strokes=[];
  scene.traverse(mesh=>{
    if(!mesh.isMesh||(!route&&mesh.parent?.name==='TempleTerrain'))return;
    const name=mesh.name.replace('Lower pine / ',''),part=parts[name];
    const mat=mesh.material;
    if(!part)return;
    const uphill=['盘山石台','TempleTerrain'].includes(mesh.parent?.name);
    if((route||!uphill)&&['cliff','dressed','paving','timber'].includes(part)){
      const tracing=inkEdges(mesh,part,style,art,uphill);
      if(tracing)strokes.push([mesh,tracing]);
    }
    if(seen.has(mat))return;
    seen.add(mat);
    const original=mat.onBeforeCompile.bind(mat);
    mat.customProgramCacheKey=()=> (route?'wutai-ink-':'ink-study-v1-')+part;
    mat.onBeforeCompile=(s,renderer)=>{
      original(s,renderer);
      s.uniforms.study=style;
      s.uniforms.brushPaper={value:art};
      s.vertexShader='varying vec3 loc;\n'+s.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec4 localInk=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          localInk=instanceMatrix*localInk;
        #endif
        loc=(modelMatrix*localInk).xyz;
      `);
      s.fragmentShader=shared+s.fragmentShader.replace('#include <opaque_fragment>',`
        if(study>.5){
          ${base}
          ${mat.isMeshLambertMaterial?lit:''}
          ${part==='paving'?studies.paving(route?.chips):studies[part]}
          ${route?.grade[part]??''}
          outgoingLight=sRGBTransferEOTF(vec4(clamp(colour,0.,1.),1.)).rgb;
        }
        #include <opaque_fragment>
      `);
    };
  });
  for(const [mesh,tracing] of strokes)mesh.add(tracing);
}
