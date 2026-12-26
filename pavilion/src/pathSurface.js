// The stone stair from the inn stays where it was. The earth shoulders
// fan out after the last riser, then taper into two wider upper flights.
export const flightWidth=3.4;
export const lampSite={x:.15,n:35.87,r:.4};
export const pineSite={x:-1.72,n:36.03,r:.68};
export const trail=[[10,6,3],[12,5.3,5.1],[14,4.15,4.9],[16,4.35,4.7],
  [18,5.15,4.55],[20,5.85,4.4],[21.5,6,4.4],[23,6,flightWidth]];
export function lane(n) {
  const i=trail.findIndex(t=>t[0]>=n);
  if(n>23)return [6-flightWidth/2,6+flightWidth/2];
  if(i<=0)return [4.5,7.5];
  const [a,x,w]=trail[i-1], [b,y,v]=trail[i];
  const t=(n-a)/(b-a), c=x*(1-t)+t*y, s=(w*(1-t)+v*t)/2;
  return [c-s,c+s];
}

// The first curve peels off to the right at the lip of the stairs. A
// larger return radius keeps the far corner clear of the lamp and pine.
// Work in arc length so the cut slabs stay close in depth round both bends.
const entryRadius=2.75,exitRadius=4.68,angle=1.33,runIn=.51;
const radii=entryRadius+exitRadius;
const straight=(8-radii*(1-Math.cos(angle)))/Math.sin(angle);
const runOut=10-runIn-radii*Math.sin(angle)-straight*Math.cos(angle);
const length=runIn+radii*angle+straight+runOut;
export function courtLine(t){
  const enter=length*t<=runIn+entryRadius*angle+straight;
  const radius=enter?entryRadius:exitRadius,run=enter?runIn:runOut;
  const d=length*(enter?t:1-t),a=Math.max(0,Math.min(angle,(d-run)/radius));
  const u=Math.sin(a),v=Math.cos(a),extra=Math.max(0,d-run-radius*angle);
  const dx=radius*(1-v)+u*extra,dn=Math.min(run,d)+radius*u+v*extra;
  return {x:enter?6+dx:14-dx,n:enter?27+dn:37-dn,acrossX:v,acrossN:-u};
}

