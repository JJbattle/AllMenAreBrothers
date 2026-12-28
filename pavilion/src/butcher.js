// Zheng Tu. +Z is toward the monk. Lengths and pivots are in metres.
import * as T from 'three';

const {sin,cos,PI,abs,max,min,sqrt}=Math;
const {lerp:mix,smoothstep:ease}=T.MathUtils;
const V=(...v)=>new T.Vector3(...v);
const skin=0xc88661,sun=0xe0a37b,blush=0xb86b52,clay=0x8e4936;
const ink=0x2c2423,lock=0x48322a,coal=0x392a25;
const brick=0x9f4e39,russet=0x783629,flax=0xd1b692,wheat=0xac885e;
const blue=0x404c5a,teal=0x59636b,slate=0x303940,leather=0x5f4132;

function joint(parent,x=0,y=0,z=0){
  const o=new T.Group();o.position.set(x,y,z);parent.add(o);return o;
}

// Whole rigid parts share a single indexed geometry. Keep the dry streaks in
// the folds of the cloth and the hatching in the direction of the hair.
class Brush{
  constructor(){
    this.xyz=[];this.idx=[];this.rgb=[];this.c=new T.Color();
  }
  rings(color,n,m,point){
    const k=this.xyz.length/3;
    this.c.setHex(color);
    const {r,g,b}=this.c;
    for(let j=0;j<=m;j++)for(let i=0;i<n;i++){
      const [x,y,z,f=1]=point(2*PI*i/n,j/m,j);
      this.xyz.push(x,y,z);
      this.rgb.push(r*f,g*f,b*f);
      if(j===m)continue;
      const u=k+n*j+i,v=k+n*j+(i+1)%n;
      this.idx.push(u,v,u+n,u+n,v,v+n);
    }
  }
  oval(color,x,y,z,w,h,d,tilt=0,n=12){
    this.rings(color,n,max(5,n>>1),(a,t)=>{
      const r=sin(PI*t),u=r*sin(a),v=-cos(t*PI);
      return [x+w*u,y+h*v+tilt*u,z+r*d*cos(a),1+.18*v];
    });
  }
  // Rows are bottom to top, with optional offset for the forward sag of cloth.
  form(color,rows,fold=0,n=26){
    this.rings(color,n,rows.length-1,(a,t,j)=>{
      const [y,w,d=w,z=0,x=0]=rows[j];
      const f=fold*(sin(7*a+t*2)+.52*sin(11*a-t*4)+.21*cos(17*a+t*5));
      return [x+(1+f)*w*sin(a),y+.076*f,z+(1+f)*d*cos(a),.91+.15*t+f*2.7];
    });
  }
  stroke(color,points,radius,n=6){
    const path=new T.CatmullRomCurve3(points.map(p=>V(...p)));
    const m=points.length*2,F=path.computeFrenetFrames(m,false),c=path.getPoints(m);
    this.rings(color,n,m,(a,t,j)=>{
      const r=typeof radius==='function'?radius(t):radius;
      const pt=c[j].clone().addScaledVector(F.normals[j],r*cos(a)).addScaledVector(F.binormals[j],r*sin(a));
      return [pt.x,pt.y,pt.z,.88+.14*sin(a)];
    });
  }
  mount(parent,paint,edge){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
    geo.setIndex(this.idx);geo.computeVertexNormals();
    const m=new T.Mesh(geo,paint);parent.add(m);m.castShadow=m.receiveShadow=true;
    if(edge)m.add(new T.Mesh(geo,edge));
  }
}
const tip=w=>t=>w*(1-t*t);
const brush=w=>t=>w*sqrt(sin(t*PI));

