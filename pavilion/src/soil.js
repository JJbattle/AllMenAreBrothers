// Heights are metres. One continuous sheet under the entire wine terrace.
// Its shared vertices give smooth lighting. The two triangles in each cell
// are also the source of truth for picking, footsteps and contact shadows.
const west=-7,south=-5,perMetre=6,nx=87,ny=66,stride=nx+1;
const z=new Float32Array(stride*(ny+1));
const {min,max,hypot,exp,sin,cos,floor}=Math;
const smooth=t=>t<0?0:t>1?1:t*t*(3-2*t);
function profile(x,n){
  // Keep the plinth, drinking bench and jar level. Feather into the worn
  // paving at the rim, with a flush edge on the two flights of stairs.
  const rim=min((x+6.26)/1.65,(7.5-x)/1.05,(n+4.65)/1.12,(5.6-n)/1.18);
  const base=hypot(max(-5.65-x,x+1.16,0),max(-1.28-n,n-4.75,0));
  const mask=smooth(rim)*smooth(base/1.25);
  if(!mask)return 0;
  // Unequal shoulders, exposed ribs and two shallow hollows straddling
  // the diagonal line of foot traffic between the stair mouths.
  function swell(u,v,a,b,lean){
    const dx=x-u,dn=n-v;
    return exp(-((dx/a)**2+((dn-lean*dx)/b)**2));
  }
  let h=.108*swell(1.1,-2.15,2.28,.86,.23)+.111*swell(5.32,-.89,1.66,1.07,-.28)
    +.143*swell(6.15,2.16,1.01,1.26,.38)+.104*swell(1.25,4,1.96,.82,-.37)
    +.062*swell(-2.55,-3.25,1.41,.65,-.22)+.059*swell(.33,.95,1.27,.95,.45)
    -.049*swell(3.13,1.43,1.63,.97,.57)-.036*swell(.12,-.77,1.51,.82,.23);
  h+=.017*sin(2.31*n+.54*x+cos(1.35*x))+.011*cos(3.24*x-.96*n+sin(2.6*n));
  h+=.007*sin(5.73*n+2.1*x)*cos(3.74*x-n)+.004*sin(8.45*x-4.34*n+.8*sin(1.2*n));
  return .54*h*mask;
}
for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)
  z[j*stride+i]=profile(west+i/perMetre,south+j/perMetre);

export function soilHeight(x,n){
  const u=(x-west)*perMetre,v=(n-south)*perMetre;
  if(u<=0||v<=0||u>=nx||v>=ny)return 0;
  const i=floor(u),j=floor(v),k=i+j*stride,dx=u-i,dn=v-j;
  const a=z[k],b=z[k+1],c=z[k+stride],d=z[k+stride+1];
  return dx>dn?a+(b-a)*dx+(d-b)*dn:a+(c-a)*dn+(d-c)*dx;
}
export function terraceSoil(batch){
  const start=batch.p.length/3;
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const k=j*stride+i,h=z[k];
    const lap=i>0&&j>0&&i<nx&&j<ny?(z[k-1]+z[k+1]+z[k-stride]+z[k+stride])*.25-h:0;
    const v=1+max(-.138,min(.09,h*.68-lap*6.3));
    batch.p.push(west+i/perMetre,h,-south-j/perMetre);
    batch.c.push(.906*v,.914*v,.948*v);
    batch.wear.push(.5,.5);
    if(i<nx&&j<ny){
      const a=start+k;
      batch.idx.push(a,a+1,a+stride+1,a,a+stride+1,a+stride);
    }
  }
}

// A few buried flakes along the lips of the worn dirt. Keep the feet of
// the stairs and the centre of the practice area free of loose stones.
export function stoneFlakes(paving,ground,random,mul){
  function chip(x,n,r,angle){
    const ring=[],a=cos(angle),b=sin(angle),tint=.76+random()*.34;
    for(const [u,v] of [[-1,-.17],[-.52,-.43],[.69,-.36],[1,.05],[.25,.54],[-.74,.35]]){
      const du=r*(u+.26*random()),dv=r*(v+.22*random());
      const X=x+a*du-b*dv,N=n+a*dv+b*du;
      ring.push([X,N,soilHeight(X,N)+r*(.07+.085*u+.04*random())]);
    }
    const foot=ring.map(([u,v,h])=>[x+(u-x)*1.12,n+(v-n)*1.12,h-r*.21]);
    paving.connect(foot,ring,mul(0xb7a494,tint));
    paving.face(ring,mul(0xe4d7c3,tint));
    ground.stain(x,n,1.75*r,.97*r,.64,'0,255,255',angle);
  }
  for(const [x,n,r,a] of [[1.4,-2.15,.15,.32],[2.26,-1.93,.067,.04],[4.96,-1.24,.11,-.36],
    [5.32,-1.12,.077,.2],[6.52,1.75,.15,.5],[6.68,2.64,.11,.14],
    [1.62,4.07,.125,-.29],[-2,-3.48,.095,.3],[-.49,.96,.075,-.45]]){
    chip(x,n,r,a);
    for(let k=0;k<5;k++){
      const d=r*(1.2+random()*2.6)*(k%2?1:-1);
      chip(x+cos(a)*d,n+sin(a)*d+r*(random()-.54)*1.7,r*(.11+.33*random()),a+random()-.5);
    }
  }
}
