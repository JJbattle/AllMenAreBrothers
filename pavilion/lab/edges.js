import * as T from 'three';

// Trace selected folds in the *mesh*. A contour is a pair of triangles,
// with independent start/end pressure and a perforated edge, not a black
// outline filter. Position, length, and ink pickup remain in object space.
export function inkEdges(mesh,part,study,art,uphill=false){
  const rock=part==='cliff',beam=part==='timber',steps=part==='paving';
  const src=mesh.geometry,points=src.attributes.position;
  const minimum=rock?.35:steps?(uphill?.28:.14):.093;
  const min2=minimum*minimum;
  // EdgesGeometry hashes all three corners of every triangle. Skip faces
  // with no drawable edge before building the adjacency table. Both faces
  // of a potentially visible crease pass the same endpoint test.
  function candidate(a,b){
    const dy=points.getY(a)-points.getY(b);
    if(steps&&Math.abs(dy)>.1)return false;
    const dx=points.getX(a)-points.getX(b),dz=points.getZ(a)-points.getZ(b);
    return dx*dx+dy*dy+dz*dz>=min2;
  }
  // Remove the buried skirt and far geometry before looking for creases.
  const selection=[],indices=src.index.array;
  for(let i=0;i<indices.length;i+=3){
    const j=indices[i];
    if(uphill){
      // Only the near faces can carry a dry edge. The ceremonial steps
      // have a tall stone backing and several buried courses.
      const x=points.getX(j),y=points.getY(j),n=-points.getZ(j);
      if(n>56||x< -33||x>21||y<(n>38?5.76:n>25?2.5:.85))continue;
    }else if((steps||rock)&&(points.getY(j)<-2.8||points.getZ(j)<-15||
      points.getZ(j)>11||Math.abs(points.getX(j))>13))continue;
    const k=indices[i+1],l=indices[i+2];
    if(candidate(j,k)||candidate(k,l)||candidate(l,j))selection.push(j,k,l);
  }
  const local=new T.BufferGeometry();
  local.setAttribute('position',points);local.setIndex(selection);
  const edges=new T.EdgesGeometry(local,rock?32:steps?39:beam?48:40);
  const coords=edges.attributes.position;
  const a=new T.Vector3(),b=new T.Vector3(),v=[],other=[],profile=[],ids=[];
  let seed=63472;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<coords.count;i+=2){
    a.fromBufferAttribute(coords,i);b.fromBufferAttribute(coords,i+1);
    const len=a.distanceTo(b);
    if(len<minimum)continue;
    if(rock&&(Math.min(a.y,b.y)<-3||len>5.8))continue;
    if(steps&&Math.abs(b.y-a.y)>.1)continue;
    if(uphill&&steps){
      // Drop most of the parallel edges. A few scuffs at one end of a
      // worn tread read better than outlining an entire pavement grid.
      if(len>2.8||rand()<(a.x< -12?.93:.67))continue;
      if(rand()<.5){const t=a.clone();a.copy(b);b.copy(t)}
      b.lerp(a,.16+.59*rand());
    }
    if(rand()<(rock?.31:steps?.44:beam?.15:.28))continue;
    // Skip the middle of long joints. Pick up one end on the dry brush.
    if(rock&&len>.67){
      if(rand()<.5){const t=a.clone();a.copy(b);b.copy(t)}
      b.lerp(a,Math.max(1.-1.92/len, .11+.60*rand()));
    }
    const radius=(rock?.026:beam?.008:.009)*(.63+rand()*.76);
    const base=v.length/3,load=.63+.37*rand(),bias=rand();
    for(const t of [0,1]){
      const p=t?b:a,q=t?a:b;
      for(const s of [-1,1]){
        v.push(p.x,p.y,p.z);other.push(q.x,q.y,q.z);
        profile.push(s,t,radius*(t?1.22-bias*.46:.76+bias*.46),load);
      }
    }
    ids.push(base,base+1,base+2,base+1,base+3,base+2);
  }
  edges.dispose();local.dispose();
  if(ids.length===0)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));
  g.setAttribute('endPoint',new T.Float32BufferAttribute(other,3));
  g.setAttribute('pen',new T.Float32BufferAttribute(profile,4));
  g.setIndex(ids);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{study,art:{value:art},power:{value:rock?.77:beam?.55:.47}},
    vertexShader:`
      uniform float study;
      attribute vec3 endPoint;
      attribute vec4 pen;
      varying vec3 xyz;
      varying vec3 fibre;
      void main(){
        if(study<1.5){gl_Position=vec4(2.,2.,2.,1.);return;}
        xyz=(modelMatrix*vec4(position,1.)).xyz;
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec4 q=modelViewMatrix*vec4(endPoint,1.);
        vec2 delta=q.xy*p.z-p.xy*q.z;
        vec2 axis=vec2(-delta.y,delta.x)/max(length(delta),.0001);
        float w=pen.z*(1.+.038*abs(p.z));
        p.xy+=axis*w*pen.x*(1.-2.*pen.y);
        p.z+=.004+w*.93;
        fibre=pen.xyw;
        ${uphill?'fibre.z*=1.-smoothstep(10.,22.,-p.z);':''}
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D art;
      uniform float power;
      varying vec3 xyz;
      varying vec3 fibre;
      void main(){
        vec2 uv=xyz.xy*vec2(.48,.68)+xyz.z*vec2(-.51,.38);
        float grain=texture2D(art,uv).b+.45*(texture2D(art,uv*5.8).b-.5);
        float taper=smoothstep(0.,.14,min(fibre.y,1.-fibre.y));
        float rake=texture2D(art,uv*1.8).b-.5;
        float point=1.-smoothstep(.06,1.,abs(fibre.x+.75*rake)+.45*(1.-taper)+.45*(.5-grain));
        float a=point*smoothstep(.28,.63,grain)*fibre.z*power;
        gl_FragColor=vec4(.030,.023,.028,a);
        #include <colorspace_fragment>
      }`
  });
  const line=new T.Mesh(g,mat);line.name='断笔 · '+mesh.name;
  line.raycast=()=>{};
  return line;
}
