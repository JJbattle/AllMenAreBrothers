// Match Lu's standing mass, with the top roof level with his head.
// Bake scale before solving the resting angle and the collision plane.
import * as T from 'three';

const {sin,cos,PI}=Math,turn=2*PI;
const ink=0x343731,deep=0x474d48,iron=0x666e68,pewter=0x8d968b,light=0xb5b5a2;
const copper=0x94734b,gilt=0xb99b69,ash=0xb9ada0;
const breadth=1.32,rise=1.12;
const scale=mesh=>mesh.geometry.scale(breadth,rise,breadth);
const tips=[[-.043,.814,.032],[0,.866,.018],[.049,.832,.028]];

export const incenseTips=tips.map(([x,y,z])=>[x*breadth,y*rise,z*breadth]);

export function makeCenser({vessel,oval,cord,loft,within,cut}){
  const circle=(r,y,v=1,n=32)=>Array.from({length:n},(_,i)=>{
    const a=turn*i/n;
    return [r*sin(a),y,r*cos(a),v*(1+.054*sin(3*a+y*2)+.025*cos(8*a))];
  });
  function lathe(col,rows){loft(col,rows.map(row=>circle(...row)),false)}
  function bead(col,y,r,h){
    lathe(col,[[r-.014,y,.54],[r,y+.22*h,.8],[r,y+.78*h,1.1],[r-.011,y+h,1.22]]);
  }
  // The round stone is fixed. Everything above it rocks as a casting.
  vessel(0x948e83,0,0,0,[[-.022,.261,.261,.52],[.012,.277,.277,.69],
    [.067,.276,.276,.96],[.081,.26,.26,1.14],[.085,.238]],28);
  const plinth=cut();scale(plinth);plinth.name='香炉石座';

  // Three short claw feet and a low relief girdle around the ash chamber.
  for(let i=0;i<3;i++)within(0,0,0,0,i*turn/3,()=>{
    vessel(iron,0,0,.179,[[.085,.048,.042,.72],[.105,.05,.051],[.158,.034,.037,.94,0,-.018],
      [.23,.052,.053,1,0,-.009],[.271,.069,.063,1,0,-.007],[.315,.052,.06]],10);
    oval(deep,0,.259,.223,.058,.065,.037,9);
    for(const s of [-1,1]){
      cord(pewter,[[0,.258,.25,.013],[.029*s,.289,.248,.016],[.063*s,.267,.232,.004]],6);
      oval(copper,.024*s,.253,.259,.012,.009,.008,6);
      cord(pewter,[[s*.042,.23,.223,.009],[s*.026,.178,.199,.009],[s*.025,.111,.218,.006]],5);
    }
    oval(light,0,.23,.249,.026,.017,.018,8);
    for(let j=-1;j<=1;j++)oval(pewter,.025*j,.105,.217-.005*Math.abs(j),.016,.018,.022,6);
  });
  vessel(iron,0,0,0,[[.216,.114,.114,.5],[.25,.192,.192,.72],[.304,.246,.246,.81],
    [.362,.272,.272,1],[.437,.269,.269,.96],[.491,.237,.237,1.08],[.512,.215,.215,.9]],32);
  bead(deep,.29,.246,.016);
  bead(pewter,.482,.251,.02);
  lathe(iron,[[.215,.494,.63],[.221,.542,.84],[.237,.566,1.12],[.206,.57,.74],[.19,.5,.39]]);
  bead(copper,.527,.231,.008);
  bead(gilt,.558,.24,.013);
  for(let i=0;i<18;i++)within(0,0,0,0,turn*i/18,()=>{
    cord(pewter,[[-.038,.507,.223,.004],[-.028,.548,.224,.005],[.023,.548,.224,.005],
      [.023,.515,.222,.005],[-.008,.515,.224,.005],[-.008,.532,.224,.004]],4);
  });
  // Two cast dragons follow the curve of the belly. Keep the highlights
  // broad enough for the motifs to survive at the fighting camera's scale.
  for(let i=0;i<2;i++)within(0,0,0,0,i*PI,()=>{
    const relief=(a,y,r,v=1)=>{
      const d=.277-2.9*(y-.39)**2;
      return [d*sin(a),y,d*cos(a),r,v];
    };
    cord(pewter,Array.from({length:27},(_,j)=>{
      const f=j/26;
      return relief(-1.42+2.43*f,.397+.05*sin(5*PI*f-.54),.005+.02*sin(2.3*f),.86+.17*sin(14*f));
    }),8);
    for(let j=0;j<16;j++){
      const f=.15+j*.046,y=.397+.05*sin(5*PI*f-.54),a=-1.42+2.43*f;
      cord(light,[relief(a-.084,y+.016,.002),relief(a-.035,y+.023,.008),relief(a,y+.011,.006)],4);
    }
    for(const a of [-.67,.39]){
      cord(pewter,[relief(a,.39,.013),relief(a+.09,.345,.013),relief(a+.22,.33,.009)]);
      for(const dy of [-.018,.002,.019])cord(light,[relief(a+.22,.33,.008),relief(a+.31,.33+dy,.002)],4);
    }
    within(.232,.402,.132,0,1.06,()=>{
      oval(pewter,.006,0,.016,.061,.04,.035);
      oval(pewter,.052,-.018,.024,.04,.019,.032);
      oval(ink,.026,.006,.048,.009,.008,.006,6);
      cord(light,[[.048,.01,.046,.007],[.021,.018,.048,.009],[-.062,.068,.026,.002]],5);
      cord(light,[[.079,-.024,.038,.004],[.055,-.046,.052,.004],[-.003,-.053,.047,.001]],5);
    });
  });
  // Swept ears sit below the open bay. No tall handles above the lip.
  for(const s of [-1,1]){
    const line=[[.24,.353,.02],[.305,.404,.019],[.327,.496,.022],[.317,.541,.019],
      [.282,.555,.014],[.243,.526,.015],[.221,.514,.014]];
    cord(iron,line.map(([x,y,r])=>[s*x,y,0,r]),8,1.43);
    cord(light,line.map(([x,y,r])=>[s*x,y,r*1.23,.005]),5);
    cord(pewter,[[s*.316,.484,0,.013],[s*.372,.553,0,.01],[s*.337,.548,0,.006]],6);
    oval(pewter,s*.319,.535,0,.029,.029,.034);
    oval(copper,s*.325,.539,.035,.009,.008,.006,6);
  }

  // A pair of dragon columns frames the opening on the gate axis.
  // Keep the centre clear through to the far wall of the courtyard.
  for(const s of [-1,1])within(s*.161,0,0,0,0,()=>{
    vessel(iron,0,0,0,[[.559,.064,.06,.68],[.595,.063],[.617,.045],[1.005,.044],
      [1.035,.059],[1.074,.064]],12);
    const spiral=(j,r)=>{
      const a=s*j*.43;
      return [.046*sin(a),.616+j*.014,.046*cos(a),r];
    };
    cord(pewter,Array.from({length:27},(_,i)=>spiral(i,.016+.004*sin(i*2))),7);
    for(let j=1;j<26;j+=2)cord(light,[spiral(j-.66,.003),spiral(j,.008),spiral(j+.42,.003)],5);
    oval(pewter,s*.033,.968,.033,.047,.04,.033);
    cord(light,[[s*.057,.991,.009,.009],[s*.083,1.037,-.003,.002]],5);
    oval(ink,s*.045,.973,.062,.009,.008,.005,6);
    for(const h of [.595,1.012])vessel(copper,0,h,0,[[0,.055],[.012,.055]],12);
  });

  // Each hipped roof has four rising corners. The tile rolls follow the
  // same curved profile as the sheet between them, including the hips.
  function roof(y,w,h,n){
    const at=(t,u)=>{
      const z=w*(1-.66*t),x=z*u;
      const lift=w*.194*Math.abs(u)**4*(1-t)**1.3;
      return [x,y+h*(.22*t+.78*t*t)+lift,z];
    };
    const ring=(t,dy,v)=>Array.from({length:4*n},(_,i)=>{
      const side=Math.floor(i/n),u=(i%n)*2/n-1;
      const [x,b,z]=at(t,u),a=side*PI/2;
      return [x*cos(a)+z*sin(a),b+dy,z*cos(a)-x*sin(a),v*(1+.045*cos(i*4))];
    });
    loft(iron,[ring(.04,-.023,.39),ring(0,-.018,.55),ring(0,0,.79),
      ring(.11,.002,1.17),ring(.37,.003,1.13),ring(.7,.002,.89),ring(1,0,.79)]);
    for(let q=0;q<4;q++)within(0,0,0,0,q*PI/2,()=>{
      const edge=Array.from({length:n+1},(_,i)=>at(0,2*i/n-1));
      cord(light,edge.map(([x,b,z])=>[x,b,z,.006]),5);
      for(let i=1;i<n;i++){
        const u=i*2/n-1;
        cord(pewter,[0,.13,.36,.69,1].map(t=>{
          const [x,b,z]=at(t,u);
          return [x,b+.002,z,.009-.004*t,.91+.09*cos(i*7.2)];
        }),5);
      }
      const [x,b,z]=at(0,1);
      cord(pewter,[[x*1.03,b+.057,z*1.03,.004],[x*1.016,b+.029,z*1.016,.014],
        [x,b+.012,z,.021],...[.18,.33,.63,1].map(t=>{
          const [px,py,pz]=at(t,1);
          return [px,py+.015,pz,.017-t*.006];
        })],7);
    });
  }
  function vent(y,r,h){
    vessel(deep,0,y,0,[[0,r*1.06,r*1.06,.43],[.019,r],[h-.012,r,r,.74],[h,r*1.09]],24);
    for(let j=0;j<4;j++)within(0,y,0,0,j*PI/2,()=>{
      const w=r*.32;
      vessel(ink,0,h*.49,r,[[ -.041,w,.009],[.043,w,.009]],4,PI/4);
      for(let k=-1;k<=1;k++)cord(gilt,[[.59*k*w,.034,r+.008,.004],[.59*k*w,h-.03,r+.008,.004]],5);
      for(const v of [.03,h-.027])cord(copper,[[-w,v,r+.007,.005],[w,v,r+.007,.005]],5);
    });
  }
  roof(1.064,.352,.145,14);
  vent(1.206,.131,.15);
  roof(1.344,.25,.127,10);
  vent(1.464,.095,.143);
  roof(1.597,.176,.102,8);
  vessel(pewter,0,1.688,0,[[0,.069],[.022,.072],[.038,.045],[.065,.031]],16);
  bead(copper,1.718,.061,.012);
  oval(iron,0,1.784,0,.048,.056,.048,14);
  oval(gilt,0,1.839,0,.012,.016,.012,7);
  const body=cut();scale(body);body.geometry.computeBoundingBox();

  vessel(ash,0,0,0,[[.498,.184,.184,.67],[.538,.187,.187,.86],[.549,.118]],26);
  for(const [x,y,z] of tips){
    cord(0x81402d,[[.8*x,.531,z*.7,.006],[x,y,z,.005]],6);
    oval(0xf18d41,x,y,z,.006,.009,.006,6);
  }
  const sticks=cut();scale(sticks);sticks.name='线香';

  // Fit the bottom and the eave to the paving. A level quarter-turn
  // alone would leave the legs hanging above the ground.
  const yaw=1.32,p=new T.Vector3(),vertices=body.geometry.attributes.position;
  const fallen=new T.Quaternion();
  function restAngle(a){
    fallen.setFromEuler(new T.Euler(a,yaw,0,'YXZ'));
    let foot=Infinity,roof=Infinity,edge=Infinity;
    for(let i=0;i<vertices.count;i++){
      p.fromBufferAttribute(vertices,i).applyQuaternion(fallen);
      if(vertices.getY(i)<.8)foot=Math.min(foot,p.y);
      else roof=Math.min(roof,p.y);
      edge=Math.min(edge,p.x);
    }
    return {foot,roof,edge};
  }
  let lo=1.15,hi=PI/2;
  for(let i=0;i<13;i++){
    const mid=(lo+hi)/2,{foot,roof}=restAngle(mid);
    if(foot<roof)lo=mid;else hi=mid;
  }
  const {foot,roof:top,edge}=restAngle((lo+hi)/2);
  const rest=new T.Vector3(.445-edge,.013-Math.min(foot,top),-.18);
  // The fallen bowl spills through the open bay by its lip, not at
  // the far end of the roof. Scatter snapped joss sticks in the fan.
  within(rest.x,0,rest.z,0,yaw,()=>{
    for(let j=0;j<55;j++){
      const t=(j*31%57)/57,r=.009+.048*(1-t);
      const x=(.14+.26*t)*cos(2.76*j),z=.61*rise+.63*t;
      oval(j%4?ash:0x847468,x,.018,z,r,r*.27,r*1.21,6);
    }
    for(const [x,z,a] of [[-.15,.73,-.81],[.19,.81,.89],[.024,1.01,.55]])
      cord(0x81402d,[[x,.027,z,.01],[x+.29*sin(a),.023,z+.29*cos(a),.008]],6);
  });
  const spill=cut();spill.name='散香';
  const item=new T.Group();item.name='首院 · 炉台';
  // A glancing blow rocks the whole casting and the sticks around the
  // supporting toe without lifting the stone or letting the other feet sink.
  const casting=new T.Group(),axis=new T.Vector3();
  item.casting=casting;
  casting.add(body,sticks);
  item.add(plinth,casting,spill);
  const sole=body.geometry.boundingBox.min.y,feet=[];
  for(let i=0;i<vertices.count;i++){
    if(vertices.getY(i)<sole+.001)feet.push([vertices.getX(i),vertices.getZ(i)]);
  }
  function arc(t,span,peak){
    if(t<=0||t>=span)return 0;
    const u=t/span;
    return 4*peak*u*(1-u);
  }
  item.rock=(x,z,t)=>{
    const angle=arc(t,.255,.024)-arc(t-.255,.16,.008)+arc(t-.415,.113,.0025);
    const s=sin(angle),c=cos(angle);
    let foot=0;
    for(const [u,v] of feet){
      const d=x*u+z*v;
      if(d*s<foot*s)foot=d;
    }
    const shift=foot*(1-c)+sole*s;
    casting.position.set(x*shift,sole*(1-c)-foot*s,z*shift);
    casting.quaternion.setFromAxisAngle(axis.set(-z,0,x),angle);
  };
  item.position.set(-2.2,0,-11);
  item.topple=down=>{
    casting.position.set(0,0,0);casting.quaternion.identity();
    sticks.visible=!down;spill.visible=down;
    if(down){body.quaternion.copy(fallen);body.position.copy(rest)}
    else{body.quaternion.identity();body.position.set(0,0,0)}
  };
  item.topple(false);
  return item;
}