// One shared, gently undulating dirt bed under the flags and shoulders.
// The last metre eases into each stair. The pines and lantern keep their seats.
const {min,max,sin,cos,hypot,floor}=Math;
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const fade=n=>ease(min(n-10,23-n)/1.12)+ease(min(n-27,37-n)/1.12);
function relief(x,n){
  const pine=n<25;
  const [l,r]=pine?lane(n):[-4,16];
  const rim=ease(min(x-l,r-x)/.82);
  const mask=pine?rim:rim*ease(hypot(x-lampSite.x,n-lampSite.n)-lampSite.r)*ease(hypot(x-pineSite.x,n-pineSite.n)-pineSite.r);
  const wave=.049*sin(1.36*n-.75*x+.72*cos(x))+.036*cos(1.87*x+.34*n)
    +.019*sin(2.6*n+1.13*x)*cos(.8*n-.61*x);
  return fade(n)*mask*(.028+.74*wave);
}
function makeBed(start,end,level,cols){
  const road=start===10, rows=(end-start)*6, stride=cols+1;
  const bed=[],widths=[];
  for(let j=0;j<=rows;j++){
    const n=start+j/6,[a,b]=road?lane(n):[-4,16];
    const left=road?a-.15:a,step=(b-a+(road?.30:0))/cols;
    widths.push([left,step]);
    for(let i=0;i<=cols;i++){
      const x=left+i*step;
      const grit=.009*sin(4.2*x+n*.61)*cos(3.28*n-x)+.005*cos(6.5*x+2.84*n);
      const z=level+relief(x,n)+fade(n)*ease(min(x-a,b-x)/.52)*grit;
      bed.push([x,n,z]);
    }
  }
  // Interpolate the actual triangles, including trapezoids at changes in width.
  function sample(x,n,surface=bed){
    const f=(n-start)*6;
    if(f<=0||f>=rows)return level;
    const j=floor(f),v=f-j,[lo,w]=widths[j],[hi,W]=widths[j+1];
    const u=(x-lo-(hi-lo)*v)/(w+(W-w)*v);
    if(u<=0||u>=cols)return level;
    const i=floor(u),k=i+j*stride,h=surface[k][2],t=surface[k+stride+1][2];
    const delta=x-(lo+i*w)*(1-v)-(hi+(i+1)*W)*v;
    return h+(t-h)*v+(delta>0?delta/w*(surface[k+1][2]-h):delta/W*(t-surface[k+stride][2]));
  }
  function draw(earth){
    const base=earth.p.length/3;
    bed.forEach(([x,n,z],k)=>{
      const i=k%stride,j=floor(k/stride),a=base+k;
      const edge=max(0,1-min(i,cols-i,j,rows-j)/10);
      // Foot traffic has rubbed a broad patch of pale earth on the left.
      const open=road?0:ease((6.6-hypot(x-2.9,(n-31.6)*1.41))*.28);
      const shade=(road?.94:.84)+.17*open+.72*(z-level)+.048*sin(x*2.12+n*.96)*sin(n*2.61-.33*x)-.18*edge;
      earth.p.push(x,z,-n);
      earth.c.push(.87*shade,.83*shade,.802*shade);
      earth.wear.push(.5,.5);
      if(j<rows&&i<cols)earth.idx.push(a,a+1,a+stride+1,a,a+stride+1,a+stride);
    });
  }
  // Smooth only the body support field, once at load time. The actual
  // mesh remains the reference for shoe placement and contact shadows.
  function support(){
    const heights=bed.map(([x,n])=>trailContact(x,n));
    const smooth=bed.map(([x,n,z],k)=>{
      if(k<stride||k>=bed.length-stride||k%stride===0||k%stride===cols)return [x,n,z];
      const row=i=>heights[i-1]+2*heights[i]+heights[i+1];
      return [x,n,(row(k-stride)+2*row(k)+row(k+stride))/16];
    });
    return (x,n)=>sample(x,n,smooth);
  }
  return {sample,draw,level,support};
}
export const pineBed=makeBed(10,23,1.5,32),courtBed=makeBed(27,37,3,120);

