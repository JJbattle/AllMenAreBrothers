import {landings,flights} from './descent.js';
// Rock below the walking surface. Closed contours deliberately overlap the
// separate boulders, so a high camera can look back through their gaps.
export function terraceSkirt(crags, stone, random){
  function sweep(anchors, layers, tint){
    const border=[];
    for(let i=0;i<anchors.length;i++){
      const [x,n,z]=anchors[i],[X,N,Z]=anchors[(i+1)%anchors.length];
      const count=Math.ceil(Math.hypot(x-X,n-N)/.67);
      for(let j=0;j<count;j++){
        const t=j/count;
        border.push([x+(X-x)*t,n+(N-n)*t,z+(Z-z)*t,random()-.5]);
      }
    }
    let prev;
    for(const [depth,out,intensity] of layers) {
      const ring=border.map(([x,n,z,k],i)=>{
        const a=border[(i+border.length-1)%border.length],b=border[(i+1)%border.length];
        const dx=b[0]-a[0],dn=b[1]-a[1],d=Math.hypot(dx,dn);
        const reach=out*(1+.34*k+.18*Math.sin(n*1.6+x*.5)+.12*random());
        return [x+reach*dn/d,n-reach*dx/d,z-depth*(1+.06*k+.06*random())];
      });
      if(prev){
        for(let j=0;j<ring.length;j++){
          const m=(j+1)%ring.length;
          const color=stone(tint,intensity*(.97+.17*border[j][3]));
          const top=color.clone().multiplyScalar(.88);
          crags.face([ring[j],ring[m],prev[m],prev[j]],[color,color,top,top]);
        }
      }
      prev=ring;
    }
    crags.face(prev,stone(tint,.64),true);
  }
  // Exact terrace dimensions, with a tucked lip behind the perimeter blocks.
  sweep([[-7,-5,0],[7.5,-5,0],[7.5,6,0],[-7,6,0]],
    [[0,0,1],[.21,.014,.83],[.59,.21,.91],[1.2,1.13,1],[2.6,1.82,.81],
    [4.6,2.66,.76],[7.5,4.78,.81],[12,6.41,.87],[20,12,.91],[34,23,.96]],0xd6dbdc);
  // The lower road is supported along both sides to its last visible tread.
  sweep([[-6.65,-9,-1.5],[-3.35,-9,-1.5],[-3.35,-4.9,-.02],[-6.65,-4.9,-.02]],
    [[.045,0,1],[.39,.028,.71],[1.48,.51,.94],[3.8,1.7,.81],[8,3,.81],[15,6,.84]],0xcdd1cc);
  // A second shelf carries the landing and the descending traverse.
  const bank=[[.05,0,1],[.69,.12,.85],[2.3,.55,.87],[5,1.93,.77],[10,4.6,.83],[20,9,.96]];
  function shelf(x,n,w,l,sw,se,nw,ne){
    const corners=[[x-.13,n-.13,sw],[x+w+.13,n-.13,se],[x+w+.13,n+l+.13,ne],[x-.13,n+l+.13,nw]];
    sweep(corners,bank,0xcdd1cc);
    // A dark bed below the joints keeps light out between the flagstones.
    crags.face(corners.map(([u,v,h])=>[u,v,h-.26]),stone(0x797777,.72));
  }
  for(const [x,n,z] of landings)shelf(x,n,3,3,z,z,z,z);
  for(const [x,n,z,count,dir] of flights){
    const span=count*.4,bottom=z-count*.15;
    if(dir==='E')shelf(x,n,span,3,z,bottom,z,bottom);
    else shelf(x,n-span,3,span,bottom,bottom,z,z);
  }
}
