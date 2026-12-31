// One indexed, painted skin per actor. The pose solver works in metres, facing +Z.
// Local geometry is in bone space at the identity bind pose. In particular this
// lets both hands follow one staff throughout the stroke without sliding apart.
import * as T from 'three';

const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos;
const V = T.Vector3, down = new V(0, -1, 0), up = new V(0, 1, 0);
const sat = x => Math.max(0, Math.min(1, x));
const smooth = (x, lo, hi) => { const k = sat((x-lo)/(hi-lo)); return k*k*(3-2*k); };
const mix = (a,b,k) => a+(b-a)*k;
const wash = (c,k) => new T.Color(c).multiplyScalar(k);
const charcoal = 0x241e20, leather = 0x53372e, brass = 0xbd8b4e, straw = 0xe2bf82;
const sides = [-1,1];
const shapes = new Map();
const joints = ['hip','body','head','weapon','arm-1','wrist-1','palm-1','arm1','wrist1','palm1',
  'thigh-1','shin-1','foot-1','thigh1','shin1','foot1','robe-1','robe1'];

function paper() {
  const n=128, b=new Uint8Array(n*n*4);
  let seed=17;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let y=0;y<n;y++) {
    let fibre=rand();
    for(let x=0;x<n;x++) {
      const i=4*(n*y+x);
      fibre=fibre*.8+.2*rand();
      b[i]=b[i+1]=b[i+2]=198+32*rand()+24*fibre;
      b[i+3]=255;
    }
  }
  const map=new T.DataTexture(b,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}
const paint=new T.MeshLambertMaterial({map:paper(),vertexColors:true,side:T.DoubleSide});
const shades=[paint,...[0xe5e9ef,0xf8eee2,0xeae5db].map(color=>{
  const m=paint.clone();
  m.color.set(color);
  return m;
})];

// Parametric sections follow the silhouette rather than faceting a cylinder.
// Rings are [height, half-width, depth, centre-z, centre-x, hem slope].
function sculpt() {
  const pos=[], idx=[], clr=[], uv=[], skin=[], weights=[];
  let joint=0;
  const on=name=>{ joint=joints.indexOf(name); };
  function point(x,y,z,c,v) {
    pos.push(x,y,z);
    uv.push((x+.65*z)*3.4,(y-.57*z)*3.4);
    clr.push(c.r*v,c.g*v,c.b*v);
    if(joint<0) {
      // Pin the cloth at the waist. Below the belt both knees carry the hem.
      const f=smooth(-y,-.012,.176), left=smooth(x,-.055,.055);
      skin.push(0,joints.length-2,joints.length-1,0);
      weights.push(1-f,f*(1-left),f*left,0);
    }else{
      skin.push(joint,0,0,0); weights.push(1,0,0,0);
    }
  }
  function stitch(start,n,rows,open=false) {
    const stride=n+Number(open);
    for(let y=0;y<rows-1;y++) for(let x=0;x<n;x++){
      const a=start+y*stride+x,b=start+y*stride+(x+1)%stride;
      idx.push(a,b,a+stride,b,b+stride,a+stride);
    }
  }
  function loft(color,rows,n=12,crease=0,arc=null,relief=null) {
    const c=new T.Color(color),start=pos.length/3;
    const a0=arc?arc[0]:0,span=arc?arc[1]-arc[0]:TAU;
    for(let r=0;r<rows.length;r++) {
      const [y,w,d=w,z=0,x=0,slope=0]=rows[r];
      for(let j=0;j<n+Number(!!arc);j++){
        const a=a0+span*j/n, s=sin(a), u=cos(a);
        const f=crease*(sin(a*6+r*.36)+.43*cos(a*9-r*.5));
        const px=x+w*s*(1+f), py=y+slope*s, pz=z+d*u*(1+f);
        const tone=(.86+.11*r/(rows.length-1)+f*2.6+.065*cos(3*a+r*.1))*(1+.06*u);
        if(!relief)point(px,py,pz,c,tone);
        else {
          const [dz,light]=relief(px,py,u);
          point(px,py,pz+dz,c,tone*light);
        }
      }
    }
    stitch(start,n,rows.length,!!arc);
  }
  function oval(c,x,y,z,w,h,d,n=10,rows=6) {
    const rings=[];
    for(let i=0;i<=rows;i++){
      const a=PI*i/rows, t=Math.max(.002,sin(a));
      rings.push([y-h*cos(a),w*t,d*t,z,x]);
    }
    loft(c,rings,n);
  }
  // Tapered brush strokes, bindings and the hat's bamboo struts.
  function stroke(color,pts,r,n=5) {
    const c=new T.Color(color), start=pos.length/3;
    let x=new V(1,0,0);
    for(let i=0;i<pts.length;i++){
      const p=new V(...pts[i]);
      const axis=new V(...pts[Math.min(i+1,pts.length-1)]).sub(new V(...pts[Math.max(0,i-1)])).normalize();
      if(Math.abs(x.dot(axis))>.96) x.set(0,Math.abs(axis.y)<.8?1:0,Math.abs(axis.y)<.8?0:1);
      const z=new V().crossVectors(x,axis).normalize();
      x.crossVectors(axis,z).normalize();
      const w=Array.isArray(r)?r[i]:r;
      for(let j=0;j<n;j++){
        const a=TAU*j/n;
        const q=p.clone().addScaledVector(x,w*sin(a)).addScaledVector(z,w*cos(a));
        point(q.x,q.y,q.z,c,.9+.1*cos(a));
      }
    }
    stitch(start,n,pts.length);
  }
  function band(c,y,w,d,h=.012,slope=0) {
    loft(c,[[y,w,d,0,0,slope],[y+.003,w+.006,d+.006,0,0,slope],
      [y+h,w+.005,d+.005,0,0,slope],[y+h+.002,w,d,0,0,slope]],16);
  }
  function result(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(clr,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4));
    geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
  return {on,loft,oval,stroke,band,result};
}

function costume(kind) {
  const red=kind==='red', blue=kind==='blue', deity=red||blue;
  const officer=kind==='luda', soldier=kind==='soldier', armed=officer||soldier;
  const attendant=kind==='attendant',elder=kind==='elder'||attendant, butcher=kind==='zheng', wood=kind==='wood', monk=kind==='monk';
  const w=deity?1.47:officer?1.39:butcher?1.31:elder?.92:1;
  const flesh=blue?0x4264ad:red?0xbb3527:elder?0xc39270:wood?0xae6b48:butcher?0xd08a61:0xc58d67;
  const coat=blue?0x293f82:red?0x9c251b:officer?0x2b3745:soldier?0x516372:
    attendant?0x747b76:elder?0x946d4b:wood?0xb6966a:butcher?0x974d3c:0x8c9290;
  const belt=deity?0x9b422a:officer?0x802f26:0x5d4234;
  const pants=armed?0x373943:wood?0x637884:deity?0x998475:0x8b8074;
  const trim=armed?brass:deity?0xe1ae56:0xddd0b3;
  const iron=officer?0x393336:0x3a4047;
  return {kind,red,blue,deity,officer,soldier,armed,elder,attendant,butcher,wood,monk,w,flesh,coat,belt,pants,trim,iron};
}

// Zheng's cheek pads, compressed jowls and the lines running from each
// nostril into the jaw are one continuous skin, also in the overhead shot.
function butcherHead(g,{flesh}) {
  const {loft,oval,stroke,band}=g;
  const hair=0x251917,crease=0x894932;
  const relief=(x,y,u)=>{
    const p=Math.abs(x),bell=(d,w)=>Math.exp(-((d/w)**2));
    const cheek=bell(p-.067,.037)*bell(y+.036,.028);
    const jowl=bell(p-.066,.043)*bell(y+.081,.031);
    const socket=bell(p-.044,.025)*bell(y-.005,.016);
    const fold=p-.027+.66*(y+.036),ridge=bell(y+.059,.032);
    const chin=bell(y+.129,.006)*bell(p,.075);
    const dz=.026*cheek+.019*jowl-.014*socket-.006*chin+
      ridge*(.007*bell(fold-.01,.015)-.005*bell(fold,.004));
    const light=1-.25*socket-.21*chin-.31*ridge*bell(fold,.005)-.16*bell(y+.06,.005)*bell(p-.081,.022);
    const front=smooth(u,0,.52);
    return [dz*front,1+(light-1)*front];
  }
  const rings=[[-.162,.027,.034,.036],[-.151,.066,.066,.024],[-.129,.087,.085,.016],
    [-.107,.103,.098,.011],[-.077,.112,.104,.008],[-.041,.116,.105,.009],
    [-.016,.113,.106,.008],[.008,.107,.104,.004],[.033,.105,.11,.003],
    [.071,.1,.115,-.005],[.114,.074,.097,-.006],[.142,.007,.014,-.006]];
  const surface=[];
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],b=rings[i],n=Math.ceil((b[0]-a[0])/.004);
    for(let j=0;j<n;j++)surface.push(a.map((x,k)=>mix(x,b[k],j/n)));
  }
  loft(flesh,[...surface,rings.at(-1)],64,0,null,relief);
  function line(s,c,points,r){
    stroke(c,points.map(([x,y,offset=.0013])=>{
      const i=rings.findIndex(row=>row[0]>=y),a=rings[i-1],b=rings[i];
      const k=(y-a[0])/(b[0]-a[0]),u=Math.sqrt(1-(x/mix(a[1],b[1],k))**2);
      return [s*x,y,mix(a[3],b[3],k)+u*mix(a[2],b[2],k)+relief(s*x,y,u)[0]+offset];
    }),r,6);
  }
  for(const s of sides){
    const lift=s<0?.0025:0;
    oval(flesh,.112*s,-.026,-.001,.022,.038,.023);
    oval(0xa65939,.119*s,-.023,.018,.009,.024,.006);
    // Upturned inner brows. The rim of the iris stays visible against
    // the whites; the small point of light follows the same world side.
    oval(0x824736,.043*s,.004,.091,.032,.021,.012,18,8);
    oval(0xf3d4b6,.043*s,.004,.099,.025,.0123,.0115,24,10);
    oval(0x35221a,.0405*s,.004,.110,.008,.0086,.003,16,8);
    oval(0x100e0c,.0405*s,.004,.112,.0053,.006,.002,12,6);
    oval(0xffefdb,.0405*s-.002,.007,.114,.00135,.00125,.0008);
    stroke(hair,[[s*.017,.002,.108],[s*.027,.013,.107],[s*.042,.018,.104],
      [s*.058,.015,.102],[s*.068,.005,.098],[s*.079,.002,.082]],[.001,.002,.0026,.002,.0017,.0004],7);
    stroke(crease,[[s*.023,-.002,.107],[s*.036,-.009,.104],[s*.052,-.009,.105],
      [s*.064,-.005,.098],[s*.072,.001,.091]],[.0004,.0014,.0016,.0011,.0003],6);
    line(s,0x924f35,[[.027,-.011],[.045,-.015],[.063,-.014],[.073,-.01],[.081,-.003]],
      [.0004,.0015,.0015,.001,.0003]);
    line(s,0xe39a6b,[[.033,-.017],[.05,-.021],[.068,-.019],[.08,-.012]],[.0005,.002,.0018,.0003]);
    line(s,0x9c553a,[[.057,-.022],[.073,-.022],[.087,-.013]],[.0004,.0011,.0003]);
    stroke(hair,[[s*.009,.023+lift,.116],[s*.022,.032+lift,.114],[s*.039,.034+lift,.11],
      [s*.06,.026,.098],[s*.078,.017,.079],[s*.091,.01,.055]],[.002,.008,.008,.007,.004,.0007],8);
    stroke(0x523026,[[s*.012,.032,.116],[s*.035,.039+lift,.109],[s*.063,.032,.095],
      [s*.077,.024,.081]],[.0004,.0024,.0017,.0004]);
    stroke(crease,[[s*.007,.018,.115],[s*.01,.035,.115],[s*.02,.045,.111]],[.0004,.0013,.0002]);
    stroke(crease,[[s*.07,.004,.093],[s*.081,.007,.077],[s*.088,.012,.062]],[.0003,.0012,.0002]);
    // Deep nose wings and heavy downturned whiskers.
    oval(0xc97b53,.021*s,-.035,.12,.016,.013,.015,15,8);
    oval(0x49261f,.019*s,-.041,.131,.009,.004,.005,12,6);
    line(s,0x834329,[[.033,-.035,.006],[.041,-.044,.003],[.05,-.058],[.059,-.074],[.061,-.089],[.058,-.098]],
      [.0005,.002,.002,.002,.0014,.0004]);
    line(s,0xe59c6c,[[.04,-.034],[.047,-.042],[.057,-.057],[.066,-.074],[.065,-.09]],
      [.0003,.002,.003,.002,.0005]);
    line(s,0x9a5035,[[.064,-.05],[.075,-.057],[.087,-.06],[.097,-.058]],[.0002,.0013,.0014,.0003]);
    line(s,0x954d31,[[.065,-.095],[.074,-.084],[.076,-.072]],[.0002,.001,.0004]);
    for(let i=0;i<5;i++){
      const v=i*.0025;
      stroke(i%2?hair:0x362218,[[s*.002,-.048-v,.122],[s*.022,-.052-v,.123],
        [s*.039,-.058-v,.128],[s*(.051+i*.0006),-.067-v,.13],[s*(.067-i*.002),-.076-v,.127]],
        [.001,.004,.004,.003,.0003],6);
    }
    // Closely clipped beard at the jaw line leaves the chin folds exposed.
    stroke(hair,[[s*.1,.06,.035],[s*.106,-.013,.042],[s*.103,-.062,.042],
      [s*.091,-.098,.061],[s*.068,-.119,.079],[s*.033,-.13,.092]],
      [.018,.011,.01,.015,.016,.014],8);
    for(let i=0;i<9;i++){
      const x=.056+.005*i,y=-.107+.002*i+.004*cos(i*3);
      line(s,0x40251c,[[x,y],[x-.004,y-.01],[x-.011,y-.02]],[.0003,.0018,.0035]);
    }
  }
  loft(flesh,[[-.047,.014,.012,.123],[-.034,.023,.022,.125],[-.022,.018,.019,.119],
    [.003,.013,.013,.109],[.022,.013,.007,.108]],14);
  oval(0xd17e55,0,-.032,.127,.024,.017,.019,20,10);
  stroke(crease,[[-.039,.044,.104],[-.016,.047,.111],[0,.045,.114],[.019,.047,.111],[.039,.044,.104]],
    [.0003,.0011,.001,.0011,.0003]);
  // The open mouth has a dark inner plane, an uneven line of upper
  // incisors and a lower lip. Sink the corners into the surrounding skin.
  loft(0x743429,[[-.103,.015,.004,.11],[-.097,.031,.009,.108],[-.085,.039,.013,.106],
    [-.071,.034,.012,.11],[-.061,.018,.009,.114],[-.059,.002,.004,.116]],20);
  loft(0x32191b,[[-.099,.015,.005,.115],[-.094,.027,.009,.113],[-.084,.036,.013,.11],
    [-.072,.032,.013,.112],[-.064,.014,.009,.116],[-.063,.002,.003,.118]],24);
  stroke(0xd7b18c,[[-.029,-.077,.12],[-.018,-.071,.123],[-.004,-.069,.125],
    [.012,-.07,.125],[.022,-.073,.122],[.03,-.078,.119]],[.001,.0027,.0032,.0031,.0026,.0007],7);
  oval(0x934a42,0,-.094,.12,.021,.004,.003,16);
  stroke(0xb8694f,[[-.033,-.091,.112],[-.02,-.099,.119],[0,-.102,.122],
    [.022,-.098,.118],[.033,-.092,.111]],[.0007,.003,.004,.0028,.0007],8);
  loft(hair,[[-.147,.026,.024,.075],[-.134,.061,.037,.07],[-.113,.054,.023,.081]],18,.027);
  for(let i=-9;i<=9;i++){
    const x=i*.0064,edge=Math.abs(i)/9;
    stroke(wash(hair,.93+.2*cos(i*6.4)),[[x,-.113-.004*sin(i*2.7),.108-.02*edge*edge],
      [x,-.124,.105-.018*edge*edge],[x*.72,-.151+.012*edge-.009*sin(i*12),.096-.018*edge*edge]],
      [.001,.007,.0006]);
  }
  const cap=0x55483e;
  loft(cap,[[.054,.117,.125,0,0,.006],[.083,.114,.131,-.005],[.123,.098,.114,-.02],
    [.156,.068,.077,-.031],[.163,.003,.003,-.03]],20,.032);
  band(wash(cap,.65),.053,.118,.126,.012,.006);
  band(wash(cap,1.35),.091,.112,.123,.008,-.009);
  oval(cap,-.099,.048,-.081,.047,.03,.036);
  for(const s of sides)stroke(cap,[[-.103,.042,-.083],[-.147,.023+s*.023,-.12],[-.165,-.03+s*.034,-.142]],[.015,.023,.009]);
}

