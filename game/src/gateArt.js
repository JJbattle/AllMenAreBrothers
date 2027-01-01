// The gate pair retain their closed/open mouths. Borrow the sword and
// ceremonial parasol as props in the drunken vision, not as a new enemy type.
// All dimensions are in the existing double-handed rig's local metres.
const {sin,cos,PI}=Math;
const gold=0xb68444, light=0xe0bd7c, recess=0x614332, cinnabar=0x973f2e,
      teal=0x385451, ink=0x332b29;
const radial=(a,y,r)=>[sin(a)*r,y,cos(a)*r];

export function guardianWeapon(g,p){
  const {loft,band,oval,stroke}=g;
  const h=p.blue?.326:1.08;
  loft(ink,[[-.295,.002],[-.273,.034],[h,.034],[h+.006,.001]]);
  for(let i=0;i<10;i++)band(i%2?0x714534:0x56352d,-.251+i*.052,.032,.032,.035,.011);
  for(const y of [-.268,-.123,.128,.258])band(gold,y,.036,.036,.013);
  loft(gold,[[-.36,.002],[-.337,.037],[-.313,.057],[-.281,.062],[-.266,.036]],10);
  band(light,-.305,.058,.058,.01);
  oval(p.blue?teal:cinnabar,0,-.334,0,.029,.025,.029);
  if(p.blue)sword(g);
  else parasol(g);
}

function sword({loft,stroke,oval}){
  // Cloud shoulders and a lotus on either cheek of the guard.
  loft(gold,[[.268,.039,.038],[.30,.076,.051],[.325,.155,.043],
    [.341,.17,.032],[.35,.119,.034],[.362,.081,.029]],16);
  for(const s of [-1,1]){
    stroke(gold,[[s*.055,.326,0],[s*.118,.323,0],[s*.169,.347,0],
      [s*.16,.383,0],[s*.136,.384,0],[s*.137,.365,0]],[.031,.023,.019,.014,.01,.004],8);
    oval(recess,0,.326,.044*s,.052,.055,.013);
    oval(light,0,.326,.056*s,.042,.046,.01);
    oval(teal,0,.326,.062*s,.025,.031,.012);
    for(const d of [-1,1])stroke(light,[[d*.032,.313,.053*s],[d*.085,.332,.042*s],
      [d*.127,.341,.034*s],[d*.16,.359,.016*s]],[.004,.008,.006,.002]);
  }
  // Distinct planes along both bevels keep the edge visible against mist.
  // The cutting belly passes the previous strike anchor at .68.
  const rows=[[.348,.081,.022],[.395,.088,.025],[.672,.073,.02],
    [.807,.055,.016],[.895,.024,.008],[.938,.0005,.0005]];
  for(let i=0;i<4;i++)loft([0x95aeae,0x667e81,0x819999,0xbcc9c0][i],rows,1,0,[i*PI/2,(i+1)*PI/2]);
  for(const s of [-1,1]){
    stroke(0xeef1db,rows.map(([y,w])=>[s*w,y,0]),[.003,.006,.006,.005,.003,.0006],4);
    stroke(0x445357,rows.map(([y,w,d])=>[0,y,s*d]),[.005,.008,.006,.003,.001,.0005],4);
    stroke(light,[[0,.378,.025*s],[0,.425,.027*s],[0,.536,.026*s]],[.005,.004,.0005],4);
    for(const t of [-1,1])stroke(gold,[[t*.071,.356,.005*s],[t*.038,.384,.017*s],
      [0,.455,.026*s]],[.008,.006,.001],4);
  }
}

function parasol({loft,stroke,oval,band}){
  // Ten pleats. Each bay has a warm and a shadowed half, with its own
  // scalloped hem. An inner lining closes the openings seen from the stairs.
  const bay=PI/5;
  const lining=[[.437,.036],[.47,.094],[.504,.139],[.613,.118],[.86,.084],[1.045,.037]];
  loft(0x75372b,lining,20);
  for(let i=0;i<10;i++){
    const a=i*bay;
    const edge=(y,r)=>radial(a,y,r);
    const hem=.438+.008*sin(3*a);
    for(const s of [-1,1]){
      const arc=s<0?[a-bay/2,a]:[a,a+bay/2];
      const panel=[[hem,.166],[.479,.171],[.526,.159],[.645,.141],[.86,.099],[1.018,.057],[1.046,.037]];
      loft(s<0?0x953d2d:0xc46743,panel,2,0,arc);
      loft(teal,[[.46,.175],[.486,.174],[.522,.164]],2,0,arc);
    }
    const rib=[edge(hem,.171),edge(.472,.177),edge(.522,.167),edge(.645,.145),edge(.86,.102),edge(1.047,.044)];
    stroke(gold,rib,[.008,.008,.006,.005,.005,.008],5);
    for(const y of [.476,.522]){
      const r=y===.476?.18:.166;
      stroke(light,[edge(y,r),radial(a+bay*.5,y+.017,r-.003),radial(a+bay,y,r)],[.005,.007,.005]);
    }
    oval(light,...edge(hem,.169),.012,.014,.012,7,4);
    if(i%2===0){
      stroke(ink,[edge(hem,.169),edge(.404,.162)],.004);
      oval(teal,...edge(.403,.163),.012,.017,.012,6,4);
      stroke(gold,[edge(.396,.163),edge(.361,.17),edge(.348,.169)],[.006,.016,.009],6);
    }
  }
  // Brass lotus finial takes the floor contact. No opening shield or
  // additional strike: the iron sits on the original centreline.
  loft(gold,[[.967,.07],[.976,.081],[.998,.074],[1.019,.054],[1.035,.048],
      [1.057,.095],[1.077,.098],[1.116,.059],[1.141,.042],[1.146,.001]],16);
  band(light,1.06,.094,.094,.014);
  oval(teal,0,1.14,0,.055,.069,.055);
  loft(gold,[[1.164,.044],[1.183,.051],[1.195,.031],[1.247,.004],[1.248,.001]],12);
  for(let i=0;i<8;i++)stroke(light,[radial(i*PI/4,1.071,.097),radial(i*PI/4,1.108,.074),
      radial(i*PI/4,1.14,.048)],[.006,.016,.003],5);
}

