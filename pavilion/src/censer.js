// Full-size courtyard tripod. Work in metres above the flagstones.
// The lip and the shoulder meet the impact arc of the grey-robed stage.
import * as T from 'three';

const {sin,cos,PI}=Math,turn=2*PI;
const dark=0x303c3c,bronze=0x566967,green=0x788b82,brass=0xb49162,gilt=0xd7b379;
const soot=0x312b2b,shadow=0x493829,ash=0xbeb4a3;
export const incenseTips=[[-.115,2.01,.025],[.002,2.085,-.014],[.118,1.978,.014]];

export function makeCenser({vessel,oval,cord,loft,within,cut}){
  // Let the stone break along a few broad facets. Vary the two bevels
  // independently to keep the silhouette chipped against the paving.
  const circle=(r,y,tone=1,n=56)=>Array.from({length:n},(_,j)=>{
    const a=j*turn/n;
    return [r*sin(a),y,r*cos(a),tone*(1+.032*cos(5*a+y*6)+.019*sin(11*a))];
  });
  const stone=(r,y,tone,chip)=>circle(r,y,tone,38).map(([x,h,z,c],i)=>{
    const d=chip*(.56+.24*sin(5.4*i)+.2*cos(i*2));
    return [x*(1-d),h-d*.39,z*(1-d),c*(.94+.11*sin(i*21.2))];
  });
  loft(0xc5b6a5,[stone(.87,-.04,.48,.02),stone(.902,.041,.68,.008),
    stone(.896,.159,.91,.049),stone(.864,.182,1.08,.013),circle(.795,.182,1.1,38)]);
  for(let i=0;i<9;i++)within(0,0,0,0,turn*i/9+.16*sin(i*43),()=>{
    cord(0x847662,[[-.02,.008,.896,.005],[.006,.082,.892,.009],[.026,.156,.88,.005],[.029,.18,.842,.002]],5);
  });
  const plinth=cut();plinth.name='香炉石座';

  // One lion mask at each knee. Offset the front leg a little as in the
  // entry painting so all three feet can be read from the gate.
  for(let i=0;i<3;i++)within(0,0,0,0,turn*i/3-.12,()=>{
    vessel(bronze,0,0,.46,[[.182,.121,.101,.48],[.206,.125,.108,.72],
      [.269,.121,.105,.95],[.302,.084,.083,.8,0,-.009],[.408,.092,.089,.9,0,-.022],
      [.598,.133,.128,1,0,-.049],[.694,.144,.155,.94,0,-.065],[.811,.103,.12,.73,0,-.06]],14);
    for(const s of [-1,0,1]){
      oval(dark,.071*s,.227,.535-.018*Math.abs(s),.042,.042,.049,8);
      cord(brass,[[.062*s,.267,.536,.009],[.049*s,.381,.523,.007],[.067*s,.523,.532,.013]],5);
    }
    vessel(brass,0,.278,.454,[[0,.104,.102,.64],[.013,.11,.104],[.03,.093,.091,1.1]],14);
    oval(dark,0,.644,.502,.147,.164,.086,14);
    for(const s of [-1,1]){
      oval(brass,s*.096,.691,.564,.054,.073,.042);
      oval(green,s*.081,.674,.592,.044,.049,.03);
      cord(gilt,[[0,.654,.598,.013],[s*.045,.691,.61,.025],[s*.094,.67,.608,.016],[s*.11,.624,.589,.006]],6);
      oval(shadow,s*.049,.644,.604,.027,.021,.013);
      oval(gilt,s*.05,.645,.617,.011,.01,.008,6);
      cord(brass,[[s*.117,.626,.566,.013],[s*.095,.559,.578,.021],[s*.054,.528,.577,.01]],6);
    }
    oval(brass,0,.591,.604,.066,.049,.037,10);
    oval(dark,0,.603,.629,.041,.019,.025,8);
    oval(brass,0,.536,.568,.049,.021,.027);
  });

  // Open sections. Capping a decorative band would seal the hollow casting
  // with a disc, particularly conspicuous when it lies on its side.
  function lathe(col,rows){loft(col,rows.map(row=>circle(...row)),false)}
  function band(y,r,h,col=brass){
    lathe(col,[[r-.028,y,.49],[r-.005,y+.004,.64],[r,y+.34*h,.95],
      [r,y+.8*h,1.08],[r-.008,y+h,1.3],[r-.033,y+h,1.04]]);
  }
  vessel(dark,0,0,0,[[.563,.269,.269,.56],[.596,.384,.384,.71]],40);
  lathe(bronze,[[.351,.585,.52],[.502,.651,.68],[.619,.743,.8],
    [.692,.837,.88],[.737,.948,.98],[.748,1.029,1.05],[.744,1.117,1.11],
    [.725,1.199,1.08],[.68,1.249,1.02],[.62,1.284,.75],[.611,1.31,.65],
    [.614,1.389,.92],[.646,1.457,.78],[.692,1.5,1.08]]);
  band(.949,.757,.042);band(1.238,.712,.033);band(1.298,.631,.014,dark);
  band(1.416,.656,.026,dark);
  lathe(brass,[[.633,1.438,.51],[.718,1.455,.67],[.733,1.472,.78],
    [.734,1.512,1.05],[.719,1.532,1.34],[.635,1.532,1.05],[.613,1.512,.79],[.609,1.465,.59]]);
  lathe(soot,[[.613,1.509,.92],[.576,1.403,.68],[.565,1.308,.61],
    [.616,1.185,.74],[.66,1.064,.83],[.633,.918,.72],[.501,.78,.62],[.342,.705,.54],[.01,.682,.49]]);
  vessel(soot,0,0,0,[[.658,.11],[.69,.104]],12);
  for(const h of [1.26,1.361])band(h,h<1.3?.595:.583,.012,shadow);

  // Low, tapered cloud and leaf scrolls, with space between runs of gilding.
  for(let i=0;i<9;i++)within(0,0,0,0,turn*i/9,()=>{
    function scroll(points,r){
      cord(brass,points.map(([a,y,w=1])=>{
        const d=.749-.31*(y-1.028)**2-.55*Math.max(0,y-1.137)**1.36;
        return [d*sin(a),y,d*cos(a),r*w];
      }),6);
    }
    scroll([[-.314,1.087,.18],[-.25,1.112,.5],[-.177,1.176],[-.083,1.184],
      [-.025,1.139],[.012,1.092,.9],[.085,1.053],[.163,1.057],[.205,1.096],
      [.176,1.135,.96],[.122,1.131,.62],[.117,1.104,.21]],.014);
    scroll([[-.041,1.153,.25],[-.061,1.103,.53],[-.122,1.07],[-.179,1.09],
      [-.151,1.124,.81],[-.116,1.111,.19]],.012);
    scroll([[.037,1.075,.17],[.039,1.114],[.071,1.167,1.44],[.153,1.199,.22]],.012);
    scroll([[.2,1.08,.16],[.209,1.145],[.261,1.178,1.38],[.321,1.167,.15]],.014);
    oval(gilt,0,1.363,.62,.018,.018,.012,7);
    oval(brass,0,.97,.755,.012,.012,.009,6);
    for(const s of [-1,1])cord(dark,[[.017*s,.673,.532,.003],
      [.099*s,.748,.611,.01],[.14*s,.85,.688,.014],[.146*s,.946,.724,.004]],6);
  });

  // Rectangular bridge handles with a bevelled face and a darker reveal.
  for(const s of [-1,1]){
    const path=[[.64,1.124],[.838,1.192],[.872,1.214],[.883,1.267],
      [.938,1.708],[.928,1.75],[.889,1.769],[.666,1.769],
      [.628,1.75],[.612,1.719],[.573,1.51]];
    const sweep=(col,section)=>loft(col,path.map(([x,y],i)=>{
      const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
      const dx=s*(b[0]-a[0]),dy=b[1]-a[1],d=Math.hypot(dx,dy);
      return section.map(([u,z,v])=>[s*x+u*dy/d,y-u*dx/d,z,v]);
    }));
    sweep(dark,[[-.052,-.081,.8],[.052,-.081,1.1],[.068,-.061,1.22],[.068,.061,1.16],
      [.052,.081,1.14],[-.052,.081,1.03],[-.068,.061,.85],[-.068,-.061,.68]]);
    for(const f of [-1,1])sweep(brass,[[-.054,.08*f,.69],[.054,.08*f,.8],[.04,.093*f,1.26],[-.04,.093*f,.96]]);
    for(const h of [1.304,1.705])oval(gilt,s*(h<1.4?.889:.932),h,.094,.019,.017,.011,8);
  }
  const body=cut();body.geometry.computeBoundingBox();

  // The loose ash in the bowl and the three live sticks leave it together.
  vessel(ash,0,0,0,[[1.335,.552,.552,.61],[1.414,.576,.576,.86],[1.434,.39,.39,1],[1.443,.14]],40);
  for(const [x,y,z] of incenseTips){
    cord(0x793e29,[[x*.67,1.411,0,.011],[x,y,z,.009]],7);
    cord(0xf18d41,[[x,y-.018,z,.012],[x,y,z,.009]],6);
    oval(0xc2b9af,x,y+.006,z,.01,.012,.01,6);
  }
  const sticks=cut();sticks.name='线香';

  // Tilt the open rim towards the return camera. Project the entire casting,
  // including both handles, to determine its contact with the ground.
  const yaw=1.18;
  const fallen=new T.Quaternion().setFromEuler(new T.Euler(PI/2,yaw,0,'YXZ'))
    .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-.793));
  const p=new T.Vector3(),positions=body.geometry.attributes.position;
  let low=Infinity,edge=Infinity;
  for(let i=0;i<positions.count;i++){
    p.fromBufferAttribute(positions,i).applyQuaternion(fallen);
    low=Math.min(low,p.y);edge=Math.min(edge,p.x);
  }
  const rest=new T.Vector3(.939-edge,.013-low,-.365);
  within(rest.x,0,rest.z,0,yaw,()=>{
    // Continuous spill from the lip to the thin, scattered tail.
    // A sloping fan runs out of the dark recess. The underside stays
    // below the paving while the far end thins into individual flecks.
    loft(0xb1a599,Array.from({length:24},(_,i)=>{
      const t=i/23,h=.19*(1-t)**2.6+.015,w=.12+.24*sin(PI*t)+.04*cos(13*t);
      return Array.from({length:18},(_,j)=>{
        const a=turn*j/18,f=.8+.17*sin(i*11+j*17)+.1*cos(i*5-j*4);
        return [w*cos(a)*(.65+.44*f)+.04*sin(t*11),.009+h*sin(a)*(.78+.27*f),
          1.11+t*1.37+.06*cos(j*5)*t,f];
      });
    }));
    for(let i=0;i<130;i++){
      const t=(i*31%131)/131,r=.006+.029*(1-t);
      const x=(.27+.52*t)*cos(2.76*i),z=1.5+1.34*t;
      const h=.017+.15*(1-t)**3*Math.max(0,1-x*x*7);
      oval(i%5?ash:0x746557,x,h,z,r,r*.44,r*.83,5);
    }
    for(const [x,z,a] of [[-.3,2.06,-.61],[.36,2.01,.78],[.04,2.27,.72]])
      cord(0x81402d,[[x,.041,z,.012],[x+.52*sin(a),.027,z+.52*cos(a),.01]],7);
  });
  const spill=cut();spill.name='散香';
  const item=new T.Group();item.name='首院 · 炉台';
  item.add(plinth,body,sticks,spill);
  item.position.set(-2.2,0,-11);
  item.topple=down=>{
    sticks.visible=!down;spill.visible=down;
    if(down){body.quaternion.copy(fallen);body.position.copy(rest)}
    else{body.quaternion.identity();body.position.set(0,0,0)}
  };
  item.topple(false);
  return item;
}
