import {lane,trail} from './route.js';

// The walking boundary stays in route.js. The soil continues under the
// steps, edge planting (up to 45 cm out) and the flanks of the boulders.
export function uphillGrade(n){
  return Math.max(0,Math.min(1.5,(n-6)*.375));
}

export function uphillBed(quad){
  // Pair the rows at the actual bends, so the road and its shoulders share
  // every edge. Darken the bank towards the rock and the bed under the treads.
  let previous;
  for(const n of [6,6.2,9.8,...trail.map(([north])=>north)]){
    const [l,r]=lane(n),h=uphillGrade(n);
    const underSteps=n>6&&n<10;
    const bed=h-(underSteps ? .035 : 0);
    const value=underSteps ? .55 : .97;
    const bank=h+.38*Math.min(1,(n-6)/2);
    const row=[
      [l-2,n,bank,.48],[l-.52,n,h,.75],[l-.15,n,bed,value],
      [r+.15,n,bed,value],[r+.52,n,h,.75],[r+2,n,bank,.48]
    ];
    if(previous)for(let i=1;i<row.length;i++){
      // The central span above the first flight uses pineBed’s shared mesh.
      if(i===3&&n>10)continue;
      const corners=[previous[i-1],previous[i],row[i],row[i-1]];
      quad(corners.map(([x,n,z])=>[x,n,z]),corners.map(p=>p[3]));
    }
    previous=row;
  }
}
