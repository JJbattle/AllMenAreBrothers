// Local +Z points forward. The gate attendants retreat empty-handed.
// Merge the folded clothing, bindings and faces per moving joint.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {sentries,withdrawal} from './gateEvent.js';

const fabric=[0x596876,0x746e66,0x5f6b70];
const ink=0x332d2d,skin=0xd3a07b,hem=0x394248,linen=0xbeb6a2;
export function watchmen(cast=sentries){
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  function figure(actor,i){
    const root=new T.Group(),body=new T.Group(),robe=actor.robe??fabric[i],sides=[];
    root.add(body);root.scale.setScalar(actor.height);
    let chunks=[];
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
    if(actor.robe){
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
      for(let j=0;j<10;j++)oval(0x52372a,Math.sin(j*.67)*.19,.45-.109*Math.cos(j*.67),.046+.129*Math.cos(j*.67),.027,.025,.024);
    }
    piece(body);
    for(const s of [-1,1]){
      let sleeve;
      if(!actor.robe){
        tube(robe,s*.046,-.148,0,.106,.128,.32,1,s*.25);
        tube(hem,s*.078,-.292,0,.126,.126,.024,1);
        oval(robe,s*.071,-.325,.055,.101,.117,.184);
        oval(skin,s*.056,-.303,.229,.053,.059,.076);
        sleeve=piece(body);
        sleeve.position.set(s*.2,.408,0);
      }
      tube(0x575659,0,-.19,0,.088,.115,.4,1);
      const thigh=piece(root);thigh.position.set(.113*s,.89,0);
      tube(linen,0,-.212,0,.079,.046,.404,1);
      for(let k=0;k<4;k++)tube(hem,0,-.1-k*.074,0,.078-.006*k,.076-.006*k,.018,1,s*.1);
      oval(ink,0,-.406,.037,.071,.062,.145);
      const shin=piece(thigh);shin.position.set(0,-.413,0);
      sides.push({s,sleeve,thigh,shin});
    }
    function brace(distance,run,phase){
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
