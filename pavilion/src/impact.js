import * as T from 'three';

// Short physical transients only. A drumhead has a long low tail; wood
// and cloth lose their high frequencies almost at once.
let ctx,noise;
export function enableSound(){
  if(!window.AudioContext)return;
  if(!ctx){
    ctx=new AudioContext();
    noise=ctx.createBuffer(1,ctx.sampleRate*.38,ctx.sampleRate);
    const v=noise.getChannelData(0);
    for(let i=0;i<v.length;i++)v[i]=Math.random()*2-1;
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{});
}
function sound(type,accent){
  if(ctx?.state!=='running')return;
  const air=type==='miss'||type==='dodge';
  const drum=type==='drum',wood=type==='doors'||type==='block',heavy=type==='land'||type==='clay'||type==='down'||type==='stamp'||type==='burst';
  const t=ctx.currentTime,len=drum?1.42:wood?.45:heavy?.31:.175;
  function play(node,out,vol,tau){
    const g=ctx.createGain();
    out.connect(g);g.connect(ctx.destination);
    g.gain.setValueAtTime(.0001,t);
    g.gain.linearRampToValueAtTime(vol,t+.007);
    g.gain.exponentialRampToValueAtTime(.0001,t+tau);
    node.start(t);node.stop(t+tau);
  }
  const n=ctx.createBufferSource(),f=ctx.createBiquadFilter();
  if(type==='tide'){
    // A single swell of filtered surf when the leaves give way.
    const g=ctx.createGain();
    n.buffer=noise;n.loop=true;n.playbackRate.value=.64;
    f.type='lowpass';f.frequency.setValueAtTime(240,t);
    f.frequency.exponentialRampToValueAtTime(1940,t+.67);
    f.frequency.exponentialRampToValueAtTime(340,t+2.75);
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.31,t+.51);
    g.gain.exponentialRampToValueAtTime(.0001,t+3.06);
    n.connect(f);f.connect(g);g.connect(ctx.destination);
    n.start(t);n.stop(t+3.1);return;
  }
  n.buffer=noise;f.type=air?'bandpass':'lowpass';f.frequency.value=wood?1850:drum?530:heavy?780:air?1900:1320;
  if(type==='miss')f.frequency.exponentialRampToValueAtTime(460,t+.13);
  if(type==='dodge'){f.type='bandpass';f.frequency.setValueAtTime(2400,t);f.frequency.exponentialRampToValueAtTime(510,t+.18)}
  n.connect(f);play(n,f,drum?.48:air?.16:.63,wood?.35:.21);
  if(air)return;
  if(accent){
    // A short wet slap, followed on the second blow by a longer cloth snap.
    const silk=accent==='silk',grain=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    grain.buffer=noise;filter.type='bandpass';filter.Q.value=silk ? .74 : 2.1;
    filter.frequency.setValueAtTime(silk?5900:2300,t);
    filter.frequency.exponentialRampToValueAtTime(silk?1250:470,t+(silk ? .21 : .074));
    grain.connect(filter);play(grain,filter,silk ? .44 : .57,silk ? .29 : .106);
  }
  if(type==='clay'){
    // A short brittle attack over the low thump.
    const chip=ctx.createBufferSource(),band=ctx.createBiquadFilter();
    chip.buffer=noise;band.type='bandpass';band.frequency.value=3200;
    chip.connect(band);play(chip,band,.44,.094);
  }
  const o=ctx.createOscillator();
  o.frequency.setValueAtTime(accent==='silk'?122:type==='land'?86:drum?102:wood?216:heavy?112:155,t);
  o.frequency.exponentialRampToValueAtTime(drum?57:wood?96:51,t+len*.36);
  play(o,o,drum?.52:heavy?.31:.21,len);
}

