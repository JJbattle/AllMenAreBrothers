import * as T from 'three';

// Anchors refer to the clean valley painting, in pixels from the top left.
// Hearth x, y, plume height, opacity. The inn chimney is at (470, 535).
const hearths=[
  [156,462,50,.65],[267,479,78,.83],[355,511,42,.5],
  [470,535,99,.97],[616,515,61,.74],[746,499,48,.56]
];
// Foot of the pole on the shop side of the street, scale, dye.
const shops=[
  [226,775,1,'#a54634'],[312,730,.75,'#435e6a'],
  [447,677,.87,'#b96842'],[561,643,1.08,'#ad4231'],[638,615,.7,'#3e5e66']
];

function canvas(w,h){
  const el=document.createElement('canvas');
  el.width=w;el.height=h;
  return el.getContext('2d');
}

// Bake a small mask once. R is smoke, G is freedom to move above the
// chimney or below the bar, B is the wooden support that never moves.
export function townLayers({smoke=1,flags=1}={}){
  const mask=canvas(768,448),cloth=canvas(960,512);
  mask.fillStyle='#000';mask.fillRect(0,0,768,448);
  mask.translate(-96,-352);mask.globalCompositeOperation='lighter';
  cloth.scale(2,2);cloth.translate(-192,-544);
  let seed=317;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(const [x,y,h,density] of hearths){
    const phase=rand()*6.28;
    const sway=mask.createLinearGradient(x,y,x,y-h);
    sway.addColorStop(0,'#000');sway.addColorStop(1,'#0f0');
    mask.fillStyle=sway;mask.fillRect(x-33,y-h-24,83,h+24);
    mask.save();mask.beginPath();mask.rect(x-32,y-h-26,82,h+27);mask.clip();
    for(let i=0;i<90;i++){
      const q=i/90;
      const r=(2.3+10*q)*(.56+rand()*.82)*(.47+h/166);
      const u=x+q*h*(.19+.094*Math.sin(q*12+phase))+r*(rand()-.5)*1.74;
      const v=y-h*q+q*(rand()-.5)*6;
      const g=mask.createRadialGradient(u,v,0,u,v,r);
      const a=density*(.14+.27*rand())*(1-q*q)*(.92+.34*Math.cos(q*27));
      g.addColorStop(0,'rgba(255,0,0,'+a+')');
      g.addColorStop(.57,'rgba(255,0,0,'+a*.62+')');
      g.addColorStop(1,'rgba(255,0,0,0)');
      mask.fillStyle=g;mask.fillRect(u-r,v-r,r*2,r*2);
    }
    mask.restore();
  }
  for(const [x,y,s,dye] of shops){
    const bar=y-49*s;
    mask.save();mask.translate(x,bar);mask.scale(s,s);
    mask.lineWidth=1.65;mask.lineCap='round';mask.strokeStyle='#0000dc';
    mask.beginPath();mask.moveTo(0,49);mask.lineTo(0,-2);
    mask.moveTo(-2,.5);mask.lineTo(15,-.5);mask.moveTo(0,6);mask.lineTo(5,0);mask.stroke();
    const sway=mask.createLinearGradient(0,2,0,33);
    sway.addColorStop(0,'#000');sway.addColorStop(1,'#0f0');
    mask.fillStyle=sway;mask.fillRect(-6,2,31,41);mask.restore();
    cloth.save();cloth.translate(x+3*s,bar+1*s);cloth.scale(s,s);
    cloth.beginPath();cloth.moveTo(0,0);cloth.lineTo(10,-.5);cloth.lineTo(11,31);
    cloth.lineTo(7,29);cloth.lineTo(4,32);cloth.lineTo(1,31);cloth.closePath();
    cloth.fillStyle=dye;cloth.fill();
    cloth.fillStyle='#ffebc55e';cloth.fillRect(1,1,1,28);cloth.fillRect(1,2,8,1);
    cloth.fillStyle='#ffebcac9';
    cloth.font='bold 9px serif';cloth.fillText('酒',.7,14);
    cloth.fillRect(2,26,8,1);cloth.restore();
  }
  const dye=new T.CanvasTexture(cloth.canvas);
  dye.colorSpace=T.SRGBColorSpace;
  return {
    uniforms:{townMask:{value:new T.CanvasTexture(mask.canvas)},townCloth:{value:dye},
              smokeAmount:{value:smoke},flagAmount:{value:flags}},
    glsl:`
      uniform sampler2D townMask,townCloth;
      uniform float smokeAmount,flagAmount;
      vec3 paintTown(vec3 color,vec2 uv,float t){
        vec2 p=vec2(uv.x,1.-uv.y)*vec2(1672.,941.);
        if(p.x<96.||p.x>=864.||p.y<352.||p.y>=800.)return color;
        vec2 at=(p-vec2(96.,352.))/vec2(768.,448.);
        at.y=1.-at.y;
        vec3 m=texture2D(townMask,at).rgb;
        float breeze=sin(.91*t-.023*p.x);
        if(p.y<540.){
          float lift=sin(1.55*t+.162*p.y+.027*p.x);
          vec2 flow=vec2(4.3*breeze+1.8*lift,2.6*lift+1.8*breeze)*m.g;
          float ink=texture2D(townMask,at-flow/vec2(768.,448.)).r;
          float a=ink*(.84+.11*lift)*smokeAmount;
          return mix(color,vec3(.99,.985,.974),a);
        }
        if(p.x<192.||p.x>=672.||p.y<544.)return color;
        float flap=sin(2.1*t-.36*p.y-.053*p.x);
        vec2 swing=vec2(1.25+1.76*breeze+.9*flap,.48*flap)*m.g;
        vec2 f=(p-vec2(192.,544.)-swing)/vec2(480.,256.);
        vec4 cloth=texture2D(townCloth,vec2(f.x,1.-f.y));
        vec3 pole=mix(color,vec3(.102,.063,.038),m.b*flagAmount);
        return mix(pole,cloth.rgb*(1.+.09*flap),cloth.a*.96*flagAmount);
      }
    `
  };
}
