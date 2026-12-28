import * as T from 'three';
import {hipRoof} from './templeRoof.js';
import {seatedBuddha} from './shrine.js';

// Local origin is the INSIDE sill. Look down -Z, +X points to the
// blue guardian. The hinge groups stay separate from the stationary frame.
const {sin,cos,PI,abs,max,hypot}=Math;
const sides=[-1,1];
const red=0xc28670,heart=0x9d6855,bright=0xe3aa8b,umber=0x704235;
const bronze=0xac8352,gold=0xefd398,patina=0x655348;
const wood=0,stone=1,tile=2;

// Hand-drawn gilt characters. These are fixed brush outlines because
// the UI font subset does not include the three characters on the tablet.
function plaque(){
  const c=document.createElement('canvas');c.width=960;c.height=288;
  const g=c.getContext('2d');
  g.fillStyle='#403739';g.fillRect(0,0,960,288);
  for(const [r,hue,w] of [[4,'#594634',7],[11,'#d4ae75',8],[20,'#b08450',2],[31,'#cbb186',1.8]]){
    g.lineWidth=w;g.strokeStyle=hue;g.strokeRect(r,r,960-2*r,288-2*r);
  }
  for(const x of [0,960])for(const y of [0,288]){
    g.save();g.translate(x,y);g.scale(x?-1:1,y?-1:1);
    g.fillStyle='#bf985f';
    for(let j=0;j<5;j++){
      g.beginPath();g.ellipse(46+14*cos(j*1.257),46+14*sin(j*1.257),9,5,j*1.257,0,2*PI);g.fill();
    }
    g.fillRect(24,22,62,4);g.fillRect(24,22,4,62);g.restore();
  }
  // Each entry records (x, y, pressure) through the turn of a stroke.
  const script=[
    [[44,6,3,53,9,6,49,38,3],[20,25,2,33,27,4,73,21,4,80,23,1],
     [7,43,1,14,46,4,53,40,3,88,37,5,94,40,1],[11,62,2,22,63,4,79,56,4,88,57,1],
     [58,43,2,65,48,5,66,85,4,62,91,5,48,82,.4],[25,68,1,34,71,4,37,79,2]],
    [[6,19,2,15,21,4,32,14,4,37,17,.8],[25,21,3,17,42,4,5,63,.6],
     [14,51,2,20,76,4,20,81,1],[18,53,2,31,46,3,36,47,4,30,72,3],
     [17,74,3,36,69,2],[46,19,3,51,21,4,39,43,.8],[45,35,2,77,28,4,87,29,1],
     [37,55,1,43,56,4,86,48,3,94,50,1],[57,7,2,66,11,5,62,90,4,61,96,1],
     [62,47,3,51,64,4,31,85,.5],[64,51,2,73,66,4,88,78,6,98,78,.3]],
    [[42,7,2,53,11,6,57,22,4],[8,33,1,19,36,5,59,29,4,86,26,5,94,29,1],
     [64,29,2,68,36,5,60,52,5,44,72,4,25,85,3,6,91,.6],
     [26,41,.7,38,51,4,53,66,4,76,84,6,94,86,.4]]
  ];
  for(let l=0;l<3;l++)for(const path of script[l]){
    for(const k of [1,0]){
      g.fillStyle=k?'#211d21':'#f9deaa';
      for(let j=3;j<path.length;j+=3){
        const x=path[j-3],y=path[j-2],r=path[j-1],u=path[j]-x,v=path[j+1]-y;
        for(let i=0;i<=30;i++){
          const f=i/30,w=r*(1-f)+path[j+2]*f;
          g.beginPath();g.ellipse(112+l*258+2.18*(x+u*f)+k,37+2.15*(y+v*f)+4*k,2.41*w,1.94*w,.46,0,PI*2);g.fill();
        }
      }
    }
  }
  let seed=41836;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<3200;i++){
    g.fillStyle=i%2?'rgba(47,35,29,.22)':'rgba(237,203,146,.15)';
    g.fillRect(rand()*960,rand()*288,1+11*rand(),.32+rand()*3);
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const m=new T.Mesh(new T.PlaneGeometry(3.1,.93),new T.MeshBasicMaterial({map}));
  m.name='文殊寺';m.position.set(0,4.711,4.532);return m;
}

