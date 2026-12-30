// The structure is built in temple coordinates. Paint in each batch's own
// coordinates so even the folding doors and the overturned vessel keep
// their brush marks. All washes share the C study's dry brush texture.
const common=/* glsl */`
uniform sampler2D courtPaper;
varying vec3 carpentry;
float inkValue(vec3 c){return dot(c,vec3(.26,.62,.12));}
`;
const wash=/* glsl */`
  vec3 p=carpentry;
  vec3 old=sRGBTransferOETF(vec4(max(vec3(0.),outgoingLight),1.)).rgb;
  vec2 ground=vec2(.85*p.x-.53*p.z,p.y+.23*p.x+.52*p.z);
  float hue=texture2D(courtPaper,ground*.136).b-.5;
  vec3 stroke=texture2D(courtPaper,ground*.39+.02*hue).rgb;
  float wet=stroke.b-.5;
  vec3 colour=old;
`;
const light=/* glsl */`
  float tone=inkValue(vColor.rgb);
  float direct=inkValue(reflectedLight.directDiffuse/max(vec3(.002),diffuseColor.rgb));
  float sun=smoothstep(.035,.45,direct+.14*hue+.07*wet);
  float side=1.-abs(dot(normal,normalize(vViewPosition)));
  float rim=pow(clamp(side,0.,1.),3.)*(.16+.84*smoothstep(-.095,.14,wet+.63*hue));
`;
const paints={
  wood:/* glsl */`
    // Keep the darkest window recesses, notches in the brackets and
    // the backs of the niches much darker than sun-bleached lacquer.
    float timber=smoothstep(.038,.20,tone);
    float paint=clamp(.27*sun+.78*smoothstep(.048,.58,tone)+.29*hue,0.,1.);
    colour=mix(vec3(.34,.211,.193),vec3(.971,.727,.613),paint);
    colour=mix(colour,old,.29);
    vec3 streak=texture2D(courtPaper,vMapUv*vec2(1.4,.69)).rgb;
    float foot=1.-smoothstep(.22,1.03,p.y+.34*wet);
    float flake=smoothstep(.48,.66,sampledDiffuseColor.r+.29*wet);
    colour=mix(colour,vec3(.978,.853,.747),(.35*foot+.085)*flake);
    colour+=.106*wet+.069*(streak.b-.5)-.21*rim-.19*streak.r-.32*streak.g;
    colour=mix(old*.91,colour,timber);
    // Keep caught light on brass handles embedded in the door batch.
    colour=mix(colour,old,smoothstep(.13,.29,vColor.g-vColor.b));
  `,
  stone:/* glsl */`
    // The plaster, stone collars, metalwork and ridge caps are batched
    // together. Their vertex pigments separate chalk from ochre and brass.
    float ochre=smoothstep(.07,.29,vColor.g-vColor.b);
    float plaster=ochre*smoothstep(.36,.76,tone);
    float k=clamp(.20+.33*sun+.46*(tone-.36)+.15*hue,0.,1.);
    colour=mix(vec3(.51,.504,.524),vec3(.969,.938,.894),k);
    colour=mix(colour,old,.36);
    // The angled cloister returns face along the first paper projection.
    // Cross it with the perpendicular wash to avoid streaks at the corner.
    vec2 crossUV=vec2(.53*p.x+.85*p.z,p.y-.28*p.x+.11*p.z);
    vec3 chalk=texture2D(courtPaper,crossUV*.265+.032*wet).rgb;
    float paper=clamp(.19+.45*sun+.21*hue+.19*(chalk.b-.5)+.12*wet,0.,1.);
    vec3 wall=mix(vec3(.729,.619,.537),vec3(.999,.937,.837),paper);
    float skirt=1.-smoothstep(.16,1.05,p.y+.24*hue+.36*wet);
    wall=mix(wall,vec3(.525,.484,.465),skirt*(.32+.23*wet));
    wall+=.079*smoothstep(.09,.22,wet*.61+.13*hue+.54*(chalk.b-.5));
    wall-=.17*chalk.r+.20*chalk.g;
    colour=mix(colour,wall,plaster);
    float cut=.106*wet+.062*hue-.205*rim-.24*stroke.r-.41*stroke.g;
    colour+=cut*(1.-.59*plaster);
    colour=mix(colour,old,max(ochre-plaster,1.-smoothstep(.15,.34,tone)));
  `,
  tile:/* glsl */`
    // All pitches share a UV axis tangent to the tile rolls. One broad
    // patch of light can pass across many rolls; tile ends stay legible.
    vec2 slope=vMapUv*vec2(3.61,.83);
    vec3 drag=texture2D(courtPaper,slope+vec2(.12,.49)).rgb;
    float depth=clamp(.22+.54*tone+.16*sun+.39*hue+.16*wet,0.,1.);
    float lightBand=smoothstep(.027,.26,hue+.43*wet+.054*sun);
    float endCap=smoothstep(.43,.56,tone);
    float shine=lightBand*smoothstep(.185,.36,tone)*(.42+.58*sun)*(1.-.86*endCap);
    colour=mix(vec3(.297,.319,.369),vec3(.799,.827,.848),depth);
    colour=mix(colour,old,.31);
    colour=mix(colour,vec3(.993,.977,.933),shine*.82);
    colour+=(tone-.34)*.33*(1.-.67*shine)-.15*endCap+.147*wet+.094*(drag.b-.5)
      -(.34*drag.r+.48*drag.g+.114*rim)*(.88-.62*shine);
  `,
  bronze:/* glsl */`
    // Verdigris runs down the casting. Keep the gilding broken and quiet
    // on its shaded side, with ochre showing through the rubbed lip.
    vec2 uvCast=vec2(p.x+.69*p.z,p.y-.44*p.z);
    vec3 stain=texture2D(courtPaper,uvCast*vec2(1.26,.68)+.07*wet).rgb;
    float dry=stain.b-.5+.31*hue+.22*wet;
    float gilt=smoothstep(.09,.26,vColor.r-vColor.b);
    float green=smoothstep(.005,.037,vColor.g-vColor.r);
    vec3 copper=mix(vec3(.158,.195,.206),vec3(.56,.651,.601),
      clamp(.036+.35*sun+.57*dry+.86*tone,0.,1.));
    colour=mix(old,copper,.58*green);
    colour=mix(colour,vec3(.52,.389,.252),green*.55*smoothstep(.15,.31,dry));
    colour=mix(colour,vec3(.26,.302,.29),gilt*(.2+.54*smoothstep(.025,.27,-dry)));
    colour+=.123*wet+.081*hue+.091*dry-.139*rim-.13*stain.r-.235*stain.g;
  `,
  shrine:/* glsl */`
    // The seated Buddha already carries a hand-lit gradient. No external
    // light or fog in this recess: break up only its dim reflected gold.
    colour*=1.+.15*wet+.092*hue-.155*stroke.r-.192*stroke.g;
  `
};

