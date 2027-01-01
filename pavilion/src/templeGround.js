// Ground in front of and behind the timber gate. Local u runs screen-right,
// v runs uphill from the first broad tread. All altitudes are absolute.
export function templeGround({block,plant,grass,range,ground,approach,earth,paving,leaves,mul}){
  const P=(u,v,h)=>[5.5-v,44+u,h];
  const {sin,cos,abs,min,max,PI,hypot}=Math;
  const tint=mul;
  const dark=tint(0xa3a298,.52),side=tint(0xc7c6bf,.76);
  const rect=(a,b,c,d,h,k=h)=>[P(a,c,h),P(b,c,h),P(b,d,k),P(a,d,k)];
  function box(a,b,c,d,z,h,tone,grade=0){
    const ring=rect(a,b,c,d,h,h+grade);
    paving.connect(rect(a,b,c,d,z,z+grade),ring,tone);
    paving.face(ring,tone);
  }

  // The foundation is continuous beneath the stones, even in the gaps
  // under the lowest courses.
  // The 20 broad steps end at the front edge of the gate platform.
  const landing=8;
  const soilAt=v=>v<landing?approach.earth:earth;
  const floor=(a,b,c,d,z)=>soilAt(c).face(rect(a,b,c,d,z),dark);
  floor(-5.35,5.35,-3.1,.11,5.96);
  approach.earth.face(rect(-5.2,5.2,0,landing,5.91,8.91),dark);
  floor(-7,7,8,18,8.96);
  floor(-9,9,18,38,8.96);
  floor(-16,-9,18,38,8.96);
  floor(9,16,18,38,8.96);
  // Extend the abutments into the side wings, leaving no bright slits
  // when the camera looks through an alley at an oblique angle.
  box(-18,18,18,49,-1,8.85,side);
  box(-9,9,38,49,8.84,9,side);
  for(let i=0;i<30;i++)box(-4,4,49+i*.4,49+(i+1)*.4,8.85,9+.15*(i+1),side);
  box(-16,16,61,82,-1,13.5,side);
  for(const sign of [-1,1]){
    box(sign<0?-16:4,sign<0?-4:16,49,61,-1,9,side,4.5);
  }

  // Flagstones share the long line of each course. The slight rake of
  // individual joints and the broken corners vary independently. Dark
  // joints are recessed, and reflect less light than the worn top bevel.
  const flints=[0xf7f3ed,0xecebea,0xf7eedf,0xf1f0ef,0xe0e6e9,0xf1f3ec];
  function stone(a,b,A,B,v,w,z,tread=false){
    const c=(a+b+A+B)*.25,mid=(v+w)*.5;
    const edge=range(.009,.017),gap=range(.004,.008);
    const chip=()=>(tread?1:.68)*(range(.018,.045)+range(0,1)**6*.084);
    const p=chip(),q=chip(),r=chip(),s=chip();
    const seam=tread?.001:gap;
    const top=z+range(-.004,.004),heel=tread?.211:.053;
    const lift=range(-.006,.006),slope=range(-.009,.009);
    const h=(x,y)=>top+lift*(x-c)+slope*(y-mid);
    const points=[[a+gap,v+p],[a+p,v+seam],[b-q,v+seam],[b-gap,v+q],
      [B-gap,w-r],[B-r,w-seam],[A+s,w-seam],[A+gap,w-s]];
    if(tread&&range(0,1)<.6){
      const u=a+(b-a)*range(.27,.73);
      points.splice(2,0,[u-.08,v+.001],[u,v+.009,.026],[u+.074,v+.002]);
    }
    const topRing=[],rim=[];
    for(const [u,y,loss=0] of points){
      const du=Math.sign(c-u)*edge,dv=Math.sign(mid-y)*(edge+loss*.69);
      topRing.push(P(u+du,y+dv,h(u+du,y+dv)-loss*.33));
      rim.push(P(u,y,h(u,y)-edge-loss));
    }
    // Light remains warm in the open court, cool under the roof. Preserve
    // contact when the dynamic shadow map no longer covers the whole gate.
    let light=range(.88,1.075);
    const pigment=flints[Math.floor(range(0,flints.length))];
    if(mid>=8&&mid<18)light*=1.04-.29*min(1,max(0,(mid-12.4)*.68));
    if(mid>=18){
      const border=max(0,min(1,9.25-abs(c),mid-17.9,38.34-mid));
      const censer=min(1,hypot(c+2.2,mid-29)*.76);
      light*=(.81+border*.27)*(.76+.24*censer);
    }
    const tone=tint(pigment,light),darkSide=tint(pigment,light*(tread?.53:.36));
    paving.face(topRing,tone);
    paving.connect(rim,topRing,tint(pigment,light*1.02));
    // Sink the bevels into their bedding so that even a low camera sees
    // dressed stone along a chipped corner, all the way down to the joint.
    const lower=rim.map(([x,n])=>[x,n,z-heel]);
    paving.connect(lower,rim,[darkSide,darkSide,tone,tone]);
  }
  function course(v,w,a,b,A,B,count,z,tread=false){
    let l=a,L=A;
    for(let i=1;i<=count;i++){
      const f=(i+range(-.23,.23))/count,g=f+range(-.042,.042)/(B-A);
      const r=i===count?b:a+(b-a)*f,R=i===count?B:A+(B-A)*g;
      stone(l,r,L,R,v,w,z,tread);
      l=r;L=R;
    }
  }
  // The approach fits entirely into the three metres between flights.
  for(let i=0;i<5;i++){
    const a=1.5+.5*i,b=a+.5,v=-3+.6*i;
    course(v,v+.6,-a,a,-b,b,3+i,6);
  }
  for(let i=0;i<20;i++){
    const v=i*.4,z=6+.15*(i+1);
    // Stone backing recessed far enough that it cannot show on the riser.
    box(-4,4,v+.088,v+.4,z-.24,z-.028,dark);
    paving.face(rect(-4,4,v,v+.089,z-.031),side);
    course(v,v+(i===19?.4:.422),-4.03,4.03,-4.03,4.03,i%3===1?4:5,z,true);
  }
  function flags(a,b,c,d,rows,columns){
    const depth=(d-c)/rows;
    let v=c;
    for(let i=1;i<=rows;i++){
      const w=i===rows?d:c+depth*(i+range(-.083,.083));
      course(v,w,a,b,a,b,columns+(i%3===1?1:0),9);
      v=w;
    }
  }
  flags(-7,7,8,14,8,10);
  flags(-7,7,14,18,5,9);
  flags(-9,9,18,38,24,12);
  // Pave the recessed mouths flush to the main court, under the angle
  // gates. Inside, the shadow floor is part of the timber passage itself.
  for(const sign of [-1,1]){
    const a=sign<0?-12:9;
    flags(a,a+3,31.35,38,8,2);
  }

  // Slow taper and a carved lotus bud over a pair of moulded collars.
  const pale=tint(0xf6eee0,1.09),white=tint(0xf4f4f0,1.08);
  function post(u,v,z,H,scale){
    const square=(k,h)=>rect(u-k*scale,u+k*scale,v-k*scale,v+k*scale,z+h);
    let prev;
    for(const [k,h,color] of [[.184,-.014,side],[.184,.125,side],[.133,.174,pale],
      [.113,H-.092,white],[.136,H-.07,side],[.149,H-.024,pale],[.132,H,white]]){
      const ring=square(k,h);
      if(prev)paving.connect(prev,ring,color);
      prev=ring;
    }
    paving.face(prev,white);
    let last;
    const count=12;
    for(const [r,h,crease] of [[.081,0,0],[.082,.05,.006],[.141,.093,.023],
      [.135,.162,.032],[.081,.219,.016],[.012,.294,.001]]){
      const ring=Array.from({length:count},(_,i)=>{
        const a=i*2*PI/count,R=scale*(r-(i%2)*crease);
        return P(u+R*cos(a),v+R*sin(a),z+H+h*scale);
      });
      if(last)for(let i=0;i<count;i++){
        const j=(i+1)%count;
        const cool=i%2?pale:side;
        paving.face([last[i],last[j],ring[j],ring[i]],[cool,pale,white,cool]);
      }
      last=ring;
    }
    paving.face(last,pale);
  }
  function rail(a,b,u,z,h,grade,width,tone){
    const bottom=rect(u-width,u+width,a,b,z,z+grade);
    const waist=rect(u-width,u+width,a,b,z+h-.023,z+grade+h-.023);
    const cap=rect(u-width+.019,u+width-.019,a,b,z+h,z+grade+h);
    paving.connect(bottom,waist,[side,side,tone,tone]);
    paving.face(bottom,side,true);
    paving.connect(waist,cap,white);paving.face(cap,tone);
  }
  function fence(a,b,u,z,g,k){
    rail(a,b,u,z+.03,.134,g,.146,pale);
    rail(a,b,u,z+.19,.065,g,.085,white);
    rail(a,b,u,z+k-.126,.152,g,.093,white);
    const c=(a+b)*.5;
    box(u-.052,u+.052,c-.06,c+.06,z+g*.5+.2,z+g*.5+k-.074,side);
  }
  for(const sign of [-1,1]){
    const u=sign*4.18,U=sign*6.84;
    box(u-.18,u+.18,0,8,2,6.13,side,3);
    for(let i=0;i<=5;i++){
      const d=i*1.6,z=6+i*.6;
      post(u,d,z+.09,.78,1.05);
      if(i<5)fence(d,d+1.6,u,z+.084,.6,.713);
    }
    const l=sign<0?-7:4.0,r=sign<0?-4.0:7;
    box(l,r,8,18,1.7,8.89,side);
    for(let row=0;row<6;row++){
      const z=5.96+row*.5;
      let p=l;
      for(const q of [l+1.11+(row%2)*.69,r]){
        box(p+.006,q-.006,7.955+range(-.021,.02),8.08,z,z+.494,tint(0xd2d3d0,range(.75,1.08)));
        p=q;
      }
    }
    box(l,r,7.92,8.13,8.84,8.994,pale);
    for(let i=0;i<=3;i++){
      post(U,8.16+i*1.87,9,.71,.93);
      if(i<3)fence(8.16+i*1.87,8.16+(i+1)*1.87,U,9,0,.58);
    }
    post(sign*5.5,8.16,9,.71,.93);
    for(const [a,b] of [[4.18,5.5],[5.5,6.84]]){
      const x=min(sign*a,sign*b),y=max(sign*a,sign*b);
      box(x,y,8.04,8.28,9,9.15,side);
      box(x,y,8.09,8.23,9.45,9.59,pale);
    }
  }

  // A separate, folded profile flanks each side of the last cutting. At
  // the bend the left lip stands high enough to hide the gate from below.
  // As the steps widen it falls away, leaving light around the eave.
  function bank(sign,rows){
    const {crags}=approach;
    crags.strata=[.52,.43,-.36];
    const grades=[.43,.74,1.06,.92,.77,.46].map(k=>tint(0xe0ded4,k));
    let prior;
    for(const [v,u,h,tip,peak,roll,shelf,lip=.45] of rows){
      const row=[[u,h-3],[u+.13,h-.29],[u+lip,tip],
        [u+roll,peak],[u+roll+1.3,peak-.38],[shelf??u+4,h-2]]
        .map(([a,y])=>P(sign*a,v,y));
      if(!prior){
        // A short cantilever over the inside of the bend hides the
        // opposite roof corner until the last northbound riser is clear.
        const nose=sign<0?P(-1.5,-6.81,7.18):P(2.56,-7.08,5.37);
        for(let i=0;i<row.length;i++){
          const j=(i+1)%row.length;
          crags.face([nose,row[i],row[j]],[grades[2],grades[i],grades[j]],sign<0);
        }
      }else for(let i=0;i<row.length-1;i++){
        const l=grades[i],r=grades[i+1];
        crags.face([prior[i],prior[i+1],row[i+1],row[i]],[l,r,r,l],sign<0);
      }
      prior=row;
    }
    crags.face(prior,tint(0xbdb8aa,.86));
  }
  bank(-1,[
    [-6.807,1.52,4.52,9.26,9.93,.68,3.58,-.02],[-6.42,1.48,4.7,9.9,11.17,1.14],
    [-5.75,1.65,4.95,8.66,11.64,1.18],[-4.25,1.57,5.55,7.1,10.24,1.42],
    [-3.4,1.6,5.81,7.66,9.08,1.82],[-3,1.53,6,7.21,8.47,1.29],
    [-1.7,2.65,6,6.58,7.58,1.12],[-.15,3.96,6,6.44,8.09,1.2],
    [1.56,4.36,6.5,6.97,8.17,1.32],[3.71,4.49,7,7.39,9.19,1.98],
    [6,4.37,7.91,8.1,8.55,1.64],[7.63,4.31,8.44,8.64,8.88,2.61]
  ]);
  bank(1,[
    [-6.91,1.7,4.5,5.05,7.29,1.52],[-5.03,1.57,5.13,5.71,8.08,1.93],
    [-3.31,1.7,5.79,6.39,7.11,1.43],[-3,1.58,6,6.49,7.69,1.27],
    [-1.07,3.2,6,6.89,8.16,1.51],[.07,4.22,6,6.58,7.17,.99],
    [2.21,4.43,6.77,7.22,8,1.49],[4.2,4.47,7.2,7.71,8.72,1.64],
    [5.28,4.38,7.8,8.11,9.69,1.65],[7.1,4.33,8.21,8.24,8.84,1.08],
    [7.92,4.28,8.4,8.5,8.93,2.62]
  ]);
  // The long dimension of the next shelf swings out below the terrace.
  // Keep the broad, low ledges beside the rail; the taller spurs are set
  // back to allow the sky to show over both ends of the ochre walls.
  for(const [u,v,w,l,h,lean] of [
    [-3.9,-4.48,1.36,1.74,10.89,-.26],[4.68,-4.98,2.5,2.27,9.92,.12],
    [5.34,-2.63,1.53,1.61,8.83,.2],[8.46,-2.87,3.46,3.21,10.37,.41],
    [-6.35,1.02,1.87,1.54,8.63,-.19],[6.15,2.64,1.76,2.38,8.88,.34],
    [8.4,4.57,2.34,2.63,9.74,.48],[-7.17,5.96,2.47,3.42,9.41,-.09],
    [6.18,6.61,1.77,2.17,8.95,.4],[8.68,8.46,2.1,2.37,9.43,.36],
    [-8.95,9.8,1.89,2.89,9.28,-.21],[9.45,11.96,2.92,3.41,10.87,.31],
    [-10.41,12.6,2.53,3.17,10.15,-.43],[11.47,12.73,3.41,3.62,11.7,.52],
    [-13.11,14.36,3.79,4.3,11.6,-.15],[15.02,16.3,5,5.1,12.37,.45]
  ])block(5.5-v,44+u,2.66,l,w,h-2.66,.06,lean,.92,v<landing?approach.crags:undefined);
  for(const s of [-1,1]){
    // Deeper shelves carry the clumps between rocks and fill the view
    // below the balusters. Their front edge steps back with the approach.
    const bed=(u,U,v,V,z,Z)=>{
      const l=s<0?-U:u,r=s<0?-u:U;
      soilAt(v).face(rect(l,r,v,V,z,Z),side);
    };
    // Keep the valley-facing underside inside the cliff above the inn.
    bed(4.36,s<0?7:10,-3.1,landing,5.87,8.51);
    bed(7,12,8,18,8.51,8.94);
    for(let i=0;i<18;i++){
      const v=range(.16,7.87),h=5.91+v*.345,u=4.42+range(.11,.49);
      const x=5.5-v,n=44+s*u;
      block(x,n,h-.29,range(.13,.45),.22,range(.38,.83),.42,s*.24,.89);
      grass(x,n-s*.23,h+.06,range(.22,.68));
    }
    for(let i=0;i<17;i++){
      const v=range(-2.96,-.17),u=s*(4+v*5/6+range(.18,.34));
      const x=5.5-v,n=44+u;
      block(x,n,5.813,.2,.16,range(.21,.57),.32,s*.31,.9);
      grass(x+.02,n-s*.086,5.967,range(.19,.57));
      ground.stain(x,n,.63,.37,.61);
    }
    for(let i=0;i<8;i++){
      const x=range(-8.29,-2.89),n=44+s*6.8;
      grass(x,n,8.963,range(.15,.4));
    }
  }

  // One low bough reaches over the near left rail. On entering, its
  // counterpart beyond the right alley frames the high hall's roof.
  plant(2.28,38.89,8.06,.88,-.71,1);
  plant(-3.81,52.21,8.34,.78,1.68,0);
  plant(-26.78,58.62,8.74,1.68,1.62,1);
  plant(-17.36,27.31,8.64,1.16,-1.45,0);

  // Dry pine needles gather in the wind shadow of the side walls. Keep
  // the broad centre clear, with a handful of leaves around the censer.
  for(let j=0;j<310;j++){
    const group=j%4,v=group===3?range(8.5,14):range(18.4,37.97);
    let u=(j%3===0?-1:1)*(group===3?6.68:8.77)*(1-.45*range(0,1)**3);
    if(group===2)u=range(-4,-1);
    const a=range(-1.2,2.21),b=range(.035,.131),x=b*cos(a),y=b*sin(a);
    const z=9.015;
    leaves.face([P(u,v,z),P(u+x,v+y,z),P(u+x*.55-y*.155,v+y*.63+x*.155,z+.004)],
      tint(j%3===1?0xc09b5e:0x88733b,range(.69,1.17)));
  }
}
