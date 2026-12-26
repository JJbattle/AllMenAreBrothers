import * as T from 'three';

export class Batch {
  p=[];c=[];idx=[];wear=[];
  bedding=[];strata=null;
  face(points,tint,flip=false) {
    const start=this.p.length/3;
    points.forEach(([x,n,z],i)=>{
      if(this.strata)this.bedding.push(...this.strata);
      if(points.length===4)this.wear.push(i===1||i===2?1:0,i>=2?1:0);
      else this.wear.push(.5,.5);
      this.p.push(x,z,-n);this.c.push(...(Array.isArray(tint)?tint[i]:tint).toArray());
      if(i>=2)this.idx.push(start,start+i-(flip?0:1),start+i-(flip?1:0));
    })
  }
  connect(low,high,color) {
    for(let i=0;i<low.length;i++) {
      let j=(i+1)%low.length;
      this.face([low[i],low[j],high[j],high[i]],color);
    }
  }
  mesh(mat,name) {
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(this.p,3));
    g.setAttribute("color",new T.Float32BufferAttribute(this.c,3));
    g.setIndex(this.idx);g.computeVertexNormals();
    if(name==='cliff'||name==='step'||name==='earth'){
      g.setAttribute('wear',new T.Float32BufferAttribute(this.wear,2));
    }
    if(name==='cliff'){
      g.setAttribute('bedding',new T.Float32BufferAttribute(this.bedding,3));
      // Partly soften each ridge without losing the chisel-cut rock faces.
      const normals=new Map(),src=g.attributes.normal;
      const k=i=>this.p[3*i]+','+this.p[3*i+1]+','+this.p[3*i+2];
      for(let i=0;i<src.count;i++){
        const key=k(i),sum=normals.get(key)||new T.Vector3();
        normals.set(key,sum.add(new T.Vector3().fromBufferAttribute(src,i)));
      }
      for(let i=0;i<src.count;i++){
        const normal=new T.Vector3().fromBufferAttribute(src,i);
        normal.lerp(normals.get(k(i)).normalize(),.39).normalize();
        src.setXYZ(i,normal.x,normal.y,normal.z);
      }
    }
    const m=new T.Mesh(g,mat);m.name=name;
    m.castShadow=m.receiveShadow=true;
    return m;
  }
}
