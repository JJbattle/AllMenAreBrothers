import * as T from 'three';

// Hip roof made as four matching sheets. The pan and cap tiles are one
// corrugated mesh per pitch, so an uphill view never sees daylight through it.
// (w,d) are half-spans, R is half the length of the main ridge.
const {PI,cos,sin,abs,max,min}=Math;
const wood=0,stone=1,tile=2;
const sides=[-1,1];
const slate=0x96999b,smoke=0x655d56,ash=0xb6b3ab,cap=0xcac2b3;
export function hipRoof({vert,quad,pane,triangle,strut,rand},w,d,z,eave,rise,R,sweep,lod){
  const scale=lod===0?1.68:lod===1?.814:1;
  const H=(t,k)=>eave+rise*t*(.43+.57*t)+sweep*(1-t)**2*abs(k)**5;
  const rib=(pts,size,colour,dy=0)=>{
    const seg=lod===2?6:4;
    const stride=lod===2?1:2;
    let a=new T.Vector3();
    for(let i=0;i<pts.length;i+=stride){
      const p=new T.Vector3(...pts[i]);
      const tangent=new T.Vector3(...pts[min(pts.length-1,i+1)])
        .sub(new T.Vector3(...pts[max(0,i-1)])).normalize();
      if(i===0)a.crossVectors(tangent,new T.Vector3(0,1,0)).normalize();
      const b=new T.Vector3().crossVectors(tangent,a).normalize();
      a.crossVectors(b,tangent).normalize();
      const r=typeof size==='function'?size(i):size;
      for(let j=0;j<seg;j++){
        const th=2*PI*j/seg;
        const q=p.clone().addScaledVector(a,cos(th)*r).addScaledVector(b,sin(th)*r);
        q.y+=dy;
        const m=vert(stone,q.toArray(),j/seg,i*.086,colour);
        if(i){
          const n=j===seg-1?m-j:m+1;
          quad(stone,m-seg,n-seg,n,m);
        }
      }
    }
  };
  for(const s of sides)for(const long of [true,false]){
    const span=long?w:d;
    // Only parts visible at eye level carry fully articulated tile ends.
    const detail=lod===2&&long&&(s===1||d<4);
    const simple=lod===0||(!detail&&long&&s===-1);
    const n=2*Math.ceil(span/(detail?.246:simple?.45:.319));
    const rows=detail?6:simple?3:4;
    const tiles=Array.from({length:n},()=>.88+.23*rand());
    const point=(k,t,h=0,p=0)=>{
      const y=H(t,k)+h,u=w-(w-R)*t,v=d*(1-t);
      return long?[k*u,y,z+s*(v+p)]:[s*(u+p),y,z+k*v];
    };
    // Seal the underside to both the fascia and the rafter ends.
    const bands=detail?16:10;
    for(let i=0;i<bands;i++){
      const a=2*i/bands-1,b=2*(i+1)/bands-1;
      for(let j=0;j<2;j++){
        const A=j*.5,B=(j+1)*.5;
        const underside=(k,t)=>point(k,t,-.124*scale);
        pane(wood,underside(a,A),underside(b,A),underside(b,B),underside(a,B),0x714b3b,.43,.75);
      }
      strut(wood,point(a,0,-.178*scale,-.048),point(b,0,-.178*scale,-.048),
        .168*scale,.168*scale,0xa76850);
      if(!simple)strut(wood,point(a,0,-.214*scale,.037),point(b,0,-.214*scale,.037),
        .019*scale,.039*scale,0xe0a879);
    }
    const profile=detail?[[0,.065,1.15],[.193,.021,.709],[.42,-.011,.89],[.81,.021,.77]]:
      simple?[[0,.059,1.115],[.53,0,.825]]:[[0,.062,1.13],[.232,.006,.746],[.783,.006,.87]];
    const stride=n*profile.length+1;
    // Slightly wavering kiln-gray ridges above the darker flat pans.
    for(let j=-1;j<=rows;j++){
      const t=max(0,j)/rows;
      for(let i=0;i<=n;i++)for(let a=0;a<profile.length;a++){
        if(i===n&&a)continue;
        const [f,v,tone]=profile[a],q=i+f,k=2*q/n-1;
        const y=v*scale*(long?1:1-t);
        const p=point(k,t,j<0?-.125*scale:y,j<0?.04:.054*(1-t));
        const u=vert(tile,p,q/27,.114+t*d*.201,j<0?0x716961:slate,tone*tiles[min(i,n-1)]);
        if(j>=0&&q>0)quad(tile,u-stride-1,u-stride,u,u-1);
      }
    }
    if(!simple){
      for(let i=1;i<n;i++){
        const k=2*i/n-1;
        // Exposed rectangular rafter and nail at the foot of every other roll.
        if(i%(detail?1:3)===0){
          strut(wood,point(k,0,-.253*scale,-.146),point(k*.96,.357,-.257*scale),
            .079*scale,.102*scale,i%3?0x945f4c:0xbc846c);
        }
        if(!detail)continue;
        const center=vert(tile,point(k,0,-.008,.121),.51,.44,0x626060);
        const r=(.069+rand()*.007)*scale;
        for(let l=0;l<=8;l++){
          const a=PI*l*.25;
          const u=vert(tile,point(k+r*cos(a)/span,0,-.007+r*sin(a),.098),.39,.54,
            0xd4cab7,1-.34*sin(a));
          if(l>0)triangle(tile,center,u-1,u);
        }
      }
    }
  }
  // One continuous cap masks the seam where the two slopes meet.
  for(const i of sides)for(const j of sides){
    const path=Array.from({length:13},(_,k)=>{
      const t=k/12;
      return [(w-(w-R)*t)*i,H(t,1)+.129*scale,z+d*(1-t)*j];
    });
    rib(path,.133*scale,smoke,-.046*scale);
    if(lod===2)rib(path,.091*scale,cap,.067*scale);
    const [x,y,Z]=path[0];
    const horn=Array.from({length:7},(_,k)=>{
      const a=k/6;
      return [x+.194*i*scale*Math.sin(a*1.8),y+scale*(.05+.437*a),Z+.174*j*scale*Math.sin(a*1.8)];
    });
    rib(horn,k=>(.142-.019*k)*scale,ash);
    if(lod===2){
      for(let k=2;k<7;k+=2){
        const [x,y,z]=path[k];
        strut(stone,[x,y+.11,z],[x-.057*i,y+.253,z-.057*j],.066,.106,ash);
      }
    }
  }
  // The inward-turning tails are silhouettes against the sky. The light
  // outline follows both cheeks of the stepped ridge, including the curl.
  const ridge=Array.from({length:21},(_,i)=>{
    const k=i/10-1;
    return [k*R,eave+rise+(.093+.109*k**6)*scale,z];
  });
  rib(ridge,.173*scale,smoke);
  rib(ridge,.112*scale,cap,.141*scale);
  if(lod===2)rib(ridge,.077*scale,slate,.224*scale);
  for(const s of sides){
    const path=new T.CatmullRomCurve3([
      [-.22,.115],[.016,.294],[.113,.552],[.013,.778],[-.259,.849],[-.385,.737],[-.302,.663]
    ].map(([x,y])=>new T.Vector3(s*(R+x*scale),eave+rise+y*scale,z))).getPoints(14);
    const pts=path.map(p=>p.toArray());
    rib(pts,k=>(.205-.011*k)*scale,ash);
    if(lod===2)for(const side of sides){
      const trace=pts.map(([x,y,Z],k)=>[x,y,Z+side*(.186-.011*k)*scale]);
      rib(trace,.027*scale,cap);
    }
  }
}