function face(p){
  // Broad jaw, cleft brow, a pronounced nasal plane and two hooked whiskers.
  p.form(skin,[[-.018,0],[-.017,.074,.09,.031],[.006,.113,.122,.022],
    [.054,.127,.129,.012],[.098,.149,.137,.008],[.135,.147,.145],
    [.216,.133,.141,-.006],[.26,.111,.095],[.279,0]],0,32);
  p.form(coal,[[.153,.141,.147,-.007],[.191,.149,.164,-.009],
    [.238,.143,.156,-.015],[.276,.107,.116,-.021],[.303,.06,.076,-.035],[.31,0]]);
  p.oval(ink,0,.305,-.057,.081,.054,.073);
  p.form(russet,[[.288,.072,.07,-.054],[.302,.079,.082,-.054],[.313,.075,.078,-.054]],.043);
  for(let j=-3;j<=3;j++)p.oval(j%2?lock:coal,j*.018,.345-.003*j*j,-.058,.024,.045,.062,0,9);
  // Knotted headcloth, two loose ends falling behind the left ear.
  p.form(blue,[[.165,.148,.154,-.003],[.18,.158,.17,-.004],[.214,.159,.169,-.009],
    [.233,.15,.16,-.01],[.241,.138,.152,-.015]],.013,36);
  for(const [y,r,c] of [[.171,.008,slate],[.191,.003,teal],[.219,.006,teal]]){
    p.stroke(c,Array.from({length:29},(_,i)=>{
      const a=i*PI/14;return [.157*sin(a),y+.011*sin(a*2),.169*cos(a)-.006];
    }),r);
  }
  p.oval(blue,.127,.19,-.106,.052,.048,.054);
  p.stroke(blue,[[.127,.19,-.104],[.145,.16,-.164],[.128,.068,-.224],[.192,.023,-.271]],tip(.031));
  p.stroke(teal,[[.128,.184,-.107],[.166,.2,-.16],[.221,.165,-.2],[.223,.11,-.223]],tip(.02));
  p.oval(ink,0,.038,.145,.06,.017,.012);
  p.oval(flax,0,.04,.155,.046,.009,.006);
  p.stroke(clay,[[-.053,.025,.147],[0,.02,.156],[.048,.024,.149]],brush(.006));
  p.oval(coal,0,-.007,.124,.055,.027,.025);
  for(let j=-2;j<=2;j++){
    p.stroke(j%3?coal:lock,[[.017*j,.008,.141],[.015*j,-.025,.145],[j*.012,-.066+abs(j)*.011,.12]],tip(.018));
  }
  for(const s of [-1,1]){
    const curve=(color,pts,r)=>p.stroke(color,pts.map(([x,y,z])=>[s*x,y,z]),r);
    p.oval(skin,s*.143,.09,-.004,.028,.055,.022,.01*s);
    p.oval(blush,s*.151,.102,.009,.016,.033,.017,.006*s);
    p.oval(sun,s*.145,.069,.02,.011,.019,.007);
    curve(coal,[[.132,.163,.059],[.125,.125,.077],[.128,.072,.063],[.122,.031,.063],[.091,.015,.104]],tip(.022));
    p.oval(blush,s*.086,.094,.111,.043,.032,.02,.009*s);
    curve(clay,[[.04,.094,.15],[.057,.073,.141],[.064,.049,.141]],brush(.003));
    curve(clay,[[.024,.106,.145],[.052,.099,.139],[.097,.111,.117]],brush(.004));
    curve(0xf5dfbf,[[.017,.117,.148],[.047,.118,.143],[.085,.125,.118]],brush(.011));
    p.oval(ink,s*.044,.118,.151,.009,.01,.005,0,9);
    p.oval(0xfbf7d8,s*.042,.121,.156,.0024,.0024,.002);
    curve(ink,[[.015,.117,.152],[.048,.128,.146],[.077,.13,.128],[.101,.141,.107]],brush(.0056));
    curve(ink,[[.008,.131,.152],[.039,.145,.148],[.081,.164,.127],[.126,.169,.083]],tip(.016));
    curve(lock,[[.014,.139,.162],[.06,.154,.15],[.113,.163,.114]],tip(.004));
    curve(clay,[[.003,.162,.148],[.012,.148,.149],[.012,.14,.153]],brush(.0026));
    curve(ink,[[.003,.061,.164],[.042,.062,.16],[.088,.039,.145],[.131,.04,.104],[.165,.076,.067]],tip(.015));
    curve(lock,[[.014,.063,.177],[.052,.052,.168],[.103,.033,.138],[.145,.051,.088]],tip(.006));
    p.oval(blush,s*.026,.085,.151,.019,.014,.018);
    p.oval(ink,s*.024,.078,.166,.007,.0036,.005,0,8);
  }
  p.oval(skin,0,.124,.142,.018,.049,.024);
  p.oval(sun,0,.093,.163,.03,.022,.022);
}