// An ink fleck fans out from the point of impact. Reuse one texture for
// the entire encounter and tint the fibres with the direction of the hit.
export function makeImpact(scene){
  const c=document.createElement('canvas');c.width=c.height=256;
  const g=c.getContext('2d');
  g.translate(128,128);
  for(let i=0;i<38;i++){
    g.rotate(2.4);
    const a=16+12*Math.sin(i),b=60+48*Math.sin(i*10.2);
    g.globalAlpha=.42+.35*Math.cos(i*3.3);
    g.fillStyle=i%3?'#ffedce':'#67301d';
    g.beginPath();g.moveTo(a,-3);g.lineTo(b,1);g.lineTo(a,3+i%3);g.fill();
    g.fillRect(b+10,-1,4,2);
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const burst=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,depthTest:false}));
  burst.visible=false;burst.renderOrder=200;scene.add(burst);
  const halo=new T.Mesh(new T.RingGeometry(.83,1,52),new T.MeshBasicMaterial({
    color:0xd4b98c,side:T.DoubleSide,transparent:true,depthWrite:false,opacity:0}));
  halo.rotation.x=-Math.PI/2;scene.add(halo);
  const chips=new T.InstancedMesh(new T.TetrahedronGeometry(1),
    new T.MeshLambertMaterial({flatShading:true}),26);
  const piece=new T.Object3D();
  chips.name='碎泥';chips.visible=false;chips.frustumCulled=false;scene.add(chips);
  for(let i=0;i<chips.count;i++)chips.setColorAt(i,new T.Color([0xa16139,0xd8b278,0x422d25][i%3]));
  let age=1,ripple=1,radius=0,power=0,clayAge=2;
  function scatter(){
    chips.visible=clayAge<.96;
    if(!chips.visible)return;
    // Hold fragments in the ink frame, then let gravity resume.
    const t=Math.min(.105,clayAge)+Math.max(0,clayAge-.55);
    for(let i=0;i<chips.count;i++){
      const a=i*2.39996,d=t*(2+i%6*.75),h=(1.4+i%7*.57)*t-4.905*t*t;
      piece.position.set(Math.sin(a)*d,Math.max(9.03-chips.position.y,h),Math.cos(a)*d);
      piece.rotation.set(i+t*12,a+t*7,t*17);
      piece.scale.set(.041,.019,.075).multiplyScalar((.46+.14*(i%6))*Math.min(1,(.96-clayAge)*6));
      piece.updateMatrix();chips.setMatrixAt(i,piece.matrix);
    }
    chips.instanceMatrix.needsUpdate=true;
  }
  return function(dt,events){
    age+=dt;ripple+=dt;clayAge+=dt;
    for(const hit of events){
      sound(hit.type,hit.accent);
      if(['land','stamp','burst','dodge'].includes(hit.type)){
        ripple=0;radius=hit.type==='burst'?2.8:hit.type==='land'?1.18:hit.type==='dodge'?.84:1.69;
        halo.material.color.setHex(hit.type==='dodge'?0x93ffdc:hit.type==='burst'?0xffda86:0xd4b98c);
        halo.position.set(hit.x,hit.y-(hit.type==='burst'?1.18:0),hit.z);
      }
      if(hit.type==='clay'){
        clayAge=0;chips.position.set(hit.x,hit.y,hit.z);
      }
      if(['staff','punch','down','block','clay'].includes(hit.type)){
        const struck=hit.type==='staff';
        power=hit.accent==='silk'?1.24:hit.type==='clay'?1.83:hit.type==='down'?1.56:hit.type==='block'?.54:1;
        burst.material.color.set(struck?0xd8532c:hit.type==='block'?0xd0e7e7:0xfff8ed);
        burst.position.set(hit.x,hit.y??10.24,hit.z);
        burst.material.rotation+=1.85;age=0;
      }
    }
    scatter();
    halo.visible=ripple<.31;
    if(halo.visible){
      halo.scale.setScalar(.12+radius*(1-(1-ripple/.31)**3));
      halo.material.opacity=.43*(1-ripple/.31)**2;
    }
    burst.visible=age<.19;
    if(!burst.visible)return 0;
    burst.material.opacity=(1-age/.19)**2;
    burst.scale.setScalar((.79+age*6)*power);
    return .023*power*burst.material.opacity;
  };
}

// A world-anchored bloom from the censer. Between 1.30 and 1.62 seconds
// the entire viewport is opaque so neither doorway nor ranks pop in view.
export function makeVeil(scene){
  const origin=new T.Vector3(),centre=new T.Vector2();
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,
    uniforms:{street:{value:false},centre:{value:centre},age:{value:0},aspect:{value:1}},
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v;
      uniform vec2 centre;
      uniform float age,aspect;
      uniform bool street;
      float hash(vec2 p){
        vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float cloud(vec2 p){
        vec2 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(q),hash(q+vec2(1,0)),f.x),
          mix(hash(q+vec2(0,1)),hash(q+vec2(1,1)),f.x),f.y);
      }
      float billow(vec2 p){
        float f=0.;float a=.51;
        for(int i=0;i<5;i++){
          f+=a*cloud(p);p=mat2(1.66,1.19,-1.19,1.66)*p+4.9;a*=.51;
        }
        return f;
      }
      void main(){
        vec2 uv=(v-centre)*vec2(aspect,1.);
        float sand=smoothstep(.93,2.25,age);
        if(street)sand=1.-sand;
        vec2 p=(v-.5)*vec2(aspect,1.)*4.2-vec2(age*age*.45,age*1.26);
        float turn=billow(p*.77+age*.51);
        float mass=billow(p+vec2(turn,-turn)*2.);
        float detail=billow(p*3.+mass);
        float body=mass*.73+.27*detail;
        float r=length(uv*vec2(1.,.82))/length(vec2(aspect,1.));
        float alpha=smoothstep(-.19,.16,age*.92-r+(body-.56)*.64-.11);
        alpha=max(alpha,smoothstep(1.,1.3,age))*smoothstep(0.,.28,age);
        alpha*=1.-smoothstep(0.,1.,smoothstep(1.61,3.30,age)+sin(3.14159*smoothstep(1.61,3.30,age))*((v.y-.5)*.39+(.5-mass)*.94));
        vec3 dark=mix(vec3(.22,.223,.201),vec3(.16,.077,.044),sand);
        vec3 light=mix(vec3(.94,.884,.783),vec3(.98,.64,.306),sand);
        gl_FragColor=vec4(mix(dark,light,smoothstep(.13,.87,body)),alpha);
        #include <colorspace_fragment>
      }`
  });
  const veil=new T.Mesh(new T.PlaneGeometry(2,2),mat);
  veil.frustumCulled=false;veil.visible=false;veil.renderOrder=1000;scene.add(veil);
  return (cam,age,street=false,echo=false)=>{
    veil.visible=age>0&&age<3.32;
    if(!veil.visible)return;
    origin.set(-23.5,10.81,-41.8).project(cam);
    centre.set(T.MathUtils.clamp(.5+origin.x*.5,0,1),T.MathUtils.clamp(.5+origin.y*.5,0,1));
    mat.uniforms.street.value=street;
    if(street)centre.set(.12,.44);
    if(echo)centre.set(.5,.5);
    mat.uniforms.age.value=age;mat.uniforms.aspect.value=cam.aspect;
  };
}