export function buildTempleWood(pavilion){
  const shell=new T.Group();shell.name='文殊寺梁架';
  const doors=sides.map(s=>{
    const m=new T.Group();m.name=s<0?'山门左扇':'山门右扇';m.position.set(2*s,0,4);return m;
  });
  // Reuse the pavilion's three washes, without the stone bench shadow shader.
  const materials=['朱木梁架','石座与屋脊','筒瓦'].map(name=>new T.MeshLambertMaterial({
    map:pavilion?.getObjectByName(name)?.material.map||null,vertexColors:true,side:T.DoubleSide
  }));
  let seed=87178;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  let batches,origin=[0,0,0],sn=0,cs=1;
  function frame(x,z,turn=0){
    origin=[x,0,z];sn=sin(turn);cs=cos(turn);
  }
  function begin(){
    batches=materials.map(()=>({v:[],uv:[],rgb:[],ix:[]}));
    frame(0,0);
  }
  function finish(group,label){
    batches.forEach(({v,uv,rgb,ix},i)=>{
      if(!ix.length)return;
      const g=new T.BufferGeometry();
      for(const [name,array,n] of [['position',v,3],['color',rgb,3],['uv',uv,2]])
        g.setAttribute(name,new T.Float32BufferAttribute(array,n));
      g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();
      const m=new T.Mesh(g,materials[i]);m.castShadow=m.receiveShadow=true;
      m.name=label+['木作','砖石','瓦作'][i];group.add(m);
    });
  }
  const paint=new T.Color();
  function vert(b,[x,y,z],u,v,tint,f=1){
    const q=batches[b];
    q.v.push(origin[0]+cs*x+sn*z,y,origin[2]+cs*z-sn*x);q.uv.push(u,v);
    paint.setHex(tint);q.rgb.push(paint.r*f,paint.g*f,paint.b*f);
    return q.v.length/3-1;
  }
  function triangle(b,i,j,k){batches[b].ix.push(i,j,k)}
  function quad(b,a,c,d,e){batches[b].ix.push(a,c,d,a,d,e)}
  function pane(b,a,c,d,e,col,w,h,f=1){
    const u=rand(),v=rand(),k=vert(b,a,u,v,col,f);
    vert(b,c,u+w,v,col,f);vert(b,d,u+w,v+h,col,f);vert(b,e,u,v+h,col,f);
    quad(b,k,k+1,k+2,k+3);
  }
  // Cross sections are relative to the beam. Rectangles keep split normals
  // and the lacquer grain always runs the long way along the timber.
  function strut(b,A,B,w,h,col){
    const a=new T.Vector3(...A),v=new T.Vector3(...B).sub(a),l=v.length();v.normalize();
    const u=new T.Vector3().crossVectors(abs(v.y)>.97?new T.Vector3(1,0,0):new T.Vector3(0,1,0),v).normalize();
    const r=new T.Vector3().crossVectors(v,u);
    const strip=t=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>
      a.clone().addScaledVector(v,t).addScaledVector(u,i*w*.5).addScaledVector(r,j*h*.5).toArray());
    const p=strip(0),q=strip(l),f=.95+.115*rand();
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      pane(b,p[i],p[j],q[j],q[i],col,i%2?h:w,l*.47,f);
    }
    pane(b,...p.reverse(),col,w,h,f*.85);pane(b,...q,col,w,h,f*.85);
  }
  function box(b,x,y,z,w,h,d,c){
    if(w>=max(d,h))strut(b,[x+w/2,y,z],[x-w/2,y,z],d,h,c);
    else if(d>=h)strut(b,[x,y,z-d/2],[x,y,z+d/2],w,h,c);
    else strut(b,[x,y-h/2,z],[x,y+h/2,z],d,w,c);
  }
  // Stacked sections make the pedestal, pillar and beam bosses.
  // 'face' turns the same profile on its side for door studs and rosettes.
  function lathe(b,x,z,rows,N=12,face=false){
    const u=rand(),v=rand(),start=batches[b].v.length/3;
    rows.forEach(([y,r,tint],i)=>{
      for(let j=0;j<=N;j++){
        const t=j*2*PI/N,X=cos(t)*r,Z=sin(t)*r;
        const k=vert(b,face?[x+X,z+Z,y]:[x+X,y,z+Z],u+j/N,v+y*.43,tint,.89+rand()*.17);
        if(j&&i)quad(b,k-N-2,k-1,k,k-N-1);
      }
    });
    const last=start+(rows.length-1)*(N+1);
    for(let i=1;i<N-1;i++)batches[b].ix.push(start,start+i,start+i+1,last,last+i+1,last+i);
  }
  const roof=(...args)=>hipRoof({vert,quad,pane,triangle,strut,rand},...args);
  function post(x,z,y,r){
    const N=r>.2?12:9;
    lathe(stone,x,z,[[-.05,r*1.59,0x867f77],[.072,r*1.59,0xd5c9b8],[.085,r*1.51,0xb5aa9f],
      [.258,r*1.37,0xeee4d1],[.277,r*1.32,0xa89182],[.305,r*1.31,0xe9dfcf]],N);
    lathe(wood,x,z,[[.295,r*1.04,0x936f64],[.49,r,0xe0b89c],[.85,r,0xe2a68f],
      [y*.56,r*.96,0xd99981],[y-.21,r*.905,0xaf7360],[y,r*.92,0x884f42]],N);
  }
  // Tiered dougong extending under the overhang. Alter the arm size
  // between the main columns and the intermediate brackets.
  function bracket(x,z,y,k,side=1){
    const at=(u,h,d)=>[x+k*u,y+k*h,z+side*d*k];
    const pad=(u,h,d,w,H,L,c)=>box(wood,...at(u,h,d),w*k,H*k,L*k,c);
    pad(0,.074,.005,.332,.15,.385,heart);
    pad(0,.147,.047,.474,.074,.47,red);
    for(const sign of sides){
      strut(wood,at(.04*sign,.17,.16),at(.411*sign,.33,.16),k*.186,k*.122,red);
      pad(.38*sign,.387,.17,.221,.106,.268,umber);
      pad(.38*sign,.462,.17,.26,.085,.3,bright);
    }
    pad(0,.345,.25,.179,.182,.85,heart);
    pad(0,.523,.32,1.12,.125,.204,red);
    strut(wood,at(0,.472,.092),at(0,.633,.92),k*.165,k*.165,red);
    pad(0,.667,.73,.292,.119,.302,heart);
    pad(0,.738,.734,.354,.063,.351,bright);
    for(const i of sides)pad(i*.41,.64,.48,.15,.153,.61,heart);
  }
  function knocker(b,x,y,z,s=1){
    // Cast escutcheon, rivets, ring pivot and hanging torus.
    lathe(b,x,y,[[z,.17*s,patina],[z+.022*s,.196*s,bronze],[z+.047*s,.164*s,gold],
      [z+.068*s,.127*s,patina],[z+.114*s,.078*s,bronze]],14,true);
    for(let i=0;i<10;i+=s<1?2:1){
      const a=i*.2*PI;
      lathe(b,x+.143*s*cos(a),y+.143*s*sin(a),[[z+.043*s,.027*s,patina],[z+.068*s,.017*s,gold]],5,true);
    }
    const g=new T.TorusGeometry(.147*s,.023*s,5,s<1?12:18);
    const start=batches[b].v.length/3;
    for(let i=0;i<g.attributes.position.count;i++){
      const p=new T.Vector3().fromBufferAttribute(g.attributes.position,i);
      vert(b,[x+p.x,y-.157*s+p.y,z+.103*s+p.z],.35+p.x,.2+p.y,gold,.77+1.3*p.z/s);
    }
    for(const i of g.index.array)batches[b].ix.push(start+i);
    g.dispose();
  }
  for(const [i,door] of doors.entries()){
    begin();
    const side=-sides[i];
    box(wood,side*1,2.097,-.088,2,4.185,.138,0x60392d);
    for(let j=0;j<8;j++)box(wood,side*(j+.5)/4,2.1,.006,.246,4.176,.106,
      [0xbc6e56,0xad614d,0xc37461,0xb96855][j%4]);
    for(const y of [.115,1.46,2.78,4.07])
      box(wood,side*.993,y,-.158,1.97,.161,.092,heart);
    for(const x of [.076,1.913])box(wood,side*x,2.11,.058,.152,4.13,.054,0xad6550);
    for(const y of [.133,4.063])box(wood,side, y,.07,1.986,.188,.055,0xa05643);
    for(let k=0;k<6;k++)for(let l=0;l<5;l++){
      const u=side*(.22+l*.385),v=.426+.664*k;
      if(k===2&&l===4)continue;
      lathe(stone,u,v,[[.055,.056,bronze],[.125,.027,gold]],7,true);
    }
    knocker(stone,side*1.677,1.639,.063,1.2);
    finish(door,'朱扉');
  }
  // Three-bay gatehouse. The outer bays are open-fronted niches.
  begin();
  for(const s of sides){
    box(stone,4.5*s,2.44,.145,5,4.99,.297,0xd8b99b);
    box(wood,4.5*s,2.455,.334,4.75,4.84,.124,0x664239);
    for(const r of [2.124,6.879]){
      box(wood,s*r,2.417,1.961,.243,4.86,3.58,0x805545);
      for(const z of [.715,1.64,2.565,3.487])
        box(wood,s*(r-.135),2.327,z,.088,4.65,.079,heart);
    }
    for(const x of [2.3,6.715])for(const j of sides){
      const z=2+j*1.735;
      post(s*x,z,4.562,.241);bracket(s*x,z,4.45,1.14,j);
    }
    box(wood,s*2.18,2.15,3.947,.35,4.31,.31,heart);
    box(wood,s*4.5,4.49,3.77,4.34,.24,.421,heart);
    box(wood,s*4.49,4.352,3.927,4.17,.047,.06,bright);
    box(wood,s*4.47,.36,-.044,4.86,.184,.153,red);
    for(const x of [3.8,5.2])box(wood,s*x,2.36,-.04,.11,4.74,.18,red);
    for(const j of sides)bracket(s*4.51,2+1.735*j,4.629,.91,j);
    // Flanking walls tie the enclosure to the mountainside.
    boundary(6.95*s,2.32,17*s,2.32,3.67,-4);
    boundary(6.88*s,0,9.18*s,0);
    boundary(9.147*s,0,9.147*s,-2);
  }
  // Heavy threshold with a worn dip in the middle and metal end caps.
  for(const s of sides){
    strut(wood,[0,.014,4.034],[s*2,.036,4.034],.24,.081,0xb5805e);
    box(stone,s*1.856,.055,4.043,.294,.068,.267,0x92744e);
    for(const t of [.41,.88,1.22,1.41]){
      box(wood,s*t,.056+t*.011,4.086,.184,.003,.015,0xd7a57c);
    }
  }
  box(wood,0,4.7,2,13.93,.98,3.36,0x68483f);
  for(let i=-8;i<=8;i++)box(wood,i*.79,4.267,2,.095,.13,3.469,heart);
  for(const j of sides){
    box(wood,0,4.907,2+1.67*j,14,.52,.358,0x996352);
    box(wood,0,5.226,2+2.217*j,14.42,.192,.326,red);
    box(wood,0,5.31,2+2.479*j,14.65,.137,.27,umber);
    box(wood,0,4.302,2+1.73*j,4.23,.188,.37,red);
    for(const x of [-1.63,1.63])bracket(x,2+1.69*j,4.667,.84,j);
  }
  box(wood,0,4.728,4.2,3.32,1.044,.476,umber);
  box(stone,0,4.726,4.428,3.215,1.028,.164,0xe0bb7f);
  shell.add(plaque());
  roof(8.222,3.318,2,5.519,2.345,5.23,.79,2);
  finish(shell,'山门');
  // Low walls are capped with two sloping courses, their ridge kept
  // below the timber eaves so that the side lanes read as open breaks.
  function boundary(x,z,X,Z,h=2.6,base=-.48){
    const dx=X-x,dz=Z-z,len=hypot(dx,dz);
    const p=(u,y,t=0)=>[x+(dx*u-dz*t)/len,y,z+(dz*u+dx*t)/len];
    const band=(y,w,b,c)=>strut(stone,p(-.07,y),p(len+.07,y),w,b,c);
    band((.35+base)/2,.477,.35-base,0xbdb6a8);
    band((h+.3)/2,.374,h-.27,0xffe2b2);
    band(.383,.449,.094,0xe3d7bf);
    band(h,.635,.13,0x8d8d89);
    for(const s of sides){
      pane(tile,p(-.08,h+.032,s*.332),p(len+.08,h+.032,s*.332),
        p(len+.08,h+.217),p(-.08,h+.217),0xa4a9ac,len*.14,.24);
      for(let u=.067;u<len;u+=.238){
        // The rolled edges on a boundary wall are seen at a grazing angle.
        const a=.05;
        for(const j of sides)pane(tile,p(u,h+.107,s*.329),p(u,h+.257),
          p(u+j*a,h+.208),p(u+j*a,h+.06,s*.323),j>0?0xb8b6ae:0x807e7a,.15,.015);
      }
    }
    band(h+.246,.124,.11,0xb8b5b0);
  }
  begin();
  // The side courts return behind the temple. At the rear corners, a
  // mitred wall directs the eye through each portal instead of dead-ending.
  const angle=Math.atan2(3.15,2);
  for(const s of sides){
    boundary(s*9.14,-7,s*9.14,-7.7);
    boundary(s*9.14,-13.4,s*9.14,-13.73);
    boundary(s*9.14,-13.73,s*11.48,-16.07);
    boundary(s*9.82,-18.63,s*9.11,-20.27);
    boundary(s*9.11,-20.27,s*9.11,-26.5);
    boundary(s*9.11,-26.5,s*20,-26.5,3.16,-2);
    boundary(s*20,-26.5,s*20,-10,3.96,-2);
    boundary(s*15.5,-11,s*20,-10,3.96,-2);
  }
  finish(shell,'粉墙');

  function lattice(a,b,z,lo,hi,detail){
    const w=b-a,x=(a+b)/2,h=hi-lo;
    box(wood,x,lo+h*.5,z-.046,w,h,.105,0x483434);
    for(const y of [lo,hi])box(wood,x,y,z+.075,w+.06,.113,.144,heart);
    for(const y of [lo+.169,hi-.192])
      box(wood,x,y,z+.026,w,.041,.059,0xbd806a);
    for(const u of [a,b])box(wood,u,(hi+lo)/2,z+.083,.105,h,.146,red);
    const count=Math.round(w/(detail?.155:.19));
    for(let i=1;i<count;i++)box(wood,a+i*w/count,lo+h*.5,z+.057,
      i%5?.037:.059,h,.063,i%5?0xd59976:heart);
    if(detail){
      // A thin wash of amber from the courtyard on the inside edge of the sill.
      box(wood,x,lo+.054,z+.098,w,.018,.122,bright);
      for(const u of [a+.074,b-.074])box(wood,u,(hi+lo)*.5,z+.108,.016,h,.013,bright);
    }
  }
  function frontDoors(width,z,h,detail){
    const sill=h*.433;
    // A narrow rebate blocks the direct sightline through the two leaves.
    box(wood,0,h*.5,z-.11,.048,h,.049,0x433331);
    for(const s of sides){
      const a=s*width*.5;
      box(wood,a,h*.5,z-.055,width-.006,h,.115,0x5d382d);
      for(let j=0;j<6;j++){
        const x=s*width*(j+.5)/6;
        box(wood,x,sill*.5,z+.035,width/6-.005,sill,.079,j%3===1?red:0xcb8c70);
      }
      for(const x of [.066,width-.066])
        box(wood,x*s,h*.5,z+.095,.124,h,.158,heart);
      box(wood,a,.127,z+.078,width-.05,.176,.141,heart);
      box(wood,a,sill-.075,z+.084,width-.01,.155,.14,red);
      lattice(a-width*.5+.11,a+width*.5-.11,z+.025,sill+.04,h-.049,detail);
      knocker(stone,s*.27,sill-.027,z+.145,detail?.928:.75);
    }
  }
  // Record each pair in its own wall frame. The wing doors and the
  // oblique gates both swing into their cloisters, clear of the courtyard.
  const passages=[];
  function passage(z,width,top,grille){
    const frame=new T.Group();
    frame.name=grille?'禅房门':'角门';
    frame.position.set(origin[0]+sn*z,0,origin[2]+cs*z);
    frame.rotation.y=Math.atan2(sn,cs);
    shell.add(frame);
    frame.userData.main=origin[2]===-20;if(frame.userData.main)frame.name="前殿";
    passages.push({frame,width,top,grille});
  }
  // Axes are specified by the level plan, not stretched to fill the roof.
  // The facade is recessed by a metre behind the projecting post line.
  function hall(w,depth,eave,rise,axes,main=false,open=false){
    const beam=eave-1.18;
    const n=axes.length-1;
    const [a,b]=[axes[(n-1)/2],axes[(n+1)/2]];
    const jamb=(b-a)*.5-(main?.4:.336);
    const wall=0xffdfb4;
    // Stone threshold inside the footprint closes the recess beneath
    // the set-back lattice. Side buildings sit just above the side lanes.
    // Return the enclosing wall around each end of the colonnade.
    // Otherwise oblique views from the two side alleys see out of the model.
    for(const s of sides){
      box(stone,s*(w*.5-.097),beam*.5,-.637,.192,beam,1.15,wall);
      box(wood,s*(w*.5-.102),eave-.63,-.63,.202,.92,1.11,heart);
    }
    const base=open?-.009:main?.041:.095;
    box(stone,0,base-.175,-.655,w,.35,1.322,0xbdb7ae);
    for(let j=0;j<2*n;j++)box(stone,(j+.5-n)*w/(2*n),base,-.629,
      w/(2*n)-.008,.044,1.213,j%3?0xe9e5db:0xd9d1c0);
    box(wood,0,eave-.576,-depth/2,w,.87,depth-1.825,0x724b3d);
    for(const s of sides){
      const span=w/2-jamb;
      box(stone,s*(jamb+span/2),beam/2,-(1+depth)/2,span,beam,depth-1,wall);
      box(stone,s*(jamb+span/2),.109,-(1+depth)/2+.046,span,.245,depth-.908,0xd2c7b3);
      box(wood,s*(jamb+.088),beam*.5,-.922,.176,beam,.195,heart);
      box(wood,s*(jamb+.007),beam*.5,-(depth+1.02)/2,.053,beam,depth-1,0x483637);
    }
    box(wood,0,beam*.5,-depth+.365,jamb*2+.056,beam,.728,0x453433);
    if(open){
      // The silhouetted interior is a roofed, paved chamber.
      const h=beam-.12;
      passage(-1.02,jamb,h-.094,true);
      box(wood,0,h+.035,-1.13,jamb*2,.167,.29,umber);
      box(wood,0,h+.095,-.96,jamb*2,.042,.043,bright);
      box(stone,0,.021,-.964,jamb*2,.051,.296,0xe2d5be);
      const rows=7;
      for(let i=0;i<rows;i++){
        const t=(depth-1.12)/rows;
        box(stone,0,-.054,-1.12-t*(i+.5),2*jamb,.117,t-.003,
          [0x9a8e7e,0x776b63,0x635854,0x564c4a,0x4a4141,0x403839,0x373134][i]);
      }
      for(const k of sides)for(const Z of [-2.46,-4.24])
        box(wood,k*(jamb-.045),beam*.5,Z,.12,beam,.178,0x503837);
      for(const z of [-1.29,-2.46,-4.24])
        box(wood,0,h-.04,z,jamb*2,.093,.198,main&&z< -2?0x23191b:0x563932);
      for(const x of [-.79,-.56,-.33,-.1,.13,.36,.59,.82])
        box(wood,x,1.368,-depth+.77,.07,1.713,.096,0x503738);
    }else frontDoors(jamb,-1,beam-.065,main);
    for(let i=0;i<=n;i++){
      const x=axes[i];
      post(x,-.346,beam+.258,main?.209:.172);
      bracket(x,-.346,beam+.18,main?1.113:.941);
      if(i===n)break;
      const X=axes[i+1],mid=(x+X)*.5;
      if(i!==(n-1)/2){
        lattice(x+.192,X-.192,-.977,.871,beam-.12,main);
        box(wood,x,.437,-.93,.19,.874,.177,red);
        if(main)bracket(mid,-.34,beam+.392,.829);
      }
      box(wood,mid,beam+.262,-.743,X-x-.296,.345,.222,0xe5ad85);
      for(const p of [x+.157,X-.157])box(wood,p,beam+.265,-.526,.122,.396,.23,heart);
    }
    box(wood,0,beam+.041,-.329,w+.16,.246,.436,heart);
    box(wood,0,beam+.176,-.323,w+.164,.062,.447,bright);
    box(wood,0,eave-.356,.312,w+.325,.275,.338,0x8f5742);
    box(wood,0,eave-.222,.508,w+.462,.089,.21,red);
    for(const s of sides)box(wood,s*w*.485,beam+.061,-depth*.5,.36,.246,depth,red);
    roof(w/2+(main?.57:.539),depth/2+.676,-depth/2+.22,eave,rise,
      main?6.43:w*.286,main?.526:.412,main?2:1);
  }
  begin();
  frame(0,-20);hall(18,7,4.10,1.68,[-8.7,-5.4,-2,2,5.4,8.7],true,true);
  for(const s of sides){
    frame(s*9,-4.5,-s*PI/2);
    hall(5.12,5.8,3.655,1.47,[-2.36,-1.03,1.03,2.36]);
    frame(s*9,-10.5,-s*PI/2);
    hall(6.06,6.68,s<0?4.229:3.92,s<0?1.96:1.735,
      [-2.86,-1.43,1.43,2.86],false,true);
  }
  for(const s of sides){
    // Two small, oblique gates under tiled hoods face the threshold.
    // In this frame, -Z runs from the courtyard to the hidden cloister.
    frame(10.65*s,-17.35,-s*angle);
    passage(-.18,1.254,2.426,false);
    for(const k of sides){
      post(k*1.47,.07,2.66,.163);
      bracket(k*1.47,.08,2.494,.73);
      box(wood,k*1.334,1.22,-.16,.161,2.51,.278,heart);
      // An ochre reveal and a cold stone plinth.
      box(stone,k*1.577,1.371,-.86,.392,2.847,1.673,0xe4c297);
      box(stone,k*1.58,.183,-.875,.448,.416,1.711,0xac9d8a);
      box(wood,k*1.574,1.38,-3.916,.32,2.83,4.536,0x563934);
      for(const z of [-1.71,-3.94,-6.06])
        box(wood,k*1.42,1.335,z,.189,2.732,.192,0x704637);
    }
    box(wood,0,2.578,-.16,3.344,.274,.34,0x944e3e);
    box(wood,0,2.458,.025,2.667,.048,.096,bright);
    box(wood,0,2.804,-.484,3.267,.242,1.262,0x704638);
    box(wood,0,2.97,.427,3.788,.136,.19,red);
    box(wood,0,2.721,-3.825,3.375,.166,5.661,0x65413a);
    box(wood,0,1.388,-6.12,3.278,2.884,.174,0x423634);
    for(const z of [-1.71,-3.94,-6.06])box(wood,0,2.52,z,2.96,.17,.216,0x503a39);
    for(let i=0;i<7;i++){
      box(stone,0,-.112,.035-.942*(i+.5),3.15,.194,.936,
        [0xc9c3b7,0x9e9587,0x796d65,0x70615c,0x5e524c,0x514442,0x433939][i]);
    }
    box(stone,0,.008,.115,2.57,.064,.364,0xe1d3bc);
    roof(2.011,1.105,-.53,3.12,.594,1.455,.176,1);
  }
  finish(shell,'首院');

  // Rear hall. A complete, lighter silhouette, not a second destination.
  // Preserve the gap between the front ridge and the second eaves in the
  // view from the threshold. The court below obscures the terrace base.
  begin();frame(0,-54);
  box(stone,0,7.535,-.635,24,6.07,12.64,0xf2ddc1);
  box(wood,0,7.002,5.675,23.72,4.928,.116,0x6c4d43);
  const posts=[-11.7,-8.5,-5.2,-1.9,1.9,5.2,8.5,11.7];
  for(const u of posts){
    lathe(wood,u,7,[[4.5,.285,red],[9.12,.246,bright]],10);
    bracket(u,7,9.17,1.81);
  }
  box(wood,0,9.067,.2,24.64,.51,14.4,0xca8567);
  box(wood,0,10.571,.12,25.24,.47,15.88,red);
  box(wood,0,10.338,7.944,25.23,.074,.166,bright);
  roof(14.4,9,0,11,4.58,6.2,.87,0);
  finish(shell,'后院大殿');

  // Keep each moving leaf and its fittings in a single batch. A rebate
  // behind the meeting edges keeps the dark centre seam closed in sunlight.
  for(const {frame,width:w,top,grille} of passages)for(const k of sides){
    const leaf=new T.Group();
    leaf.position.x=k*w;
    frame.add(leaf);
    begin();
    const mid=-k*w*.5,h=top-.054,y=top-h*.5,rail=grille?top*.416:1.13;
    box(wood,mid,y,0,w-.004,h,.06,grille?0x483434:0x5f3b31);
    if(k<0)box(wood,w,y,-.046,.058,h,.032,0x493430);
    const high=grille?rail:top;
    for(let j=0;j<6;j++)
      box(wood,-k*w*(j+.5)/6,(high+.054)/2,.041,w/6-.006,high-.054,.039,
        j%3===1?0x9e5946:0xad6b54);
    if(grille)for(let j=1;j<6;j++)
      box(wood,-k*w*j/6,(top+rail)/2,.047,.043,top-rail-.15,.061,red);
    for(const x of [.065,w-.065])
      box(wood,-k*x,y,.052,.115,h,.08,heart);
    for(const Y of [.146,rail,top-.093])
      box(wood,mid,Y,.067,w-.029,.136,.072,grille?red:0x9e5d47);
    knocker(wood,-k*(w-.224),rail,.101,.65);
    finish(leaf,frame.name);
  }
  // Behind the inward swing of the leaves, keep daylight and the outside
  // fog off the altar. Model all three returns so diagonal views stay dark.
  const sanctuary=new T.Group();
  sanctuary.name='前殿内龛';
  sanctuary.position.z=-24.72;
  shell.add(sanctuary);
  const statue=seatedBuddha();
  statue.position.y=.48;
  statue.material.color.setScalar(.50);
  sanctuary.add(statue);
  begin();
  box(wood,0,1.48,-1.35,3.18,2.96,.12,0x140f12);
  box(wood,0,2.878,.01,3.18,.034,3.2,0x161113);
  for(const side of sides){
    box(wood,1.44*side,1.41,.10,.08,2.82,2.96,0x1b1417);
    box(wood,1.29*side,1.41,-.80,.13,2.82,.16,0x281b1a);
  }
  box(wood,0,.225,0,2.19,.45,1.22,0x201618);
  box(wood,0,.44,0,2.30,.08,1.31,0x271c1c);
  box(wood,0,.36,0,2.21,.012,1.25,0x604331);
  box(wood,0,.003,-.05,2.86,.014,3.18,0x21191a);
  finish(sanctuary,'暗龛');
  const altar=sanctuary.children[1];
  altar.material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false});
  altar.castShadow=altar.receiveShadow=false;
  function closePassages(t){
    sanctuary.visible=shell.userData.open>0;
    const p=Math.max(0,Math.min(1,t));
    const swing=(1-p*p*(3-2*p))*PI*.5;
    for(const {frame} of passages)for(const [i,leaf] of frame.children.entries())
      leaf.rotation.y=-sides[i]*(frame.userData.main?(shell.userData.open||0)*PI*.49:swing);
  }
  closePassages(0);
  return {shell,doors,closePassages};
}