function carveHead(g,p) {
  const {on,loft,oval,stroke,band}=g;
  const {elder,officer,wood,butcher,deity,soldier,red,blue,flesh,trim,iron}=p;
  on('head');
  if(butcher)return butcherHead(g,p);
  const hair=elder?0xe9e3d7:0x211c1b, ink=0x32201c;
  const shade=wash(flesh,.55);
  const f=deity?1.29:officer?1.15:elder?.9:1;
  loft(flesh,[[-.128,.029,.032,.06],[-.119,.05*f,.058,.052],[-.088,.072*f,.085,.025],
    [-.057,.084*f,.096,.014],[-.024,.094*f,.107,.008],[.005,.093*f,.104,.004],
    [.026,.095*f,.11,.001],[.064,.095*f,.111,-.005],[.103,.076*f,.093,-.006],
    [.13,.047*f,.065,-.007],[.141,.016,.022,-.006],[.142,.001,.001]],20);
  for(const s of sides){
    const x=s*f;
    oval(flesh,.094*x,-.022,.002,.02,.036,.021);
    oval(shade,.104*x,-.02,.019,.008,.021,.006,7,4);
    oval(wash(flesh,.99),.048*x,-.028,.073,.031*f,.026,.023);
    // Deep sockets, narrow eyelids and a raised ridge at the tail of the brow.
    oval(shade,.042*x,.003,.095,.032,.014,.012);
    oval(deity?straw:0xe7c5a6,.04*x,.005,.105,.022,deity?.008:.005,.005);
    oval(charcoal,.036*x,.004,.11,.006,deity?.008:.005,.003,8,4);
    stroke(ink,[[.016*x,.003,.111],[.038*x,.011,.112],[.07*x,.009,.091]],[.001,.003,.001]);
    const high=elder?.008:deity?-.005:.003;
    stroke(hair,[[.008*x,.011+high,.114],[.028*x,.017+high,.114],[.055*x,.026,.103],
      [.076*x,.023,.076],[.092*x,elder?.009:.029,.05]],[.003,deity?.014:.007,.008,.004,.0007]);
    if(elder||deity) stroke(shade,[[.068*x,.001,.094],[.058*x,-.009,.103],[.032*x,-.01,.106]],[.0006,.002,.0004]);
    oval(flesh,.016*x,-.036,.114,.014,.011,.014);
    oval(ink,.014*x,-.041,.125,.006,.0035,.004,6,4);
    stroke(shade,[[.021*x,-.042,.117],[.034*x,-.05,.108],[.048*x,-.073,.094]],[.001,.002,.0007]);
  }
  if(elder||officer)for(let j=0;j<2;j++) {
    const y=.033+.011*j;
    stroke(wash(flesh,.72),[[-.044,y,.096],[-.015,y+.003,.11],[.012,y,.111],[.045,y+.001,.096]],
      [.0004,.0013,.0013,.0004]);
  }
  loft(flesh,[[-.046,.012,.01,.118],[-.037,.019,.021,.122],[-.025,.015,.021,.118],
    [.003,.011,.013,.108],[.022,.014,.006,.104]],10);
  if(red){
    oval(0x681910,0,-.076,.11,.055,.046,.019);
    oval(0x27151a,0,-.076,.123,.045,.04,.014);
    oval(0xc77554,0,-.101,.135,.029,.008,.005);
    stroke(0xe8bd91,[[-.031,-.059,.131],[0,-.051,.135],[.031,-.059,.131]],[.003,.007,.003]);
  }else{
    stroke(blue?charcoal:0x743e33,[[-.038,-.071,.1],[0,-.067,.116],[.038,-.071,.1]],
      [.0008,elder||wood?.007:.003,.0008]);
    stroke(wash(flesh,.75),[[-.027,-.072,.107],[0,-.077,.115],[.027,-.072,.107]],[.001,.004,.001]);
  }
  if(officer||elder||wood){
    for(const s of sides) {
      stroke(hair,[[.002*s,-.054,.119],[.021*s,-.054,.119],[.04*s,-.061,.111],
        [.061*s,-.071,.102],[.074*s,-.092,.084]],[.002,.008,.009,.006,.0005]);
      if(!elder&&!officer)stroke(hair,[[.092*s,.048,.036],[.089*s,-.028,.042],[.078*s,-.081,.045],[.048*s,-.107,.07],[0,-.124,.096]],
        [.017,.009,.014,.02,.02]);
    }
    const end=p.attendant?-.122:elder?-.234:officer?-.168:-.141;
    for(let i=-7;i<=7;i++){
      const x=i*.007;
      stroke(wash(hair,.77+.21*cos(i*7)),[[x,-.089-.005*sin(i),.107-.00036*i*i],[x,-.118,.113-.00039*i*i],
        [x*.72,end+.005*Math.abs(i)-.009*sin(i*12),.118-.00039*i*i]],[.004,.009,.0007]);
    }
  }
  if(soldier){
    loft(iron,[[.022,.113,.127],[.055,.112,.13],[.103,.096,.112],[.142,.061,.073],[.16,.017,.017]],16);
    band(0x222832,.022,.115,.128,.02);
    band(0x86735c,.022,.118,.131,.005);
    oval(0x84735b,0,.161,0,.022,.014,.022);
    for(const s of sides){
      stroke(iron,[[s*.098,.039,-.023],[s*.105,-.032,-.033],[s*.097,-.102,-.043]],[.036,.037,.028]);
      stroke(leather,[[s*.09,.039,.064],[s*.08,-.061,.06],[s*.056,-.117,.034]],.006);
    }
  }
  if(officer){
    // A tied cloth cap with a slanted front band and a gathered knot behind
    // the crown. The broad jaw sits in a close-cropped, uneven military beard.
    const cap=0x183238, seam=0x304949;
    loft(hair,[[-.113,.098,.091,-.019],[-.063,.119,.115,-.018],[.053,.119,.125,-.006],
      [.136,.071,.085,-.01]],20,.025,[.95,TAU-.95]);
    loft(hair,[[-.168,.019,.018,.087],[-.153,.066,.049,.074],[-.125,.094,.072,.056],
      [-.095,.105,.071,.045],[-.078,.083,.047,.057]],26,.032);
    for(const s of sides){
      // The short cheek beard bridges the jaw and the temples.
      loft(hair,[[-.118,.026,.034,.036,s*.069],[-.091,.028,.053,.039,s*.075],
        [-.067,.019,.046,.032,s*.087],[-.045,.012,.031,.036,s*.098],
        [.026,.011,.024,.038,s*.101],[.055,.015,.024,.038,s*.098]],13,.035);
      for(let j=0;j<12;j++){
        const t=j/11;
        stroke(wash(hair,1+.58*sin(j*4.1)),[[s*(.081+.012*t),-.09+.065*t,.082-.029*t],
          [s*(.087+.013*t),-.108+.053*t,.074-.031*t],
          [s*(.072+.034*t),-.136+.043*t+.004*cos(j*5),.071-.041*t]],[.003,.006,.0004]);
      }
      stroke(0x211a18,[[s*.008,.014,.112],[s*.031,.021,.116],[s*.063,.026,.1],[s*.092,.031,.058]],
        [.004,.011,.009,.002],7);
      stroke(0x56372a,[[s*.031,.011,.11],[s*.064,.014,.1],[s*.085,.011,.076]],[.001,.003,.0005]);
      stroke(hair,[[s*.007,-.053,.121],[s*.031,-.057,.122],[s*.052,-.063,.117],[s*.065,-.085,.103]],
        [.003,.011,.01,.001],7);
    }
    loft(cap,[[.036,.122,.13,-.007,0,.006],[.092,.121,.137,-.011],[.129,.105,.128,-.028],
      [.154,.076,.104,-.058],[.174,.04,.066,-.078],[.185,.001,.003,-.1]],24,.022);
    // The folds turn toward the rear instead of forming a round metal brim.
    for(let i=0;i<3;i++){
      const y=.034+i*.019;
      loft(i===0?0x132326:i===1?seam:cap,[[y,.124,.133,-.006,0,.004+i*.007],
        [y+.008,.126,.136,-.006,0,.006+i*.007],[y+.022,.123,.132,-.006,0,.009+i*.007]],25);
    }
    loft(cap,[[.111,.092,.082,-.095],[.14,.099,.094,-.093],[.177,.084,.081,-.078],
      [.207,.054,.055,-.069],[.216,.001,.003,-.056]],24,.081);
    for(let j=-4;j<=4;j++){
      const x=.019*j;
      stroke(j%2?0x294447:0x152729,[[x*.72,.092,.108],[x,.135,.097-.003*j*j],
        [x*.88,.16,.039],[x*.42,.194,-.047]],[.003,.008,.009,.002],6);
    }
    // Narrow red cloth tie, compressed at the knot and frayed at the end.
    oval(0x76271c,-.01,.183,-.046,.033,.018,.028);
    stroke(0xa53725,[[-.019,.185,-.034],[-.025,.213,-.072],[-.028,.224,-.13],[-.023,.211,-.178]],
      [.009,.016,.019,.001],7);
  }
  if(deity){
    for(let j=0;j<16;j++){
      const a=j*TAU/16;
      oval(hair,.092*sin(a),.031+.046*cos(a),.092*cos(a)-.01,.036,.044,.034,8,5);
    }
    oval(hair,0,.158,-.071,.081,.076,.081);
    band(brass,.094,.106,.106,.03);
    for(let i=-2;i<=2;i++)oval(trim,i*.035,.153-.014*Math.abs(i),.095-Math.abs(i)*.018,
      .021,.049-.009*Math.abs(i),.015,8,5);
    oval(0xa14e28,0,.146,.113,.015,.019,.012);
    stroke(wash(flesh,.21),[[-.072,-.016,.097],[-.065,-.042,.099],[-.077,-.052,.088],
      [-.069,-.088,.081],[-.055,-.105,.081]],[.0008,.0025,.002,.002,.0004]);
  }
  if(wood) {
    loft(0xb98b48,[[.058,.295,.294],[.065,.296,.297],[.155,.12,.12],[.191,.026,.026],[.192,.001,.001]],28,.013);
    for(let i=0;i<18;i++){
      const a=i*TAU/18;
      stroke(0x906633,[[.019*sin(a),.194,.019*cos(a)],[.296*sin(a),.065,.296*cos(a)]],.003);
    }
    for(const s of sides)stroke(leather,[[s*.127,.063,0],[s*.063,-.117,.027],[0,-.15,.036]],.003);
  }
}

function carveBody(g,p){
  const {on,loft,oval,stroke,band}=g;
  const {deity,elder,red,officer,butcher,wood,w,flesh,coat,belt,trim,armed,iron}=p;
  on('body');
  const depth=.14*w;
  loft(flesh,[[.452,.086*w,.078],[.61,.074*w,.071,.014],[.671,.069*w,.068,.02]]);
  loft(coat,[[-.027,.163*w,.117*w],[.123,.149*w,.12*w],[.219,.179*w,.141*w,.007],
    [.356,.201*w,.147*w,.012],[.47,.221*w,.139*w],[.516,.208*w,.116*w],
    [.555,.129*w,.093*w],[.57,.074*w,.081]],20,.039);
  if(armed||deity) {
    for(let i=0;i<5;i++){
      const y=.131+.069*i, d=(.138+.014*sin(i*.73))*w, r=(.187+.01*i)*w;
      loft(deity?coat:iron,[[y,r,d],[y+.06,r+.009*w,d+.004],[y+.075,r-.004,d-.003]],20,.008);
      band(i===0||i===4?trim:wash(iron,.54),y,r,d,.006);
      if(armed)for(let j=0;j<24;j++){
        const a=(j+(i%2)*.5)*TAU/24, x=sin(a), z=cos(a);
        stroke(0x26252b,[[x*(r+.004),y,z*(d+.006)],[x*(r+.013*w),y+.064,z*(d+.011)]],.0027,4);
        stroke(i%2?0xad8054:0x916947,[[x*(r+.007),y+.003,z*(d+.008)],[x*(r+.008),y+.023,z*(d+.009)]],.004,4);
      }
    }
    band(0x31282a,.531,.116*w,.097,.031);
    band(trim,.557,.117*w,.099,.007);
    const cy=deity?.297:.402;
    oval(brass,0,cy,depth*1.12,.058*w,.058*w,.014);
    oval(trim,0,cy,depth*1.12+.01,.045*w,.045*w,.014);
    oval(deity?coat:leather,0,cy,depth*1.12+.023,.021*w,.021*w,.01);
    if(officer){
      // Stagger the bottom rows over the broad leather girdle. The belly
      // remains substantial in profile, even when the chest twists away.
      loft(0x392b29,[[.001,.231,.191],[.093,.264,.22],[.157,.26,.213],[.205,.236,.183]],24,.012);
      band(0x672f24,.017,.248,.204,.039,-.005);
      band(0x52392c,.029,.258,.211,.038,.005);
      oval(0xa77c47,0,.047,.218,.062,.032,.011,16);
      oval(0x56372a,0,.047,.229,.042,.023,.007,14);
      for(const s of sides)oval(brass,s*.108,.045,.197,.013,.017,.008);
      for(let i=0;i<2;i++) {
        const y=.077+i*.04;
        band(i===0?0x675044:0x24232a,y,.265,.219,.011);
        for(let j=0;j<18;j++) {
          const a=j*TAU/18;
          stroke(0x746754,[[.267*sin(a),y,.223*cos(a)],[.265*sin(a),y+.032,.221*cos(a)]],.0035,4);
        }
      }
      // The flower boss and the cords sit proud of the dark iron lamellae.
      oval(0x593b2a,0,cy,depth*1.12+.018,.053,.053,.007,18);
      for(let j=0;j<8;j++){
        const a=TAU*j/8;
        oval(wash(brass,.89+.19*sin(a)),.032*cos(a),cy+.032*sin(a),depth*1.12+.023,.013,.013,.006,8,4);
      }
      oval(0xe1b772,0,cy,depth*1.12+.031,.021,.021,.008);
      stroke(belt,[[-.207,.484,.171],[-.127,.477,.203],[0,.471,.219],[.127,.477,.203],[.207,.484,.171]],
        [.016,.011,.011,.011,.016],8);
      for(const s of sides){
        stroke(wash(belt,1.44),[[s*.199,.49,.177],[s*.178,.452,.202],[s*.19,.401,.185],
          [s*.167,.341,.18]],[.018,.017,.017,.007],7);
        stroke(belt,[[s*.195,.49,.18],[s*.228,.491,.173],[s*.239,.465,.163],[s*.201,.457,.184],
          [s*.195,.49,.18]],.01,7);
      }
    }
    for(const s of sides){
      const cloth=deity?(red?0xd4964e:0xa34d31):belt;
      stroke(cloth,[[s*.159*w,.489,-.118*w],[s*.153*w,.556,-.03],[s*.143*w,.536,.099*w],
        [s*.146*w,.465,.135*w],[s*.164*w,.352,.121*w]],[.019,.031,.028,.026,.013]);
      oval(cloth,s*.143*w,.471,.133*w,.039,.032,.028);
      if(deity){
        stroke(trim,[[s*.024,.415,.158*w],[s*.085,.445,.158*w],[s*.16,.41,.14*w],[s*.134,.362,.144*w],[s*.101,.381,.157*w]],.009);
        stroke(cloth,[[s*.159*w,.49,-.115*w],[s*.279*w,.361,-.195*w],[s*.29*w,.192,-.159*w],
          [s*.20*w,.172,-.105*w]],[.029,.049,.033,.018],7);
      }
    }
  }else{
    if(butcher)oval(flesh,0,.274,.114,.172,.273,.13,16,10);
    for(const s of sides){
      const cross=butcher?s*.066:-s*.108;
      const flap=[[s*.089,.556,.041],[s*.096,.507,.103*w],[s*.054,.424,.155*w],
        [s*.012,.349,.16*w],[cross,.188,.126*w]];
      if(butcher) { flap[2][0]*=1.97; flap[3][0]=s*.09; flap[3][2]=.2; }
      stroke(trim,flap,[.024,.026,.025,.021,.018]);
      stroke(wash(coat,.78),flap.map(([x,y,z])=>[x+.017*s,y-.012,z+.013]),.023,7);
    }
    for(let i=0;i<3&&!butcher;i++) {
      stroke(wash(coat,.65),[[-.16,.159+i*.03,.069],[-.071,.194+i*.03,.142],[.045,.223+i*.032,.147],[.165,.317+i*.03,.098]],
        [.002,.008,.006,.001]);
    }
    if(elder&&!p.attendant){
      loft(0x9c422e,[[.062,.188,.149],[.213,.196,.153,0,0,.071],[.336,.208,.147,0,0,.129],
        [.386,.178,.146,0,0,.16]],22,.03);
      band(0xc48058,.365,.189,.155,.01,.163);
    }
    if(wood) {
      for(let j=0;j<14;j++){
        const x=.039*(j%7-3),z=-.155-.042*(j%2);
        stroke(j%3===0?0x8e6239:0x694124,[[x,-.023,z],[x*1.13,.352,z-.033],[x*1.5,.63+.107*sin(j*8),z-.094]],
          [.024,.022,.017],7);
      }
      for(const y of [.145,.433])stroke(0xbd9259,[[-.142,y,-.145],[-.137,y,-.26],[.132,y,-.26],[.142,y,-.145]],.014);
      for(const s of sides)stroke(0xab824e,[[s*.13,.492,-.19],[s*.148,.552,0],[s*.15,.452,.119],[s*.174,.183,.047]],.016);
    }
  }
  on('robe');
  const hem=elder?-.76:armed?-.305:butcher?-.202:-.236;
  const skirt=elder&&!p.attendant?0x9c422d:armed?iron:coat;
  const sw=.266*w, sd=.208*w;
  loft(skirt,[[hem,.234*w,.164*w],[hem+.009,sw,sd,0,0,.024],[hem+.096,.25*w,sd-.009],
    [hem*.45,.236*w,.185*w],[.014,.194*w,.15*w],[.14,.151*w,.122*w]],26,.049);
  if(!armed&&!deity&&!elder&&!butcher) {
    stroke(wash(coat,.63),[[.156,.064,.091],[.099,-.052,.156],[.011,-.169,.208],[-.094,hem,.197]],
      [.004,.011,.012,.002]);
    stroke(wash(coat,1.27),[[.148,.064,.093],[.093,-.052,.157],[.005,-.169,.21],[-.102,hem,.193]],
      [.001,.004,.005,.001]);
  }
  if(armed||deity) {
    if(officer)loft(0x722f24,[[hem-.063,.244*w,.188*w,0,0,.027],[hem-.058,.248*w,.19*w,0,0,.027],
      [hem+.112,.226*w,.17*w]],28,.065);
    for(let i=0;i<5;i++){
      const y=hem+i*(.093-hem)/5;
      band(i===0?trim:wash(iron,.75),y,sw-i*.014*w,sd-i*.011*w,.011,i===0?.024:0);
    }
    for(let i=0;i<20;i++){
      const a=TAU*i/20,x=sin(a),z=cos(a);
      stroke(i%4===2?trim:charcoal,[[sw*x,hem+.024*x,sd*z],[.232*w*x,-.077,.18*w*z],[.17*w*x,.096,.14*w*z]],i%4===2?.007:.003);
    }
  }
  if(elder||butcher){
    const apron=butcher?0xd2b391:p.attendant?0x787f7b:0x9c432e;
    loft(apron,[[hem-.042,.282*w,.23*w,0,0,.021],[hem+.08,.267*w,.218*w],[.022,.218*w,.186*w],[.199,.185*w,.192*w]],26,.058,[-1.24,1.25]);
    if(elder&&!p.attendant) {
      for(let j=0;j<6;j++) band(0xcb8556,hem+.06+j*.141,(.275-j*.011)*w,(.224-j*.008)*w,.005,.013);
      for(const a of [-1,-.48,0,.48,1])stroke(0xd49767,[[.28*w*sin(a),hem+.014,.229*w*cos(a)],[.217*w*sin(a),0,.186*w*cos(a)]],.004);
    }
    if(butcher)band(0xe6cfad,.125,.257,.249,.067,.014);
  }
  on('hip');
  if(!elder) {
    const dz=butcher?.243:.142*w;
    band(belt,.054,.184*w,dz,.067,-.009);
    band(wash(belt,1.42),.068,.191*w,dz+.006,.015,.011);
    if(armed) {
      oval(brass,0,.09,dz+.01,.061,.043,.012);
      oval(leather,0,.09,dz+.022,.041,.029,.008);
      for(const s of sides)oval(trim,s*.115,.091,dz-.011,.018,.021,.009);
    }else{
      oval(belt,-.062,.091,dz+.006,.051,.041,.026);
      for(const s of sides)stroke(belt,[[-.063,.085,dz],[-.071+s*.032,.01,sd+.015],[-.082+s*.061,hem+.043*s,sd+.023]],
        [.016,.026,.013]);
    }
  }
}

function carveLimbs(g,p){
  const {on,loft,oval,stroke,band}=g;
  const {armed,officer,elder,deity,butcher,flesh,coat,pants,trim,iron,w}=p;
  const wrap=armed?0x453b36:0xbbaa91;
  for(const s of sides) {
    on('thigh'+s);
    if(!elder)loft(pants,[[-.468,.036*w,.04*w],[-.421,.097*w,.097*w],[-.363,.113*w,.114*w],
      [-.319,.099*w,.104*w],[-.25,.117*w,.12*w],[-.096,.109*w,.112*w],[.01,.098*w,.101*w]],14,.065);
    on('shin'+s);
    if(!elder)loft(wrap,[[-.427,.051*w,.056*w],[-.358,.049*w,.05*w],[-.204,.065*w,.07*w],
      [-.104,.068*w,.074*w],[-.037,.07*w,.074*w],[.031,.063*w,.063*w]],10,.035);
    else loft(wrap,[[-.441,.051,.058],[-.311,.057,.061]],10);
    for(let j=0;j<6&&!elder;j++){
      const r=(.05+.0038*j)*w;
      band(wash(wrap,j%2===0?.72:1.13),-.37+j*.052,r,r+.002,.019,j%2===0?-.03:.03);
    }
    on('foot'+s);
    const width=.07*Math.sqrt(w);
    loft(0xd8c09b,[[-.081,width,.137,.06],[-.066,width+.004,.142,.06]],12);
    loft(0x382e29,[[-.067,width,.139,.06],[-.035,width,.14,.062],[-.002,width-.005,.115,.032],
      [.018,width-.005,.077],[.029,width-.012,.059]],12);
    on('arm'+s);
    const c=deity?flesh:elder&&!p.attendant&&s>0?0x9f462c:coat, r=(elder?.111:.084)*w;
    loft(c,[[-.363,.048*w,.049*w],[-.317,r*.97,r],[-.262,r*1.12,r*1.1],[-.222,r*.97,r*.98],
      [-.14,r*1.08,r*1.08],[-.032,r*1.05,r*1.17],[.022,r,r*1.03],[.067,r*.67,r*.67],[.081,.014,.012]],16,.044);
    if(!deity) band(trim,-.31,r*1.07,r*1.06,.044,.009*s);
    if(officer){
      oval(iron,0,-.003,0,.139,.123,.145,16,9);
      for(const y of [-.243,-.194])band(0x1d2530,y,.117,.116,.021,.018*s);
    }
    if(armed||deity)for(let j=0;j<3;j++){
      const y=-.142+j*.065, b=(.102-.005*j)*w+(officer?.015:0);
      loft(deity?coat:iron,[[y,b,b+.004],[y+.044,b-.005,b],[y+.09,b*.78,b*.8]],16);
      band(armed?0x97754c:brass,y,b,b+.005,.009);
      if(officer)for(let k=0;k<13;k++){
        const angle=k*TAU/13;
        oval(0xb48d5a,(b+.002)*sin(angle),y+.024,(b+.002)*cos(angle),.0045,.0045,.0045,5,3);
        stroke(0x201d20,[[b*sin(angle),y+.015,b*cos(angle)],[(b-.004)*sin(angle),y+.065,(b-.004)*cos(angle)]],.0024,4);
      }
    }
    on('wrist'+s);
    loft(elder||officer?c:flesh,[[-.31,.044*w,.04*w],[-.264,.039*w,.042*w],[-.151,.053*w,.053*w],
      [-.071,.063*w,.061*w],[0,.056*w,.057*w],[.039,.03*w,.03*w]],12);
    if(officer)oval(coat,0,0,0,.105,.09,.105,12);
    if(armed||deity){
      loft(deity?coat:leather,[[-.274,.051*w,.053*w],[-.099,.067*w,.066*w]],12);
      for(let i=0;i<3;i++) band(i===1?0x886036:trim,-.276+i*.085,(.051+.008*i)*w,(.053+.007*i)*w,.014);
    }else if(elder){
      loft(c,[[-.25,.112,.151,-.048],[-.187,.125,.177,-.068],[-.056,.105,.126,-.043],[.024,.09,.104]],16,.06);
      band(trim,-.243,.107,.146,.021);
    }else if(!butcher)band(trim,-.046,.08,.076,.03);
    on('palm'+s);
    const h=w*.054;
    oval(flesh,0,0,-.009,h*.94,h*1.1,h*.93);
    for(let i=0;i<4;i++) {
      const y=h*(i-1.5)*.4;
      stroke(wash(flesh,.93+.04*(i%2)),[[-s*.032*w,y,-h*.48],[-s*.043*w,y,.014*w],
        [-s*.029*w,y,.036*w],[s*.003*w,y,.039*w]],[.013*w,.013*w,.012*w,.01*w]);
    }
    stroke(flesh,[[s*.03*w,h*.5,-.015],[s*.042*w,h*.54,.021],[s*.014*w,.012,.039]],
      [.019*w,.019*w,.014*w],7);
  }
}

