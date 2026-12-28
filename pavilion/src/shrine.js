import * as T from 'three';

const {sin,cos,PI,max,pow}=Math,tau=PI*2;
const bronze=0x826546,robe=0x5d4031,hem=0x8b633e,hair=0x3d3130,ink=0x291e1c;

// A seated bronze seen from the court (+Z). Keep the light inside the
// chamber fixed, even when the bright exterior sky changes at the cut.
export function seatedBuddha(){
 const xyz=[],faces=[],pigment=[];
 function loft(col,rows){
  const k=rows[0].length,start=xyz.length/3,c=new T.Color(col);
  for(let j=0;j<rows.length;j++)for(let i=0;i<k;i++){
   const [x,y,z,w=1]=rows[j][i];
   xyz.push(x,y,z);pigment.push(c.r*w,c.g*w,c.b*w);
   if(j){
    const a=start+(j-1)*k+i,b=a+(i===k-1?1-k:1);
    faces.push(a,b,a+k,a+k,b,b+k);
   }
  }
 }
 // Horizontal contours, with the front surface flattened on the face.
 function form(col,sections,n=24,flat=0){
  loft(col,sections.map(([y,w,d,z=0,x=0,v=1])=>Array.from({length:n},(_,i)=>{
   const a=tau*i/n,b=cos(a);
   return [x+w*sin(a),y,z+d*b*(1+flat*(1-b*b)),v];
  })));
 }
 function oval(col,x,y,z,w,h,d,n=10){
  form(col,[-1,-.72,0,.72,1].map(t=>{
   const k=Math.sqrt(1-t*t);
   return [y+t*h,w*k,d*k,z,x];
  }),n);
 }
 // Tapered seams and shallow relief follow the contour of the casting.
 function stroke(col,line,depth=1,n=6){
  const guide=new T.Vector3(0,0,1);
  loft(col,line.map(([x,y,z,r],i)=>{
   const a=line[i-1]||line[i],b=line[i+1]||line[i];
   const t=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
   const side=new T.Vector3().crossVectors(t,guide).normalize();
   guide.crossVectors(side,t);
   return Array.from({length:n},(_,j)=>{
    const u=r*sin(tau*j/n),v=r*depth*cos(tau*j/n);
    return [x+side.x*u+guide.x*v,y+side.y*u+guide.y*v,z+side.z*u+guide.z*v];
   });
  }));
 }
 // Rolled lip and offset ranks of lotus petals.
 form(robe,[[0,.84,.455],[.026,.90,.47],[.052,.88,.46],[.114,.815,.421],
  [.206,.94,.495],[.254,.949,.503],[.267,0,0]],40);
 for(let i=0;i<20;i++){
  const a=tau*i/20;
  stroke(hem,[[.83,.044,.018],[.856,.103,.11],[.902,.169,.14],[.941,.212,.097],[.995,.255,.003]]
   .map(([r,y,w])=>[r*sin(a),y,.535*r*cos(a),w]),.38,8);
 }
 // Crossed legs and the folds curling around each knee.
 for(const s of [-1,1]){
  oval(robe,s*.48,.409,.049,.509,.209,.399,20);
  for(let j=0;j<3;j++){
   const h=.306+.054*j;
   stroke(j===1?hem:robe,[[.965*s,h+.12,-.016,.005],[.923*s,h+.05,.222,.021],
    [.795*s,h+.02,.354,.033],[.56*s,h,.419,.035],[.235*s,h-.033,.361,.014]],.64);
  }
 }
 form(robe,[[.244,.569,.23,.213],[.309,.599,.322,.206],[.465,.462,.294,.228],
  [.63,.414,.264,.081],[.853,.395,.267],[1.103,.489,.312],[1.223,.532,.307],
  [1.297,.502,.25],[1.355,.333,.165],[1.383,.126,.096]]);
 form(bronze,[[1.074,.02,.031,.29],[1.215,.275,.159,.183],[1.308,.33,.171,.093],
  [1.392,.189,.169,.037],[1.49,.17,.173,.048],[1.612,.21,.17,.061]]);
 for(let i=0;i<2;i++)stroke(hem,[[-.146,1.422+i*.05,.15,.003],[-.092,1.407+i*.05,.193,.01],
  [0,1.398+i*.05,.217,.01],[.092,1.407+i*.05,.193,.01],[.146,1.422+i*.05,.15,.003]]);
 for(let i=0;i<4;i++){
  const h=.297+.052*i;
  stroke(i===1?hem:robe,[[-.586+i*.052,h+.098,.379,.006],[-.438+i*.037,h+.07,.435,.04],
   [-.26,h+.027,.489,.031],[-.096,h,.53,.034],[.096,h+.019,.51,.026],
   [.232,h+.04,.466,.014]],.64);
 }
 for(const s of [-1,1])stroke(hem,[[s*.438,1.31,.116,.017],[s*.35,1.324,.187,.056],
  [s*.291,1.281,.264,.046],[s*.209,1.222,.307,.039],[s*.131,1.163,.329,.035],
  [-s*.011,1.121,.337,.013]],.61,8);
 for(let i=0;i<5;i++){
  const h=i*.081;
  stroke(i?robe:hem,[[-.456,1.31-h,.112,.005],[-.321,1.244-h,.251,.044],
   [-.21,1.141-h,.296,.054],[-.047,1.096-h,.323,.036],[.092,1.167-h,.32,.04],
   [.31,1.35-h,.193,.069],[.402,1.35-h,.139,.018]],.65,8);
 }
 for(const s of [-1,1]){
  stroke(robe,[[s*.331,1.343,.022,.033],[s*.467,1.236,.026,.168],
   [s*.549,1.001,.026,.152],[s*.605,.745,.105,.176],[s*.58,.543,.178,.18],
   [s*.512,.435,.192,.033]],1.26,12);
  for(let i=0;i<3;i++){
   const x=s*(.393+i*.059);
   stroke(i?robe:hem,[[x,1.312-i*.042,.13,.01],[x+.056*s,1.201-i*.049,.221,.037],
    [x+.099*s,.915,.241,.029],[x+.128*s,.732,.31,.009]],.75);
  }
 }
 // Open left palm resting in the lap. The raised right hand is held
 // clear of the face, with the thumb turned in and fingers relaxed.
 stroke(robe,[[.644,.651,.167,.177],[.556,.592,.264,.176],[.386,.57,.321,.151],
  [.241,.603,.341,.104]],1.08,12);
 oval(bronze,.122,.583,.399,.198,.069,.092,14);
 for(let i=0;i<4;i++)oval(bronze,-.044,.576,.337+.041*i,.102,.031,.024);
 stroke(bronze,[[.226,.605,.43,.027],[.146,.65,.448,.038],[.041,.669,.447,.016]]);
 stroke(robe,[[-.596,.444,.232,.053],[-.613,.655,.301,.177],
  [-.592,.806,.334,.135],[-.556,.935,.345,.099]],.91,12);
 oval(hem,-.556,.931,.341,.109,.032,.109);
 oval(bronze,-.553,.993,.345,.072,.126,.06);
 oval(bronze,-.554,1.101,.353,.111,.144,.068,14);
 for(let i=0;i<4;i++){
  const x=-.628+i*.047,h=[1.316,1.367,1.398,1.38][i];
  stroke(bronze,[[x,1.162,.353,.025],[x,1.25,.354,.026],
   [x+.009,h-.031,.379,.021],[x+.013,h,.39,.01],[x+.013,h+.004,.39,0]]);
 }
 stroke(bronze,[[-.502,1.038,.369,.032],[-.448,1.10,.393,.038],
  [-.414,1.169,.41,.028],[-.414,1.199,.407,.009]]);

 // Full cheeks, long earlobes and gently bowed head.
 form(bronze,[[1.497,.001,.01,.154],[1.513,.097,.126,.129],[1.575,.186,.194,.102],
  [1.681,.246,.228,.084],[1.759,.262,.25,.067],[1.806,.267,.242,.061],
  [1.855,.268,.261,.052],[1.925,.265,.267,.037],[2.031,.248,.226,.019],
  [2.098,.113,.161,.015],[2.117,0,0]],32,.266);
 for(const s of [-1,1]){
  stroke(bronze,[[s*.239,1.811,.041,.02],[s*.292,1.822,.057,.058],
   [s*.291,1.73,.083,.042],[s*.272,1.564,.113,.033],[s*.275,1.478,.145,.043],
   [s*.267,1.45,.148,.003]],1,9);
  stroke(ink,[[s*.276,1.774,.105,.01],[s*.296,1.795,.109,.019],
   [s*.273,1.674,.135,.01],[s*.277,1.523,.164,.001]]);
  stroke(ink,[[s*.021,1.855,.32,.005],[s*.086,1.891,.311,.014],
   [s*.147,1.894,.291,.014],[s*.209,1.869,.244,.003]],.8);
  stroke(bronze,[[s*.047,1.787,.309,.008],[s*.111,1.802,.312,.027],
   [s*.159,1.805,.286,.021],[s*.191,1.807,.255,.003]],.7);
  stroke(ink,[[s*.039,1.788,.316,.002],[s*.096,1.777,.323,.009],
   [s*.151,1.781,.297,.009],[s*.193,1.806,.26,.002]]);
 }
 oval(hem,0,1.903,.313,.016,.016,.01);
 form(bronze,[[1.677,.022,.022,.325],[1.693,.055,.041,.329],[1.726,.045,.05,.341],
  [1.782,.03,.034,.319],[1.844,.026,.023,.308],[1.87,.037,.009,.3]],12);
 oval(bronze,0,1.614,.306,.062,.022,.02);
 stroke(0x512d22,[[-.084,1.654,.298,.003],[-.041,1.643,.315,.012],[0,1.65,.32,.011],
  [.041,1.643,.315,.012],[.084,1.654,.298,.003]]);
 // Rows of coiled locks rise into the ushnisha.
 form(hair,[[1.958,.275,.289,.032],[2.049,.26,.275],[2.146,.193,.191],
  [2.186,.134,.146],[2.283,.116,.122],[2.346,0,0]]);
 for(const [j,[h,r,k]] of [[1.967,.263,23],[2.035,.265,22],[2.105,.232,20],
  [2.161,.173,15],[2.211,.12,11],[2.275,.11,10],[2.32,.062,6]].entries()){
  for(let i=0;i<k;i++){
   const a=tau*(i+.5*(j%2))/k;
   oval(hair,r*sin(a),h+(j===0?.018*cos(3*a):0),r*cos(a)+(j<2?.028:0),.043,.04,.043,6);
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geo.setIndex(faces);
 geo.computeVertexNormals();
 const normal=geo.attributes.normal;
 for(let i=0;i<normal.count;i++){
  const y=xyz[3*i+1],x=xyz[3*i];
  const key=max(0,-.68*normal.getX(i)+.55*normal.getY(i)+.49*normal.getZ(i));
  const wash=.96+.04*sin(x*28+sin(y*24))+.016*cos(x*87-y*37);
  const light=(.067+(.68-.26*x)*pow(key,1.65))*(.54+.46*T.MathUtils.smoothstep(y,.25,1.72))*wash;
  for(let j=0;j<3;j++)pigment[3*i+j]=pigment[3*i+j]*light+.004;
 }
 geo.deleteAttribute('normal');
 geo.setAttribute('color',new T.Float32BufferAttribute(pigment,3));
 const statue=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false,toneMapped:false}));
 statue.name='前殿 · 铜坐佛';
 return statue;
}