export function applyCourtWash(root,atlas){
  const seen=new Set();
  root.traverse(mesh=>{
    if(!mesh.isMesh||seen.has(mesh.material))return;
    const name=mesh.name;
    let kind;
    if(name==='首院 · 铜香炉'||name==='香炉石座'){
      // Both initially share the guardians' glaze. Keep their lacquer intact.
      kind=name==='香炉石座'?'stone':'bronze';
      mesh.material=mesh.material.clone();
    }else if(name==='前殿 · 铜坐佛'||name==='暗龛木作')kind='shrine';
    else kind=({'木作':'wood','砖石':'stone','瓦作':'tile'})[name.slice(-2)];
    if(!kind)return;
    const mat=mesh.material;
    seen.add(mat);
    const original=mat.onBeforeCompile.bind(mat);
    mat.customProgramCacheKey=()=>'court-wash-v1-'+kind;
    mat.onBeforeCompile=(shader,renderer)=>{
      original(shader,renderer);
      shader.uniforms.courtPaper={value:atlas};
      shader.vertexShader='varying vec3 carpentry;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\ncarpentry=transformed;');
      shader.fragmentShader=common+shader.fragmentShader.replace('#include <opaque_fragment>',`
        {
          ${wash}
          ${kind==='shrine'?'':light}
          ${paints[kind]}
          outgoingLight=sRGBTransferEOTF(vec4(clamp(colour,0.,1.),1.)).rgb;
        }
        #include <opaque_fragment>
      `);
    };
  });
}
