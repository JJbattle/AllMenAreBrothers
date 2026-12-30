import {inkEdges} from '../lab/edges.js';

// Use the street's rest coordinates. The dry marks stay on the awnings and
// painted standards while their vertices flutter, including the wind cut.
const common=/*glsl*/`
  vec3 q=streetPaper.xyz;
  vec2 plane=vec2(q.x-.74*q.z,q.y+.29*q.x+.41*q.z);
  vec3 damp=texture2D(streetBrush,plane*.147).rgb;
  float bloom=damp.b-.5;
  vec3 cut=texture2D(streetBrush,plane*vec2(.37,.58)+.03*bloom).rgb;
  float washLight=cut.b-.5;
  float splitInk=.44*cut.r+.61*cut.g;
  float lit=smoothstep(.059,.49,reflectedLight.directDiffuse.g/max(.002,diffuseColor.g)+.16*bloom);
  float rim=1.-abs(dot(normal,normalize(vViewPosition)));
  float edgeInk=rim*rim*rim*smoothstep(-.205,.09,bloom+.6*washLight);
  vec3 old=sRGBTransferOETF(vec4(max(outgoingLight,vec3(0.)),1.)).rgb;
  vec3 cool=vec3(.35,.382,.416),ivory=vec3(1.,.969,.91);
  vec3 pigment=old;
`;

const treatments={
  // Retain the original two cart tracks but let them break across lit dust.
  // Leave the middle of the road quiet for the two silhouettes and the silk.
  '旧车辙':/*glsl*/`
    vec2 earthUV=vec2(q.x-.65*q.z,q.z+.14*q.x);
    vec3 dustInk=texture2D(streetBrush,earthUV*vec2(.115,.38)+bloom*.044).rgb;
    float broad=texture2D(streetBrush,earthUV*vec2(.094,.18)).b-.5;
    float banks=smoothstep(2.,6.3,abs(q.x)+bloom*1.9);
    float dazzle=lit*smoothstep(.09,.191,broad+.20*washLight-.068*banks);
    vec3 earth=mix(vec3(.733,.649,.587),vec3(.987,.901,.795),.66+.48*broad-.6*banks);
    pigment=mix(vec3(.696,.673,.682)-.091*banks,earth,lit);
    pigment=mix(pigment,old,.22+.19*banks);
    pigment+=.123*broad+.070*washLight+.096*(dustInk.b-.5);
    pigment+=.047*ridge-rut*(.051+.16*smoothstep(-.19,.10,bloom-.17*broad));
    pigment-=(.31*dustInk.r+.48*dustInk.g)*(.12+.54*banks+.39*(1.-lit));
    pigment=mix(pigment,ivory,.92*dazzle);
  `,
  '朱木梁架':/*glsl*/`
    // Keep the dark door openings, red lanterns and pale paper windows distinct
    // from the weathered ochre of the beams that share their material.
    float density=smoothstep(.067,.39,vColor.r);
    float lantern=smoothstep(.49,.74,vColor.r)-smoothstep(.34,.51,vColor.g);
    float glow=clamp(.14+.41*density+.28*lit+.56*bloom+.17*washLight,0.,1.);
    vec3 beam=mix(vec3(.296,.215,.221),vec3(.97,.737,.635),glow);
    pigment=mix(beam,old,.36+.47*clamp(lantern,0.,1.));
    pigment=mix(pigment,vec3(.259,.247,.28),.57*(1.-density)*(1.-lit));
    pigment=mix(pigment,ivory,.23*smoothstep(.37,.51,vColor.g));
    vec3 stain=texture2D(streetBrush,q.zy*vec2(.6,.38)+.24*plane).rgb;
    #ifdef USE_MAP
      stain=texture2D(streetBrush,vMapUv*vec2(1.37,.53)).rgb;
    #endif
    pigment+=.102*washLight-.157*edgeInk-density*(.172*stain.r+.30*stain.g);
    pigment=mix(pigment,old,smoothstep(13.,21.,abs(q.z))*.47);
  `,
  '石座与屋脊':/*glsl*/`
    float wall=smoothstep(.49,.71,vColor.r)*smoothstep(.27,.9,q.y);
    float weight=clamp(.35+.35*lit+.49*(vColor.g-.32)+.60*bloom,0.,1.);
    pigment=mix(vec3(.529,.54,.57),vec3(.983,.922,.822),weight);
    pigment=mix(pigment,old,.28+.45*(1.-smoothstep(.02,.10,q.y)));
    pigment=mix(pigment,ivory,wall*(.31+.42*lit));
    pigment+=.13*washLight-.18*edgeInk-(.66-.30*wall)*splitInk;
    pigment-=.13*(1.-lit)*damp.r;
  `,
  '筒瓦':/*glsl*/`
    float ridgeLight=clamp(.23+.86*vColor.g+.27*lit+.58*bloom,0.,1.);
    pigment=mix(vec3(.28,.31,.368),vec3(.769,.80,.83),ridgeLight);
    pigment=mix(pigment,old,.29);
    pigment+=.13*washLight-.18*edgeInk-.75*splitInk;
    pigment=mix(pigment,ivory,.76*lit*smoothstep(.055,.25,bloom+.56*washLight));
  `,
  '布幌':/*glsl*/`
    // Gentle fading only. Leave the hand-lettered characters legible.
    pigment=mix(old,ivory,.093+.046*lit)+.077*washLight-.17*splitInk;
  `,
  '肉案与市人':/*glsl*/`
    float canopy=smoothstep(.5,1.,streetPaper.w);
    vec3 tone=sRGBTransferOETF(vec4(vColor.rgb,1.)).rgb;
    vec3 shaded=mix(tone*.63,cool,.29);
    vec3 pale=mix(tone,ivory,.31);
    pigment=mix(shaded,pale,.35+.55*lit+.21*bloom);
    pigment=mix(pigment,old,.33-.12*canopy);
    pigment+=.129*washLight+.099*bloom-.136*edgeInk-.27*splitInk;
    pigment=mix(pigment,ivory,(.14+.26*canopy)*lit*smoothstep(.11,.28,bloom+.63*washLight));
    float wares=smoothstep(.13,.44,q.y)*(1.-smoothstep(1.86,2.39,q.y));
    pigment=mix(pigment,old,.42*wares);
  `
};

