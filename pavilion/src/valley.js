import * as T from 'three';
import valleyUrl from '../assets/valley.webp';

// A world-oriented sky. Recover separate UVs at the village and the ridgeline
// by intersecting the view ray with two spheres centred on the terrace.
export async function valley(scene,clock) {
  const art=await new T.TextureLoader().loadAsync(valleyUrl);
  art.colorSpace=T.SRGBColorSpace;
  art.wrapS=T.MirroredRepeatWrapping;
  art.anisotropy=4;
  const mat=new T.ShaderMaterial({
    depthWrite:false,side:T.BackSide,
    uniforms:{art:{value:art},time:clock},
    vertexShader:`varying vec3 ray;
    void main(){
      ray=position;
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
    }`,
    fragmentShader:`uniform sampler2D art;
    uniform float time;
    varying vec3 ray;
    vec2 projectValley(vec3 d,float radius){
      vec3 delta=cameraPosition-vec3(10.55,5.45,12.7);
      float c=dot(delta,d);
      vec3 p=normalize(delta+d*(sqrt(radius*radius-dot(delta,delta)+c*c)-c));
      float angle=atan(-p.x,-p.z);
      float offset=atan(sin(angle-.935),cos(angle-.935));
      return vec2(.5-offset/1.14, .722+asin(p.y)/.559);
    }
    void main(){
      vec3 d=normalize(ray);
      vec2 distant=projectValley(d,1600.);
      vec2 town=projectValley(d,136.);
      // Blend the two perspective regimes inside the cloud band, above the roofs.
      vec2 uv=mix(distant,town,1.-smoothstep(.52,.69,distant.y));
      float outside=smoothstep(.465,.575,abs(uv.x-.5));
      vec2 mountain=vec2(uv.x, .55+abs(uv.y-.55)*.6);
      mountain.y+=.08*sin(9.*uv.x)*(1.-smoothstep(.52,.74,uv.y));
      float river=smoothstep(.15,.32,uv.x)*(1.-smoothstep(.45,.57,uv.x))*(1.-smoothstep(.17,.28,uv.y));
      uv.x+=sin(uv.y*540.+time*1.42+sin(uv.x*120.))*.0007*river;
      vec3 col=mix(texture2D(art,uv).rgb,texture2D(art,mountain).rgb,outside);
      float haze=1.-smoothstep(-.025,.14,uv.y);
      haze=max(haze,outside*(1.-smoothstep(.27,.64,uv.y)));
      float cloud=sin(uv.x*20.+time*.18+sin(uv.y*23.))*.5+.5;
      haze=max(haze,.15*cloud*exp(-110.*pow(abs(uv.y-.52),2.)));
      col=mix(col,vec3(.96,.95,.925),.105+.895*haze);
      col=mix(col,vec3(.52,.695,.86),smoothstep(.96,1.26,uv.y));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
  });
  const sky=new T.Mesh(new T.SphereGeometry(100,36,24),mat);
  sky.frustumCulled=false;sky.renderOrder=100;scene.add(sky);
}