function jacket(p){
  p.form(brick,[[-.095,.22,.18],[-.026,.234,.19],[.052,.287,.242,.012],[.148,.308,.268,.028],
    [.26,.31,.239,.023],[.37,.33,.219,.009],[.483,.341,.19],
    [.54,.315,.16],[.595,.23,.13],[.63,.117,.105],[.64,.055]],.017,40);
  p.form(skin,[[.58,.117,.109],[.668,.112,.112,.012],[.701,.095,.081]]);
  // Open V collar and the apron rise around the belly.
  for(const s of [-1,1]){
    p.stroke(russet,[[.13*s,.618,-.058],[.152*s,.594,.086],[.12*s,.53,.154],[.016*s,.415,.23]],.041);
    p.stroke(flax,[[.11*s,.626,-.03],[.126*s,.603,.073],[.092*s,.535,.162],[.009*s,.437,.22]],.018);
    p.stroke(leather,[[.218*s,.592,-.042],[.214*s,.552,.105],[.192*s,.462,.191],[.176*s,.4,.206]],.024);
    p.stroke(wheat,[[.218*s,.58,.034],[.211*s,.532,.158],[.186*s,.455,.209]],.0036);
    p.oval(wheat,.176*s,.385,.206,.018,.018,.011);
  }
  // Broad folds over the belly. The gathers compress where the belt ties.
  const bib=(u,t)=>{
    const w=.99-.29*t,a=w*u,r=sin(8*u+3*t)+.47*cos(16*u-t);
    const belly=sin(t*PI);
    const z=.322-.059*t+.039*belly+.006*r;
    return [(.329+.012*belly)*sin(a),.098+.309*t-.012*u*u+.005*r,z*cos(a)+.018];
  };
  const first=p.xyz.length/3;
  for(let j=0;j<=12;j++)for(let i=0;i<=32;i++){
    const u=i/16-1,t=j/12;
    const f=.92+.113*sin(8*u+3*t)+.052*cos(16*u-t)+.068*cos(u*3-4*t);
    p.xyz.push(...bib(u,t));
    p.rgb.push(...p.c.setHex(blue).multiplyScalar(f).toArray());
    const k=first+j*33+i;
    if(i<32&&j<12)p.idx.push(k,k+1,k+33,k+33,k+1,k+34);
  }
  for(const s of [-1,1]){
    p.stroke(teal,Array.from({length:10},(_,i)=>bib(s,i/9)),.007);
    p.stroke(slate,Array.from({length:12},(_,i)=>bib(s*i/11,1)),.009);
    p.stroke(wheat,Array.from({length:12},(_,i)=>bib(s*i/11,.969)),.003);
    p.oval(wheat,...bib(s*.81,.933),.014,.014,.013);
  }
  p.form(leather,[[.029,.28,.24,.016],[.052,.31,.269,.024],[.124,.322,.296,.022],[.143,.304,.28,.021]],.012,34);
  for(let j=0;j<3;j++)p.stroke([wheat,flax,leather][j],Array.from({length:37},(_,i)=>{
    const a=PI*i/18;
    return [(.316+j*.005)*sin(a),.062+j*.023+.014*sin(2*a+j*.6),(.279+.011*j)*cos(a)+.033];
  }),.012);
  p.oval(wheat,.226,.075,.242,.039,.031,.045);
  p.stroke(wheat,[[.234,.083,.234],[.27,.064,.223],[.28,-.032,.233],[.274,-.097,.212]],.013);
}