function carveWeapon(g,p) {
  const {on,loft,oval,band,stroke}=g;
  const {deity,blue,red,officer,soldier,monk}=p;
  if(!deity&&!monk&&!officer&&!soldier)return;
  on('weapon');
  const base=deity?-.274:officer?-1.04:monk?-.86:-.65;
  const end=red?.88:blue?.323:officer?1.122:monk?.95:1.39;
  const w=deity?.034:officer?.026:.021;
  loft(monk?0x986c43:0x573622,[[base-.01,.001],[base,w],[end,w],[end+.008,.001]],10);
  for(const y of [base,base+.05,end-.076,end-.028])band(monk?0x745234:brass,y,w,w,.021);
  if(deity){
    oval(brass,0,base,0,.06,.054,.06);
    for(const y of blue?[-.14,.22,.29]:[-.14,.22,.35,end-.11])band(brass,y,.045,.045,.025);
    if(blue){
      // One blade for the plinth, leap, fight and fall. Its belly at .68
      // follows the original striking point, with the tip still at .85.
      loft(brass,[[.302,.047,.048],[.32,.136,.079],[.348,.139,.081],[.361,.061,.043]],12);
      loft(0x90a2a2,[[.346,.071,.019],[.41,.083,.021],[.64,.096,.019,0,.01],
        [.727,.102,.016,0,.004],[.791,.075,.013,0,-.024],[.851,.002,.002,0,-.091]],8);
      stroke(0xf1ead2,[[.071,.352,0],[.083,.41,0],[.106,.64,0],[.106,.727,0],
        [.051,.791,0],[-.091,.851,0]],[.004,.006,.008,.007,.005,.001]);
      for(const s of sides)stroke(0x596568,[[-.038,.37,.018*s],[-.036,.66,.017*s],[-.04,.78,.013*s]],
        [.004,.004,.001]);
    }else{
      const rows=[];
      for(let j=0;j<=12;j++)rows.push([end+.166-.185*cos(j*PI/12),.006+.164*sin(j*PI/12)]);
      loft(0x74533a,rows,24,.077);
      oval(brass,0,end+.351,0,.041,.03,.041);
    }
  } else if(soldier){
    loft(0x952f20,[[end-.146,.046],[end-.097,.051],[end-.028,.031],[end,.018]],14,.15);
    loft(0xc6c8c8,[[end,.019,.015],[end+.053,.052,.022],[end+.108,.04,.017],[end+.282,.001,.001]],4);
  }
}

// Only the two actors lifted by the collar have a moving lapel. The outer
// rings sit inside the existing coat. The inner rings converge on the left
// fingers while the edge of the lining rolls over the thumb.
function makeLapel(p,body,mesh,collar) {
  const cloth=new T.BufferGeometry(), count=56;
  const points=[], gathered=[], colors=[], indices=[], uv=[];
  const {butcher}=p;
  const baseColor=butcher?0x9f4d37:0x79392e, piping=butcher?0xc8996d:0xb8874a;
  const socket=new V(),pinch=new V(),lastPinch=new V();
  const restGrip=new V(.169,.52,.796-1.22);
  const local=new T.Matrix4(),fromRoot=new T.Matrix4();
  const cx=butcher?.143:.153, cy=butcher?.424:.439;
  const baseDepth=(x,y)=>{
    const r=Math.sqrt(Math.max(.08,1-(x/.28)**2));
    const shoulder=.202*r-.45*Math.max(0,y-.427);
    if(!butcher)return shoulder;
    const chest=.114+.13*Math.sqrt(Math.max(0,1-(x/.172)**2-((y-.274)/.273)**2));
    return Math.max(shoulder,chest);
  };
  // Stitches are much tighter on the turned edge than at the shoulder.
  const profile=[
    // gathered radius, pull, height, wrinkle amplitude, shade
    [1,0,-.026,.001,.62],[.93,.04,-.009,.006,.77],
    [.77,.18,.011,.017,.94],[.60,.38,.018,.023,1.03],
    [.45,.57,.013,.022,.95],[.32,.77,.005,.016,.74],
    [.22,.91,.001,.008,.64],[.18,1,.003,.005,.88],
    [.23,1.18,.012,.008,1.04],[.255,1.30,.018,.008,1.11],
    [.22,1.33,.021,.006,.98],[.14,1.31,.017,.007,.66],
    [.07,1.28,.011,.003,.55],[.001,1.26,.005,.001,.39]
  ];
  for(let k=0;k<profile.length;k++) {
    const [radius,amount,lift,ripple,shade]=profile[k];
    for(let i=0;i<count;i++) {
      const a=i*TAU/count;
      const fold=Math.sin(7*a+.22*k)+.35*Math.cos(11*a-.19*k);
      const r=radius*(1+.053*fold);
      const across=cos(a)*r, along=sin(a)*r;
      const edge=cos(a)<-.61||k>=9&&k<=10;
      const seam=cos(a)<-.71&&cos(a)>-.88||k===10||i===48||i===52;
      const c=new T.Color(seam?piping:edge?wash(baseColor,.59):baseColor)
        .multiplyScalar(shade*(.95+(seam?.09:.31)*fold));
      const rx=cx+.104*across,ry=cy+along*(along>0?.135:.218);
      // Leave the grip term out of the rest mesh. Its value depends on the
      // current palm and on the way the chest twists under the blow.
      const x=rx-cx*amount+.013*along;
      const y=ry-cy*amount-.021*along+.027*across;
      const d=(1-amount)*baseDepth(rx,ry)+lift+ripple*fold;
      points.push(rx,ry,baseDepth(rx,ry)-.016+.07*lift+.22*ripple*fold);
      gathered.push(x,y,d);
      colors.push(c.r,c.g,c.b);
      uv.push(rx*4.6,ry*4.6);
      if(k) {
        const row=(k-1)*count, f=row+i, n=row+(i+1)%count;
        indices.push(f,n,f+count,n,n+count,f+count);
      }
    }
  }
  const pos=new T.Float32BufferAttribute(points,3);
  cloth.setAttribute('position',pos);
  cloth.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  cloth.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  cloth.setIndex(indices);
  const bunch=new T.Mesh(cloth,paint);
  bunch.name='lapel';
  bunch.frustumCulled=false;
  bunch.receiveShadow=bunch.castShadow=true;
  body.add(bunch);
  let previous=-1;
  const flat=collar.position.clone();
  return (strength,palm)=>{
    bunch.visible=strength>0;
    if(!bunch.visible){
      previous=0;collar.position.copy(flat);return;
    }
    body.updateWorldMatrix(true,false);
    local.copy(body.matrixWorld).invert();
    fromRoot.multiplyMatrices(local,mesh.parent.matrixWorld);
    if(palm)socket.copy(palm).applyMatrix4(local);
    else socket.copy(restGrip).applyMatrix4(fromRoot);
    // The fist socket sits in the palm. Gather the fabric between the index
    // and thumb, nine centimetres inboard, away from the back of the hand.
    const m=fromRoot.elements;
    pinch.set(-.089*m[0]+.007*m[4]-.006*m[8],
      -.089*m[1]+.007*m[5]-.006*m[9],-.089*m[2]+.007*m[6]-.006*m[10]).add(socket);
    collar.position.lerpVectors(flat,socket,butcher?strength:smooth(strength,0,.19));
    if(previous===strength&&lastPinch.distanceToSquared(pinch)<1e-10)return;
    previous=strength;lastPinch.copy(pinch);
    // As the fingers open, one last wave runs out to the seam. Sampling the
    // release itself keeps the folds still during a pause or an impact hold.
    const slack=butcher?.022*sin(2.5*PI*(1-strength))*sin(PI*strength):0;
    for(let k=0;k<profile.length;k++){
      const weight=profile[k][1]*strength;
      const dx=weight*pinch.x,dy=weight*pinch.y,dz=weight*pinch.z+slack*(1-profile[k][0]);
      for(let i=k*count*3;i<(k+1)*count*3;i+=3){
        pos.array[i]=mix(points[i],gathered[i],strength)+dx;
        pos.array[i+1]=mix(points[i+1],gathered[i+1],strength)+dy;
        pos.array[i+2]=mix(points[i+2],gathered[i+2],strength)+dz;
      }
    }
    pos.needsUpdate=true;
    cloth.computeVertexNormals();
  };
}

const dir=new V(),bend=new V(),mid=new V(),delta=new V(),target=new V(),base=new V(),pole=new V(),axis=new V();
const inverse=new T.Quaternion();
const chestSpace=new T.Matrix4(),jointSpace=new T.Matrix4();
// Actor-local metres sampled from this project's Lu Zhishen rig. Carry the
// asymmetric Guard, the swept-back elbow and the Straight contact into armour.
// In order: shoulder, elbow, fist. First row = anatomical right.
const mirror=[
  [[-.36,1.492,-.156, -.564,1.248,-.207, -.564,.977,.121],
   [-.393,1.347,-.327, -.623,1.273,-.54, -.536,1.041,-.193],
   [-.049,1.455,.41, -.059,1.386,.724, .014,1.396,1.144]],
  [[.222,1.547,.105, .418,1.305,.185, .34,1.231,.598],
   [.076,1.47,.087, .222,1.24,.259, .082,1.231,.661],
   [.413,1.446,-.024, .645,1.301,-.194, .542,1.07,.149]]
];
// Sampled from the same Lu Zhishen rig as the straight. Two frames per move:
// loaded then contact. Each stores hips, chest angles, shoulder/elbow/fist for
// right and left, and both ankles. The finish of the stamp reaches farther
// across the gap between the actors' collision circles.
const combinations={
  hook:[
    [.074,.762,.053, 12,15,-10, -.137,1.488,.211, -.36,1.258,.243, -.17,1.369,.609,
      .456,1.378,0, .663,1.193,-.163, .648,1.012,.222, -.26,.11,-.18, .26,.11,.18],
    [-.023,.793,.065, 12,-39,7, -.368,1.43,-.122, -.593,1.213,-.197, -.452,1.234,.204,
      .074,1.521,.325, .315,1.476,.534, .017,1.489,.838, -.26,.11,-.18, .26,.11,.18]
  ],
  stamp:[
    [-.186,.804,-.085, -4,-19,1, -.517,1.48,-.241, -.721,1.275,-.382, -.686,1.25,.042,
      .088,1.492,-.034, .387,1.376,0, .562,1.55,.347, -.26,.11,-.13, .125,.644,.321],
    [-.011,.696,.275, 17,-25,1, -.338,1.362,.251, -.547,1.338,.006, -.461,1.019,.275,
      .24,1.373,.524, .463,1.142,.501, .402,1.183,.921, -.265,.146,-.215, .215,.132,.887]
  ],
  drive:[
    [-.12,.673,-.098, 7,-44,11, -.4,1.302,-.348, -.628,1.226,-.562, -.532,1.035,-.194,
      .018,1.411,.122, .172,1.291,.378, .12,1.377,.792, -.265,.11,-.15, .23,.11,.235],
    [.103,.71,.181, 20,43,-6, .05,1.381,.517, -.018,1.281,.815, .006,1.299,1.24,
      .454,1.344,.029, .7,1.328,-.178, .523,.992,.016, -.236,.19,-.147, .24,.11,.28]
  ]
};
function paired(keys,i,rest,load,hit){
  return rest+(keys[0][i]-rest)*load+(keys[1][i]-rest)*hit;
}
function mirrorArm(bones,s,wind,strike,impact,stride,keys) {
  const [ready,draw,punch]=mirror[s<0?0:1];
  const n=i=>keys?paired(keys,i+(s<0?6:15),ready[i],wind,strike):
    ready[i]+(draw[i]-ready[i])*wind+(punch[i]-ready[i])*strike;
  const dy=-.04*Math.abs(stride)-.036*impact;
  base.set(n(0),n(1)+dy,n(2)-.13*impact);
  target.set(n(6)+s*.147*impact,n(7)+dy+.164*impact,n(8)-s*.083*stride-.1*impact);
  mid.set(n(3)+s*.096*impact,n(4)+dy+.108*impact,n(5)-.105*impact);
  if(keys===combinations.hook&&s>0){
    const arc=4*wind*strike;
    target.x+=.219*arc;target.z+=.156*arc;
    mid.x+=.158*arc;mid.y+=.144*arc;
  }
  // Solve in metres before applying the scales of the segmented armour.
  // This keeps the two bone lengths constant throughout the turn.
  const a=bones['arm'+s],b=bones['wrist'+s],palm=bones['palm'+s];
  const upper=.322, fore=.427;
  const reach=Math.min(upper+fore,Math.max(fore-upper,base.distanceTo(target)));
  const projection=(upper*upper-fore*fore+reach*reach)/(2*reach);
  dir.subVectors(target,base).normalize();
  target.copy(base).addScaledVector(dir,reach);
  pole.subVectors(mid,base);
  pole.addScaledVector(dir,-dir.dot(pole)).normalize();
  mid.copy(base).addScaledVector(dir,projection)
    .addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-projection*projection)));
  base.applyMatrix4(chestSpace);
  mid.applyMatrix4(chestSpace);
  target.applyMatrix4(chestSpace);
  placeSegments(a,b,palm,base,target,.318,.303);
  const striking=keys===combinations.hook?s>0:s<0&&keys!==combinations.stamp;
  palm.rotation.set(-.45-(striking?.82:.17)*strike,s*.72,-s*.32);
}
function placeSegments(a,b,end,k,goal,l1,l2) {
  a.position.copy(k); b.position.copy(mid); end.position.copy(goal);
  a.quaternion.setFromUnitVectors(down,delta.subVectors(mid,k).normalize());
  b.quaternion.setFromUnitVectors(down,delta.subVectors(goal,mid).normalize());
  a.scale.y=mid.distanceTo(k)/l1;
  b.scale.y=mid.distanceTo(goal)/l2;
}
// Both segments share their parent's space. The bend pole keeps elbows outside
// the torso and knees in front even as a foot switches from contact to swing.
function solve(a,b,end,k,goal,guide,l1,l2) {
  dir.subVectors(goal,k);
  const distance=Math.max(.001,dir.length());
  dir.multiplyScalar(1/distance);
  bend.copy(guide).addScaledVector(dir,-guide.dot(dir)).normalize();
  const travel=Math.min(distance,l1+l2);
  const along=(l1*l1-l2*l2+travel*travel)/(2*travel);
  const height=Math.sqrt(Math.max(0,l1*l1-along*along));
  mid.copy(k).addScaledVector(dir,along*distance/travel).addScaledVector(bend,height);
  placeSegments(a,b,end,k,goal,l1,l2);
}

// The monk is a two-point load. The left grip gathers his right lapel and
// the other takes his belt. Fit the *rigid* trunk in actor space, keeping the
// residual motion inside the loose folds rather than stretching the spine.
function carriedMonk(mesh,bones,collar,offset) {
  const {hip,body,head,weapon}=bones;
  const neck=new V(-.114,.506,.123),waist=new V(.117,.080,.125);
  const centre=new V().lerpVectors(neck,waist,.5);
  const line=new V().subVectors(neck,waist).normalize();
  const origin=new V(),left=new V(),right=new V(),grasp=new V(),off=new V(),gravity=new V();
  const launch=new T.Quaternion(),tilt=new T.Quaternion(),rest=new T.Quaternion();
  const released=new V(),feet=new V(),hand=new V(),axis=new V();
  const back=new V(0,0,1);
  let hasGrip=false,flight=null;
  function fit(a,flying,t) {
    const f=flying?a.flight:null;
    if(flying&&flight===f&&hasGrip&&a.t>0)return true;
    if(!a.grip?.left||!a.grip?.right)return hasGrip;
    const src=f?.start??a;
    origin.set(src.x,src.y,src.z);
    const turn=-(f?.yaw??a.yaw);
    left.copy(a.grip.left).sub(origin).applyAxisAngle(up,turn).divide(mesh.scale);
    right.copy(a.grip.right).sub(origin).applyAxisAngle(up,turn).divide(mesh.scale);
    axis.subVectors(left,right);
    if(axis.lengthSq()<.001)return false;
    axis.normalize();
    launch.setFromUnitVectors(line,axis);
    // Roll slightly onto the supporting forearm as the bearer changes hands'
    // relative height. Preserve a facing even when the two fists are level.
    const roll=.22*smooth(t,.19,.37)-.36*smooth(t,.39,.52);
    launch.premultiply(tilt.setFromAxisAngle(axis,roll));
    released.lerpVectors(left,right,.5).sub(off.copy(centre).applyQuaternion(launch));
    grasp.copy(left).sub(released).applyQuaternion(tilt.copy(launch).invert());
    hasGrip=true;
    flight=f;
    return true;
  }
  return (a,u)=>{
    const flying=a.action==='fly';
    if(!flying&&a.action!=='carry'){
      if(hasGrip)collar.position.set(.139,.505,.12);
      hasGrip=false;flight=null;
      return false;
    }
    const t=flying?.52:a.t;
    if(!fit(a,flying,t))return false;
    const v=flying?u:0;
    const lift=smooth(t,.165,.306),fling=smooth(t,.326,.52);
    const loose=smooth(v,.015,.417),land=smooth(v,.49,.98);
    const side=sin(offset);
    // The release is sampled once in the flight's original frame, so the
    // world-space arc can start on the very same pose with no root snap.
    weapon.scale.setScalar(.00001);
    collar.position.lerpVectors(grasp,neck,loose);
    hip.position.copy(released);
    hip.position.x*=1-v;hip.position.z*=1-v;
    hip.position.y=mix(released.y,.169+(side<0?.218:.167)*side*side,v);
    rest.setFromEuler(hip.rotation.set(-1.57,side*.98,0));
    hip.quaternion.copy(launch).slerp(rest,v*(1.12-.12*v));
    hip.quaternion.multiply(tilt.setFromAxisAngle(back,.69*sin(PI*v)));
    body.rotation.set(.123*sin(PI*v)+(.068+.194*side)*land,.16*side*land,-.07*sin(PI*v));
    head.position.set(0,.698,.023);
    head.rotation.set(mix(.13+lift*.155-.267*fling+.245*sin(PI*v),-.54*body.rotation.x+.271*side,land),
      mix(.24-.53*lift+.17*fling,-.68*body.rotation.y+.037*side,land),
      (.15*lift-.12*fling+.24*sin(PI*v))*(1-land));
    inverse.copy(hip.quaternion).invert();
    gravity.copy(down).applyQuaternion(inverse);
    for(const s of sides){
      base.set(s*.098,0,0);
      // The shoes initially stay against the flagstones. They trail behind
      // during the lift, then bend separately as the hips turn in the air.
      feet.set(s*.158,.081+(a.bearer?.y??a.y)-a.y,s*.062)
        .sub(hip.position).applyQuaternion(inverse);
      target.set(s*.178,-.544+.052*s,-.079+s*.114)
        .addScaledVector(gravity,.244-.106*fling)
        .lerp(feet,1-lift);
      target.z+=s*.107*sin(TAU*v);
      if(s>0){
        // Keep the left knee behind the throwing forearm during the heave.
        target.y-=.14*fling*(1-loose);
        target.z-=.19*fling*(1-loose);
      }
      target.lerp(off.set(s*.162,-.683+.045*s*side,.046+s*.047*side),land);
      delta.subVectors(target,base).clampLength(.34,.808);target.copy(base).add(delta);
      pole.set(s*mix(.35,.26,land),0,1);
      const foot=bones['foot'+s];
      solve(bones['thigh'+s],bones['shin'+s],foot,base,target,pole,.405,.405);
      bones['robe'+s].quaternion.identity().slerp(bones['thigh'+s].quaternion,.87);
      foot.rotation.set(mix(.39*lift+.25*fling*s,-.18,land),s*.18,.17*s*lift*(1-land));
      base.set(s*.207,.479,0);
      hand.set(s*.298,-.044,.12);
      if(s<0)target.set(-.183,.271+.14*fling,.23-.053*fling);
      else target.set(.394,.131,.13).addScaledVector(gravity,.174);
      target.lerp(hand,1-lift);
      target.lerp(off.set(s*.562,.38+s*.19,.14),loose)
        .lerp(off.set(s*.198,.256+.119*s,.205+.1*side*s),land);
      pole.set(s*.78,-.71,-.57);
      solve(bones['arm'+s],bones['wrist'+s],bones['palm'+s],base,target,pole,.318,.303);
      bones['palm'+s].rotation.set(-.14,s*.7,s*.21);
    }
    return true;
  };
}

