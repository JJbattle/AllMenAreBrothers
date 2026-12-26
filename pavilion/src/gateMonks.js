// Local +Z points forward. The gate attendants retreat empty-handed.
// Merge the folded clothing, bindings and faces per moving joint.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {sentries,withdrawal} from './gateEvent.js';

const fabric=[0x596876,0x746e66,0x5f6b70];
const ink=0x332d2d,skin=0xd3a07b,hem=0x394248,linen=0xbeb6a2;
const {sin,cos,PI}=Math, ease=T.MathUtils.smoothstep, mix=T.MathUtils.lerp;
const vertical=new T.Vector3(0,1,0);

// The staff leads both arms. Reach is computed from the grip points rather
// than rotating the hands independently and letting them slip off the wood.
function twoHands(staff,arms,angle){
  const side=-Math.sign(angle),axis=new T.Vector3(),elbow=new T.Vector3();
  const fore=new T.Vector3(),pole=new T.Vector3(),hand=new T.Vector3();
  const inverse=new T.Quaternion(),point=new T.Vector3(),aim=new T.Vector3();
  function link(part,from,to){
    fore.subVectors(to,from);
    part.position.copy(from);
    part.scale.y=fore.length();
    part.quaternion.setFromUnitVectors(vertical,fore.normalize());
  }
  return (cheer,hurt,fall,attack,t=0,pull=0)=>{
    axis.set(-sin(angle)-side*.51*cheer,cos(angle)+.1*cheer,.24*hurt).normalize();
    staff.position.set(0,.15+.356*cheer-.087*hurt,.382-.04*cheer);
    if(t&&attack!=null){
      // Pose the tip in the actor frame. Mirroring changes which hand
      // leads, never which end has the spearhead.
      const draw=ease(t,0,.28)*(1-ease(t,.78,1));
      const drive=ease(t,.37,.61)*(1-ease(t,.68,.93));
      const back=ease(t,.67,.8)*(1-ease(t,.8,1));
      if(attack===0){
        point.set(side*(-.315+.155*drive),1.02+.075*drive,.175+.316*drive);
        aim.set(side*(.24-.127*drive),.082-.055*drive,1);
      }else if(attack===1){
        const turn=1.22-2.29*ease(t,.37,.845);
        point.set(side*.21*sin(turn),1.13,.38+.072*drive);
        aim.set(side*sin(turn),.06,cos(turn));
      }else{
        point.set(side*(-.13+.025*drive),1.55-.30*drive-.43*back,.29+.16*drive);
        const tilt=mix(1.21-1.42*drive,-.43,back);
        aim.set(side*.08,sin(tilt),cos(tilt));
      }
      inverse.copy(staff.parent.quaternion).invert();
      point.sub(staff.parent.position).applyQuaternion(inverse);
      aim.normalize().applyQuaternion(inverse);
      axis.lerp(aim,draw).normalize();
      staff.position.lerp(point,draw);
    }
    if(pull){
      axis.lerp(hand.set(side*.92,.38,-.06),pull).normalize();
      staff.position.lerp(hand.set(.15*side,.07,.28),pull);
    }
    axis.lerp(hand.set(side,.12,.07),fall).normalize();
    staff.position.lerp(hand.set(.042*side,.14,.312),fall);
    staff.quaternion.setFromUnitVectors(vertical,axis);
    for(const {sign,shoulder,upper,lower} of arms){
      hand.copy(staff.position).addScaledVector(axis,sign*.214);
      fore.subVectors(hand,shoulder);
      const span=fore.length();
      fore.normalize();
      pole.set(sign*side,-1,-.61);
      pole.addScaledVector(fore,-pole.dot(fore)).normalize();
      elbow.lerpVectors(shoulder,hand,.5).addScaledVector(pole,
        Math.sqrt(Math.max(0,.309**2-.25*span*span)));
      link(upper,shoulder,elbow);
      link(lower,elbow,hand);
    }
  };
}