function apron(p){
  p.oval(blue,0,-.024,0,.288,.158,.205);
  // Apron flares toward the knees, with a double-stitched, uneven hem.
  function hem(a,t){
    const f=.025*(sin(7*a+2*t)+.52*sin(11*a-4*t)+.21*cos(17*a+5*t));
    const knee=max(0,cos(a-.67))**4;
    const w=1-t,c=cos(a),r=sin(a);
    return [(.29+w*.122)*(1+f)*r,-.324+.385*t+.23*f+.045*w*w*knee,
      .027+(.24+.105*w)*(1+f)*c+w*(.157*knee+.058*max(0,-c)),.91+.13*t+f*3.1];
  }
  p.rings(blue,48,12,(a,t)=>hem(a,t));
  for(const [t,r,c] of [[0,.009,slate],[.045,.005,teal]])
    p.stroke(c,Array.from({length:49},(_,i)=>hem(PI*i/24,t).slice(0,3)),r);
  for(const s of [-1,1])for(const a of [.51,1.13]){
    const path=Array.from({length:14},(_,i)=>hem(s*(a+.12*sin(i*.25)),.07+.067*i).slice(0,3));
    p.stroke(a<1?teal:slate,path,brush(.006));
  }
}

function limb(make,s){
  const thigh=make(p=>{
    p.form(blue,[[-.46,0],[-.44,.114],[-.394,.144],[-.356,.158],[-.202,.141],
      [-.105,.136],[.012,.137],[.059,.102],[.084,0]],.044,22);
  });
  const shin=make(p=>{
    p.form(flax,[[-.433,.064],[-.36,.07],[-.227,.088],[-.102,.099],[-.06,.085]]);
    for(let j=0;j<6;j++){
      const y=-.397+j*.051,r=.071+j*.0058;
      p.stroke(j===5?leather:wheat,Array.from({length:19},(_,i)=>{
        const a=PI*i/9;
        return [r*sin(a),y+.018*s*sin(a),r*cos(a)];
      }),.006,5);
    }
    p.form(teal,[[-.133,.088],[-.119,.11],[-.091,.127],[-.042,.139],[.003,.132],[.068,.089],[.095,0]],.046,22);
  });
  const shoe=make(p=>{
    p.form(ink,[[-.091,0],[-.09,.088,.164,.066],[-.07,.09,.165,.065],[-.036,.086,.158,.061],
      [-.011,.078,.107,.015],[.023,.067,.07],[.032,0]]);
    p.form(leather,[[-.09,.09,.165,.066],[-.074,.093,.167,.067]]);
    p.stroke(wheat,[[-.078,-.035,.08],[0,-.002,.107],[.078,-.035,.08]],.008);
  });
  const arm=make(p=>{
    p.form(skin,[[-.39,0],[-.36,.071],[-.29,.084],[-.18,.107],[-.108,.116]]);
    p.form(brick,[[-.26,.102],[-.241,.118],[-.182,.126],[-.096,.154],
      [-.031,.143],[.04,.121],[.077,.09],[.107,0]],.054);
    p.form(flax,[[-.279,.092],[-.274,.135],[-.256,.14],[-.229,.135],[-.21,.15],[-.196,.129]],.037);
    p.form(wheat,[[-.256,.142],[-.247,.144]],.035);
  });
  const fore=make(p=>{
    p.form(skin,[[-.319,.047],[-.27,.055],[-.197,.069],[-.092,.091],[-.026,.089],[.029,.071],[.076,0]]);
    p.form(leather,[[-.287,.059],[-.277,.065],[-.23,.073],[-.222,.064]]);
    p.form(wheat,[[-.263,.068],[-.255,.07]]);
    p.stroke(blush,[[s*.073,-.056,.053],[s*.047,-.142,.064],[s*.019,-.224,.064]],brush(.005));
  });
  const hand=make(p=>{
    p.oval(skin,0,0,0,.065,.074,.069);
    for(let j=0;j<4;j++)p.oval(j%2?sun:skin,-s*.021,.045-.032*j,.026,.052,.021,.049,0,9);
    p.oval(sun,-s*.046,.029,-.013,.026,.055,.034,.014*s);
  });
  return {s,thigh,shin,shoe,arm,fore,hand};
}
function knife(p){
  p.form(leather,[[-.147,0],[-.141,.026],[-.123,.032],[-.089,.024],[.095,.024],[.115,.03]],0,12);
  for(const y of [-.14,-.105,.088])p.form(wheat,[[y,.03],[y+.012,.031]],0,12);
  p.form(coal,[[.103,.027,.047,.023],[.121,.029,.06,.031],[.13,.023,.042,.02]]);
  // A stout pointed blade. Bevel and spine pick up separate highlights.
  const blade=[[.122,.042],[.155,.091],[.272,.085],[.371,.062],[.467,.008]];
  for(const s of [-1,1]){
    const start=p.xyz.length/3;
    for(const [y,w] of blade){
      for(const [x,z,c] of [[.008,-.021,0x53595d],[.011,-.008,0xaab6b1],[.007,w*.76,0x7c888d],[.001,w,0xfbf0d7]]){
        const k=p.xyz.length/3;
        p.xyz.push(s*x,y,z);p.rgb.push(...p.c.setHex(c).toArray());
        if(k>=start+4&&(k-start)%4)p.idx.push(...(s<0?[k-5,k-4,k,k-5,k,k-1]:[k-5,k,k-4,k-5,k-1,k]));
      }
    }
  }
  p.stroke(ink,blade.map(([y])=>[0,y,-.021]),.008);
  p.stroke(0xf7f3da,blade.map(([y,w])=>[0,y,w]),.0035);
}

