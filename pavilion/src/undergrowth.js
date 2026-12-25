import * as T from 'three';

// Four small studies drawn once in one atlas. The stem, bent leaves and
// dots of colour share a silhouette. Only the ground beneath each clump is dark.
function brushAtlas(r) {
  const c=document.createElement('canvas');c.width=c.height=768;
  const g=c.getContext('2d');
  const dot=(x,y,w,color)=>{
    g.beginPath();g.ellipse(x,y,w,w*(.38+r()*.6),r()*3,0,Math.PI*2);g.fillStyle=color;g.fill();
  };
  const blade=(x,y,m,n,u,v,w,ink)=>{
    g.fillStyle=ink;g.beginPath();g.moveTo(x,y);
    g.quadraticCurveTo(m-w,n,u,v);g.quadraticCurveTo(m+w,n+w*.4,x,y);g.fill();
  };
  for(let t=0;t<4;t++){
    g.save();g.translate(t%2*384,(t>>1)*384);
    g.beginPath();g.rect(6,6,372,372);g.clip();
    const gold=t===1||t===2;
    const palette=gold?['#635742','#968362','#bda671','#debe78','#f4d89c','#f1d39d']:
                       ['#344641','#52645b','#7b9182','#9fab8c','#c5c392','#c8cdac'];
    // Dense low underbrush below the thin blades.
    for(let i=0;i<400;i++){
      const u=r()*2-1,v=r()*Math.sqrt(1-u*u);
      dot(193+u*146,368-v*128,2+r()*12,palette[Math.floor(r()*2+2*v)]);
    }
    for(let k=0;k<52;k++){
      const f=(r()-.5)*2,x=192+f*53,y=367;
      const len=78+r()*(t<2?154:240)*(1-Math.abs(f)*.63);
      const m=x+f*37+(r()-.5)*27,n=y-len*.87;
      const u=x+f*119,v=y-len*(1-Math.abs(f)*.53);
      blade(x,y,m,n,u,v,4+r()*7,palette[1+Math.floor(r()*4)]);
      if(t===2&&len>162){
        for(let j=0;j<12;j++){
          const b=j/12,xx=u+b*(u-m)*.37,yy=v-b*53;
          blade(xx,yy,xx+f*14,yy-6,xx+f*23+r()*8,yy-8-r()*5,6,palette[3+j%3]);
        }
      }
    }
    if(t!==2)for(let k=0;k<(t===0?8:t===1?15:18);k++){
      const x=120+r()*139,u=x+(x-183)*1.12+(r()-.5)*57;
      const v=43+165*r()+Math.abs(u-192)*.58;
      g.strokeStyle=palette[k%3];g.lineWidth=1.8;
      g.beginPath();g.moveTo(x,364);g.quadraticCurveTo(x,206,u,v);g.stroke();
      for(let i=0;i<86;i++){
        const a=r()*Math.PI*2,l=24*Math.sqrt(r()),xx=u+Math.cos(a)*l,yy=v+Math.sin(a)*l*.79;
        dot(xx,yy,r()*5+1.3,palette[(i%3)+(i>66?3:1)]);
      }
      for(let j=0;j<5;j++){
        const xx=u+(r()-.5)*47,yy=v-r()*28;
        dot(xx,yy,2.7+r()*3,t===1?'#f4cb79':'#eee4c8');
        dot(xx+1,yy,1.7,'#c29a5d');
      }
    }
    g.restore();
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;
  return tex;
}

export function wildflowers(r){
  const p=[],uv=[],index=[],col=[];
  function add(x,n,z,size,type){
    const u=(type%2)*.5,v=type>1?0:.5;
    const a=r()*Math.PI;
    for(let i=0;i<2;i++){
      const w=size*(.58+r()*.14),h=size*(.9+r()*.21),theta=a+i*1.57;
      const k=p.length/3,dx=w*Math.cos(theta),dn=w*Math.sin(theta);
      for(let [s,b] of [[-1,0],[1,0],[1,1],[-1,1]]){
        p.push(x+s*dx+dn*b*.23,z+h*b-h*.15,-n+s*dn-dx*b*.23);
        uv.push(u+.25+s*.244,v+.005+b*.49);
        if(b)col.push(.94,.95,.94);else col.push(.37,.42,.42);
      }
      index.push(k,k+1,k+2,k,k+2,k+3);
    }
  }
  function mesh(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(index);g.computeVertexNormals();
    const m=new T.Mesh(g,new T.MeshLambertMaterial({map:brushAtlas(r),vertexColors:true,alphaTest:.36,alphaToCoverage:true,side:T.DoubleSide}));
    m.name='山菊与芒草';m.receiveShadow=true;return m;
  }
  return {add,mesh};
}