export function applyMarketWash(root,atlas){
  for(const [name,body] of Object.entries(treatments)){
    const mesh=root.getObjectByName('菜市口 · '+name);
    if(!mesh)continue;
    const mat=mesh.material;
    const original=mat.onBeforeCompile.bind(mat);
    const mixed=!!mesh.geometry.getAttribute('gesture');
    mat.customProgramCacheKey=()=> 'street-ink-'+name;
    mat.onBeforeCompile=(s,renderer)=>{
      original(s,renderer);
      s.uniforms.streetBrush={value:atlas};
      s.vertexShader='varying vec4 streetPaper;\n'+s.vertexShader.replace('#include <project_vertex>',`
        streetPaper=vec4(position,${mixed?'gesture.x':'0.'});
        #include <project_vertex>
      `);
      // The people sharing the stalls' batch are marked 2. Keep their original
      // shading and movements, just as for the separate butcher and hero.
      s.fragmentShader='uniform sampler2D streetBrush;varying vec4 streetPaper;\n'+
        s.fragmentShader.replace('#include <opaque_fragment>',`
          if(streetPaper.w<1.5){
            ${common}
            ${body}
            outgoingLight=sRGBTransferEOTF(vec4(clamp(pigment,0.,1.),1.)).rgb;
          }
          #include <opaque_fragment>
        `);
    };
    if(name==='朱木梁架'&&mesh.geometry.index){
      // Use the near two rows only. Beyond that the tower should lose detail
      // in street fog, including all ink that would sit on top of the fog.
      const {index,attributes:{position}}=mesh.geometry,near=[];
      for(let i=0;i<index.count;i+=3){
        const v=index.array[i];
        if(Math.abs(position.getZ(v))>12||position.getY(v)>4.45)continue;
        near.push(v,index.array[i+1],index.array[i+2]);
      }
      const rows={geometry:{index:{array:near},attributes:{position}},name:mesh.name};
      const lines=inkEdges(rows,'timber',{value:2},atlas);
      if(lines)mesh.add(lines);
    }
  }
}