// Each cross joint can lean along the trail. Two neighbouring courses
// share that line, but the lengthwise joints start and finish independently.
export const flags=[];
const strips=Array.from({length:38},()=>[]);
function lay(bed,count,seed){
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const vary=s=>(rand()*2-1)*s;
  const court=bed===courtBed;

  function section(j){
    const end=j===0||j===count,t=(j+(end?0:vary(.125)))/count;
    const n=10+13*t,[a,b]=lane(n);
    const {x,n:north,acrossX:u,acrossN:v}=court?courtLine(t):{x:(a+b)/2,n,acrossX:1,acrossN:0};
    const w=court?flightWidth/2-.27*sin(t*Math.PI):j===0?1.5:j===count?flightWidth/2:1.37+.11*cos(t*6.28);
    const skew=end?0:vary(.12),l=-w+(end?0:vary(.17)),r=w+(end?0:vary(.17));
    return f=>{
      const d=l+(r-l)*f,offset=skew*(f*2-1);
      return [x+u*d-v*offset,north+v*d+u*offset];
    };
  }
  let front=section(0);
  for(let j=1;j<=count;j++){
    const back=section(j),roll=rand();
    const cuts=roll<.27?[0,.49+vary(.12),1]:roll<.9?[0,.309+vary(.086),.672+vary(.088),1]:[0,.23,.46,.74,1];
    let left=[front(0),back(0)];
    for(let k=1;k<cuts.length;k++){
      const last=k===cuts.length-1,drift=last?0:vary(.041);
      const right=[front(cuts[k]-drift),back(cuts[k]+drift)];
      const points=[left[0],right[0],right[1],left[1]];
      left=right;
      const side=k===1?-1:last?1:0;
      const [cx,cn]=points.reduce(([x,n],q)=>[x+q[0]/4,n+q[1]/4],[0,0]);
      // A stone settles as one piece. Fit its plane to the broad slope
      // before adding a small independent pitch, roll and exposed height.
      const sx=(relief(cx+.4,cn)-relief(cx-.4,cn))/.8+vary(.033);
      const sn=(relief(cx,cn+.4)-relief(cx,cn-.4))/.8+vary(.04);
      const lift=.033+vary(.013)-(side?.006:0);
      // Keep high corners from projecting like little steps on a hollow.
      const limit=min(...points.map(([x,n])=>bed.sample(x,n)+.076-sx*(x-cx)-sn*(n-cn)));
      const z=min(bed.level+relief(cx,cn)+lift,limit);
      const border=j===1||j===count;
      const topAt=(x,n)=>bed.level+(z-bed.level+sx*(x-cx)+sn*(n-cn))*(border?min(1,fade(n)*1.75):1);
      const rim=[],top=[],outer=[];
      const gap=.018+.023*rand(),bevel=gap+.036+.029*rand();
      for(let i=0;i<4;i++){
        const [x,n]=points[i],outside=side<0?(i===0||i===3):side>0&&(i===1||i===2);
        const loss=.026+rand()*.063+(outside?.23:.105)*rand()**2;
        for(const direction of [-1,1]){
          const [u,v]=points[(i+4+direction)%4];
          const t=min(.28,loss*(1+vary(.54))/hypot(u-x,v-n));
          const px=x+t*(u-x),pn=n+t*(v-n);
          const fall=.008+rand()*.013;
          const at=f=>[px+(cx-px)*f,pn+(cn-pn)*f];
          const [rx,rn]=at(gap),[tx,tn]=at(bevel);
          rim.push([rx,rn,topAt(rx,rn)-fall]);
          top.push([tx,tn,topAt(tx,tn)]);
          outer.push(outside);
        }
      }
      const flag={rim,top,outer,side,topAt,cx,cn};
      flags.push(flag);
      const north=rim.map(p=>p[1]);
      for(let i=floor(min(...north));i<=floor(max(...north));i++)strips[i].push(flag);
    }
    front=back;
  }
}
lay(pineBed,19,6225);
lay(courtBed,22,4691);

// Use the same triangle fans and bevels for contact as for drawing. Indexing
// by metre keeps the per-foot query local, even at the hairpin.
function triangle(a,b,c,x,n){
  const dx=x-a[0],dn=n-a[1],u=b[0]-a[0],v=b[1]-a[1],w=c[0]-a[0],t=c[1]-a[1];
  const det=u*t-v*w;
  if(det<1e-10)return -Infinity;
  const s=(dx*t-dn*w)/det,r=(dn*u-dx*v)/det;
  return s>=0&&r>=0&&s+r<=1?a[2]+s*(b[2]-a[2])+r*(c[2]-a[2]):-Infinity;
}
for(const f of flags){
  const xs=f.rim.map(p=>p[0]),ns=f.rim.map(p=>p[1]);
  f.x0=min(...xs);f.x1=max(...xs);f.n0=min(...ns);f.n1=max(...ns);
}
export function trailContact(x,n){
  let h=(n<25?pineBed:courtBed).sample(x,n);
  for(const f of strips[floor(n)]){
    if(x<f.x0||x>f.x1||n<f.n0||n>f.n1)continue;
    const {top,rim}=f;
    for(let i=2;i<top.length;i++){
      const y=triangle(top[0],top[i-1],top[i],x,n);
      if(y!==-Infinity)return max(h,y);
    }
    for(let i=0;i<rim.length;i++){
      const j=(i+1)%rim.length;
      h=max(h,triangle(rim[i],rim[j],top[j],x,n),triangle(rim[i],top[j],top[i],x,n));
    }
  }
  return h;
}
const roadSupport=pineBed.support(),courtSupport=courtBed.support();
export function trailBody(x,n){
  return (n<25?roadSupport:courtSupport)(x,n);
}
