import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {vestment,robe} from './vestment.js';
import {ramp} from './contest.js';

const {PI,sin,cos}=Math;
const skin=0xcf9878,ochre=0x9e644e,crease=0x8c5947,ink=0x3a2924,
 pearl=0xeee4d1,ash=0xb7afa5,silver=0xd6cabb;
const V=(...v)=>new T.Vector3(...v);

// One abbot, independent of the staff-bearing courtyard cast. All facial
// strokes move with the lowered head. The only moving cloth is the sleeves.
export function makeAbbot(){
 const root=new T.Group(),body=new T.Group(),head=new T.Group();
 root.name='智真长老';head.name='智真眉间';
 const cloth=vestment();
 root.add(body);body.add(cloth,head);
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,fog:false});
 const pieces=[];
 function add(col,g){
  const c=new T.Color(col),n=g.attributes.position.count;
  const colors=new Float32Array(3*n);
  for(let i=0;i<n;i++)c.toArray(colors,3*i);
  g.setAttribute('color',new T.BufferAttribute(colors,3));
  g.deleteAttribute('uv');pieces.push(g);
 }
 function finish(group){
  const m=new T.Mesh(mergeGeometries(pieces),mat);
  pieces.length=0;m.castShadow=true;group.add(m);return m;
 }
 function oval(col,x,y,z,w,h,d,a=0){
  add(col,new T.SphereGeometry(1,16,12).scale(w,h,d).rotateZ(a).translate(x,y,z));
 }
 function line(col,r,...pts){
  add(col,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p))),pts.length*2,r,5,false));
 }
 // Lofts use a separate elliptical cross section for each brush taper.
 function loft(col,path){
  const xyz=[],idx=[],N=24;
  for(const [j,[x,y,z,w,d]] of path.entries()){
   for(let i=0;i<N;i++){
    const a=2*PI*i/N;
    xyz.push(x+w*sin(a),y,z+d*cos(a));
    const p=j*N+i,q=j*N+(i+1)%N;
    if(j)idx.push(p-N,q-N,p,q-N,q,p);
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setIndex(idx);g.computeVertexNormals();add(col,g);
 }
 // Cheeks and temple narrow into the jaw. Origins are relative to the eyes.
 oval(skin,0,-.191,0,.078,.128,.081);
 loft(skin,[[0,-.151,.05,.045,.059],[0,-.108,.032,.089,.091],[0,-.038,.015,.12,.111],
  [0,.038,0,.125,.125],[0,.096,-.003,.117,.119],[0,.135,-.004,.096,.104],
  [0,.165,-.007,.061,.065],[0,.175,-.004,0,0]]);
 for(const s of [-1,1]){
  oval(skin,s*.124,-.032,.005,.028,.06,.026,-s*.16);
  oval(ochre,s*.13,-.023,.022,.014,.037,.009,-s*.16);
  oval(skin,s*.129,-.055,.027,.012,.017,.009);
  oval(0xc78c70,s*.063,-.033,.096,.048,.043,.026,s*.12);
  oval(crease,s*.05,.002,.119,.036,.012,.009,-s*.05);
  oval(0xefe0c4,s*.046,-.002,.127,.025,.006,.005);
  oval(ink,s*.044,-.002,.131,.009,.007,.004);
  oval(pearl,s*.043,.0005,.135,.002,.002,.0018);
  line(ink,.0034,[s*.017,0,.13],[s*.047,.004,.133],[s*.079,.001,.12]);
  line(ochre,.0022,[s*.021,-.01,.127],[s*.054,-.016,.126],[s*.083,-.007,.115]);
  line(ochre,.002,[s*.035,-.046,.129],[s*.058,-.063,.119],[s*.072,-.096,.104]);
  // Long white brows, with fine tails curling down past the temples.
  loft(ash,[[s*.119,-.022,.083,0,0],[s*.097,.012,.101,.014,.009],
   [s*.072,.023,.12,.025,.013],[s*.039,.028,.13,.024,.015],[s*.026,.038,.128,.007,.007]]);
  line(pearl,.005,[s*.015,.031,.132],[s*.041,.037,.139],[s*.079,.03,.124],[s*.113,.009,.086]);
  line(silver,.003,[s*.059,.02,.134],[s*.092,.015,.112],[s*.11,-.014,.09]);
  oval(skin,s*.017,-.049,.138,.017,.014,.015);
  oval(crease,s*.014,-.056,.149,.007,.004,.005);
 }
 for(let i=0;i<2;i++)line(0xb57a60,.0014,[-.063,.058+i*.018,.103-i*.005],
  [0,.052+i*.019,.125-i*.004],[.063,.058+i*.018,.103-i*.005]);
 loft(skin,[[0,-.06,.146,.01,.009],[0,-.046,.149,.022,.021],[0,-.012,.12,.015,.026],
  [0,.033,.111,.021,.013]]);
 line(ink,.0045,[-.03,-.081,.131],[0,-.079,.141],[.03,-.081,.131]);
 // The beard hangs clear of the collar, with tapered strands of uneven length.
 for(const s of [-1,1]){
  loft(ash,[[s*.028,-.401,.234,0,0],[s*.032,-.296,.221,.029,.022],
   [s*.044,-.184,.174,.044,.04],[s*.071,-.105,.093,.023,.046],[s*.11,-.037,.051,.005,.017]]);
 }
 loft(silver,[[.008,-.434,.227,0,0],[0,-.354,.237,.034,.019],
  [0,-.215,.199,.07,.039],[0,-.141,.161,.077,.032],[0,-.089,.119,.048,.023]]);
 for(const s of [-1,1]){
  loft(pearl,[[s*.071,-.175,.204,0,0],[s*.064,-.114,.173,.014,.012],
   [s*.043,-.079,.145,.025,.022],[s*.02,-.066,.143,.021,.014],[s*.014,-.059,.14,.006,.009]]);
  for(let i=0;i<3;i++)line(i===1?ash:pearl,.0024,[s*(.013+.01*i),-.115,.176],
   [s*(.016+.015*i),-.201,.238-i*.005],[s*(.008+.015*i),-.305,.257-i*.006],
   [s*(.005+.012*i),-.40+.027*i,.24+.004*i]);
 }
 finish(head);
 const limbs=[];
 for(const s of [-1,1]){
  const shoe=new T.Group(),palm=new T.Group();
  palm.name=s<0?'右掌':'左掌';root.add(shoe);body.add(palm);
  oval(0x342a26,0,.048,.033,.072,.05,.14);
  oval(0x493730,0,.077,.014,.067,.057,.113);
  oval(0x76675b,0,.024,.031,.073,.019,.142);
  oval(0x575150,0,.124,0,.069,.11,.072);
  finish(shoe);
  oval(skin,0,-.012,0,.024,.068,.049);
  for(let j=0;j<4;j++){
   const z=.034-.021*j,h=[.045,.05,.044,.035][j];
   oval(skin,-s*.008,h+.024,z,.012,h,.011);
   line(ochre,.0016,[s*.002,.073,z+.006],[s*.004,.074,z],[s*.002,.073,z-.006]);
  }
  oval(skin,s*.012,.01,-.047,.013,.044,.016,-s*.23);
  finish(palm);
  // Morph between two hand-sewn shapes. Keep gravity vertical under the
  // raised wrists, rather than swivelling a tube about the shoulder.
  for(let k=0;k<=1;k++){
   const rows=[
    [.207,1.342,.003,.015,.016],[.222,1.31,.012,.086,.089],
    [.237,1.249,.026,.107,.114],[.263,1.116,.062,.107,.133],
    [.281,.959,.102,.122,.142],[.258,.894,.142,.125,.153],
    [.225,.864+.04*k,.19,.121,.158],[.16,.862+.11*k,.236,.111,.169],
    [.125,.858+.156*k,.269,.108,.183],[.111,.852+.173*k,.293,.105,.181],
    [.102,.852+.173*k,.301,.105,.18],[.099,.855+.173*k,.31,.099,.175],
    [.096,.86+.172*k,.311,.09,.164],[.06,.932+.183*k,.295,.044,.06]
   ];
   const v=[],colors=[],idx=[],n=32;
   for(const [j,[x,y,z,w,h]] of rows.entries())for(let i=0;i<n;i++){
    const a=2*PI*i/n,pleat=sin(9*a+j*.27)+.67*sin(5*a+j*.35);
    const up=cos(a),side=sin(a),turn=PI*.5*ramp(j,2,6);
    const r=1+pleat*.047;
    v.push(s*(x+w*side*r),y+up*h*r*sin(turn),z+up*h*r*cos(turn)+(.024-.056*up)*sin(turn));
    const dye=j>11?robe.lining:j===10?robe.gold:j===9||j===11?robe.vermilion:robe.saffron;
    const c=new T.Color(dye)
     .multiplyScalar((.89+.115*pleat)*(.84+.16*up*sin(turn)));
    colors.push(...c.toArray());
    if(j){const p=j*n+i,q=j*n+(i+1)%n;idx.push(p-n,q-n,p,p,q-n,q)}
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(v,3));
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   g.setIndex(idx);g.computeVertexNormals();pieces.push(g);
  }
  const [lower,raised]=pieces.splice(0);
  for(const key of ['position','normal'])lower.morphAttributes[key]=[raised.attributes[key]];
  const sleeve=new T.Mesh(lower,mat);body.add(sleeve);sleeve.castShadow=true;
  limbs.push({s,shoe,sleeve,palm});
 }
 function pose({distance,run,gather},t){
  const breath=sin(t*1.76),settle=ramp(t,4.2,5.22);
  body.position.y=.0035*breath+.021*run*Math.abs(sin(distance*PI/.4));
  cloth.morphTargetInfluences[0]=run*1.37*sin(distance*PI/.4-.64)+.19*sin(PI*gather);
  head.position.set(0,1.574,.011);
  head.rotation.x=.027+.079*settle+.006*breath;
  for(const {s,shoe,palm,sleeve} of limbs){
   // Alternate planted feet, including the last half step at the sill.
   const first=s<0?ramp(distance,0,.25):ramp(distance,.25,.60);
   const last=s<0?ramp(distance,.60,.95):ramp(distance,.95,1.20);
   const stride=s<0?.425:.775;
   const forward=stride*first+(1.20-stride)*last;
   shoe.position.set(s*.10,.071*sin(PI*(first+last-1))**2,forward-distance);
   shoe.rotation.y=.12*s;
   sleeve.morphTargetInfluences[0]=gather;
   palm.position.set(s*(.043-.019*gather),.984+.202*gather,.354+.015*gather);
   palm.rotation.set(.94-.85*gather,0,s*(.035-.129*(1-gather)));
  }
 }
 return {root,pose};
}
