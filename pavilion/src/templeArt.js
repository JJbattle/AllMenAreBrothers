// The pedestal stays put. Waist, head and arms have separate pivots facing
// the stairs (+Z). Sculpt both in an inward-facing frame, then mirror one.
import * as T from 'three';

const {sin,cos,PI}=Math,tau=PI*2;
const gold=0xc6a267,rim=0xe9c986,ochre=0x93673f,umber=0x5b3e32;
const black=0x332c2b,hair=0x4b3830,ivory=0xffefcb,ruby=0xac422e,jade=0x528585;
const patina=0x557775,brass=0xb99155,deep=0x354b4e;

function glaze(){
  // Linear RGB, a scattering of chalky specks over a broad run of ochre.
  const data=new Uint8Array(128*128*4);
  let seed=239081;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<128*128;i++){
    const x=i%128*tau/128,y=Math.floor(i/128)*tau/128;
    const stain=sin(2*x-y+.9*sin(3*y))+cos(y*6+.75*sin(x*3))+sin(x*7+y*5);
    const p=random(),w=198+stain*9+random()*22-(p<.023?57:0);
    data.set([w,w-.8*stain,w-1.65*stain,255],i*4);
  }
  // Pinholes and ragged patches of old soot gather along a few long folds.
  // Paint through the four edges so no new boundary appears at a repetition.
  for(let i=0;i<112;i++){
    let x=128*random(),y=128*random();
    let v=.5-random(),w=random()*.5+.1;
    const depth=25+random()*54,n=1+random()**3*24;
    for(let j=0;j<n;j++){
      const width=1+random()**3*3;
      for(let q=0;q<width;q++){
        const p=4*((Math.floor(x+q)&127)+128*(Math.floor(y)&127));
        const fade=1-depth*random()/255;
        for(let c=0;c<3;c++)data[p+c]=Math.max(data[p+c]*fade,88);
      }
      x+=v+.62*(random()-.5);y+=w;
    }
  }
  const tex=new T.DataTexture(data,128,128);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;
  return tex;
}