// Actor-space keys keep the iron head on its own arc as the shoulders turn.
// Each row is time, pelvis XYZ, trunk pitch/yaw/bank, grip XYZ, shaft direction
// and half the distance between the palms. Distances precede the 1.97 scale.
const hammer=[
  [0,     0,.824,    0,  .045,    0,    0,     0,1.200,.462, .574, .801, .170,.208],
  [.16, .05,.726,-.048,  .158,-.235, .048,  .117,1.037,.412, .712, .657, .241,.212],
  [.34, .04,.809,-.065, -.123,-.191, .047,  .133,1.497,.314, .438, .843,-.302,.209],
  [.45, .01,.865,-.079, -.159,-.096, .022,  .049,1.767,.037, .253, .186,-.950,.167],
  [.519,  0,.854,-.053, -.128,-.043,    0,  .025,1.758,.087, .212, .303,-.919,.156],
  [.572,-.02,.783,.003,  .049,-.048,-.022, -.027,1.615,.379, .203, .967,-.162,.157],
  [.609,-.04,.704,.056,  .332,-.044,-.035, -.126,1.219,.624, .306, .185, .945,.132],
  [.64,-.057,.622,.075,  .621, .107,-.055, -.217,1.075,.585, .207,-.852, .483,.175],
  [.675,-.06,.568,.079,  .689, .122,-.062, -.217,1.075,.585, .207,-.852, .483,.175],
  [.743,-.06,.615,.066,  .626, .113,-.053, -.211,1.082,.593, .202,-.848, .490,.176],
  [.84,-.031,.708,.015,  .305,-.064,-.081, -.095,1.125,.556, .461,-.571, .680,.195],
  [.94, .02,.804,-.018,  .055,-.133,-.043,  .045,1.177,.489, .867, .263, .424,.208]
];
const cudgel=[
  [0,     0,.824,    0,  .045,    0,    0,     0,1.062,.456, .972, .042, .230,.208],
  [.16, .05,.715,-.032,  .189, .353,-.035,  .093, .999,.441, .935, .344,-.078,.208],
  [.35, .06,.791,-.053, -.081, .937,-.139,  .354,1.459,.217, .668, .517,-.532,.208],
  [.435,.07,.785,-.066, -.092,1.023,-.181,  .369,1.468,.171, .565, .505,-.653,.202],
  [.494,.05,.743, .027,  .133, .729,-.096,  .525,1.323,.396, .937, .221, .269,.177],
  [.537,.02,.703, .078,  .338, .245,-.004,  .400,1.083,.631, .453,-.229, .862,.153],
  [.57,   0,.662, .103,  .487,-.052, .032,  .169, .914,.700,-.248,-.570, .783,.137],
  [.628,-.05,.594,.081,  .546,-.557, .121, -.327, .719,.577,-.752,-.649, .183,.104],
  [.704,-.06,.626,.063,  .475,-.495, .127, -.304, .756,.525,-.743,-.668,-.070,.107],
  [.814,-.04,.703,.026,  .294,-.343, .082, -.177, .871,.514,-.199,-.880, .430,.122],
  [.928,-.02,.781,.005,  .109,-.155, .035, -.015, .971,.524, .795,-.421, .438,.192]
];

// The red hammer rests forward of the crossbeam until the statue jumps.
const statueElevation=.81, statueHeading=.529;
// Seconds on the gate clock. Position and rotation of the hips/chest, then
// the centre and direction of the two-handed grip, palm spacing and gaze.
// Keep the iron low enough on departure to clear the beam above the plinth.
function stoneLeap(red,w,offset){
  const lead=red?1:-1;
  function rest(t,breath){
    const pitch=.045+.014*breath,elevation=red?(t?.94:statueElevation):.052;
    const heading=red&&!t?statueHeading:.23;
    const y=.258+(red?.139:0)+.015*breath,z=.286*w+.025;
    const ay=sin(elevation),az=cos(elevation)*sin(heading);
    return [t,0,.824,0,pitch,0,0,0,.824+y*cos(pitch)-z*sin(pitch),z*cos(pitch)+y*sin(pitch),
      cos(elevation)*cos(heading),ay*cos(pitch)-az*sin(pitch),az*cos(pitch)+ay*sin(pitch),
      .208,t?.031*breath-.54*pitch:.168,.037*breath];
  }
  const rows=red?[
    rest(0,0),
    [.108,-.012,.805,-.012,.069,.12,.051, -.059,1.124,.472,.548,.691,.448,.209,-.095,.303],
    [.236,-.078,.651,-.053,.329,.244,.102, -.108,.897,.527,.448,.673,.589,.217,-.238,.235],
    [.323,-.068,.846,.082,.19,.127,.043, -.139,1.11,.603,.537,.476,.717,.199,-.087,.264],
    [.49, .018,.821,.052,.058,-.226,-.131, -.186,1.329,.522,.688,.418,.568,.203,.097,.466],
    [.704,-.002,.757,-.037,-.051,-.341,-.121, -.139,1.401,.434,.721,.59,.351,.216,.278,.395],
    [.884,.011,.773,-.085,.079,-.228,-.093, -.089,1.239,.477,.711,.614,.346,.22,.187,.215],
    [.98,.086,.802,-.029,.191,-.157,-.13, -.034,1.16,.517,.683,.552,.479,.22,-.006,.103],
    [1.063,.105,.592,.092,.543,-.04,-.195, .052,.841,.691,.773,.071,.641,.215,-.219,.021],
    [1.113,.074,.633,.076,.447,.096,-.11, .102,.773,.683,.749,-.191,.633,.228,-.187,-.094],
    [1.195,.017,.794,.023,.113,.054,-.018, .049,1.101,.508,.68,.609,.413,.211,-.041,-.031],
    rest(1.25,sin(offset))
  ]:[
    rest(0,0),
    [.11,.025,.793,-.006,.094,-.162,-.023, -.023,1.02,.481,.919,-.081,.362,.211,.068,-.329],
    [.231,.091,.629,-.066,.412,-.366,-.11, -.074,.794,.518,.791,-.35,.561,.228,-.212,-.219],
    [.32,.072,.84,.074,.288,-.274,-.079, -.044,1.044,.659,.841,-.128,.523,.23,-.17,-.137],
    [.523,-.005,.786,.04,.195,.198,.086, .171,1.135,.629,.938,.298,.132,.245,-.062,-.412],
    [.717,.022,.727,-.012,.23,.388,.144, .279,1.198,.576,.853,.472,-.211,.232,-.016,-.407],
    [.884,.017,.744,-.096,.291,.202,.153, .197,1.069,.561,.927,.333,.163,.221,-.111,-.201],
    [.98,-.091,.791,-.046,.342,.141,.146, .115,1.021,.605,.917,.263,.291,.213,-.173,-.153],
    [1.058,-.119,.566,.064,.614,-.101,.187, -.046,.882,.715,.914,-.133,.383,.22,-.338,.125],
    [1.102,-.072,.601,.08,.551,-.196,.109, -.097,.76,.695,.841,-.321,.43,.228,-.243,.169],
    [1.202,-.021,.778,.012,.15,-.057,.032, -.038,.998,.498,.961,-.068,.257,.22,-.068,.051],
    rest(1.25,sin(offset))
  ];
  // Interpolate moving joints through the key poses. At an extremum a joint
  // must stop, but the torso and weapon reach their low points separately.
  function sample(pose,t){
    let j=1;
    while(j<rows.length-1&&t>rows[j][0])j++;
    const a=rows[j-1],b=rows[j],p=rows[j-2]||a,q=rows[j+1]||b;
    const span=b[0]-a[0],k=sat((t-a[0])/span),r=1-k;
    for(let i=1;i<a.length;i++){
      const d=b[i]-a[i];
      let v0=(a[i]-p[i])*d>0?span*(b[i]-p[i])/(b[0]-p[0]):0;
      // At footfall the world root stops. Carry its downward and forward
      // velocity through the pelvis while the planted leg takes the load.
      if(a[0]===.98){
        if(i===2)v0=-2.12*span;
        if(i===3)v0=2.91*span;
      }
      const v1=(q[i]-b[i])*d>0?span*(q[i]-a[i])/(q[0]-a[0]):0;
      pose[i]=a[i]+k*k*(1+2*r)*d+k*r*(r*v0-k*v1);
    }
  }
  function boot(t,s,foot,goal){
    const first=s===lead;
    const land=first?.98:1.065;
    const lift=smooth(t,first?.214:.32,first?.532:.568);
    const flight=lift*(1-smooth(t,first?.687:.808,land));
    const kick=first?smooth(t,.385,.783)*(1-smooth(t,.783,land)):0;
    const drag=first?0:lift*(1-smooth(t,.691,land));
    const rock=first?0:smooth(t,.248,.38)*(1-smooth(t,.434,.667));
    const toe=first?-.209*flight-.121*kick:.316*rock+.534*drag;
    // As the trailing heel rises, pivot around the tip of the shoe.
    const roll=.197*(1-cos(toe))+.081*sin(toe);
    const height=.081*cos(toe)+(toe>0?.197:-.077)*sin(toe);
    goal.set(s*(.238+.054*flight),height+(first?.318:.113)*flight,
      s*.057+roll+(first?.112*flight+.236*kick:-.373*drag));
    foot.rotation.set(toe,s*(.18+.121*flight),s*.089*flight);
  }
  return {sample,boot};
}

function guardianPose(bones,red,w,offset) {
  const {hip,body,head,weapon}=bones, keys=red?hammer:cudgel, home=keys[0];
  const pose=home.slice(),from=home.slice();
  const leap=stoneLeap(red,w,offset);
  const euler=new T.Euler(0,0,0,'YXZ'),grip=new V(),shaft=new V(),release=new V();
  const rotation=new T.Quaternion();
  let previous='';
  function sample(u){
    let j=1;
    while(j<keys.length&&u>keys[j][0])j++;
    const lo=keys[j-1],hi=keys[j]||home;
    // Let the weapon gain speed through the passing poses. Brake at impact.
    const k=(u-lo[0])/((hi[0]||1)-lo[0]);
    const v=u>(red?.519:.435)&&u<=(red?.64:.628)?k:k*k*(3-2*k);
    for(let i=1;i<pose.length;i++)pose[i]=mix(lo[i],hi[i],v);
  }
  const kneel=[0,0,.496,-.023,1.074,0,0,-.085,.478,.629,.941,-.262,-.214,.197];
  return (a,u)=>{
    const attack=a.action==='attack', stagger=a.action==='stagger', breakage=a.action==='shatter';
    const waking=a.action==='wakeStone';
    if(!waking&&!attack&&!stagger&&!breakage){previous='';return false}
    const t=a.t||0;
    const leg=breakage&&(a.lastStrike==='kick'||a.lastStrike==='stamp');
    const stamp=leg&&a.lastStrike==='stamp';
    const side=stamp||a.lastStrike==='hook'?-1:1;
    const jaw=breakage&&(a.lastStrike==='swing'||a.lastStrike==='hook');
    const jolt=breakage?smooth(t,0,.16)*(1-smooth(u,.32,.81)):0;
    const crumble=breakage?smooth(u,.26,.973):0;
    const slip=breakage?smooth(t,.159,.296)*(1-smooth(u,.49,.81)):0;
    const free=breakage?smooth(t,.009,.17):0;
    const plant=stamp?smooth(t,0,.144):0;
    const stand=breakage?smooth(t,0,.129):0;
    if(waking)leap.sample(pose,t);
    else if(attack)sample(u);
    else if(stagger){
      if(previous!=='stagger')for(let i=1;i<pose.length;i++)from[i]=previous==='attack'?pose[i]:home[i];
      const buckle=smooth(t,0,.211),recover=smooth(u,.726,1);
      for(let i=1;i<pose.length;i++)pose[i]=mix(mix(from[i],kneel[i],buckle),home[i],recover);
    }else{
      // A planted heel fails inwards, a body blow opens the ribcage, and a
      // hook turns the head ahead of the trunk. The freeze uses t=.16 exactly.
      if(previous!=='shatter')for(let i=1;i<pose.length;i++)from[i]=previous?pose[i]:home[i];
      pose[1]=side*((leg?-.144:.058)*slip+.089*crumble);
      pose[2]=.824-(leg?.184:.052)*slip-.569*crumble;
      pose[3]=(leg?0:.017)*jolt-(leg?.043:.103)*slip-.425*crumble;
      pose[4]=.045+(leg?.263:jaw?-.209:-.443)*jolt-1.511*crumble;
      pose[5]=side*((jaw?.681:leg?-.251:.123)*jolt+.115*crumble);
      pose[6]=side*((leg?.315:jaw?-.244:.056)*jolt+.231*crumble);
      for(let i=1;i<=6;i++)pose[i]=mix(from[i],pose[i],stand);
    }
    previous=a.action;
    hip.position.set(pose[1],pose[2],pose[3]);hip.quaternion.identity();
    body.quaternion.setFromEuler(euler.set(pose[4],pose[5],pose[6]));
    head.position.set(0,.698,.023);
    head.rotation.set(.081-.62*pose[4]-(leg?-.11:.34)*jolt-.663*crumble,
      -.59*pose[5]+(jaw?.978:0)*side*jolt,-.27*pose[6]-(jaw?.33:0)*side*jolt);
    if(waking)head.rotation.set(pose[14],pose[15],-.39*pose[6]);
    inverse.copy(body.quaternion).invert();
    if(!breakage){
      grip.set(pose[7],pose[8],pose[9]);
      shaft.set(pose[10],pose[11],pose[12]).normalize();
    }else{
      // The hands open and the iron drops away on its own path.
      grip.set(.942*smooth(t,0,.211),home[8]+.169*jolt,home[9]-1.036*smooth(t,.036,.236));
      grip.y=mix(grip.y,red?.172:.143,smooth(t,.117,.59));
      shaft.set(home[10],home[11],home[12]).lerp(release.set(.762,.004,-.647),smooth(t,.028,.293)).normalize();
      grip.lerp(release.set(from[7],from[8],from[9]),1-stand);
      shaft.lerp(release.set(from[10],from[11],from[12]),1-stand).normalize();
    }
    weapon.position.copy(grip).sub(hip.position).applyQuaternion(inverse);
    axis.copy(shaft).applyQuaternion(inverse);
    // Project the whole shaft back within reach rather than allowing either
    // wrist to slip on the haft when the hands pass the far shoulder.
    if(!breakage)for(const s of sides){
      base.set(s*.207*w,.479,0);
      delta.copy(weapon.position).addScaledVector(axis,s*pose[13]).sub(base);
      const reach=delta.length();
      if(reach>.619)weapon.position.addScaledVector(delta,.619/reach-1);
    }
    if(waking)weapon.quaternion.setFromUnitVectors(up,axis);
    else weapon.quaternion.copy(inverse).multiply(rotation.setFromUnitVectors(up,shaft));
    weapon.scale.setScalar(1);
    for(const s of sides){
      base.set(s*.098*w,0,0);
      const buckle=s===side&&leg?slip:0;
      const stride=s<0?plant:0;
      target.set(s*.238-s*.069*buckle,.081+buckle*(stamp?0:.131)+.047*sin(PI*stride),s*.057+.226*stride-buckle*(stamp?0:.177))
        .sub(hip.position);
      pole.set(s*(.26-.74*buckle),.88*crumble,1);
      const foot=bones['foot'+s];
      if(waking){
        leap.boot(t,s,foot,target);
        target.sub(hip.position);
      }
      solve(bones['thigh'+s],bones['shin'+s],foot,base,target,pole,.405,.405);
      bones['robe'+s].quaternion.identity().slerp(bones['thigh'+s].quaternion,.87);
      if(!waking)foot.rotation.set(.34*buckle*(stamp?0:1),s*(.18-.249*stride-.34*buckle),.19*s*buckle);
      base.set(s*.207*w,.479,0);
      target.copy(weapon.position).addScaledVector(axis,s*(breakage?from[13]:pose[13]));
      if(breakage){
        target.lerp(release.set(s*.709,.186+.13*side*s+(jaw?.116*jolt:0),.052),free);
        target.sub(base).clampLength(.103,.619).add(base);
      }
      pole.set(s*(waking?.78:.83),-.71,-.57);
      const palm=bones['palm'+s];
      solve(bones['arm'+s],bones['wrist'+s],palm,base,target,pole,.318,.303);
      palm.quaternion.copy(weapon.quaternion);
      if(breakage)palm.quaternion.slerp(rotation.setFromEuler(euler.set(-.26,s*.77,.37*s)),free);
    }
    return true;
  };
}

