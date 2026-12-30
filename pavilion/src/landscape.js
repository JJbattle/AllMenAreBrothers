import {brushAtlas} from '../lab/brush.js';
import {paint} from '../lab/paint.js';
import {applyCourtWash} from './courtWash.js';
import {applyFieldWash} from './fieldWash.js';

// A single unbroken wash from the terrace up to the last turn. Use position,
// not player progress, so looking back or revisiting a step keeps the pigment
// in place. Preserve the ochre strip of light that leads past the patrol.
const climb=/*glsl*/`
  float pathInk=smoothstep(10.,19.,-p.z)*(1.-smoothstep(34.,42.,-p.z));
  float coolShadow=pathInk*(.43+.57*(1.-sun))*(1.-.82*glow);
  colour*=mix(vec3(1.),vec3(.749,.816,.902),coolShadow);
  colour+=pathInk*glow*vec3(.103,.067,.022);
`;
// The flight to the gate turns west. Project the dry marks obliquely across
// the risers instead of carrying each mark up a whole column of steps.
const chips=/*glsl*/`
  float threshold=smoothstep(38.,42.,-p.z)*(1.-smoothstep(9.,13.,p.x));
  vec2 sweep=vec2(p.z*.29+p.x*.08,p.x*.43-p.y*.53+.08*p.z);
  vec3 chip=texture2D(brushPaper,vec2(p.x*.25,(p.z+p.y)*.50)+.03*wet).rgb;
  if(threshold>0.){
    vec3 tread=texture2D(brushPaper,sweep+vec2(.29,.17)+.07*vec2(hue,wet)).rgb;
    chip=mix(chip,tread*(.53+wet),threshold);
  }
`;
const grade={
  cliff:climb+/*glsl*/`
    float ash=smoothstep(12.,22.,-p.z)*(1.-smoothstep(.1,2.3,p.y-floorLevel));
    colour=mix(colour,vec3(.305,.389,.368),ash*(.15+.37*lichen+.19*wet));
  `,
  soil:climb+/*glsl*/`
    // Let dust bleed across the earth and halfway over the worn edges.
    colour=mix(colour,vec3(.451,.41,.358),poolSide*pathInk*.19);
  `,
  paving:climb+/*glsl*/`
    float court=threshold*smoothstep(8.,17.,-p.x);
    float flank=smoothstep(4.,9.,abs(p.z+44.));
    float eave=max(flank,smoothstep(28.,33.,-p.x));
    float inkSide=eave*(1.-.74*sun);
    // A continuous sunlit plane across the playable area. Save the heavier
    // blue-grey stain for the sides, under the galleries and at the doors.
    vec3 stone=mix(vec3(.574,.577,.621),vec3(.972,.924,.845),
      clamp(.146+.59*sun+.13*screenShade+.25*(tone-.70)+.39*hue-.28*rise,0.,1.));
    float stain=washNoise(vec2(p.z*.07+p.x*.049,p.x*.22-p.z*.07)+.061*wet);
    stone+=.09*wet+.036*fine-.068*rise-.108*inkSide;
    stone-=vec3(.147,.123,.091)*smoothstep(-.22,.21,stain+.33*hue+.08*inkSide);
    stone-=vec3(.31*chip.r+.51*chip.g)*(.09+.32*inkSide+.26*rise);
    colour=mix(colour,stone,.76*court);
    colour+=threshold*(.03*sun-.042*rise);
    colour=mix(colour,vec3(.311,.371,.447),court*.23*inkSide);
  `
};

export function applyLandscape(village,temple,field){
  const atlas=brushAtlas();
  paint(village,{value:2},{atlas,grade,chips});
  applyCourtWash(temple,atlas);
  applyFieldWash(field,atlas);
  return atlas;
}