function sculpture(material,name){
  const points=[],tints=[],tri=[],uv=[];
  let transform=new T.Matrix4();
  function loft(col,rows){
    const start=points.length/3,k=rows[0].length;
    const base=new T.Color(col);
    for(let j=0;j<rows.length;j++)for(let i=0;i<k;i++){
      const [x,y,z,shade=1]=rows[j][i];
      const p=new T.Vector3(x,y,z).applyMatrix4(transform);
      points.push(p.x,p.y,p.z);
      tints.push(base.r*shade,base.g*shade,base.b*shade);
      uv.push(1.87*(p.x+.52*p.z),2.31*(p.y+.35*p.z));
      if(j){
        const a=start+k*(j-1)+i,b=a+(i===k-1?1-k:1);
        tri.push(a,b,b+k,a,b+k,a+k);
      }
    }
    const last=start+k*(rows.length-1);
    for(let j=2;j<k;j++)tri.push(start,start+j,start+j-1,last,last+j-1,last+j);
  }
  // Section entries are height, radius in X / Z, wash and optional offset.
  function vessel(col,x,y,z,shape,n=14,phase=0){
    loft(col,shape.map(([h,w,d=w,v=1,dx=0,dz=0])=>Array.from({length:n},(_,i)=>{
      const a=phase+i*tau/n;
      return [x+dx+w*sin(a),y+h,z+dz+d*cos(a),v*(1+.033*sin(i*8+h))];
    })));
  }
  function oval(col,x,y,z,w,h=w,d=w,n=9){
    vessel(col,x,y,z,[[-h,w*.22,d*.22,.53],[-h*.66,w*.78,d*.78,.79],
      [0,w,d,1],[h*.69,w*.76,d*.76,1.08],[h,w*.21,d*.21,1.07]],n);
  }
  // Sweep ovals along a centreline. A preferred forward vector flattens
  // fluttering strips and lets their gilded piping follow the edges.
  function cord(col,line,n=6,aspect=1){
    let prev=new T.Vector3(0,0,1);
    loft(col,line.map(([x,y,z,r,v=1],i)=>{
      const a=line[i-1]||line[i],b=line[i+1]||line[i];
      const tangent=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
      if(Math.abs(tangent.dot(prev))>.98)prev.set(0,1,0);
      const across=new T.Vector3().crossVectors(tangent,prev).normalize();
      const front=prev=new T.Vector3().crossVectors(across,tangent).normalize();
      return Array.from({length:n},(_,j)=>{
        const u=j*tau/n,w=sin(u)*r,d=cos(u)*r*aspect;
        return [x+across.x*w+front.x*d,y+across.y*w+front.y*d,z+across.z*w+front.z*d,v*(.96+.09*cos(u))];
      });
    }));
  }
  // Embossed ring and studs on surfaces facing outwards.
  function medal(x,y,z,r,gem=jade){
    oval(ochre,x,y,z,r,r,.39*r,12);
    oval(rim,x,y,z+.17*r,r*.89,r*.89,.28*r,12);
    oval(umber,x,y,z+.34*r,r*.71,r*.71,.18*r,12);
    for(let i=0;i<8;i++){
      const a=i*tau/8;
      oval(gold,x+.48*r*sin(a),y+.48*r*cos(a),z+.47*r,r*.19,r*.19,r*.105,5);
    }
    oval(gem,x,y,z+.56*r,r*.32,r*.32,r*.22,8);
  }
  function within(x,y,z,pitch,yaw,fn){
    const old=transform;
    transform=old.clone().multiply(new T.Matrix4().makeTranslation(x,y,z))
      .multiply(new T.Matrix4().makeRotationY(yaw)).multiply(new T.Matrix4().makeRotationX(pitch));
    fn();transform=old;
  }
  function mesh(){
    const geo=new T.BufferGeometry();
    for(const [key,values,n] of [['position',points,3],['color',tints,3],['uv',uv,2]])
      geo.setAttribute(key,new T.Float32BufferAttribute(values,n));
    geo.setIndex(tri);geo.computeVertexNormals();
    const item=new T.Mesh(geo,material);item.name=name;
    item.castShadow=item.receiveShadow=true;
    return item;
  }
  function cut(){
    const part=mesh();
    points.length=tints.length=tri.length=uv.length=0;
    return part;
  }
  return {vessel,oval,cord,within,medal,mesh,cut};
}

