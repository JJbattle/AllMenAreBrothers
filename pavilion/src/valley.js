import {overlook} from './terrace.js';
import {townLayers} from './town.js';
import * as T from 'three';
import valleyUrl from '../assets/valley.webp';

// A world-oriented sky. Recover separate UVs at the village and the ridgeline
// by intersecting the view ray with two spheres centred on the terrace.
export async function valley(scene,clock) {
  const art=await new T.TextureLoader().loadAsync(valleyUrl);
  art.colorSpace=T.SRGBColorSpace;
  art.wrapS=art.wrapT=T.ClampToEdgeWrapping;
  art.anisotropy=4;
  const layers=townLayers();
  const mat=new T.ShaderMaterial({
    depthWrite:false,side:T.BackSide,
    uniforms:{storm:{value:0},art:{value:art},time:clock,eye:{value:new T.Vector3(...overlook.eye)},...layers.uniforms},
    vertexShader:`varying vec3 ray;
    void main(){
      ray=position;
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
    }`,
    fragmentShader:`uniform sampler2D art;
    uniform float time,storm;
    uniform vec3 eye;
    varying vec3 ray;
    ${layers.glsl}
    float speck(vec2 p){
      vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float weather(vec2 p){
      float value=0.,w=.52;
      for(int i=0;i<6;i++){
        vec2 b=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        value+=w*mix(mix(speck(b),speck(b+vec2(1.,0.)),f.x),
                     mix(speck(b+vec2(0.,1.)),speck(b+vec2(1.)),f.x),f.y);
        w*=.5;p=mat2(1.46,1.38,-1.38,1.46)*p+7.2;
      }
      return value;
    }
    // Rotate to the painted view first. theta=0 points at the market street.
    // Avoid an unwrapped longitude in the rear hemisphere, where the two
    // spheres previously crossed the atan branch cut at different pixels.
    vec3 projectValley(vec3 d,float radius){
      vec3 delta=cameraPosition-eye;
      float c=dot(delta,d);
      vec3 p=normalize(delta+d*(sqrt(radius*radius-dot(delta,delta)+c*c)-c));
      const vec2 axis=vec2(-0.724287174,-0.689498433);
      return vec3(dot(p.xz,vec2(-axis.y,axis.x)),p.y,dot(p.xz,axis));
    }
    vec2 painting(vec3 p){
      return vec2(.5+atan(p.x,max(.18,p.z))/1.14,.722+asin(clamp(p.y,-1.,1.))/.559);
    }
    void main(){
      vec3 d=normalize(ray);
      vec3 farRay=projectValley(d,1600.);
      vec3 nearRay=projectValley(d,136.);
      vec2 distant=painting(farRay),town=painting(nearRay);
      // Only the original bearing can show the bridge, village and river.
      vec2 uv=mix(distant,town,1.-smoothstep(.52,.69,distant.y));
      float front=smoothstep(.46,.72,farRay.z);
      float border=.027*sin(uv.y*18.)+.016*sin(uv.y*33.);
      float original=front*smoothstep(.006,.157,uv.x+border)*(1.-smoothstep(.913,1.004,uv.x+border));
      vec3 valley=paintTown(texture2D(art,uv).rgb,uv,time);

      // Two overlapping projections across the *upper* ridges only. At the
      // edge of each projection the other one takes over, without reversing
      // the direction of a visible ridge or stretching the cut of the sky.
      vec2 h=farRay.xz/max(.12,length(farRay.xz));
      float wave=.032*sin(7.*h.x+3.*h.y)+.019*sin(10.*h.y);
      float y=.704+(distant.y-.72)*.56+wave;
      vec2 a=vec2(.5-.57*h.x,y);
      vec2 b=vec2(.5-.535*h.y+.031*h.x,y+.045*h.x);
      vec3 skyColor=mix(vec3(.68,.809,.91),vec3(.44,.65,.85),smoothstep(.065,.61,d.y));
      vec3 ridgeA=mix(texture2D(art,a).rgb,skyColor,smoothstep(.933,1.,a.y));
      vec3 ridgeB=mix(texture2D(art,b).rgb,skyColor,smoothstep(.933,1.,b.y));

      // Look down through a layer of overlapping clouds. Use the two
      // lower-right washes without the town. The planar coordinates
      // converge at the nadir and stay well defined when looking straight down.
      vec2 q=nearRay.xz/max(.36,.48-nearRay.y);
      vec2 bank=vec2(.836,.149)+q*vec2(.091,.08);
      vec2 wisp=vec2(.815,.137)+vec2(.086,-.071)*(mat2(.6,.8,-.8,.6)*q);
      wisp.x+=.007*sin(time*.09);
      vec3 low=texture2D(art,bank).rgb;
      vec3 high=texture2D(art,wisp).rgb;
      vec3 fog=mix(low,high,.28+.42*smoothstep(.52,.89,high.g));
      fog=mix(fog,vec3(.94,.949,.96),.22);

      ridgeA=mix(fog,ridgeA,smoothstep(.56,.655,a.y));
      ridgeB=mix(fog,ridgeB,.90*smoothstep(.56,.655,b.y));
      vec3 peaks=mix(ridgeA,ridgeB,smoothstep(.47,.84,abs(h.x)));
      vec3 col=mix(peaks,mix(fog,valley,smoothstep(-.018,.143,uv.y)),original);
      float cloud=sin(uv.x*20.+time*.18+sin(uv.y*23.))*.5+.5;
      float haze=.15*cloud*exp(-110.*pow(abs(uv.y-.52),2.));
      col=mix(col,vec3(.96,.95,.925),.105+.895*haze);
      col=mix(col,skyColor,smoothstep(.949,1.024,distant.y)*original);
      if(storm>0.){
        // The same projected mountain wash forms the ridge under a bank
        // of low clouds. No new sky sphere or change of camera bearing.
        float shade=dot(col,vec3(.28,.58,.14));
        float cover=weather(2.7*d.xz/(.39+max(0.,d.y))+vec2(time*.025,0.));
        float shelf=d.y+cover*.29;
        float rim=1.-smoothstep(.23,.33,shelf);
        vec3 overcast=mix(vec3(.017,.021,.03),vec3(.159,.125,.106),cover);
        vec3 ridge=mix(vec3(.036,.045,.054),vec3(.69,.429,.23),
                       smoothstep(.51,.97,shade));
        ridge+=vec3(.36,.19,.076)*smoothstep(.77,.94,shade)*rim;
        vec3 dusk=mix(overcast,ridge,max(rim,1.-smoothstep(.04,.21,d.y)));
        dusk=mix(dusk,vec3(.48,.26,.12),.81*(1.-smoothstep(-.08,.07,d.y)));
        col=mix(col,dusk,storm);
      }
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
  });
  const sky=new T.Mesh(new T.SphereGeometry(100,36,24),mat);
  sky.frustumCulled=false;sky.renderOrder=100;scene.add(sky);return sky;
}

