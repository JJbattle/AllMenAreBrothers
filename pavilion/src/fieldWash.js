// Battlefield and duel share the same sand, four moving dust banks and
// painted ranks. Use local coordinates so a new entry point can't slide ink
// under the actors. Keep the true sun shadow, visibility masks and depth fog.
const sand=/*glsl*/`
  vec2 wind=vec2(q.x-.20*q.y,q.y+.28*q.x);
  vec3 cloud=texture2D(fieldBrush,wind*vec2(.059,.156)).rgb;
  vec3 rake=texture2D(fieldBrush,wind*vec2(.172,.53)+.026*soil.rg).rgb;
  vec3 chip=texture2D(fieldBrush,wind*vec2(.37,1.06)+.016*cloud.rb).rgb;
  float drift=cloud.b-.5+.24*(rake.b-.5)+.16*(light-.5);
  float slope=smoothstep(-.24,-.036,drift)*.58+smoothstep(.018,.19,drift)*.42;
  vec3 silt=mix(vec3(.592,.462,.38),vec3(.941,.793,.625),slope);
  // Lift the brush through the fighting area. More shale and burnt umber
  // along the outer dunes, with two broken wheel ruts crossing the flat.
  float load=.58+.32*smoothstep(5.,11.,length(q));
  float pressure=(.72*rake.r+.83*rake.g+.6*chip.r+.85*chip.g)*load;
  pressure+=.34*cloud.r+.26*cloud.g+.25*rut*smoothstep(.28,.59,rake.b);
  pressure+=.22*scratch*smoothstep(.34,.63,chip.b);
  silt=mix(silt,vec3(.208,.16,.16),clamp(pressure,0.,.91));
  float glint=smoothstep(.16,.28,drift+.36*(chip.b-.5));
  silt=mix(silt,vec3(.999,.897,.72),.7*glint);
  diffuseColor.rgb=mix(sRGBTransferEOTF(vec4(silt,1.)).rgb,diffuseColor.rgb,.14);
`;

// weave.xy is sampled on the original cloth before wind deformation. The
// folds retain the same brush marks as the ragged fly rises and falls.
const ranks=/*glsl*/`
  vec3 fold=texture2D(fieldBrush,vec2(weave.x*.135,(weave.y+.28*weave.x)*.76)).rgb;
  float cloth=smoothstep(0.,.012,weave.z);
  float edge=smoothstep(.032,.46,rim)*smoothstep(.26,.60,fold.b);
  float pool=.53*fold.r+.75*fold.g+.17*edge;
  vec3 pigment=sRGBTransferOETF(vec4(max(outgoingLight,vec3(0.)),1.)).rgb;
  float shine=dot(pigment,vec3(.29,.59,.12));
  vec3 tone=mix(vec3(.147,.134,.151),vec3(.819,.694,.549),smoothstep(.14,.73,shine));
  float drag=fold.b+.25*worn.a-.16*fold.r;
  vec3 silk=mix(vec3(.238,.136,.133),vec3(.734,.311,.174),smoothstep(.38,.93,drag));
  pigment=mix(pigment,mix(tone,silk,cloth),.34+.26*cloth);
  pigment=mix(pigment,vec3(.103,.09,.106),clamp(pool,0.,.79));
  outgoingLight=sRGBTransferEOTF(vec4(pigment,1.)).rgb;
`;

// Colour only. Reuse the wind of the two existing crossed projections and
// leave alpha alone, including the cutaway at the front of the camera.
const dust=/*glsl*/`
  vec3 bank=texture2D(fieldBrush,uv*vec2(1.12,1.55)+.037*eddy.rg).rgb;
  vec3 split=texture2D(fieldBrush,side*vec2(.84,1.26)+.022*sweep.rg).rgb;
  float bed=.64*bank.b+.36*split.b+.39*(density-.5);
  float wash=.57*smoothstep(.28,.51,bed)+.43*smoothstep(.54,.74,bed);
  vec3 curl=mix(vec3(.104,.053,.038),vec3(.976,.572,.267),wash);
  curl*=1.-min(.65,.47*bank.r+.64*bank.g+.26*split.r+.44*split.g);
  dust=mix(dust,curl,.65*strength);
`;

export function applyFieldWash(root,atlas){
  for(const mesh of root.children){
    if(!mesh.isMesh)continue;
    const mat=mesh.material;
    const layer=mesh.geometry.type==='PlaneGeometry'?'sand'
      :mesh.geometry.hasAttribute('gust')?'ranks':mat.uniforms?.strength?'dust':null;
    if(!layer)continue;
    const original=mat.onBeforeCompile.bind(mat);
    mat.customProgramCacheKey=()=> 'field-ink-'+layer;
    mat.onBeforeCompile=(shader,renderer)=>{
      original(shader,renderer);
      shader.uniforms.fieldBrush={value:atlas};
      let fragment=shader.fragmentShader;
      if(layer==='sand')fragment=fragment.replace('#include <alphamap_fragment>',
        sand+'\n#include <alphamap_fragment>');
      if(layer==='ranks')fragment=fragment.replace('#include <opaque_fragment>',
        ranks+'\n#include <opaque_fragment>');
      if(layer==='dust')fragment=fragment.replace('gl_FragColor=vec4(dust,alpha);',
        dust+'\ngl_FragColor=vec4(dust,alpha);');
      shader.fragmentShader='uniform sampler2D fieldBrush;\n'+fragment;
    };
  }
}