function guardian(mat,open,pedestalOnly=false){
  const {vessel,oval,cord,within,medal,mesh,cut}=sculpture(mat,open?'山门 · 张口':'山门 · 亮拳');
  const skin=open?0x819ea5:0xce7d60,shadow=open?0x587a88:0xa04c37;
  const mail=open?0x46596a:0x70433a,scale=open?0x637d91:0xa55b42;
  const silk=open?0x9e4b3c:0x557e80, lining=open?0xceb384:0xd9a359;
  const gem=open?ruby:jade;
  // Stone footing and a two-tier lotus seat.
  vessel(0xa8a396,0,0,0,[[0,1.38,1.13,.69],[.12,1.38,1.13],[.17,1.29,1.05],
    [.27,1.24,.98,.61],[.34,1.36,1.1,.94],[.39,1.34,1.09,1.08]],8,PI/8);
  vessel(0x647774,0,0,0,[[.38,1.16,.96,.52],[.55,1.13,.96],[.66,1.11,.94]],20);
  vessel(ochre,0,0,0,[[.625,1.202,1,.72],[.675,1.237,1.09],[.72,1.223,1.08,1.24]],24);
  for(let k=0;k<16;k++){
    const a=tau*k/16;
    within(1.113*sin(a),0,.948*cos(a),0,a,()=>{
      vessel(k%2?0x8d9f93:0x7c978d,0,0,0,[[.37,.127,.09,.5],[.45,.219,.13,.8],
        [.553,.196,.17],[.64,.124,.119,1.15],[.699,.01,.067,1.14]],7);
      cord(gold,[[0,.39,.108,.012],[0,.55,.181,.016],[0,.66,.119,.002]],4);
    });
  }
  const pedestal=cut();
  // The combat game supplies its own rigged pair on these lotus seats.
  if(pedestalOnly){
    pedestal.name='金刚莲座';
    pedestal.position.set(open?4.5:-4.5,0,2.5);
    pedestal.rotation.y=open?-.1:.1;
    return pedestal;
  }
  const boots=[];
  // Boots, leg bindings, tucked trousers and knees bent away from one another.
  for(const s of [-1,1]){
    within(s*.47,0,s*(open?-.14:.14),0,s*.24,()=>{
      vessel(black,0,0,0,[[.679,.223,.35,.65,0,.13],[.757,.224,.369,1,0,.14],
        [.86,.215,.35,1,0,.14],[.95,.175,.22,1,0,.01],[1.23,.186,.179,.7]],10);
      vessel(ochre,0,.742,.136,[[0,.224,.38],[.032,.228,.384,1.24]],10);
      oval(0x795442,0,.855,.357,.206,.112,.155);
      cord(gold,[[-.177,.858,.438,.012],[-.093,.917,.451,.019],[0,.958,.412,.024],[.093,.917,.451,.019],[.177,.858,.438,.012]],5);
      vessel(scale,0,0,0,[[.899,.213,.229,.58],[1.125,.223,.227],[1.248,.227,.235,.8]]);
      for(const y of [.921,1.02,1.126])vessel(gold,0,y,0,[[0,.235,.243,.73],[.028,.237,.246]],14);
      oval(mail,0,1.33,0,.295,.272,.274);
      medal(0,1.343,.268,.15,ochre);
    });
    cord(mail,[[.47*s,1.3,s*(open?-.14:.14),.229],[.45*s,1.55,0,.325],[.25*s,1.98,-.09,.32]],10);
    boots.push(cut());
  }
  // Lamellar apron. Overlapping gilt-edged leaves wrap around the hips.
  vessel(mail,0,0,0,[[1.54,.682,.401,.55],[1.8,.687,.425],[2.21,.503,.335]]);
  for(let k=0;k<10;k++){
    const a=k*tau/10;
    within(.52*sin(a),0,.33*cos(a),0,a,()=>{
      for(let i=0;i<2;i++){
        const y=1.355+i*.31+.143*Math.abs(sin(a)),z=.307-i*.102;
        const p=[[-.209,y+.193,z+.023,.017],[-.123,y+.094,z+.074,.016],
          [0,y+.005,z+.098,.018],[.123,y+.094,z+.074,.016],[.209,y+.193,z+.023,.017]];
        vessel(i?scale:mail,0,y,z,[[0,.026,.031,.73,0,.06],[.155,.23,.074,.9],
          [.307,.223,.08,1,0,-.059],[.495,.173,.051,.67,0,-.182]],8);
        cord(gold,p,5);
        for(const u of [-1,0,1])oval(lining,.115*u,y+.114+.082*Math.abs(u),z+.056,.018,.018,.034,5);
      }
    });
  }
  const legs=cut();
  // Large convex breastplate, belted at its narrowest point.
  vessel(mail,0,0,0,[[1.96,.465,.369,.7],[2.18,.562,.414],[2.47,.625,.435],
    [2.77,.75,.455],[2.95,.735,.406],[3.134,.39,.295],[3.19,.27,.241]],16);
  for(const s of [-1,1]){
    oval(scale,.305*s,2.799,.235,.392,.268,.243,12);
    cord(gold,[[.646*s,2.84,.309,.017],[.43*s,2.597,.405,.026],[.239*s,2.55,.421,.018],[0,2.606,.439,.023]]);
    cord(ochre,[[s*.628,3.016,.209,.066],[s*.416,2.87,.442,.072],[s*.206,2.74,.481,.064],
      [0,2.642,.498,.065],[-.254*s,2.482,.433,.054],[-.453*s,2.338,.329,.051]],6,.48);
    cord(rim,[[s*.628,3.03,.247,.015],[s*.416,2.885,.482,.014],[s*.206,2.755,.514,.013],
      [0,2.662,.532,.013],[-.254*s,2.497,.46,.013],[-.453*s,2.344,.363,.012]],5);
    cord(ochre,[[s*.506,2.375,.281,.021],[s*.231,2.323,.417,.029],
      [s*.135,2.378,.45,.018],[s*.134,2.443,.455,.021],[s*.207,2.46,.435,.019],
      [s*.235,2.411,.426,.017],[s*.187,2.403,.451,.007]],6);
    cord(gold,[[s*.224,2.363,.414,.01],[s*.105,2.365,.456,.012],[0,2.5,.45,.009]],5);
  }
  medal(0,2.677,.508,.139,gem);
  vessel(silk,0,0,0,[[1.95,.553,.424,.7],[2.08,.621,.49],[2.24,.59,.467],[2.282,.568,.439,.78]]);
  for(const y of [2.024,2.216])vessel(gold,0,y,0,[[0,.62,.494,.7],[.032,.618,.491,1.16]],18);
  for(let k=-4;k<=4;k++)oval(gold,.591*sin(.34*k),2.143,.49*cos(.34*k),.028,.028,.019,6);
  medal(0,2.14,.501,.217,ruby);
  // Flowing scarves behind each pauldron, with two separate folds of colour.
  for(const s of [-1,1]){
    const curve=[[.33,3.08,-.11,.073],[.666,3.28,-.145,.121],
      [1,3.31,-.082,.12],[1.19,3.145,-.08,.105],[1.03,2.922,-.1,.102],
      [.85,2.48,-.187,.11],[.758,2.12,-.29,.12],[.95,1.82,-.23,.095],
      [1.177,1.57,-.15,.125],[1.16,1.39,.01,.13],[.96,1.33,.102,.096],[.892,1.53,.114,.018]];
    const line=curve.map(([x,y,z,r])=>[s*x,y,z,r]);
    const folded=[];
    for(let i=1;i<line.length;i++){
      const mix=t=>line[i].map((x,j)=>x*t+(1-t)*line[i-1][j]);
      folded.push(mix(i===1?0:.238),mix(i===line.length-1?1:.762));
    }
    cord(silk,folded,8,.42);
    cord(lining,folded.map(([x,y,z,r])=>[x,y,z+r*.41,r*.11]),5);
    cord(shadow,[[s*.52,2.95,0,.256],[s*.762,2.82,.058,.224],[s*.91,2.43,.179,.195]],10);
    oval(skin,s*.829,2.625,.134,.225,.252,.237);
    within(s*.691,2.917,.015,.09,0,()=>{
      vessel(scale,0,0,0,[[-.27,.37,.352,.5,0,.012],[-.178,.342,.328,.86],
        [.02,.319,.307,1.03],[.145,.255,.255,1.14],[.234,.12,.16]],10);
      for(let j=0;j<3;j++){
        const r=.375-.028*j;
        vessel(gold,0,-.265+.114*j,0,[[0,r,r-.01,.56],[.038,r-.005,r-.017]],10);
      }
      medal(0,-.034,.302,.128,gem);
    });
  }
  const torso=cut();
  // Outside hand encircles the shaft of an upright vajra staff.
  const shaftY=open?2.77:2.565,slope=-.115;
  const poleX=y=>-1.158+slope*(y-shaftY);
  const pos=(y,r)=>[poleX(y),y,.61,r];
  function bracer(a,b,c){
    // Use the same axis for the bands and the leather under them.
    const at=(t,r)=>[...a.map((v,i)=>v+(b[i]-v)*t),r];
    cord(skin,[a.concat(.176),at(.24,.186),at(.9,.129),c.concat(.116)],10);
    cord(ochre,[at(.176,.189),at(.34,.22),at(.903,.161)],11);
    for(const [t,r] of [[.265,.223],[.456,.221],[.832,.18]])
      cord(gold,[at(t,r),at(t+.068,r-.005)],11);
  }
  bracer([-.892,2.428,.148],[-1.081,shaftY,.555],[-1.083,shaftY,.61]);
  cord(umber,[pos(.68,.063),pos(3.585,.045)],10);
  for(const y of [.731,shaftY-.299,shaftY+.261,3.23,3.307,3.43])
    cord(gold,[pos(y,.079),pos(y+.044,.072)],9);
  oval(skin,-1.068,shaftY,.589,.142,.191,.154);
  for(let k=0;k<4;k++){
    const y=shaftY+.112-.078*k,x=poleX(y);
    cord(skin,[[x-.043,y,.501,.053],[x-.091,y,.641,.062],[x-.047,y,.729,.052],
      [x+.061,y-.01,.734,.041]],7);
  }
  cord(skin,[[-.99,shaftY+.11,.612,.071],[-1.06,shaftY+.131,.741,.055],[-1.158,shaftY+.018,.765,.045]],7);
  within(poleX(3.37),3.37,.61,0,0,()=>{
    vessel(gold,0,0,0,[[0,.084],[.101,.125],[.182,.083],[.36,.075],[.51,.006]],8);
    for(let i=0;i<4;i++)within(0,0,0,0,i*PI/2,()=>{
      cord(gold,[[0,.037,0,.043],[.142,.138,0,.041],[.171,.218,0,.032],
        [.143,.312,0,.024],[.062,.392,0,.009]],7);
    });
    oval(ruby,0,.16,.095,.039,.061,.029);
  });
  const weapon=cut();
  // The inside arm comes out of the niche. On the right the palm is open
  // with splayed fingers; on the left the knuckles face the traveller.
  const y=open?2.83:2.565;
  oval(skin,.904,2.399,.346,.197,.209,.187);
  bracer([.91,2.375,.343],[1.025,y-.08,.821],[1.032,y,.888]);
  if(open){
    oval(skin,1.028,y,.881,.186,.232,.109,11);
    for(let i=0;i<4;i++){
      const a=i-1.5,x=1.02+a*.088,tip=y+[.34,.421,.382,.3][i];
      cord(skin,[[x,y+.085,.9,.061],[x+a*.024,y+.249,.934,.046],
        [x+a*.051,tip,.91,.038],[x+a*.055,tip+.012,.891,.026]],7);
    }
    cord(skin,[[.956,y-.042,.939,.09],[.874,y+.005,.976,.074],[.759,y+.083,.96,.05],
      [.692,y+.068,.939,.031]],7);
    cord(shadow,[[.93,y+.083,.98,.008],[1.03,y+.092,.995,.01],[1.154,y+.065,.963,.005]],4);
  }else{
    oval(skin,1.033,y,.902,.219,.209,.182,10);
    for(let i=0;i<4;i++){
      const x=.885+.105*i;
      cord(skin,[[x,y+.099,.893,.064],[x,y+.104,1.025,.069],[x,y+.048,1.096,.067],
        [x,y-.067,1.085,.053],[x,y-.113,1.023,.035]],7);
    }
    cord(skin,[[.9,y+.051,.867,.09],[.817,y-.042,.976,.087],[.886,y-.12,1.09,.065],
      [1.028,y-.116,1.08,.055]],7);
  }
  const forearm=cut();
  // Face. Deep orbital shadows, raised brows, narrowed eyes and a moustache
  // are modelled in relief so a low camera can read the expression.
  oval(shadow,0,3.21,.048,.26,.314,.236);
  cord(gold,[[-.349,3.098,.096,.05],[-.225,3.005,.31,.047],[0,2.93,.44,.046],
    [.223,3.005,.31,.047],[.349,3.098,.096,.05]],8);
  for(let i=-4;i<=4;i++){
    const a=i*.306;
    oval(gold,.37*sin(a),2.941+.17*(1-cos(a)),.44*cos(a),.043,.053,.062,7);
  }
  within(0,3.559,.199,open?.302:.248,.095,()=>{
    oval(hair,0,.103,-.115,.342,.326,.29,14);
    vessel(skin,0,0,0,[[-.343,.118,.153,.54,0,.066],[-.255,.233,.232,.846,0,.053],
      [-.114,.287,.246,.96,0,.012],[.052,.304,.259],[.185,.263,.231],[.302,.16,.116]],16);
    for(const s of [-1,1]){
      const side=line=>line.map(([x,y,z,r])=>[s*x,y,z,r]);
      oval(skin,.311*s,-.049,-.002,.079,.157,.064);
      oval(shadow,.319*s,-.04,.053,.043,.091,.013);
      oval(gold,.32*s,-.198,.026,.041,.073,.033);
      oval(skin,.161*s,-.105,.158,.116,.122,.097);
      oval(shadow,.128*s,.011,.222,.125,.089,.053);
      oval(ivory,s*.129,.011,.249,.09,.049,.039);
      oval(black,.113*s,.01,.286,.034,.039,.012);
      oval(ivory,.101*s,.022,.299,.008,.009,.006,5);
      cord(black,side([[.032,.026,.29,.007],[.129,.058,.284,.013],[.225,.05,.256,.008]]),5);
      cord(hair,side([[.016,.045,.29,.016],[.059,.068,.309,.038],[.171,.11,.277,.045],
        [.242,.132,.197,.024],[.298,.206,.143,.005]]),7);
      cord(shadow,side([[.031,.099,.272,.009],[.102,.16,.236,.017],[.173,.179,.203,.005]]),5);
      cord(shadow,side([[.088,-.044,.286,.002],[.165,-.052,.267,.012],[.22,-.016,.221,.003]]),5);
      cord(shadow,side([[.045,-.109,.306,.008],[.16,-.169,.27,.009],[.203,-.225,.193,.005]]),5);
      cord(shadow,side([[.043,-.078,.293,.005],[.136,-.097,.27,.014],[.225,-.187,.211,.006]]),5);
      cord(black,side([[.012,-.109,.33,.022],[.076,-.107,.308,.031],[.139,-.143,.288,.028],
        [.212,-.159,.237,.021],[.259,-.087,.2,.004]]),7);
      cord(hair,side([[.271,.154,.095,.048],[.281,-.085,.101,.039],[.232,-.239,.102,.052],
        [.114,-.31,.193,.043],[0,-.377,.176,.008]]),7);
    }
    oval(skin,0,.009,.266,.061,.143,.059);
    oval(skin,0,-.071,.302,.094,.054,.067);
    for(const s of [-1,1])oval(black,.049*s,-.088,.352,.022,.012,.01,6);
    if(open){
      oval(0x73372e,0,-.217,.265,.151,.112,.055,14);
      oval(0x351f20,0,-.217,.295,.135,.085,.039,14);
      oval(0xb0503c,0,-.262,.322,.084,.028,.016);
      for(let j=-2;j<=2;j++)oval(ivory,.041*j,-.168,.329-.005*Math.abs(j),.024,j%2===0?.018:.015,.014,6);
      for(const s of [-1,1])vessel(ivory,.093*s,-.203,.307,[[0,.006],[.046,.021]],6);
    }else{
      cord(umber,[[-.174,-.218,.255,.003],[-.09,-.182,.297,.016],[0,-.172,.309,.018],
        [.09,-.182,.297,.016],[.174,-.218,.255,.003]],6);
      oval(shadow,0,-.213,.286,.084,.021,.014);
    }
    cord(hair,[[-.093,-.272,.228,.054],[0,-.351,.274,.071],[.027,-.423,.218,.011]],7);
    // Five flame-shaped gilt leaves on a band of lacquered leather.
    vessel(ochre,0,0,0,[[.177,.31,.283,.7],[.248,.334,.302],[.316,.302,.26]],14);
    for(let i=-2;i<=2;i++)within(0,0,0,0,.634*i,()=>{
      const h=.56-.066*Math.abs(i);
      vessel(gold,0,0,.231,[[.21,.107,.068,.57],[.33,.112,.068],[h-.054,.026,.036,1,0,-.027],
        [h,.006,.016,1.35,0,-.061]],7);
      medal(0,.298,.301,.075,i%2?gold:gem);
    });
    oval(hair,0,.353,-.051,.198,.211,.204);
    oval(gold,0,.537,-.057,.158,.067,.148);
    vessel(rim,0,0,-.045,[[.56,.087],[.637,.105],[.744,.009]],9);
  });
  const head=mesh(),statue=new T.Group();
  statue.name=torso.name;
  const waist=new T.Group();
  waist.name='金刚腰身';waist.position.y=2;
  statue.add(legs,waist);statue.legs=legs;statue.waist=waist;
  legs.geometry.translate(0,-.68,0);legs.position.y=.68;
  statue.boots=boots;
  for(const boot of boots){
    boot.geometry.translate(0,-2,0);boot.position.y=1.32;legs.add(boot);
  }
  torso.position.y=-2;waist.add(torso);
  function hinge(part,x,y,z){
    part.geometry.translate(-x,-y,-z);
    part.position.set(x,y-2,z);
    waist.add(part);
  }
  statue.weapon=weapon;hinge(weapon,-.9,2.43,.15);hinge(forearm,.91,2.39,.343);hinge(head,0,3.1,0);
  statue.arm=forearm;statue.head=head;statue.base=pedestal;
  statue.position.set(open?4.5:-4.5,0,2.5);
  statue.rotation.y=open?-.1:.1;
  if(open)statue.scale.x=-1;
  return statue;
}