// Reactions in the monk's own frame. The first displacement is at the
// point of contact. The hips, head, hands and shoes follow on separate beats.
//                  belt XYZ        chest XYZ         neck XYZ      staff: rise, pitch, turn    boot lift
const monkBlows={
  punch:[ .008,-.048,-.037,  -.321, .104, .072,   -.296,.15, .113,    .092, .147, .099, .016],
  hook: [ .051,-.071,-.013,  -.141, .613,-.245,   -.166,.477,-.219,   .036,-.236,-.314, .084],
  stamp:[-.069,-.244,-.021,   .408,-.154, .322,    .213,.138,-.114,  -.131, .253, .246, .126],
  kick: [ .014,-.019,-.196,   .72, -.042,-.113,    .297,.162, .087,  -.065,-.446, .126, .211],
  drive:[-.022, .049,-.067,  -.581,-.149, .094,   -.361,.173, .104,   .199, .201, .278, .198],
  swing:[ .091,-.197,-.047,   .345,-.631, .549,   -.164,.592,-.461,   .013,-.124,-.148, .133]
};
function monkImpact(bones,offset){
  const {hip,body,head,weapon}=bones;
  const chest=new T.Quaternion(),toChest=new T.Quaternion(),angle=new T.Euler(0,0,0,'YXZ');
  const shoe=new T.Quaternion(),grip=new V(),stick=new V(),goal=new V(),open=new V();
  const finish=new V(),flight=new V(),start=new V(),end=new V(),world=new V(),local=new V();
  const rest=sin(offset);
  let source=null,oldAction='',lastTime=0,contact,loose=false,droppedBy=null;
  function capture(a){
    source={};
    for(const k of joints){
      const bone=bones[k];
      source[k]={p:bone.position.clone(),q:bone.quaternion.clone()};
    }
    source.chest=hip.quaternion.clone().multiply(body.quaternion);
    stick.copy(up).applyQuaternion(weapon.quaternion);
    for(const s of sides){
      const arm=source['arm'+s],palm=source['palm'+s],leg=source['thigh'+s];
      palm.grip=delta.subVectors(palm.p,weapon.position).dot(stick);
      arm.bend=source['wrist'+s].p.clone().sub(arm.p);
      leg.bend=source['shin'+s].p.clone().sub(leg.p);
    }
    source.x=a.x||0;source.z=a.z||0;
    contact=a.contact;loose=false;
  }
  function react(a,u){
    const fall=a.action==='fall',t=a.t||0;
    const kind=a.lastStrike,blow=monkBlows[kind];
    if(!blow||(!fall&&a.action!=='hit')||a.flag==='captured'){
      oldAction='';
      return false;
    }
    if(oldAction!==a.action||t<lastTime||contact!==a.contact)capture(a);
    oldAction=a.action;lastTime=t;
    if(!t)return true; // Preserve the exact contact pose throughout hit stop.
    const kick=kind==='kick',drive=kind==='drive',stamp=kind==='stamp';
    const swing=kind==='swing',hook=kind==='hook';
    const side=stamp||drive?-1:1;
    const yaw=a.yaw||0,direction=(a.pushYaw??(yaw+PI))-yaw;
    const flank=sin(direction),power=sat(a.lastPower||0);
    const strength=1+.16*power;
    const take=smooth(t,0,swing||hook?.094:kick?.079:.067);
    const draw=(fall?1-smooth(u,.259,.651):1-smooth(u,.295,.959))*strength;
    const snap=(fall?1-smooth(u,.17,.551):1-smooth(u,.196,.747))*strength;
    const recoil=fall?0:sin(PI*smooth(u,.317,.933));
    const landing=stamp?.633:swing?.664:drive?.731:kick?.713:.691;
    const floor=fall?smooth(u,landing-.438,landing):0;
    const bounce=fall?sin(PI*smooth(u,landing,landing+.217)):0;
    const arch=kick?smooth(t,.093,.203)*(1-smooth(u,.504,.845)):0;
    const drift=fall?sin(PI*smooth(u,.064,.77)):0;
    const sideFall=fall&&(swing||hook)?smooth(u,.331,.617)*(1-smooth(u,.726,1)):0;
    const turn=(swing||hook?.341:.137)*drift+.482*sideFall;
    const lean=flank*.29*draw;
    const tilt=blow[4]*draw+turn-.214*flank*draw;
    const bank=blow[5]*draw-lean+(swing?-.162*drift:0);
    const idle=.068+.014*rest;
    const pitch=mix(idle+blow[3]*draw-(kick?.632*arch:0)+(drive?.188:.108)*recoil,-1.507,floor)
      +.117*bounce;
    hip.position.set(blow[0]*draw+.068*flank*draw,
      mix(.862+blow[1]*draw-(stamp?.061:.109)*recoil+.036*drift,.181,floor)+.041*bounce,
      blow[2]*draw+(kick?.112*arch:0));
    hip.position.lerp(source.hip.p,1-take);
    hip.rotation.set(-1.534*floor,0,0);
    hip.quaternion.slerp(source.hip.q,1-take);
    inverse.copy(hip.quaternion).invert();
    chest.setFromEuler(angle.set(pitch,tilt,bank)).slerp(source.chest,1-take);
    toChest.copy(chest).invert();
    body.quaternion.copy(inverse).multiply(chest);
    head.rotation.set(blow[6]*snap+.157*recoil+.201*bounce-.54*idle+.031*rest,
      blow[7]*snap+.273*flank*draw+.095*drift,blow[8]*snap-.105*flank*draw);
    head.quaternion.slerp(source.head.q,1-smooth(t,0,hook?.045:.071));

    const arms=draw*smooth(t,.018,.087);
    grip.set(-.06*flank*arms,.258+.015*rest+blow[9]*arms,.286+.108*arms);
    const elevation=.256+blow[10]*arms,heading=.23+blow[11]*arms;
    stick.set(cos(elevation)*cos(heading),sin(elevation),cos(elevation)*sin(heading));
    const catchUp=smooth(t,.006,.115);
    weapon.position.copy(grip).lerp(source.weapon.p,1-catchUp);
    weapon.quaternion.setFromUnitVectors(up,stick).slerp(source.weapon.q,1-catchUp);
    weapon.scale.setScalar(a.unarmed?.00001:1);
    stick.copy(up).applyQuaternion(weapon.quaternion);
    const release=fall?smooth(t,.071,.177):0;
    // Arrest a downward staff on the stone even if the interrupted attack
    // was mid-chop. Project both grips together so the palms stay attached.
    if(!loose&&!a.unarmed){
      local.copy(up).applyQuaternion(toChest);
      const dy=stick.dot(local);
      for(let pass=0;pass<2;pass++){
        const low=hip.position.y+weapon.position.dot(local)+Math.min(-.86*dy,.95*dy);
        if(low<.032)weapon.position.addScaledVector(local,.032-low);
        for(const s of sides){
          base.set(s*.207,.479,0);
          const gripAt=mix(source['palm'+s].grip,s*.247,catchUp);
          delta.copy(weapon.position).addScaledVector(stick,gripAt).sub(base);
          const reach=delta.length();
          if(reach>.619)weapon.position.addScaledVector(delta,.619/reach-1);
        }
      }
    }
    const retreat=(source.x-(a.x||0))*sin(yaw)+(source.z-(a.z||0))*cos(yaw);
    for(const s of sides){
      // Let the sole briefly stay behind when the waist takes a kick. A
      // ground stamp traps one boot and folds its knee inwards instead.
      const lead=s===side,buckle=stamp&&lead;
      const follow=fall?1-smooth(u,.366,.632):1-smooth(u,.359,.792);
      const lift=smooth(t,lead?.023:.054,lead?.129:.183)*follow;
      const push=buckle?0:Math.min(.281,Math.max(0,retreat))*follow;
      const step=fall?smooth(u,.263,.726):0;
      const sweep=fall?sin(PI*smooth(u,lead?.236:.334,lead?.913:.821)):0;
      const toe=mix((buckle?.055:lead?-.177:.284)*lift,-1.408,step);
      const sole=.081*cos(toe)+(toe>0?.197:-.077)*sin(toe);
      const rise=buckle?0:blow[12]*strength*(lead?1:.691)*lift;
      const height=sole+.004*step+rise+(lead?.263:.142)*sweep;
      goal.set(s*.162+(swing?.139*lift:0),height,
        mix(.057*s+push+(lead?.036:-.087)*lift,.733+.05*s,step));
      goal.sub(hip.position).applyQuaternion(inverse);
      const leg=bones['thigh'+s],shin=bones['shin'+s],foot=bones['foot'+s];
      base.set(s*.098,0,0);
      local.copy(source['foot'+s].p).applyQuaternion(source.hip.q).add(source.hip.p)
        .sub(hip.position).applyQuaternion(inverse);
      goal.lerp(local,1-take);
      delta.subVectors(goal,base).clampLength(.153,.809);
      target.copy(base).add(delta);
      pole.set(s*(.26-(buckle?.831*draw:0)),delta.z,-delta.y);
      if(!fall)pole.lerp(open.set(s*.26,0,1),smooth(u,.764,.994));
      pole.lerp(source['thigh'+s].bend,1-take);
      solve(leg,shin,foot,base,target,pole,.405,.405);
      bones['robe'+s].quaternion.identity().slerp(leg.quaternion,.87);
      foot.quaternion.copy(inverse).multiply(shoe.setFromEuler(angle.set(toe,s*.18,0)));
      foot.quaternion.slerp(source['foot'+s].q,1-take);

      const arm=bones['arm'+s],elbow=bones['wrist'+s],palm=bones['palm'+s];
      base.set(s*.207,.479,0);
      target.copy(weapon.position).addScaledVector(stick,mix(source['palm'+s].grip,s*.247,catchUp));
      if(fall){
        // The kick folds the hands against the belly. A chest blow flings
        // them outwards and the descending left sends one shoulder down.
        const land=smooth(u,lead?.411:.491,lead?.679:.755);
        const reach=kick?.321:hook&&lead?.383:drive?.837:.748;
        const high=kick?.091:stamp?.482+s*.105:drive?.563-s*.151:swing?.258+s*.292:.187+s*.172;
        open.set(s*mix(reach,.536,land),mix(hip.position.y+high,.094+.04*sideFall,land)+.095*bounce,
          mix(drive?.009:kick?.416:.339,-.392+s*.121,land));
        open.sub(hip.position).applyQuaternion(toChest);
        target.lerp(open,release);
      }
      target.sub(base).clampLength(.069,.62).add(base);
      pole.set(s*.78,-.71,-.57).lerp(open.set(s*.43,-.964,.272),floor)
        .lerp(source['arm'+s].bend,1-take);
      solve(arm,elbow,palm,base,target,pole,.318,.303);
      palm.quaternion.copy(weapon.quaternion);
      if(fall)palm.quaternion.slerp(shoe.setFromEuler(angle.set(-.24,s*.99,-s*.29)),release);
    }
    return true;
  }
  // The discarded staff stays on the terrace while its owner gets up.
  // Transform it back into the animated chest frame only after posing.
  function drop(a){
    const t=a.t||0,fall=a.action==='fall'&&monkBlows[a.lastStrike];
    const stays=a.action==='roll'&&!a.flight&&!a.settled&&droppedBy===a.id;
    if(!stays&&!fall&&a.action!=='rise'&&!(a.action==='run'&&a.flag==='running')){
      loose=false;return;
    }
    if(fall&&!loose&&t>=.071&&!a.unarmed){
      loose=true;
      droppedBy=a.id;
      weapon.getWorldPosition(start);
      weapon.localToWorld(flight.copy(up)).sub(start);
      const yaw=a.yaw||0,side=sin(offset)<0?-1:1;
      finish.set(.276*side,0,.23).applyAxisAngle(up,yaw).add(start);
      finish.y=(a.y||0)+.031;
      end.set(flight.x,0,flight.z);
      if(end.lengthSq()<.03)end.set(cos(yaw),0,-sin(yaw));
      end.normalize().applyAxisAngle(up,side*.423);
    }
    if(!loose)return;
    const k=fall?sat((t-.071)/.43):1;
    const sink=a.action==='run'?smooth(t,.16,.852):0;
    if(sink>=1){loose=false;return}
    world.lerpVectors(start,finish,k);
    local.lerpVectors(flight,end,smooth(k,.011,.951));
    local.setLength(mix(flight.length(),1,k));
    world.y=Math.max(finish.y+Math.max(.86*local.y,-.95*local.y),
      mix(start.y,finish.y,k*k)+.054*sin(PI*k));
    if(fall)world.y+=.035*sin(PI*smooth(t,.501,.572));
    world.y-=.058*sink;
    local.add(world);
    body.worldToLocal(world);body.worldToLocal(local);
    local.sub(world);
    weapon.position.copy(world);
    weapon.scale.set(1,local.length(),1);
    weapon.quaternion.setFromUnitVectors(up,local.normalize());
  }
  return {react,drop};
}

// In the return shot, both shoulders, knees and the loose robe can take
// turns bearing weight. Project the skinned vertices onto the floor normal
// only, using the bones' Y rows (the rig has an identity bind pose).
function settleOnStone(mesh,hip){
  const {position,skinIndex,skinWeight}=mesh.geometry.attributes;
  const p=position.array,j=skinIndex.array,w=skinWeight.array,b=mesh.skeleton.bones;
  mesh.updateMatrixWorld(true);
  let low=Infinity;
  for(let i=0,k=0;i<p.length;i+=3,k+=4){
    let y=0;
    for(let h=k;h<k+4;h++){
      if(!w[h])continue;
      const m=b[j[h]].matrixWorld.elements;
      y+=w[h]*(m[1]*p[i]+m[5]*p[i+1]+m[9]*p[i+2]+m[13]);
    }
    low=Math.min(low,y);
  }
  hip.position.y+=mesh.matrixWorld.elements[13]+.002-low;
}

const restLean=[.06,-.18,.22,-.09,.15,-.21];
const restTurns=[1.26,1.38,1.19,1.28,1.14,1.33];
// After the abbot calls out, one shoulder curls first, the hip rolls,
// then the trailing leg pulls up. The release retraces a different arc.
function woundedMonk(mesh,bones,a,floorNormal){
  const {hip,body,head,weapon}=bones,i=a.rest,side=a.rollSide===-1?-1:1;
  const force=sat(a.wince||0),u=sat(a.painPhase??.5),lag=force*sin(TAU*u);
  const clutch=sat(force+.43*lag),draw=sat(force-.42*lag);
  const angle=mix(restLean[i],side*restTurns[i],force);
  const q=sin(angle),rib=sin((a.t||0)*2.74+i)*.012;
  const h=.159+.102*q*q;
  hip.position.set(.21*angle,h,.048*draw);
  hip.rotation.set(-PI/2,angle,0);
  body.rotation.set(.075+rib+clutch*(i%2?.31:.23),side*lag*.27,q*.024);
  head.position.set(0,.698,.023);
  head.rotation.set(.054+.31*clutch,-restLean[i]+side*lag*.55,-q*.105);
  weapon.position.set(0,.26,.2);weapon.scale.setScalar(.00001);
  for(const s of sides){
    const shoe=bones['foot'+s],thigh=bones['thigh'+s],shin=bones['shin'+s];
    const upper=side!==s,fold=s===((i%2)?1:-1)?.115:.014;
    const tuck=draw*(upper?.332:.205)+fold*(1-draw);
    base.set(s*.098,0,0);
    target.set(s*(.149-.055*draw),-.764+tuck,.03+.112*draw+.075*lag);
    pole.set(s*.21,0,1);
    // Keep the heel on the ground until the other knee crosses over.
    floorNormal.copy(up).applyQuaternion(inverse.copy(hip.quaternion).invert());
    const height=.082+(upper?.195*force+.09*draw:0);
    target.addScaledVector(floorNormal,height-h-target.dot(floorNormal));
    solve(thigh,shin,shoe,base,target,pole,.405,.405);
    bones['robe'+s].quaternion.identity().slerp(thigh.quaternion,.8);
    shoe.rotation.set(-.13+.45*draw,s*(.19-.2*draw),0);
    const arm=bones['arm'+s],elbow=bones['wrist'+s],palm=bones['palm'+s];
    base.set(s*.207,.479,0);
    // Lead with the forearm when rolling over; the wrist clears the cheek
    // in an arc before the hand comes down on the head or abdomen.
    const cover=upper&&(i===0||i===2||i===5);
    const guard=i===2&&s>0||i===5&&s<0;
    const hold=i===1||i===4&&s<0;
    delta.set(s*.153,-.265,.022);
    if(guard)delta.set(s*.076,.05,.28);
    if(hold)delta.set(s*.057,-.257,.172);
    if(cover)delta.lerp(pole.set(s*.097,.106,.284),clutch);
    else delta.lerp(pole.set(s*(upper?.09:-.034),-.254,.184),clutch);
    mid.copy(base).add(delta.setLength(.318));
    target.set(s*.239,i===0&&s>0?.13:-.164,.054);
    if(guard)target.set(-s*.223,.154,-.08);
    if(hold)target.set(-s*.25,-.054,.063);
    if(cover)target.lerp(pole.set(-s*.258,.171,-.052),clutch);
    else target.lerp(pole.set(-s*.245,upper?-.057:.071,.052),clutch);
    target.z+=.136*sin(PI*clutch);
    target.setLength(.303).add(mid);
    floorNormal.applyQuaternion(inverse.copy(body.quaternion).invert());
    const diff=.07-h-target.dot(floorNormal);
    if(diff>0){
      const lift=Math.max(-.302,Math.min(.302,.07-h-mid.dot(floorNormal)));
      target.sub(mid);
      target.addScaledVector(floorNormal,-target.dot(floorNormal))
        .setLength(Math.sqrt(.303*.303-lift*lift)).addScaledVector(floorNormal,lift).add(mid);
    }
    placeSegments(arm,elbow,palm,base,target,.318,.303);
    palm.rotation.set(-.28,s*.68,s*.29);
  }
  settleOnStone(mesh,hip);
}

// A single roll onto the wounded side, then a much smaller attempt to get
// an elbow underneath. Don't restart the fall when the courtyard returns.
function turnOver(a,offset){
  const thrown=!!a.flight,seed=sin(offset),hand=a.lastStrike==='swing'||a.lastStrike==='hook'?-1:1;
  const side=thrown?(seed<0?-1:1):hand;
  const t=a.t*(1+.146*seed);
  const rest=side*(.44+.18*seed);
  if(a.settled)return rest;
  const land=thrown?seed:0;
  const turn=smooth(t,thrown?.07:.046,thrown?.71:.54);
  const tryUp=sin(PI*smooth(t,.718,1.36));
  const easeOff=smooth(t,1.34,2.19);
  return mix(mix(land,.895*side,turn)-.263*side*tryUp,rest,easeOff);
}

// Support heights from the robe, outer arm and hip at five turns on
// either side. Left and right grips pull the two sleeves differently.
function restHeight(side){
  const k=sat(Math.abs(side))*5, i=Math.min(4,Math.floor(k));
  const support=side<0?[.159,.158,.169,.246,.326,.388]:[.159,.157,.163,.194,.268,.331];
  return mix(support[i],support[i+1],k-i);
}