export function watchmen(cast=sentries){
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  function figure(actor,i){
    const root=new T.Group(),body=new T.Group(),robe=actor.elder?0xb86b31:actor.robe??fabric[i],sides=[];
    root.add(body);root.scale.setScalar(actor.height);
    const court=actor.role==='fighter'||actor.role==='extra';
    const bones=[],parts=[];
    let chunks=[],grip;
    function add(geo,color,x,y,z,tilt=0,flutes=false){
      const g=geo.index?geo.toNonIndexed():geo;
      const pos=g.attributes.position,colors=[],c=new T.Color(color);
      for(let j=0;j<pos.count;j++){
        const a=Math.atan2(pos.getX(j),pos.getZ(j));
        let value=1;
        if(flutes){
          const w=Math.sin(9*a+pos.getY(j)*3)+.47*Math.cos(14*a-pos.getY(j)*4);
          pos.setXYZ(j,pos.getX(j)*(1+.057*w),pos.getY(j),pos.getZ(j)*(1+.054*w));
          value=.85+.19*w;
        }
        colors.push(c.r*value,c.g*value,c.b*value);
      }
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      g.deleteAttribute('uv');
      chunks.push(g.rotateZ(tilt).translate(x,y,z));
    }
    function oval(col,x,y,z,w,h,d,a){
      add(new T.SphereGeometry(1,10,8).scale(w,h,d),col,x,y,z,a);
    }
    function tube(col,x,y,z,w,v,h,d,tilt=0){
      add(new T.CylinderGeometry(w,v,h,16).scale(1,1,d),col,x,y,z,tilt,true);
    }
    function piece(group){
      const geo=mergeGeometries(chunks);chunks=[];
      // All courtyard parts are authored directly in their joint space.
      // A rigid, single-weight skin keeps each complete actor to one draw.
      if(court){
        const count=geo.attributes.position.count,idx=new Uint16Array(count*4),w=new Float32Array(count*4);
        for(let k=0;k<idx.length;k+=4){idx[k]=bones.length;w[k]=1}
        geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(idx,4));
        geo.setAttribute('skinWeight',new T.Float32BufferAttribute(w,4));
        const bone=new T.Bone();
        group.add(bone);bones.push(bone);parts.push(geo);
        return bone;
      }
      const m=new T.Mesh(geo,material);
      m.castShadow=m.receiveShadow=true;group.add(m);return m;
    }
    tube(robe,0,-.19,0,.179,.275,.55,.8);
    tube(hem,0,-.456,0,.272,.279,.024,.8);
    tube(robe,0,.235,0,.226,.169,.425,.72);
    tube(ink,0,.05,0,.18,.187,.077,.82);
    oval(robe,0,.429,0,.253,.093,.154);
    oval(skin,0,.501,0,.089,.12,.088);
    oval(skin,0,.633,.024,.136,.166,.131);
    oval(0x967a65,0,.703,.008,.129,.104,.119);
    for(const side of [-1,1]){
      oval(skin,.128*side,.612,.018,.029,.048,.025);
      oval(ink,.053*side,.65,.144,.036,.008,.01,side*-.2);
      oval(ink,.051*side,.631,.147,.019,.008,.009);
      oval(linen,.068*side,.397,.14,.03,.144,.021,-side*.59);
    }
    oval(skin,0,.598,.152,.022,.026,.025);
    oval(ink,0,.555,.139,.028,.012,.007);
    if(actor.elder){
      // Layer the kasaya and pearl-grey beard into the torso batch.
      const gold=0xe5b86d,russet=0x903d25,white=0xf4e9ca;
      body.name='长老衣领';
      tube(russet,0,.195,0,.265,.225,.46,.78);
      tube(russet,0,-.225,0,.232,.306,.46,.79);
      tube(gold,0,-.437,0,.304,.309,.023,.79);
      for(const s of [-1,1]){
        oval(white,s*.061,.657,.15,.049,.013,.012,-s*.21);
        oval(white,s*.044,.551,.16,.062,.019,.018,-s*.32);
        oval(0xc8bfae,s*.046,.435,.176,.055,.146,.048,s*.15);
        tube(gold,s*.079,.289,.19,.017,.016,.389,.85,-s*.61);
      }
      oval(white,0,.409,.196,.065,.185,.042);
      for(let j=0;j<=16;j++){
        const u=PI*(j/16-.5);
        oval(j===8?gold:0x492e20,.187*sin(u),.43-.32*cos(u),.109+.121*cos(u),.027,.028,.027);
      }
    }
    if(actor.soldier){
      tube(0x303942,0,.667,.01,.168,.159,.105,1);
      oval(0x394652,0,.739,0,.157,.128,.156);
      oval(0xa0351c,0,.883,0,.055,.109,.048);
      tube(0xb2874d,0,.694,0,.173,.17,.021,1);
      for(let j=0;j<5;j++)tube(0x394047,0,.139+j*.056,0,.228,.235,.05,.82);
      // Cheek plates and riveted shoulder guards distinguish the front
      // rank from the blue-robed monks without another skin or draw call.
      for(const s of [-1,1]){
        oval(0x94663a,s*.22,.412,0,.111,.074,.166);
        oval(0x303942,s*.139,.593,.021,.035,.095,.075,-s*.15);
        oval(0xc39358,s*.141,.617,.092,.018,.021,.011);
        for(let j=0;j<3;j++)oval(0xd0a165,s*(.166+.052*j),.405,.146-.009*j,.013,.013,.012);
        tube(0x7f2b22,s*.095,.011,-.16,.072,.058,.25,.34,s*.19);
      }
      tube(0xb2874d,0,.11,0,.24,.23,.027,.83);
      oval(0xab3924,0,.459,.109,.129,.035,.095);
    }
    if(actor.robe&&!court){
      // A two-handed grip keeps the staff inside the width of a side door.
      // Sleeves, hands, shaft and binding all share the torso draw call.
      const a=actor.stick??(i%2?-1:1)*(.64+.045*(i%3)),dx=-Math.sin(a),dy=Math.cos(a);
      const end=(k)=>[k*dx,.15+k*dy,.382];
      const beam=(color,r,l,k=0)=>add(new T.CylinderGeometry(r,r,l,10),color,...end(k),a);
      beam(0x7a4f2c,.027,2.01);
      for(const sign of [-1,1]){
        const hand=end(sign*.267),side=Math.sign(hand[0]);
        const elbow=[side*.291,hand[1]*.49+.071,.089];
        function sleeve(from,to,r1,r2){
          const axis=new T.Vector3(...to).sub(new T.Vector3(...from));
          const g=new T.CylinderGeometry(r2,r1,axis.length(),12);
          g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()));
          add(g,robe,...from.map((x,j)=>(x+to[j])*.5));
        }
        sleeve([side*.18,.423,0],elbow,.097,.127);
        oval(robe,...elbow,.121,.13,.12);
        sleeve(elbow,hand,.127,.064);
        oval(skin,...hand,.076,.081,.068,a);
        beam(0x3c3026,.031,.085,sign*.917);
        beam(0xdcb479,.032,.013,sign*.87);
      }
    }
    if(actor.robe&&!actor.soldier)for(let j=0;j<10;j++)oval(0x52372a,Math.sin(j*.67)*.19,.45-.109*Math.cos(j*.67),.046+.129*Math.cos(j*.67),.027,.025,.024);
    piece(body);
    const angle=actor.stick??(i%2?-1:1)*(.64+.045*(i%3));
    if(court){
      const beam=(col,r,h,k)=>add(new T.CylinderGeometry(r,r,h,10),col,0,k,0);
      beam(0x7a4f2c,.027,2.01,0);
      if(actor.soldier){
        beam(0xae3820,.059,.15,.993);
        add(new T.ConeGeometry(.061,.36,6),0xe7e2cd,0,1.24,0);
      }
      for(const sign of [-1,1]){
        beam(0x3c3026,.031,.085,sign*.917);
        beam(0xdcb479,.032,.013,sign*.87);
        oval(skin,0,sign*.214,0,.074,.071,.068);
      }
      const staff=piece(body),arms=[];
      staff.name=actor.soldier?'长枪':'木棍';
      for(const sign of [-1,1]){
        const shoulder=new T.Vector3(-Math.sign(angle)*sign*.185,.42,0);
        tube(robe,0,.5,0,.12,.095,1,1);
        const upper=piece(body);
        oval(robe,0,0,0,.12,.35,.12);
        tube(robe,0,.5,0,.072,.124,1,1);
        tube(hem,0,.892,0,.078,.084,.083,1);
        arms.push({sign,shoulder,upper,lower:piece(body)});
      }
      grip=twoHands(staff,arms,angle);
    }
    for(const s of [-1,1]){
      let sleeve;
      if(!actor.robe){
        tube(robe,s*.046,-.148,0,.106,.128,.32,1,s*.25);
        tube(hem,s*.078,-.292,0,.126,.126,.024,1);
        oval(robe,s*.071,-.325,.055,.101,.117,.184);
        if(actor.elder){
          tube(0x963f26,s*.065,-.258,.01,.14,.166,.245,.94,s*.22);
          tube(0xe4b669,s*.088,-.354,.01,.164,.168,.022,.94,s*.22);
          oval(skin,s*.056,-.303,.229,.043,.059,.1);
        }else oval(skin,s*.056,-.303,.229,.053,.059,.076);
        sleeve=piece(body);
        sleeve.position.set(s*.2,.408,0);
        if(actor.elder)sleeve.name=s<0?'右袖':'左袖';
      }
      tube(0x575659,0,-.19,0,.088,.115,.4,1);
      const thigh=piece(root);thigh.position.set(.113*s,.89,0);
      tube(linen,0,-.212,0,.079,.046,.404,1);
      for(let k=0;k<4;k++)tube(hem,0,-.1-k*.074,0,.078-.006*k,.076-.006*k,.018,1,s*.1);
      oval(ink,0,-.406,.037,.071,.062,.145);
      const shin=piece(thigh);shin.position.set(0,-.413,0);
      sides.push({s,sleeve,thigh,shin});
    }
    if(court){
      const mesh=new T.SkinnedMesh(mergeGeometries(parts),material);
      const skeleton=new T.Skeleton(bones,bones.map(()=>new T.Matrix4()));
      mesh.bind(skeleton,new T.Matrix4());
      mesh.castShadow=mesh.receiveShadow=true;
      // Bound the sweep of the staff and the back fall, even when the
      // first frame that Three sees is a narrow passage pose.
      mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.86,0),2.08);
      root.add(mesh);
      grip(0,0,0);
    }
    function brace(distance,run,phase,fight){
      const stride=i*1.86+distance*3.04;
      body.position.y=.85+run*.046*Math.abs(Math.sin(stride))+.005*Math.sin(phase);
      body.rotation.x=.07+run*.157;
      body.rotation.z=.058*Math.sin(stride)*run+.017*Math.sin(phase);
      body.rotation.y=.09*Math.sin(phase*.62)+.075*Math.cos(stride)*run;
      for(const {s,thigh,shin} of sides){
        const pace=s*Math.sin(stride),lift=Math.max(0,s*Math.cos(stride));
        thigh.position.y=.852-.032*run;
        thigh.rotation.x=run*(-.63*pace-.29*lift-.14)+(1-run)*(-.145+.116*s);
        thigh.rotation.z=s*(.164-.11*run);
        shin.rotation.x=run*(.27+lift*.99)+(1-run)*.29;
        shin.rotation.x-=s*(1-run)*.065;
      }
      if(actor.elder){
        const k=fight?.gather||0;
        body.rotation.x+=.046+.083*k;
        body.rotation.y*=.36;
        for(const {s,sleeve} of sides){
          sleeve.rotation.set(-.09-.68*k+.19*s*sin(stride)*run,0,-s*(.32+.43*k),'XYZ');
        }
      }
      if(!court)return;
      const {swing:t=0,hurt=0,cheer=0,down=0,ready=false}=fight||{};
      const raise=ease(t,0,.36)*(1-ease(t,.45,.61));
      const thrust=ease(t,.44,.62)*(1-ease(t,.63,.82));
      const follow=ease(t,.63,.79)*(1-ease(t,.79,1));
      const fall=ease(down,.05,.87),turn=-Math.sign(angle);
      if(!fight){grip(0,0,0);return}
      const stagger=ease(fight.stun||0,0,.32)*(1-hurt);
      const sink=(ready?.039:0)+.056*raise+.046*thrust+.04*hurt+.109*stagger;
      body.position.y-=sink;
      const pull=fight.pull||0;
      body.position.y+=.074*pull;body.rotation.x+=.31*pull;body.rotation.y+=turn*.43*pull;
      body.rotation.x+=-.22*raise+.26*thrust+.235*follow-.44*hurt-.107*cheer+.38*stagger;
      body.rotation.y+=turn*(-.52*raise-.14*thrust+.4*follow+.29*hurt);
      body.rotation.z+=turn*(.138*raise-.12*thrust+.13*cheer-.153*hurt);
      // Hips descend in an arc so the knees clear the paving. A small
      // rebound after the shoulders land keeps the final silhouette still.
      const bow=PI*.5*fall,bounce=.04*sin(PI*ease(down,.87,1));
      body.position.y=mix(.197,body.position.y,cos(bow))+bounce;
      body.rotation.x=mix(body.rotation.x,-1.645,fall);
      body.rotation.y*=1-fall;body.rotation.z*=1-fall;
      grip(cheer,hurt,fall,fight.variant,t,pull);
      for(const {s,thigh,shin} of sides){
        thigh.position.y=mix(thigh.position.y+.035-.49*sink,.222,1-cos(bow))+bounce;
        thigh.rotation.x=mix(thigh.rotation.x-2.58*sink+.16*s*turn*thrust,-1.684+.048*s*turn,fall);
        thigh.rotation.z=mix(thigh.rotation.z+s*sink*.96,s*.27,fall);
        shin.rotation.x=mix(shin.rotation.x+5.16*sink,.56-.085*s*turn,fall);
      }
    }
    return {root,brace,update(t){
      const {u,z,turn,run}=withdrawal(actor,t);
      root.position.set(u,0,z);
      root.rotation.y=(actor.u>0?-1:1)*(.24+turn*(Math.PI-.24));
      const stride=i*2+run*12.6;
      body.position.y=.88+.04*turn*Math.abs(Math.sin(stride));
      body.rotation.x=turn*.26;
      for(const {s,sleeve,thigh,shin} of sides){
        const pace=s*Math.sin(stride),lift=Math.max(0,s*Math.cos(stride));
        sleeve.rotation.x=-.29+turn*(-.09+.71*pace);
        thigh.rotation.x=turn*(-.62*pace-.34*lift-.12);
        shin.rotation.x=turn*(.24+lift*1.03);
      }
    }};
  }
  return cast.map(figure);
}