function burner(mat){
  const {vessel,oval,cord,within,medal,mesh,cut}=sculpture(mat,'首院 · 铜香炉');
  // Weathered granite base, slightly battered at the top edge.
  vessel(0xc9c0ad,0,0,0,[[-.066,.882,.882,.46],[.064,.9,.9,.72],
    [.157,.877,.877,.85],[.182,.839,.839,1.32]],24);
  for(let i=0;i<12;i++){
    const a=i*tau/12;
    cord(0x89877f,[[.887*sin(a),.007,.887*cos(a),.005],
      [.904*sin(a),.065,.904*cos(a),.007],[.88*sin(a),.146,.88*cos(a),.002]],4);
  }
  const plinth=cut();plinth.name='香炉石座';
  // Three beast feet, chased knee plates and gilded claws.
  for(let i=0;i<3;i++)within(0,0,0,0,tau*i/3,()=>{
    vessel(deep,0,0,.338,[[.173,.102,.089,.58],[.221,.107,.085],
      [.301,.072,.068,1,0,-.016],[.478,.102,.109,.86,0,-.052],
      [.564,.157,.15,1,0,-.039],[.671,.106,.129,1,0,-.036]],9);
    vessel(brass,0,.243,.331,[[0,.093,.087,.69],[.028,.084,.077]],9);
    for(const s of [-1,0,1])oval(brass,s*.055,.21,.405,.029,.026,.058,6);
    medal(0,.543,.421,.1,patina);
    for(const s of [-1,1])cord(gold,[[s*.035,.274,.399,.008],
      [s*.049,.389,.39,.009],[s*.086,.483,.43,.006]],5);
  });
  // The vessel is hollow down to its bed of ash.
  vessel(patina,0,0,0,[[.493,.26,.26,.51],[.563,.419,.419,.72],
    [.694,.558,.558,.81],[.81,.59,.59,1.05],[.936,.548,.548,1.08],
    [1.037,.459,.459,.85],[1.146,.493,.493],[1.173,.528,.528,1.09]],32);
  for(const [y,r,h] of [[.565,.435,.027],[.702,.571,.031],[.771,.594,.018],
    [.985,.521,.025],[1.018,.496,.018],[1.106,.498,.025],[1.154,.558,.055]]){
    vessel(brass,0,y,0,[[0,r*.996,r*.996,.65],[h*.48,r*1.016,r*1.016,1.03],
      [h,r*.998,r*.998,1.28]],32);
  }
  // Relief cloud frets sit proud of the rounded belly. Follow the changing
  // radius so each end of a curl meets the bronze at the same depth.
  for(let k=0;k<10;k++)within(0,0,0,0,k*tau/10,()=>{
    const relief=(points,r)=>cord(brass,points.map(([u,h,v=1])=>{
      const d=(h<.694?.558-1.06*(.694-h):h<.81?.59-.28*(.81-h):.59-.316*(h-.81)-.44*(h-.81)**2)+.002;
      return [d*sin(u),h,d*cos(u),r*v];
    }),5);
    relief([[-.308,.836,.26],[-.221,.851],[-.155,.928],[-.078,.9],[-.023,.958],
      [.029,.94],[.104,.897],[.178,.936],[.228,.865],[.312,.839,.25]],.012);
    for(const s of [-1,1]){
      relief([[0,.839,.19],[s*.069,.842],[s*.142,.894],[s*.189,.862],
        [s*.176,.821],[s*.128,.82],[s*.135,.85,.2]],.01);
      relief([[s*.069,.68,.4],[s*.104,.646],[s*.227,.617],[s*.29,.68,.3]],.011);
    }
    oval(gold,0,.909,.558,.02,.024,.016,6);
  });
  for(const s of [-1,1]){
    const ear=[[s*.46,.913,0,.072],[s*.639,.995,0,.078],[s*.688,1.377,0,.068],
      [s*.481,1.377,0,.073],[s*.421,1.191,0,.061]];
    cord(patina,ear,8,1.38);
    cord(brass,ear.map(([x,y,z,r])=>[x,y,z+r*1.26,r*.45]),6,.45);
    cord(brass,ear.map(([x,y,z,r])=>[x,y,z-r*1.26,r*.45]),6,.45);
    medal(s*.674,1.362,.068,.049,ochre);
  }
  vessel(deep,0,0,0,[[1.195,.481],[1.212,.478]],30);
  vessel(brass,0,0,0,[[1.189,.566],[1.233,.551],[1.233,.48],[1.194,.474]],32);
  oval(0xb7ada0,0,1.21,0,.436,.034,.436,26);
  const bronze=cut();
  bronze.geometry.computeBoundingBox();
  for(const s of [-1,0,1]){
    const x=.08*s,y=s?1.76:1.81,z=-.01*Math.abs(s);
    cord(0x8d452c,[[x*.57,1.211,0,.008],[x,y,z,.007]],6);
    cord(0xff8b43,[[x,y-.014,z,.009],[x,y,z,.008]],6);
    oval(0xbcb4a5,x,y+.004,z,.008,.009,.008,5);
  }
  const incense=cut();incense.name='线香';
  // Ash collects just beyond the fallen rim. Keep the granite plinth
  // upright and the ears sideways so the lip rests clear of the stone.
  for(let i=0;i<36;i++){
    const s=.026+(i%7)*.014;
    oval(i%3?0xaa9c89:0x675c55,2.49+.38*sin(i*1.58)+.18*cos(i*3),
      .014,.04+.48*cos(i*2.37),s,.013,s*.58,7);
  }
  for(let i=0;i<3;i++){
    cord(0x653e2b,[[2.19+.17*i,.04,-.23+i*.18,.012],[2.66+i*.14,.036,.25-i*.23,.01]],6);
  }
  const ash=mesh();ash.name='散香';
  const item=new T.Group();item.name='首院 · 炉台';
  item.add(plinth,bronze,incense,ash);
  item.position.set(-2.2,0,-11);
  item.topple=down=>{
    incense.visible=!down;ash.visible=down;
    if(down){
      bronze.rotation.set(PI/2,PI/2,0,'YXZ');
      bronze.position.set(.91,bronze.geometry.boundingBox.max.z+.013,.04);
    }else{
      bronze.rotation.set(0,0,0);
      bronze.position.set(0,0,0);
    }
  };
  item.topple(false);
  return item;
}

export function buildTempleArt({pedestalOnly=false}={}){
  const material=new T.MeshLambertMaterial({map:glaze(),vertexColors:true,
    color:new T.Color().setScalar(1.12),side:T.DoubleSide});
  const art=new T.Group();
  art.add(guardian(material,false,pedestalOnly),guardian(material,true,pedestalOnly),burner(material));
  if(pedestalOnly)return art;
  for(const m of art.children.slice(0,2)){
    m.base.position.copy(m.position);m.base.rotation.copy(m.rotation);
    art.add(m.base);
  }
  return art;
}