// The upper hub stays pinned. Only the cloth, ribs and beads flare in the
// wake of a heavy lift. This keeps the canopy and hands in one draw call.
export function foldParasol(geometry,joint){
  const {position,skinIndex}=geometry.attributes;
  const shift=position.clone();
  for(let i=0;i<position.count;i++){
    shift.setXYZ(i,0,0,0);
    if(skinIndex.getX(i)!==joint)continue;
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const r=Math.hypot(x,z);
    if(y<.322||y>.984||r<.054)continue;
    const angle=10*Math.atan2(x,z);
    const weight=Math.min(1,(.984-y)/.52);
    const pleat=(1-cos(angle))*.5;
    const rim=Math.max(0,Math.min(1,(r-.054)/.09))
    const scale=(1+.54*weight*rim)*(1-.154*pleat*weight);
    position.setXYZ(i,x*scale,y+.031*pleat*weight,z*scale);
    const flare=.58*weight*weight*scale*rim;
    shift.setXYZ(i,x*flare,.015*weight,z*flare);
  }
  geometry.computeVertexNormals();
  geometry.morphTargetsRelative=true;
  geometry.morphAttributes.position=[shift];
}

function bell(t,a,b,c){
  if(t<=a||t>=c)return 0;
  const x=t<=b?(t-a)/(b-a):(c-t)/(c-b);
  return x*x*(3-2*x);
}
export function silkLift(a,u){
  if(a.action==='wakeStone')return .51*bell(a.t,.23,.53,.87)+.7*bell(a.t,.94,1.08,1.23);

  if(a.action!=='attack')return a.action==='statue'?.33:.22;
  const raised=.22*(1-bell(u,0,.38,.68))+.49*bell(u,.13,.263,.374)-.41*bell(u,.31,.404,.469)
  return raised-.96*bell(u,.533,.635,.769)+.47*bell(u,.688,.801,.98);
}

// Offset secondary body movements within the original poses. Feet, weapon,
// reach at contact and the simulation clocks are intentionally unchanged.
export function gateStroke(pose,u,red){
  if(red){
    // Sit into the lift. The spine opens a moment before the parasol rises.
    const sit=bell(u,0,.176,.347), arch=bell(u,.178,.355,.537);
    pose[2]-=.052*sit;
    pose[4]+=.091*sit-.086*arch;
    pose[5]-=.087*arch;
    pose[7]+=.043*sit;
    pose[8]-=.105*sit;
    pose[13]+=.018*sit;
    // Draw the canopy clear of the brow before rolling the grip overhead.
    const raise=bell(u,.239,.372,.48),over=bell(u,.34,.444,.573)
    pose[12]+=.115*raise
    pose[11]+=.205*over
    pose[9]+=.046*raise
    pose[8]+=.058*over+.084*bell(u,.306,.399,.458)
    pose[13]-=.037*over
    // Fold across the outside of the leading forearm before the ferrule lands.
    const pass=bell(u,.585,.626,.64)
    pose[7]-=.099*pass
    pose[10]-=.204*pass
    pose[9]-=.056*pass
    const check=bell(u,.608,.629,.64)
    pose[9]-=.105*check
    pose[12]-=.145*check
    // Follow the ferrule down; brake with the rib cage and heave it free.
    const load=bell(u,.641,.684,.783),haul=bell(u,.752,.858,1);
    pose[2]-=.027*load;
    pose[4]+=.052*load+.051*haul;
    pose[5]-=.117*haul;
  }else{
    // Carry the blade low across the waist. Right shoulder coils behind
    // the ribs, then unwinds before the cutting edge travels across frame.
    const draw=bell(u,.015,.192,.394), coil=bell(u,.143,.359,.492);
    pose[2]-=.039*draw;
    pose[5]+=.126*coil-.126*bell(u,.384,.475,.553);
    pose[6]-=.064*coil;
    pose[7]+=.058*draw;
    pose[8]-=.067*draw;
    pose[11]+=.13*coil;
    pose[13]-=.021*draw;
    const brake=bell(u,.578,.649,.775);
    pose[5]-=.109*brake;
    pose[6]+=.064*brake;
  }
}