// From the final frame on the back, roll over one elbow, draw the far
// knee under the belt, and push the shoulder off the flagstones. The same
// hand position appears across four keys: the planted palm cannot slide.
// Time, hips XYZ and pitch, torso pitch/yaw/bank, head pitch/yaw, supporting
// and free hands XYZ, then forward position and pitch of each shoe.
const scrambleKeys=[
  [0,     0,.169,    0,-1.57,-1.50,    0,    0, .016,    0, .593,.38,-.54,-.593,.36,-.21, .797,-1.75,.681,-1.75],
  [.105,.027,.177,.024,-1.32,-1.31,-.236,-.064, .425,-.113, .561,.18,-.25,-.491,.456,-.217,.608,-1.14,.615,-1.47],
  [.207,.055,.18, .034,-1.14,-1.01,-.27,-.217, .56, .113, .421,.043,.083,-.389,.561,-.085,.397,-.39,.528,-1.16],
  [.332,.057,.216,.066,-.802,-.571,-.58,-.378, .63, .243, .421,.043,.083,-.314,.587,.107,.261,-.053,.358,-.66],
  [.46,.063,.252,.062,-.43, .043,-.391,-.512, .624,.18,  .421,.043,.083,-.391,.482,.295,.219,0,.123,-.28],
  [.555,.061,.307,.045,-.134,.554,-.232,-.681, .397,.114, .421,.043,.083,-.444,.498,.37,.219,0,.008,.37],
  [.614,.063,.397,.018,-.022,.881,-.239,-.546, .296,.016, .421,.043,.083,-.52,.685,.54,.219,0,-.044,.413],
  [.739,.026,.563,.012,    0,.936,-.179,-.29, .163,-.126, .461,.272,.157,-.604,.83,.533,.219,0,-.138,.23],
  [.88,-.077,.704,.038,    0,.651,.096, .09, .322,-.189, .511,.604,.212,-.667,.951,.371,.21,0,-.163,.074],
  [1,-.072,.718,.022,      0,.464,.171, .127,.246,-.13, .527,.801,.285,-.642,.937,.338,.194,0,-.163,0]
];
const stumbleKeys=[
  [0,...scrambleKeys.at(-1).slice(1,16)],
  [.137,.039,.744,.047,0,.618,.269,-.089,.186,-.341, .619,.789,.527,-.465,.572,.062],
  [.254,.102,.676,.034,0,.738,.13,-.228,.083,-.526, .615,.653,.576,-.579,.709,.169],
  [.395,-.034,.782,.021,0,.394,-.284,.047,-.126,-.483, .386,.614,.102,-.563,1.133,.576],
  [.511,-.082,.71,.019,0,.551,-.153,.112,-.262,-.157, .332,.792,-.045,-.366,1.182,.609],
  [.59,.013,.76,0,0,.427,.245,.043,-.27,.041, .29,.833,-.10,-.192,1.164,.626]
];
function mountainMonk(mesh,bones,variant){
  const {hip,body,head,weapon}=bones;
  const side=variant%2?-1:1;
  const frame=scrambleKeys[0].slice(),angles=new T.Euler(0,0,0,'YXZ');
  const trunk=new T.Quaternion(),fromTrunk=new T.Quaternion(),hand=new T.Quaternion();
  const footTarget=new V(),gravity=new V(),counter=new V(),armTarget=new V();
  let previous='',entry=null;
  function sample(keys,u){
    let j=1;
    while(j<keys.length-1&&u>keys[j][0])j++;
    const a=keys[j-1],b=keys[j],k=smooth(u,a[0],b[0]);
    for(let i=1;i<a.length;i++)frame[i]=mix(a[i],b[i],k);
  }
  function onGround(pitch){
    return Math.max(.077,.081*cos(pitch)+(pitch>0?.197:-.077)*sin(pitch));
  }
  // B_Out in Wutai.obj. The route follows a ramp between the two landings.
  // Sample each shoe on the stone treads, rounding only the edge of a riser.
  function tread(depth){
    const q=10*sat((depth+.052)/4),i=Math.floor(q);
    return .15*(i+smooth(q-i,0,.22));
  }
  function pose(a,u){
    const rising=a.action==='rise',run=a.action==='run';
    const arriving=run&&a.flag==='arrival',leaving=run&&a.flag==='running';
    const retreat=run&&a.flag==='retreat',t=a.t||0;
    const pivot=retreat&&t<.135;
    if(previous==='rise'&&!rising){
      bones['palm'+side].scale.setScalar(1);
      entry=null;
    }
    const joining=(a.action==='walk'||a.action==='idle')&&a.flag==='enemy'&&(a.t||0)<.145;
    if((rising&&previous==='fall')||(joining&&previous==='arrival')||(pivot&&previous==='idle')){
      entry=joints.filter(k=>!pivot||k!=='weapon').map(k=>{
        const b=bones[k];
        return {b,p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()};
      });
    }
    if(!joining&&!rising&&!pivot)entry=null;
    previous=arriving?'arrival':a.action;
    if(!rising&&!arriving&&!leaving&&!retreat)return false;
    const race=arriving||retreat?1:leaving?smooth(t,.59,.739):0;
    const depth=-a.z-37;
    const steps=run&&depth>-.7&&depth<4.7&&a.x>12.25&&a.x<15.75;
    const rise=steps?1.5*sat(depth/4):0;
    const climb=steps?smooth(depth,-.45,.34)*(1-smooth(depth,3.64,4.36)):0;
    const clock=arriving||retreat?t+.057*(variant%3):Math.max(0,t-.59);
    const lap=arriving?.496:retreat?.48:.471,cycle=(clock/lap)%1;
    const phase=cycle*TAU,swing=cos(phase-.71);
    // Their eyes stay on Lu while their feet are already turning for the gate.
    const glance=retreat?1-smooth(t,.123,.346+.06*(variant%3)):0;
    const bob=sin(2*phase-.74);
    const press=rising?smooth(u,.105,.207)*(1-smooth(u,.614,.743)):0;
    if(rising)sample(scrambleKeys,u);
    else sample(stumbleKeys,Math.min(t,.59));
    hip.position.set(side*mix(frame[1],.041*swing,race),mix(frame[2],.761-.038*bob,race)+.034*climb,
      mix(frame[3],0,race)).divide(mesh.scale);
    hip.rotation.set(frame[4],0,0);
    const pitch=mix(frame[5],(arriving?.314-.078*climb:.431+.084*climb)+.048*bob,race);
    const turn=side*mix(frame[6],(arriving?.082:.296)*swing,race)+.326*glance;
    const bank=side*mix(frame[7],.078*sin(phase),race);
    trunk.setFromEuler(angles.set(pitch,turn,bank));
    inverse.copy(hip.quaternion).invert();
    body.quaternion.copy(inverse).multiply(trunk);
    fromTrunk.copy(trunk).invert();
    head.position.set(0,.698,.023);
    head.rotation.set(mix(frame[8],-.677*pitch,race),mix(frame[9]*side,-.86*turn,race)+1.201*glance,-.36*bank);
    if(arriving){
      // A light diagonal across both hands leaves the knees clear on descent.
      weapon.position.set(-.043+.037*side*swing,.262-.029*bob,.339+.021*bob);
      axis.set(.795,.326+.071*bob,.521-.113*side*swing).normalize();
      weapon.quaternion.setFromUnitVectors(up,axis);
      weapon.scale.setScalar(1);
    }else weapon.scale.setScalar(.00001);
    for(const s of sides){
      const lead=s===side;
      base.set(s*.098,0,0);
      let toe,heel,reach;
      if(rising){
        const i=lead?16:18;
        reach=frame[i];toe=frame[i+1];heel=onGround(toe);
      }else{
        // One short catching step, followed by a longer one. Measure against
        // the same 2.15 m/s as the route so neither planted foot skates.
        const beat=Math.min(.59,t);
        const step=lead?smooth(beat,.237,.59):smooth(beat,0,.253);
        reach=(lead?mix(.194,1.625,step):mix(-.163,.886,step))-2.15*beat;
        toe=(lead?.346:.509)*sin(PI*step);
        heel=onGround(toe)+(lead?.071:.12)*sin(PI*step);
        const k=(cycle+(lead?0:.5))%1;
        const air=sat((k-.301)/.699),arc=sin(PI*air);
        const length=arriving?.07465*(4.62-.13*(a.trailSlot||0)):retreat?.5*lap*.301*4.3:.361;
        const stretch=k<.301?length*(1-2*k/.301):mix(-length,length,smooth(air,0,1))-.143*sin(TAU*air);
        const angle=.353*smooth(k,.173,.318)*(1-smooth(k,.38,.877))+.41*arc;
        reach=lead&&t>=.59?stretch:mix(reach,stretch,race);
        heel=mix(heel,onGround(angle)+.24*sin(PI*air**.793),race);
        toe=mix(toe,angle,race);
        if(steps){
          const yaw=a.yaw||0;
          const onStone=depth-reach*cos(yaw)+(arriving?.05:.102)+s*.118*sin(yaw);
          const ramp=1.5*sat((onStone+.19)/4);
          heel+=mix(tread(onStone),ramp,smooth(arc,0,.42))-rise;
        }
      }
      footTarget.set(s*(rising?.162:mix(.162,.118,race)),heel,reach).divide(mesh.scale).sub(hip.position);
      delta.subVectors(footTarget,base).clampLength(.123,.809);
      // Keep the knee in front as the ankle slips under the seated body.
      // The bend direction follows the shin through the near-folded pose.
      pole.set(s*.194*delta.length(),delta.z,-delta.y).applyQuaternion(inverse);
      target.copy(base).add(delta.applyQuaternion(inverse));
      const foot=bones['foot'+s];
      solve(bones['thigh'+s],bones['shin'+s],foot,base,target,pole,.405,.405);
      bones['robe'+s].quaternion.copy(bones['thigh'+s].quaternion).slerp(hand.identity(),.13);
      foot.quaternion.copy(inverse).multiply(hand.setFromEuler(angles.set(toe,s*(.153-.091*race),0)));
      base.set(s*.207,.479,0);
      if(arriving){
        target.copy(weapon.position).addScaledVector(axis,s*.248);
        pole.set(s*.83,-.72,-.481);
      }else{
        armTarget.fromArray(frame,lead?10:13);armTarget.x*=side;
        const pump=s*side*swing;
        counter.set(s*(.298+.086*pump),1.008-.173*pump,.287-.393*pump);
        if(retreat){
          counter.x+=s*(.075*glance-.022);
          counter.z-=.133*s*glance;
        }
        armTarget.lerp(counter,race);
        target.copy(armTarget).divide(mesh.scale).sub(hip.position).applyQuaternion(fromTrunk);
        // Use the planted elbow pole from the start of the roll. Interpolating
        // through the line from shoulder to wrist would flip a bent arm.
        const push=lead&&rising?1-smooth(u,.61,.84):0;
        gravity.set(s*.92,-.24,-.45).applyQuaternion(fromTrunk);
        pole.set(s*(retreat?.48:.78),-.71,-.57).lerp(gravity,push);
        delta.subVectors(target,base).clampLength(.083,.62);target.copy(base).add(delta);
      }
      const palm=bones['palm'+s];
      solve(bones['arm'+s],bones['wrist'+s],palm,base,target,pole,.318,.303);
      if(arriving)palm.quaternion.copy(weapon.quaternion);
      else{
        palm.rotation.set(-.14,s*.7,s*.21);
        if(lead){
          palm.quaternion.slerp(hand.copy(fromTrunk),press);
          palm.scale.set(1+.066*press,1-.29*press,1+.31*press);
        }
      }
    }
    if(entry&&rising&&u<.148)pose.settle(u/.148);
    if(pivot){
      pose.settle(t/.135);
      // In the first turn the hands change sides rapidly. Refit the joints
      // after the blend so a cuff never moves past the fist it belongs to.
      for(const s of sides){
        const arm=bones['arm'+s],palm=bones['palm'+s];
        const leg=bones['thigh'+s],foot=bones['foot'+s];
        pole.set(s*mix(.78,.48,smooth(t,0,.135)),-.71,-.57);
        solve(arm,bones['wrist'+s],palm,arm.position,palm.position,pole,.318,.303);
        pole.set(s*.232,0,1);
        solve(leg,bones['shin'+s],foot,leg.position,foot.position,pole,.405,.405);
        bones['robe'+s].quaternion.identity().slerp(leg.quaternion,.87);
      }
    }
    return true;
  }
  pose.settle=k=>{
    if(!entry)return;
    const weight=1-smooth(k,0,1);
    for(const {b,p,q,s} of entry){
      b.position.lerp(p,weight);b.quaternion.slerp(q,weight);b.scale.lerp(s,weight);
    }
  };
  return pose;
}

// Infantry and the monks share the same weapon line and two-handed grip.
// Rows: time, hip XYZ, chest angles, shaft origin and direction, two grips,
// then forward travel and lift of the two boots (left, right). Metres.
const sentry=[0,0,.862,0,.058,-.12,.014,.124,1.088,.292,.241,.966,.099,-.155,.232,.084,-.084,0,0];
const blockRoad=[0,0,.862,0,.068,0,0,0,1.1,.306,.941,.238,.238,-.247,.247,.057,-.057,0,0];
// A high two-handed crossbar reads differently from the loosely carried
// staff. The kick folds the waist first. Only then do the feet scramble
// back under the hips and the weapon start to come down.
const crossbar=[0,.018,.773,.006,.121,.044,-.026,0,1.286,.36,.997,.079,.013,-.259,.26,.164,-.139,0,0];
const buckle=[
  crossbar,
  [.091,-.031,.716,-.068,.42,-.09,.102,-.018,1.32,.454,.94,.291,.164,-.253,.236,.31,-.066,.041,.026],
  [.183,-.055,.652,-.106,.73,-.219,.138,-.039,.95,.539,.899,.304,.244,-.234,.209,.326,-.247,.006,.088],
  [.309,-.085,.677,-.11,.579,-.221,.091,-.112,.765,.493,.851,.392,.348,-.227,.203,.18,-.29,.101,0],
  [.461,.045,.704,-.05,.692,-.127,-.046,-.08,.728,.447,.885,.371,.264,-.229,.207,.077,-.212,0,.075],
  [.612,.012,.726,-.044,.512,-.084,-.054,-.034,.827,.416,.946,.247,.205,-.232,.219,.08,-.168,0,0],
  [.789,.031,.797,.024,.342,-.117,-.033,-.011,.937,.367,.946,.23,.227,-.244,.223,.116,-.094,.033,0],
  [1,...blockRoad.slice(1)]
];
const level=[0,-.026,.782,-.027,.14,-.58,.043,-.241,1.029,.356,.123,.047,.991,-.456,.133,.188,-.179,0,0];
const raisePole=[
  level,
  [.37,-.026,.783,-.047,-.063,-.213,.049,-.091,1.382,.393,.278,.947,.165,-.334,.089,.179,-.177,0,0],
  [.76,.011,.849,-.052,-.121,-.092,.038,.018,1.737,.262,.192,.864,-.464,-.243,.063,.131,-.162,.047,0],
  [1,.015,.858,-.036,-.136,-.087,.022,.025,1.824,.068,.213,.237,-.948,-.186,.128,.143,-.159,.019,0]
];
const poleAttacks={
  thrust:[
    level,
    [.235,-.051,.746,-.076,.136,-.647,.068,-.281,.973,.216,.147,.088,.985,-.471,.172,.216,-.226,.02,0],
    [.415,-.063,.697,-.086,.187,-.755,.052,-.303,.92,.135,.156,.104,.982,-.453,.162,.221,-.247,.084,0],
    [.501,-.044,.686,.039,.231,-.785,.014,-.327,.99,.445,.196,.073,.978,-.517,.052,.332,-.261,.086,0],
    [.58,-.008,.691,.168,.293,-.768,-.037,-.32,1.036,.793,.19139,.06818,.97915,-.563,-.044,.401,-.269,0,.045],
    [.625,-.006,.677,.183,.327,-.793,-.045,-.312,1.027,.808,.187,.075,.98,-.573,-.04,.401,-.257,0,.062],
    [.745,-.021,.702,.082,.226,-.633,.012,-.304,.965,.403,.181,.046,.982,-.515,.086,.372,-.138,.004,.069],
    [.844,-.043,.741,-.019,.172,-.517,.039,-.28,.968,.209,.146,.085,.986,-.457,.143,.261,-.14,.069,0]
  ],
  sweep:[
    blockRoad,
    [.23,.033,.759,-.05,.129,.635,-.047,.394,1.075,.306,.893,.132,-.433,-.303,.195,.101,-.15,0,0],
    [.386,.052,.718,-.061,.115,.907,-.126,.434,1.049,.209,.74,.097,-.665,-.378,.143,.137,-.155,.043,0],
    [.497,.029,.703,.045,.138,.24,-.035,.087,1.127,.531,.946,.026,.323,-.42,.064,.229,-.195,.072,0],
    [.58,-.039,.737,.123,.199,-.705,.047,-.273,1.165,.649,.287,-.101,.953,-.476,-.081,.284,-.196,0,.024],
    [.683,-.078,.702,.098,.165,-1.067,.115,-.569,1.062,.422,-.237,-.183,.954,-.461,-.115,.284,-.081,0,.063],
    [.811,-.032,.784,.047,.111,-.57,.056,-.347,.991,.461,.306,-.285,.908,-.355,.016,.218,-.073,.018,0]
  ],
  chop:[
    [.405,...raisePole.at(-1).slice(1)],
    [.47,-.004,.832,.028,.002,-.063,-.014,.012,1.751,.278,.118,.914,-.387,-.199,.078,.253,-.175,.144,0],
    [.532,-.005,.741,.073,.172,-.201,-.044,-.196,1.478,.601,.223,.408,.885,-.44,-.088,.34,-.224,.102,.014],
    [.58,-.019,.684,.155,.353,-.376,-.05,-.307,1.184,.673,.18361,-.29545,.93755,-.505,-.085,.395,-.254,0,.031],
    [.662,-.039,.605,.171,.501,-.412,-.094,-.325,1.044,.637,.189,-.582,.791,-.457,-.061,.395,-.252,0,.059],
    [.762,-.045,.631,.159,.474,-.425,-.092,-.309,1.038,.64,.193,-.562,.804,-.428,-.051,.395,-.225,0,.031],
    [.875,-.039,.721,.033,.248,-.514,-.034,-.286,.983,.491,.206,-.211,.956,-.391,.061,.283,-.147,.075,.003]
  ]
};

function poleFighter(mesh,bones,soldier,variant){
  const {hip,body,head,weapon}=bones;
  const guard=soldier?level:blockRoad,pose=guard.slice(),start=guard.slice();
  const axisLocal=new V(),origin=new V(),rotation=new T.Euler(0,0,0,'YXZ');
  const fallback=soldier?'thrust':['chop','sweep','thrust'][Math.abs(variant)%3];
  let previous='',initialLift=0,checkedAt=null,shift=0;
  function blend(from,to,k){
    for(let i=1;i<pose.length;i++)pose[i]=mix(from[i],to[i],k);
  }
  function sample(keys,u){
    let j=1;
    while(j<keys.length&&u>keys[j][0])j++;
    const from=keys[j-1],to=keys[j]||guard;
    const k=sat((u-from[0])/((to[0]||1)-from[0]));
    const passing=from[0]>.35&&to[0]>.45&&to[0]<=.58;
    blend(from,to,passing?k:k*k*(3-2*k));
  }
  // Contact points along the formation's actual two advances. A boot stays
  // in world space through stance. Only the unweighted leg passes the other.
  function marchStep(a,u){
    const distance=a.group===2?2.88:3.38;
    const travel=a.muster?sat(Math.hypot(a.x-a.muster.x,a.z-a.muster.z)/distance):u*u*(3-2*u);
    const left=smooth(travel,.173,.419),pass=smooth(travel,.663,.935);
    const right=smooth(travel,.023,.166),next=smooth(travel,.415,.656),close=smooth(travel,.915,.991);
    blend(level,level,0);
    pose[15]=mix(mix(.188,distance*.541,left),distance+.188,pass)-distance*travel;
    pose[16]=mix(mix(mix(-.179,distance*.292,right),distance*.785,next),distance-.179,close)-distance*travel;
    pose[17]=.146*(sin(PI*left)+sin(PI*pass));
    pose[18]=.136*(sin(PI*right)+sin(PI*next))+.091*sin(PI*close);
    const wave=sin(PI*travel);
    const support=pose[17]+pose[18];
    pose[2]+=(.388*support-.059*wave);
    pose[4]+=.115*wave;
    pose[5]+=.079*(pose[16]-pose[15]+.367)*wave;
    pose[8]+=.173*support-.033*wave;
    pose[9]+=.046*wave;
  }
  function lungeStep(a,u){
    const lunge=a.lunge,advance=lunge.advance-(lunge.catch||0);
    if(!(advance>.13))return;
    // Close the trailing boot before the leap. Its toe pushes off first,
    // the front sole catches the weight and stays put until the withdrawal.
    const weight=smooth(advance,.13,.741);
    const travel=advance*(smooth(u,.24,.58)-.48*smooth(u,.68,1));
    const lead=smooth(u,.342,.58),recover=smooth(u,.701,.888);
    const brace=smooth(u,.137,.347),jump=smooth(u,.408,.642),step=smooth(u,.887,1);
    const forward=advance+(a.chop?.395:.401);
    const left=mix(mix(.188,forward,lead),.52*advance+.188,recover);
    const toe=mix(-.179,.314*advance-.096,brace);
    const right=mix(mix(toe,advance-.297,jump),.52*advance-.179,step);
    pose[15]=mix(pose[15],left-travel,weight);
    pose[16]=mix(pose[16],right-travel,weight);
    pose[17]=mix(pose[17],.146*sin(PI*lead)+.102*sin(PI*recover),weight*smooth(u,0,.12));
    pose[18]=mix(pose[18],.116*sin(PI*brace)+.131*sin(PI*jump)+.077*sin(PI*step),weight);
  }
  function pace(a,raised){
    const stride=a.pace;
    const front=stride.z,side=stride.x;
    const wave=sin(stride.phase),strideX=cos(stride.phase);
    const amp=sat(.8*stride.v),roll=wave*amp;
    const depth=sat(Math.abs(front)*.67);
    const width=sat(Math.abs(side)*.81);
    const lunge=.122*front*strideX;
    shift=.075*Math.sign(side)*width*strideX;
    pose[1]+=.037*roll;
    pose[2]+=(.034*wave*wave-.03)*amp;
    pose[4]+=.017*front;
    pose[5]+=.061*strideX*amp;
    pose[6]+=.041*roll;
    pose[7]+=.031*roll;
    pose[8]+=(.027*wave*wave-.017)*amp;
    pose[9]+=.019*strideX*amp;
    pose[15]=mix(pose[15],.079,depth)+lunge;
    pose[16]=mix(pose[16],-.079,depth)-lunge;
    pose[17]=(.096*depth+.074*width)*Math.max(0,-wave);
    pose[18]=(.096*depth+.074*width)*Math.max(0,wave);
    if(!raised)return;
    // Give each blocked stroke a distinct line of resistance, keeping
    // grip offsets fixed in the shaft's frame through the recoil.
    const b=a.bar;
    if(!b)return;
    const f=smooth(b.t,0,.064)*(1-smooth(b.t,.092,.348));
    const load=(.37+.89*b.push)*f;
    const hook=b.kind==='hook'||b.kind==='swing',low=b.kind==='stamp';
    pose[2]-=(low?.184:.099)*load;
    pose[3]-=.106*load;
    pose[4]+=(low?.132:-.227)*load;
    pose[5]+=hook?.34*load:0;
    pose[6]-=hook?.176*load:0;
    pose[7]+=hook?.174*load:0;
    pose[8]-=(low?.34:.068)*load;
    pose[9]-=.181*load;
    pose[11]+=(hook?-.43:.125)*load;
    pose[12]-=hook?.337*load:0;
    pose[16]-=.143*load;pose[18]+=.081*load;
  }
  return (a,u)=>{
    const action=a.action||'idle',t=a.t||0;
    const attack=action==='attack',ready=action==='ready',march=action==='march',walk=action==='walk';
    const raised=!soldier&&action==='guard'&&!a.evade;
    const broken=!soldier&&action==='stagger';
    const moving=walk&&a.pace;
    shift=0;
    if(a.unarmed||(!attack&&!raised&&!broken&&!moving&&(!soldier||(!ready&&!march&&!walk&&action!=='idle')))){
      previous='';return false;
    }
    if(previous!==action){
      const from=previous?pose:soldier?sentry:guard;
      for(let i=1;i<pose.length;i++)start[i]=from[i];
      if(attack)initialLift=sat(a.lift||0);
      checkedAt=null;
    }
    const move=a.move||(a.chop?'chop':fallback);
    if(attack){
      const clock=u;
      // A 30 Hz tick can land just beyond the collision time. Keep the
      // contact pose through that sample, before the missed blow falls low.
      if(u>.58)u=.58+.42*sat((u-.608)/.392);
      if(move==='chop'&&u<=.405){
        sample(raisePole,mix(initialLift,1,smooth(u,0,.364)));
        const load=smooth(u,.24,.405);
        pose[17]+=.076*load;
        pose[4]-=.034*load;
      }else{
        sample(poleAttacks[move]||poleAttacks.thrust,u);
        if(move==='chop'){
          const load=1-smooth(u,.405,.47);
          pose[17]+=.076*load;pose[4]-=.034*load;
        }
      }
      // The wooden staff is shorter. Steer its tip, leaving the rear grip
      // beside the hip instead of aiming with an invisible spear extension.
      if(!soldier||move==='sweep'){
        const align=smooth(u,move==='sweep'?.537:.412,.579)*(1-smooth(u,.61,.735));
        const x=mix(pose[10],-pose[7]/(soldier?1.672:.95),align);
        const ratio=Math.sqrt((1-x*x)/(pose[11]**2+pose[12]**2));
        pose[10]=x;pose[11]*=ratio;pose[12]*=ratio;
      }
      if(u<.215)blend(start,pose,smooth(u,0,.215));
      if(soldier&&a.lunge)lungeStep(a,clock);
    }else if(broken){
      sample(buckle,u);
      if(u<.087)blend(start,pose,smooth(u,0,.087));
    }else if(raised||moving){
      if(raised)blend(crossbar,crossbar,0);
      else if(soldier)blend(level,sentry,a.flag==='crowd'?.82:.28);
      else blend(blockRoad,sentry,a.flag==='crowd'?.22:0);
      if(a.pace)pace(a,raised);
      if(!soldier&&!raised&&a.highBlock){
        pose[8]+=.251*a.highBlock;pose[9]+=.032*a.highBlock;
        pose[11]-=.107*a.highBlock;
      }
      blend(start,pose,smooth(t,0,raised?.13:.167));
    }else if(ready){
      const lift=move==='chop'?sat(a.lift||0):0;
      sample(raisePole,lift);
      if(lift===0)blend(start,pose,smooth(t,0,.437));
    }else if(march){
      marchStep(a,u);
      if(a.checked){
        checkedAt??=t;
        blend(pose,level,smooth(t-checkedAt,0,.164));
      }
    }else if(walk){
      const phase=7.92*t+variant*2.39996;
      const wave=sin(phase),stride=cos(phase);
      blend(level,sentry,.31);
      pose[2]-=.038*wave*wave;pose[4]+=.019;pose[5]+=.095*wave;
      pose[8]-=.034*wave*wave;pose[9]+=.037*stride;
      pose[15]=.232*stride;pose[16]=-.232*stride;
      pose[17]=.106*Math.max(0,-wave);pose[18]=.106*Math.max(0,wave);
      blend(start,pose,smooth(t,0,.171));
    }else{
      blend(start,sentry,smooth(t,0,.297));
      pose[8]+=.007*sin(2.67*t+.17*variant);
    }
    previous=action;
    hip.position.fromArray(pose,1).divide(mesh.scale);
    hip.quaternion.identity();
    body.quaternion.setFromEuler(rotation.set(pose[4],pose[5],pose[6]));
    head.position.set(0,.698,.023);
    head.rotation.set(.063-.67*pose[4],-.83*pose[5],-.43*pose[6]);
    inverse.copy(body.quaternion).invert();
    origin.fromArray(pose,7).divide(mesh.scale).sub(hip.position).applyQuaternion(inverse);
    axisLocal.fromArray(pose,10).normalize().divide(mesh.scale).applyQuaternion(inverse);
    weapon.position.copy(origin);
    weapon.scale.set(1,axisLocal.length(),1);
    weapon.quaternion.setFromUnitVectors(up,axis.copy(axisLocal).normalize());
    for(const s of sides){
      const left=s>0,lift=pose[left?17:18];
      base.set(s*.098,0,0);
      target.set(s*(.174+shift),.081+lift,pose[left?15:16]).divide(mesh.scale).sub(hip.position);
      delta.subVectors(target,base).clampLength(.254,.809);target.copy(base).add(delta);
      pole.set(s*.245,0,1);
      const foot=bones['foot'+s];
      solve(bones['thigh'+s],bones['shin'+s],foot,base,target,pole,.405,.405);
      bones['robe'+s].quaternion.identity().slerp(bones['thigh'+s].quaternion,.87);
      foot.rotation.set(Math.min(.429,lift*3.43),s*(left?.059:.239),0);
      base.set(s*.207,.479,0);
      target.copy(origin).addScaledVector(axisLocal,pose[left?14:13]);
      pole.set(s*.819,-.686,-.331);
      const palm=bones['palm'+s];
      solve(bones['arm'+s],bones['wrist'+s],palm,base,target,pole,.318,.303);
      palm.quaternion.copy(weapon.quaternion);
    }
    return true;
  };
}