const along=V(0,-1,0);
function chain(first,second,a,b,pole,length){
  const axis=b.clone().sub(a),d=axis.length()*.5;
  axis.normalize();
  const height=sqrt(max(0,length*length-d*d));
  const hinge=a.clone().lerp(b,.5).addScaledVector(pole.addScaledVector(axis,-pole.dot(axis)).normalize(),height);
  first.position.copy(a);second.position.copy(hinge);
  first.scale.y=second.scale.y=max(1,d/length);
  first.quaternion.setFromUnitVectors(along,hinge.clone().sub(a).normalize());
  second.quaternion.setFromUnitVectors(along,b.clone().sub(hinge).normalize());
}

export function makeButcher(){
  const root=new T.Group();root.name='郑屠';
  const paint=new T.MeshLambertMaterial({vertexColors:true});
  const edge=new T.MeshBasicMaterial({side:T.BackSide,color:0x422e29});
  edge.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position+normal*.0028;');
  };
  function make(build,parent=root){
    const p=new Brush(),o=joint(parent);
    build(p);p.mount(o,paint,edge);return o;
  }
  const hips=make(apron),body=make(jacket),head=make(face,body),blade=make(knife);
  head.name='郑屠头部';blade.name='郑屠尖刀';
  const sides=[-1,1].map(s=>limb(make,s));
  for(const {s,shoe} of sides)shoe.name=s<0?'郑屠后脚':'郑屠前脚';
  const dropFrom=V(),dropRot=new T.Quaternion(),groundRot=new T.Quaternion().setFromEuler(new T.Euler(.01,.46,PI*.5,'YXZ'));
  let released=false;
  function update(time,{splatter=0,hit=0,count=0,retreat=0,down=0,alarm=0}={}){
    const breath=sin(time*2.83),f=ease(down,.03,.94),bow=PI*.5*f;
    const recoil=ease(hit,0,.17)*(1-ease(hit,.24,.95)),flinch=recoil*(1-f);
    const turn=count===1?-1:count===2?1:0;
    const hurt=flinch*turn;
    const tired=min(2,count-(hit>0?1-ease(hit,0,.64):0))*.5*alarm;
    const shrug=splatter*(1-f);
    const sink=.031*tired+.052*flinch+.067*shrug;
    const float=.056*sin(PI*ease(down,.83,1));
    hips.position.set((.017*breath-.053*hurt)*(1-f),mix(.276,.865-sink,cos(bow))+float,-.043*flinch-.55*f);
    hips.rotation.x=-bow-.095*shrug-.057*flinch;
    hips.scale.z=1-.234*f;
    body.position.copy(hips.position);
    body.rotation.set((.11+.01*breath+.105*tired-.42*shrug-.41*flinch)*(1-f)-bow,
      (.18-.15*alarm+.023*breath)*(1-f)+.51*hurt+.32*shrug,.235*hurt+.09*shrug,'YXZ');
    head.position.set(0,.645,.026);
    head.rotation.set((-.058+.05*tired-.31*shrug-.44*flinch)*(1-f)+.025*f,
      -.83*body.rotation.y+hurt*.98+.039*sin(time*1.3),-.21*hurt);
    for(const {s,thigh,shin,shoe,arm,fore,hand} of sides){
      const ankle=shoe.position;
      ankle.set(s*mix(.234,.345,f),mix(.09,.108,f)+.035*sin(PI*f)**2,mix(s*.166,.276+s*.048,f));
      // The root retreats 22 cm. Cancel that displacement for the
      // planted foot while the other foot steps back, heel first.
      if(retreat>0&&retreat<1){
        const travel=.22*ease(retreat,0,.34/.54);
        const step=s<0?ease(retreat,0,.48):ease(retreat,.48,1);
        ankle.z+=travel-.22*step;
        ankle.y+=(s<0 ? .091 : .064)*sin(PI*step);
      }
      shoe.rotation.set(-bow,s*(.145+.28*f),0,'YXZ');
      chain(thigh,shin,hips.position.clone().add(V(.14*s,0,0)),ankle,V(.21*s,sin(bow),cos(bow)),.427);
      const wield=s<0;
      const shoulder=V(.289*s,.5,0).applyQuaternion(body.quaternion).add(body.position);
      const wrist=wield?V(-.433,.279+.033*breath,.386):V(.358,.257-.019*breath,.39);
      wrist.y-=.123*tired;
      wrist.z-=.087*tired;
      // The knife hand sags while the empty palm creeps up to shield his face.
      if(wield)wrist.y-=.115*tired;
      else wrist.lerp(V(.28,.56,.33),tired*.82);
      wrist.lerp(wield?V(-.692,.114,.204):V(.205,.64,.315),shrug);
      wrist.lerp(V(s*.576,.09,.076),flinch);
      wrist.applyQuaternion(body.quaternion).add(body.position);
      wrist.lerp(V(s*.768,.092,-.72+s*.178),f);
      const pole=V(s*.82,-1+.8*f,-.73);
      chain(arm,fore,shoulder,wrist,pole,.337);
      hand.position.copy(wrist);
      hand.rotation.set(.22*(1-f),-s*.44,s*(.195+f*.8));
      if(!wield)continue;
      if(!down||!released){
        dropFrom.copy(wrist);
        dropRot.setFromEuler(new T.Euler(.55+.09*breath+.67*tired+.21*shrug,-1.11,.19-.32*flinch,'YXZ'));
      }
      released=down>0;
      const t=ease(down,0,.83);
      blade.position.copy(dropFrom).lerp(V(-1.01,.031,.068),t);
      blade.position.y+=.11*sin(PI*t)+.047*sin(PI*ease(down,.77,1));
      blade.quaternion.copy(dropRot).slerp(groundRot,t);
    }
  }
  update(0);
  return {root,update};
}