// Lu Da's staff. Keys in actor metres: time, belt XYZ, chest angles, grip
// centre, direction towards the tip, then right and left grip distances.
const staffReady=[0,0,.904,0,.068,-.113,0,-.05,1.153,.452,.63,.655,.397,-.328,.328];
const staffActions={
  thrust:[
    staffReady,
    [.27,-.066,.769,-.089,.074,-.491,.074,-.355,1.073,.412,.265,.19,.945,-.571,.16],
    [.418,-.081,.722,-.096,.123,-.512,.057,-.398,1.081,.333,.224,.137,.964,-.602,.173],
    [.58,-.014,.736,.152,.236,-.673,-.035,-.255,1.17,1.02,.203,.082,.976,-.788,-.145],
    [.649,-.02,.733,.146,.256,-.702,-.036,-.248,1.162,1.025,.189,.064,.980,-.791,-.145],
    [.798,-.043,.792,.038,.109,-.472,.033,-.364,1.111,.595,.339,.13,.936,-.609,.025]
  ],
  sweep:[
    staffReady,
    [.235,.084,.787,-.063,.156,.725,-.057,.518,1.18,.316,.889,.103,-.446,-.309,.223],
    [.372,.079,.737,-.081,.137,.955,-.123,.555,1.145,.22,.745,.081,-.663,-.374,.172],
    [.487,.041,.709,.052,.188,.222,-.026,.091,1.199,.676,.946,.032,.323,-.469,.014],
    [.58,-.054,.758,.132,.218,-.762,.046,-.346,1.247,.695,.275,-.086,.958,-.526,-.061],
    [.692,-.097,.718,.104,.208,-1.03,.116,-.685,1.133,.475,-.251,-.152,.956,-.487,-.095],
    [.818,-.038,.767,.061,.143,-.561,.061,-.386,1.021,.531,.291,-.314,.904,-.369,.012]
  ],
  chop:[
    staffReady,
    [.239,.034,.84,-.027,-.06,.206,-.076,.095,1.722,.357,.368,.908,-.21,-.295,.206],
    [.387,.013,.907,-.044,-.133,.093,-.055,.073,2.003,.135,.229,.418,-.879,-.187,.156],
    [.465,.01,.896,-.02,-.024,.085,-.024,.041,2.008,.298,.235,.871,-.43,-.201,.111],
    [.534,.015,.781,.06,.202,-.058,-.033,-.204,1.672,.693,.261,.294,.921,-.455,-.082],
    [.58,-.02,.674,.143,.401,-.215,-.051,-.329,1.20,.71,.262,-.459,.849,-.545,-.092],
    [.654,-.011,.648,.139,.42,-.201,-.065,-.345,1.146,.729,.26,-.702,.663,-.523,-.092],
    [.815,-.048,.77,.055,.205,-.199,.03,-.294,1.109,.567,.418,-.252,.876,-.373,.097]
  ]
};

function officerStaff(mesh,bones,w){
  const {hip,body,head,weapon}=bones;
  const shaft=new V(),centre=new V(),grip=new V(),chest=new T.Matrix4();
  const freedCentre=new V(),freedAxis=new V();
  let released=false;
  const handTurn=new T.Euler();
  const previous=[0,1,2].map(()=>({p:new V(),q:new T.Quaternion(),s:new V()}));
  const pose=staffReady.slice(),ready=staffReady;
  function read(move,u){
    const keys=staffActions[move]||staffActions.thrust;
    let j=1;
    while(j<keys.length&&keys[j][0]<u)j++;
    const lo=keys[j-1],hi=keys[j]||ready;
    const q=(u-lo[0])/((hi[0]||1)-lo[0]);
    const k=j>2&&hi[0]>=.48&&hi[0]<=.58?q:q*q*(3-2*q);
    for(let i=1;i<pose.length;i++)pose[i]=mix(lo[i],hi[i],k);
  }
  function lock(a,t,lost){
    const k=smooth(t,0,.36),press=smooth(t,.399,.696)*(1-smooth(t,.709,1.059));
    const jerk=smooth(t,.944,1.07);
    // After release the hands travel with the retreating officer. The last
    // world-space staff position no longer anchors him to the battlefield.
    if(lost&&released){
      centre.copy(freedCentre);shaft.copy(freedAxis);
    }else{
      centre.copy(a.bind.center).sub(mesh.parent.position).applyAxisAngle(up,-(a.yaw||0));
      shaft.copy(a.bind.axis).negate().applyAxisAngle(up,-(a.yaw||0)).normalize();
      if(lost){freedCentre.copy(centre);freedAxis.copy(shaft);released=true}
    }
    pose[1]=.041*k-.087*press-.043*jerk;pose[2]=.904-.118*k-.067*press+.068*jerk;
    pose[3]=.053*k+.056*press+.032*jerk;
    pose[4]=.068+.105*k+.104*press-.109*jerk;
    pose[5]=-.113+.178*k-.178*press+.165*jerk;pose[6]=.056*k-.098*press;
    pose[7]=centre.x;pose[8]=centre.y;pose[9]=centre.z;
    pose[10]=shaft.x;pose[11]=shaft.y;pose[12]=shaft.z;
    pose[13]=-.222;pose[14]=.306;
    const reach=smooth(t,.025,.311);
    for(let i=7;i<pose.length;i++)pose[i]=mix(ready[i],pose[i],reach);
  }
  return (a,u)=>{
    const locked=a.bind&&a.action==='guard'&&!a.unarmed;
    const lost=a.bind&&a.action==='hit'&&a.unarmed;
    const attack=a.action==='attack'&&!a.unarmed;
    if(!lost)released=false;
    if(!(locked||lost||attack))return false;
    const t=a.t||0;
    if(attack)read(a.move,u);else lock(a,lost?1.07:t,lost);
    // When the staff comes free both palms keep travelling for a beat.
    // Catch the retreat on the rear heel, then step into the bare guard.
    const snap=lost?smooth(u,0,.219)*(1-smooth(u,.251,.772)):0;
    const plant=lost?smooth(u,.209,.467)*(1-smooth(u,.515,.934)):0;
    const reset=lost?smooth(u,.388,.989):0;
    hip.position.set(mix(pose[1]+.125*snap-.145*plant,-.032,reset),
      mix(pose[2]+.039*snap-.188*plant,.836,reset),mix(pose[3]-.264*snap,-.024,reset)).divide(mesh.scale);
    hip.quaternion.identity();
    body.position.set(0,.045,0);body.scale.set(1,1.095,1.18);
    body.rotation.set(mix(pose[4]-.333*snap+.413*plant,.037,reset),
      mix(pose[5]+.407*snap-.605*plant,-.422,reset),mix(pose[6]-.222*snap+.124*plant,.085,reset),'YXZ');
    head.position.set(0,lost?.673+.026*reset:.673,.023);
    head.scale.set(1.087,1.012,.965);
    head.rotation.set(.062-.54*body.rotation.x-.165*snap,-.92*body.rotation.y+.271*snap,-.46*body.rotation.z);
    mesh.updateMatrix();hip.updateMatrix();body.updateMatrix();
    jointSpace.multiplyMatrices(mesh.matrix,hip.matrix);
    chest.multiplyMatrices(jointSpace,body.matrix);chestSpace.copy(chest).invert();
    centre.set(pose[7],pose[8],pose[9]);shaft.set(pose[10],pose[11],pose[12]).normalize();
    weapon.position.copy(centre).applyMatrix4(chestSpace);
    // Cancel the armour's non-uniform scale along the rod so the two grips
    // coincide with the same world-space line through the entire contest.
    axis.copy(centre).add(shaft).applyMatrix4(chestSpace).sub(weapon.position);
    weapon.scale.set(1,1.12*axis.length(),1);
    weapon.quaternion.setFromUnitVectors(up,axis.normalize());
    if(lost)weapon.scale.setScalar(.00001);
    for(const s of sides){
      const rear=s<0;
      base.set(s*.098*w,0,0);
      const step=lost?sin(PI*smooth(u,rear?.08:.422,rear?.515:.911)):0;
      const stride=rear?snap:plant;
      target.set(s*(.26+.078*step),.091+.147*step,s*.155-.064*stride-.091*step+.025*s*reset)
        .divide(mesh.scale).sub(hip.position);
      delta.subVectors(target,base).clampLength(.249,.758);target.copy(base).add(delta);
      pole.set(s*.26,0,1);
      const foot=bones['foot'+s];
      solve(bones['thigh'+s],bones['shin'+s],foot,base,target,pole,.379,.379);
      bones['thigh'+s].scale.y*=.379/.405;bones['shin'+s].scale.y*=.379/.405;
      bones['robe'+s].quaternion.identity().slerp(bones['thigh'+s].quaternion,.87);
      foot.rotation.set(.413*step,s*.18,0);
      base.set(s*.207*w,.479,0);
      grip.copy(centre).addScaledVector(shaft,pose[rear?13:14]);
      if(lost){
        const ready=mirror[rear?0:1][0];
        grip.x+=s*(.346*snap+.158*plant);
        grip.y+=(rear?.377:.261)*snap-.392*plant;
        grip.z-=.468*snap+.163*plant;
        grip.lerp(target.fromArray(ready,6),reset);
      }
      target.copy(grip).applyMatrix4(chestSpace);
      pole.set(s*.78,-.71,-.57);
      const palm=bones['palm'+s];
      if(lost){
        delta.subVectors(target,base).clampLength(.09,.628);target.copy(base).add(delta);
      }
      solve(bones['arm'+s],bones['wrist'+s],palm,base,target,pole,.318,.303);
      palm.quaternion.copy(weapon.quaternion);
      if(lost){
        palm.quaternion.slerp(inverse.setFromEuler(handTurn.set(-.45,s*.72,-s*.32)),smooth(u,.01,.39));
        if(reset>0){
          // Let the elbow fold into the very same guard that will own the
          // next frame, rather than popping from shaft IK to fist IK.
          const chain=[bones['arm'+s],bones['wrist'+s],palm];
          for(let i=0;i<3;i++){
            const {p,q,s}=previous[i],bone=chain[i];
            p.copy(bone.position);q.copy(bone.quaternion);s.copy(bone.scale);
          }
          mirrorArm(bones,s,0,0,0,0);
          for(let i=0;i<3;i++){
            const {p,q,s}=previous[i],bone=chain[i];
            bone.position.lerp(p,1-reset);bone.quaternion.slerp(q,1-reset);bone.scale.lerp(s,1-reset);
          }
        }
      }
    }
    return true;
  };
}

// Start at the actual end of Lu Da's exchange. The last frame is exactly the
// resting pose used by the collar lift, even if the player arrives late.
function rivalFall(bones,w){
  const {hip,body,head}=bones;
  const start=joints.map(k=>({bone:bones[k],p:new V(),q:new T.Quaternion(),s:new V()}));
  const atRest=new V(),heel=new V(),restRotation=new T.Quaternion();
  let active=false;
  function capture(dropping){
    if(dropping&&!active)for(const {bone,p,q,s} of start){
      p.copy(bone.position);q.copy(bone.quaternion);s.copy(bone.scale);
    }
    active=dropping;
  }
  function sample(u,kind){
    if(u>=1)return;
    const side=kind==='hook'||kind==='stamp'?-1:1;
    const buckled=kind==='kick'||kind==='stamp';
    const dip=smooth(u,.03,.265),seat=smooth(u,.218,.641),back=smooth(u,.242,.766);
    const brace=sin(PI*smooth(u,.025,.743)),spread=sin(PI*smooth(u,.026,.985));
    const bounce=sin(PI*smooth(u,.746,.98));
    const settle=1-smooth(u,.645,.991);
    atRest.copy(hip.position);restRotation.copy(hip.quaternion);
    hip.position.set(side*.059*brace,mix(mix(.747,buckled?.497:.611,dip),atRest.y,seat)+.008*bounce,
      mix(-.109*dip,atRest.z,seat));
    hip.rotation.set(-.262*dip-1.308*back-.062*bounce,side*.184*brace,side*.088*brace);
    body.rotation.x+=.205*brace+.101*bounce;
    body.rotation.y+=side*(kind==='swing'?.52:.264)*brace;
    body.rotation.z+=side*.085*brace;
    head.rotation.x+=-.39*brace+.204*bounce;
    head.rotation.y-=side*.38*spread;
    head.rotation.z+=side*.15*spread;
    inverse.copy(hip.quaternion).invert();
    for(const s of sides){
      base.set(s*.098*w,0,0);
      const foot=bones['foot'+s];
      heel.copy(foot.position).applyQuaternion(restRotation).add(atRest);
      target.set(s*.232,.081+(buckled&&s===side?.079:0)*brace,s*.139)
        .lerp(heel,smooth(u,.102,.784)).sub(hip.position).applyQuaternion(inverse);
      delta.subVectors(target,base).clampLength(.235,.808);
      target.copy(base).add(delta);
      pole.set(s*(.26+.13*brace),0,1);
      solve(bones['thigh'+s],bones['shin'+s],foot,base,target,pole,.405,.405);
      bones['robe'+s].quaternion.identity().slerp(bones['thigh'+s].quaternion,.87);
      foot.rotation.x+=.18*settle+.281*brace;
      const palm=bones['palm'+s];
      base.set(s*.207*w,.479,0);
      target.copy(palm.position).lerp(delta.set(s*.601,.334+.097*side*s,.148),spread);
      pole.set(s*.95,-.45,-.19);
      solve(bones['arm'+s],bones['wrist'+s],palm,base,target,pole,.318,.303);
      palm.rotation.z+=s*.39*spread;
    }
    const startWeight=1-smooth(u,0,.255);
    if(startWeight>0)for(const {bone,p,q,s} of start){
      if(bone===bones.weapon&&s.x>.001)continue;
      bone.position.lerp(p,startWeight);bone.quaternion.slerp(q,startWeight);bone.scale.lerp(s,startWeight);
    }
  }
  return {capture,sample};
}

// A single blend shape lifts one corner of the clay mouth, pulls up the
// matching cheek and narrows the eyes. Each instance owns its own weight.
function sculptSmirk(geo){
  const {position,skinIndex}=geo.attributes;
  const shift=new T.BufferAttribute(new Float32Array(position.count*3),3);
  const head=joints.indexOf('head');
  for(let i=0;i<position.count;i++){
    if(skinIndex.getX(i)!==head)continue;
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const side=Math.abs(x),front=smooth(z,.068,.098);
    const corner=smooth(side,.007,.041)*(1-smooth(side,.043,.083));
    const cheek=corner*(1-smooth(Math.abs(y+.067),.01,.044))*front;
    const eye=(1-smooth(Math.abs(y-.005),.006,.017))*smooth(side,.023,.04)*front;
    shift.setXYZ(i,.009*Math.sign(x)*cheek,
      cheek*(x>0?.023:.013)-eye*(y-.005)*.53,.004*cheek);
  }
  geo.morphTargetsRelative=true;
  geo.morphAttributes.position=[shift];
}

// Relaxed and startled poses share the same pupil and nose anchors. The
// lower jaw carries the beard with it, while the upper teeth stay fixed.
function fearShape(geo){
  const {position,skinIndex}=geo.attributes;
  const shift=new T.BufferAttribute(new Float32Array(position.count*3),3);
  for(let i=0;i<position.count;i++){
    if(skinIndex.getX(i)!==joints.indexOf('head'))continue;
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i),side=Math.abs(x);
    const front=smooth(z,.042,.096);
    const jaw=smooth(-y,.073,.104)*(1-smooth(side,.026,.094))*front;
    const brow=smooth(y,.012,.024)*(1-smooth(y,.04,.053))*(1-smooth(side,.024,.082))*front;
    shift.setXYZ(i,.002*jaw,.018*jaw-.006*brow,.001*jaw);
  }
  geo.morphTargetsRelative=true;
  geo.morphAttributes.position=[shift];
}

export function createActor(kind,variant=0) {
  const p=costume(kind);
  if(!shapes.has(kind)) {
    const g=sculpt();
    carveHead(g,p); carveBody(g,p); carveLimbs(g,p); carveWeapon(g,p);
    const geometry=g.result();
    if(p.blue)sculptSmirk(geometry);
    if(p.butcher)fearShape(geometry);
    shapes.set(kind,geometry);
  }
  const root=new T.Group(), bones={};
  const mesh=new T.SkinnedMesh(shapes.get(kind),(p.monk||p.soldier)?shades[Math.abs(variant)%4]:paint);
  const {deity,red,blue,officer,soldier,butcher,wood,monk,elder,w}=p;
  root.name=kind;
  root.add(mesh);
  const skeleton=new T.Skeleton(joints.map(k=>{
    const bone=new T.Bone();
    bone.name=k;
    bones[k]=bone;
    const parent=k==='hip'?mesh:k==='body'||/^(thigh|shin|foot|robe)/.test(k)?bones.hip:bones.body;
    parent.add(bone);
    return bone;
  }));
  mesh.bind(skeleton);
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  mesh.boundingSphere=new T.Sphere(new V(0,.84,0),2.55);
  const scale=deity?1.97:officer?1.12:butcher?1.025:elder?.975:1;
  mesh.scale.set(scale*(1+.008*sin(variant)),scale,scale);
  const {hip,body,head,weapon}=bones;
  const face=new T.Object3D(),collar=new T.Object3D();
  face.position.set(0,-.015,.119); head.add(face);
  collar.position.set(.139,officer?.511:.505,officer?.203:.12*w); body.add(collar);
  const lapel=butcher||officer?makeLapel(p,body,mesh,collar):null;
  const drop=officer?rivalFall(bones,w):null;
  const staff=officer?officerStaff(mesh,bones,w):null;
  const offset=(variant*2.39996)%TAU;
  const carried=monk?carriedMonk(mesh,bones,collar,offset):null;
  const impactPose=monk?monkImpact(bones,offset):null;
  const polearm=soldier||monk?poleFighter(mesh,bones,soldier,variant):null;
  const scramble=monk?mountainMonk(mesh,bones,variant):null;
  const guardian=deity?guardianPose(bones,red,w,offset):null;
  let lying=null,lastActor,lastMove,fearTime=0;
  const floorNormal=new V();
  function pose(a,dt) {
    root.position.set(a.x??0,a.y??0,a.z??0);
    root.rotation.y=a.yaw??0;
    const action=a.action||'idle', t=a.t||0, u=sat(t/(a.duration||1));
    if(monk&&action==='roll'&&a.rest!=null)return woundedMonk(mesh,bones,a,floorNormal);
    if(blue){
      const q=a.challenge||0;
      mesh.morphTargetInfluences[0]=smooth(q,2.89,3.27)-smooth(q,3.8,4.38);
    }
    if(scramble?.(a,u))return;
    if(carried?.(a,u))return;
    if(guardian?.(a,u))return;
    if(polearm?.(a,u)){scramble?.settle(t/.145);return;}
    if(impactPose?.react(a,u))return;
    const attack=action==='attack', statue=action==='statue', guard=action==='guard';
    const run=action==='run', walk=action==='walk', move=run||walk;
    const dropping=officer&&action==='fall';
    drop?.capture(dropping);
    if(staff?.(a,u)){lapel(0);return}
    const fall=action==='fall'&&!dropping,rise=action==='rise',roll=action==='roll';
    const held=action==='held'||dropping, fly=action==='fly', downed=action==='down';
    const pull=action==='held'?sat(a.grabStrength??1):0;
    const ground=fall||rise||held||roll||downed||fly;
    const firm=officer&&!ground;
    const bare=firm&&a.unarmed;
    const keys=bare&&attack?combinations[a.move]:null;
    const limp=roll||downed||held?1:fall?smooth(u,.1,.93):rise?1-smooth(u,.06,.8):0;
    const impact=action==='hit'?sin(PI*Math.sqrt(u)):0;
    // The fist touches the undisturbed face first. The head yields after
    // contact, with a short sideways turn then a deeper second blow.
    const second=a.round===2;
    const hit=butcher&&held&&(a.round===1||second)?sat(a.recoil||0):0;
    const recoil=hit?sin(PI*smooth(1-hit,0,second?.99:.83)):0;
    const twist=(second?1:-1)*recoil;
    const wind=attack?smooth(u,0,.38)*(1-smooth(u,.39,.585)):0;
    const strike=attack?smooth(u,.4,.58)*(1-smooth(u,.66,1)):0;
    const swing=attack?smooth(u,.35,.6)*(1-smooth(u,.6,1)):0;
    const lurch=rise?sin(u*PI)*.85:0;
    const landing=fly?smooth(u,.71,1):0;
    const time=t*(run?12:elder?4.6:firm?6.25:7.2)+offset, stride=move?sin(time):0;
    const quiet=roll&&(a.settled||t>2.49);
    const breath=statue||held?0:sin(t*2.65+offset)*(quiet?(a.slot===2||a.slot===3?.51:0):1);
    const panic=roll&&monk?turnOver(a,offset):roll?sin(t*5.1+offset):sin(offset)*landing;
    // Keep the final tableau choreographed. During combat the last contact
    // determines which area the fallen monk protects on the paving.
    const struck=monk&&roll?({swing:2,hook:5,kick:1,drive:3,punch:5,stamp:4})[a.lastStrike]:null
    const injury=a.rest??struck??(variant%6),still=a.rest!=null&&(injury===0||injury>=4)
    const ache=a.rest!=null?(a.wince||0)*(still?.46:1):Math.pow(Math.max(0,sin(t*(1.94+.17*injury)+offset)),4)
    const sideRest=[.04,-.61,.42,-.28,.12,.64][injury]
    const step=run?.327:elder?.106:.21;
    const baseY=(bare?.836/scale:firm?.807:.862)-(deity?.038:0)-(guard?.051:0)-(run?.088:walk&&!elder?.034:0);
    const lyingY=held?.14:deity?.307:officer?.198:.169;
    const hipY=mix(baseY-(elder?.01:.058)*stride*stride-(bare?.091:.061)*wind-(bare?.045:.084)*strike-.046*impact,lyingY,limp)
      -lurch*.269*smooth(u,.18,.58);
    // As the monk rolls, the supporting point moves from his spine to the
    // outside of his shoulder. Lift the pelvis just enough for that change.
    const sideLift=monk&&roll?restHeight(panic)-lyingY:(panic<0?.218:.167)*panic*panic;
    hip.position.set(0,(fly?mix(.53-.19*u,lyingY,landing):hipY)+sideLift,.084*strike-.044*wind);
    // The taller officer has a longer neck-to-belt distance. Match the face
    // at the cut to the butcher without scaling his head or shoulders.
    if(held&&officer)hip.position.z=mix(.06452,.07650,pull);
    hip.rotation.set(fly?-1.57*smooth(u,0,.94):-1.57*limp,fly?2.5*u*(1-landing)+panic*.98:panic*.98,
      fly?1.8*sin(PI*u)*(1-landing):.052*stride+.123*lurch);
    body.rotation.set(held?(officer?mix(.03508,.21618,pull):mix(.091,.292,pull)-(second?.068:.033)*recoil):
      (wood?.24:elder?.119:deity?.045:.068)+.014*breath+(run?.245:0)+.19*strike-.13*wind-.39*impact+.74*lurch+.18*panic,
      held?.052*twist:.094*stride+.38*wind-.39*strike+.31*impact+.16*panic,
      held?-.038*twist:.047*stride-.12*wind+.11*swing+.157*impact-.123*lurch);
    if(roll&&monk)body.rotation.x+=.11*Math.abs(panic)+.019*breath;
    if(officer) {
      body.position.y=firm?.045:0;
      body.scale.set(1,firm?1.095:1,firm?1.18:1);
      head.scale.set(1.087,firm?1.012:1.07,firm?.965:1.07);
      if(bare){
        hip.position.x=(-.032-.057*wind+.119*strike)/scale;
        hip.position.z=(-.024-.086*wind+.14*strike)/scale;
        body.rotation.set(.037+.086*strike-.27*impact,
          -.422-.28*wind+1.185*strike+.23*impact,.085+.055*wind-.189*strike,'YXZ');
        if(keys){
          const sample=(i,rest)=>paired(keys,i,rest,wind,strike);
          hip.position.set(sample(0,-.032),sample(1,.836),sample(2,-.024)).divide(mesh.scale);
          body.rotation.set(sample(3,2.12)*PI/180,sample(4,-24.18)*PI/180,sample(5,4.87)*PI/180,'YXZ');
        }
        mesh.updateMatrix();hip.updateMatrix();body.updateMatrix();
        jointSpace.multiplyMatrices(mesh.matrix,hip.matrix);
        chestSpace.multiplyMatrices(jointSpace,body.matrix).invert();
      }else {
        body.rotation.order='XYZ';
        if(firm)body.rotation.y-=.113;
      }
    }
    head.position.set(0,.698,.023);
    head.rotation.set(held?mix(.055,-.19,pull)-(second?.332:.169)*recoil:statue?.168:breath*.031-.54*body.rotation.x+impact*-.23+.24*panic,
      -.68*body.rotation.y+(statue?0:.037*breath)+(second?.37:.47)*twist,-.46*body.rotation.z-.15*twist);
    if(roll){
      body.rotation.x=.045+(injury===1?.33:injury===2?.2:.05)+ache*.09
      head.rotation.x=.09+ache*.17;head.rotation.y=-.36*sideRest
    }
    if(wood){
      body.rotation.x=.29+.039*cos(time*2);body.rotation.z=.07*stride-.16*(a.yielding||0)
      head.rotation.y+=.45*(a.yielding||0)
    }
    if(a.challenge){
      const q=a.challenge
      head.rotation.x+=.16*sin(q*13)*(smooth(q,2.83,3.08)-smooth(q,3.58,3.98))
      head.rotation.z-=.15*(smooth(q,2.83,3.25)-smooth(q,3.58,3.98))
    }
    if(butcher&&held){
      fearTime+=dt||0;
      const fright=a.read||0, tense=smooth(fright,.54,1);
      const gasp=.075*sin(fearTime*6.1)+.048*sin(fearTime*35);
      mesh.morphTargetInfluences[0]=sat(.82-.65*tense+gasp+.42*recoil);
      head.rotation.y+=.045*(1-fright)-.023*fright+.007*tense*sin(fearTime*26);
      head.rotation.x+=.052*fright+.006*tense*sin(fearTime*19);
    }
    if(lapel)lapel(pull,a.palm);
    if(firm){
      head.position.y=bare?.699:.673;
      head.rotation.y=-body.rotation.y*.92;
      head.rotation.x+=.062;
    }
    const equip=(monk||soldier||deity||officer)&&!a.unarmed&&!ground&&!run;
    const wide=deity?.208:officer?.277:.247;
    const overhead=deity||(monk&&variant%3===0)||(soldier&&a.chop);
    const sweep=blue||monk&&variant%3===1||officer;
    const elevation=(red?(statue?statueElevation:.94):blue?.052:soldier?.39:officer?.72:.256)*(1-strike-wind)
      +(overhead?1.18:sweep?.28:.07)*wind+(deity?-.46:sweep?.03:.191)*strike;
    const heading=(soldier?.95:officer?.34:red&&statue?statueHeading:.23)*(1-strike-wind)+(sweep?-.375:.69)*wind+(sweep?1.81:1.43)*strike;
    axis.set(cos(elevation)*cos(heading),sin(elevation),cos(elevation)*sin(heading));
    weapon.position.set(-.11*wind-.115*strike,.258+(red?.139:0)+.015*breath+(guard?.07:0)
      +wind*(overhead?.451:.063)+strike*(deity?.026:.064),.286*w+.036*stride+(deity?.025:0)-.082*wind+.129*strike);
    if(monk&&a.highBlock&&equip){
      weapon.position.y+=.251*a.highBlock;
      weapon.position.z+=.032*a.highBlock;
      axis.lerp(pole.set(.961,.131,.244),a.highBlock).normalize();
    }
    if(firm&&!bare) {
      // The staff settles between both chests while Lu Zhishen closes in.
      const bind=guard?smooth(u,.02,.27):0;
      const heave=bind*sin(9*u);
      weapon.position.set(.065*bind+.03*wind,.187+.053*bind+.041*heave+.064*strike+.012*breath,
        .333+.073*bind+.016*stride-.117*wind+.12*strike);
      axis.lerp(pole.set(.847,-.471+.151*heave,.268),bind).normalize();
    }
    if(a.challenge){
      const q=a.challenge, lift=smooth(q,4.63,5.43),cut=smooth(q,5.68,6.04),deflect=smooth(q,6.056,6.34)
      const hold=1-smooth(q,6.57,7.39)
      const v=lift*hold
      weapon.position.lerp(pole.set(-.02+.08*cut+.13*deflect,.77-.657*cut-.16*deflect,.45+.079*cut-.19*deflect),v)
      axis.lerp(pole.set(.075+1.22*deflect,.96-1.32*cut-.84*deflect,.24+.68*cut-.62*deflect).normalize(),v).normalize()
      body.rotation.x+=.21*cut*hold
    }
    weapon.quaternion.setFromUnitVectors(up,axis);
    weapon.scale.setScalar(equip?1:.00001);
    if(firm&&equip)weapon.scale.y=.949;
    for(const s of sides) {
      const legLift=move?Math.max(0,s*cos(time)):0;
      const side=s*(deity?.238:firm?.26/scale:guard?.216:elder?.096:.162);
      base.set(s*.098*w,0,0);
      const knee=roll?(s===(injury%2?1:-1)?.055:.012)+ache*.05:limp*(.03+.045*(1+s*panic));
      target.set(side+s*.043*wind, mix(.081-hipY+legLift*(run?.22:.115),-.758+knee,limp),
        mix((move?stride*s*step:s*(guard?.133:.057))+s*.135*strike,.046+s*.047*panic,limp));
      if(roll&&monk){
        const bend=(s*panic>0?.14:.034)*Math.abs(panic);
        target.y+=bend;target.z+=.44*bend;
        // Keep the heels on the paving while one knee folds up.
        floorNormal.copy(up).applyQuaternion(inverse.copy(hip.quaternion).invert());
        target.addScaledVector(floorNormal,(.102-hip.position.y-target.dot(floorNormal))*smooth(t,0,.35));
      }
      if(firm) {
        target.x=side-hip.position.x;
        target.z=(move?stride*s*.257:s*(bare?.18:.155)/scale)-hip.position.z;
        if(keys){
          const i=s<0?24:27;
          target.set(paired(keys,i,s*.26,wind,strike),paired(keys,i+1,.091,wind,strike),
            paired(keys,i+2,s*.18,wind,strike));
          if(keys===combinations.stamp&&s>0)
            target.y+=.369*wind*strike+.139*sin(PI*smooth(u,.679,.979));
          target.divide(mesh.scale).sub(hip.position);
        }
      }
      if(fall||rise) {
        // Keep heels planted as the trunk tips. Pull one foot underneath
        // before straightening the knee and starting the uphill scramble.
        const reach=limp*.739+s*.058;
        target.set(side,.082-hipY,reach).applyQuaternion(inverse.copy(hip.quaternion).invert());
      }
      if(fly)target.set(side,mix(-.632+.18*s*sin(u*PI),-.694,landing),mix(s*.229,.046+s*.047*panic,landing));
      pole.set(s*.26,0,1);
      const foot=bones['foot'+s];
      const leg=firm?.379:.405;
      solve(bones['thigh'+s],bones['shin'+s],foot,base,target,pole,leg,leg);
      if(firm){
        bones['thigh'+s].scale.y*=leg/.405;
        bones['shin'+s].scale.y*=leg/.405;
      }
      const flap=bones['robe'+s];
      if(!elder)flap.quaternion.identity().slerp(bones['thigh'+s].quaternion,.87);
      else flap.rotation.x=-.109*s*stride;
      foot.rotation.set(legLift*(run?.61:.22)-limp*.18,s*.18,0);
      if(bare){
        if(keys===combinations.stamp&&s>0)foot.rotation.set(.132*wind,.057,-.071*wind);
        if(keys===combinations.drive&&s<0)foot.rotation.x=.393*strike;
        mirrorArm(bones,s,wind,strike,impact,stride,keys);
        continue;
      }
      base.set(s*.207*w,.479,0);
      if(equip)target.copy(weapon.position).addScaledVector(axis,s*wide);
      else if(held)target.set(s*(.318+.052*recoil),.144+.051*s+.06*twist*s,.066+.052*s+.071*recoil);
      else if(wood&&s>0)target.set(.156,.366,.129)
      else if(roll){
        if(injury===1||injury===3&&s>0)target.set(.077*s,.15+.06*s,.238)
        else if(injury===2||injury===5&&s<0)target.set(.096*s,.626-.045*ache,.194)
        else if(injury===3||injury===4)target.set(.43*s,.21,-.05)
        else target.set(s*.54,.37+.22*s,-.045)
        target.lerp(pole.set(s*.198,.256+.119*s,.205+.1*sin(offset)*s),1-smooth(t,.04,.46));
        floorNormal.applyQuaternion(inverse.copy(body.quaternion).invert());
        target.addScaledVector(floorNormal,Math.max(0,.074-hip.position.y-target.dot(floorNormal)));
      }
      else if(downed)target.set(s*.198,.256+.119*s,.205+.1*panic*s);
      else if(fly||fall)target.set(s*mix(.593,.198,landing),mix(.388+.164*s,.256+.119*s,landing),.17+.035*landing);
      else if(rise)target.set(s*.34,.036,.255+.049*s);
      else if(elder)target.set(s*.043,.245+.026*s,.277);
      else if(butcher)target.set(s*.252,.131,.108);
      else if(officer)target.set(s*.157,.292+.107*s+.168*strike,.317+.112*s+(s<0?.307*strike-.119*wind:-.101*strike));
      else target.set(s*.294,-.073+.108*Math.abs(stride),.104-s*stride*.328);
      if(roll&&monk&&s*panic<=0)pole.set(s*.312,-.87,-.417);
      else if(roll&&monk)pole.set(s*.85,-.43,.18);
      else if(held)pole.set(s*.95,-.45,-.19);
      else pole.set(s*.78,-.71,-.57);
      const palm=bones['palm'+s];
      solve(bones['arm'+s],bones['wrist'+s],palm,base,target,pole,.318,.303);
      if(roll){
        const depth=.074-hip.position.y-bones['wrist'+s].position.dot(floorNormal);
        if(depth>0){
          pole.addScaledVector(floorNormal,depth*5.2);
          solve(bones['arm'+s],bones['wrist'+s],palm,base,target,pole,.318,.303);
        }
      }
      if(equip)palm.quaternion.copy(weapon.quaternion);
      else palm.rotation.set(-.14,s*.7,s*.21);
    }
    if(dropping)drop.sample(u,a.lastStrike);
    scramble?.settle(t/.145);
  }
  function update(a,dt){
    if(monk&&a.action==='roll'&&a.id===lastActor&&(lastMove==='fall'||lastMove==='fly')){
      lying=joints.filter(k=>k!=='weapon').map(k=>{
        const b=bones[k];
        return {b,p:b.position.clone(),q:b.quaternion.clone()};
      });
    }else if(a.action!=='roll'||a.id!==lastActor||a.t>=.347)lying=null;
    pose(a,dt);
    if(lying){
      const tail=1-smooth(a.t,0,.347);
      for(const {b,p,q} of lying){
        b.position.lerp(p,tail);
        b.quaternion.slerp(q,tail);
      }
    }
    lastMove=a.action;lastActor=a.id;
    impactPose?.drop(a);
  }
  function point(name){
    // Midpoint of the two pupils, in the same local coordinates as carveHead.
    if(name==='eyes')return head.localToWorld(new V(0,.004,.11));
    if((soldier||monk)&&(name==='spearBase'||name==='spearTip'))
      return weapon.localToWorld(new V(0,name==='spearBase'?(soldier?-.65:-.86):(soldier?1.672:.95),0));
    if(officer&&(name==='staffBase'||name==='staffTip'))
      return weapon.localToWorld(new V(0,name==='staffBase'?-1.04:1.122,0));
    const anchor=name==='face'?face:name==='lapel'?collar:bones[name]||root;
    return anchor.getWorldPosition(new V());
  }
  update({action:deity?'statue':'idle'},0);
  return {root,update,face,collar,point};
}
