import * as T from 'three';

// A tileable relief map baked at startup. RG = two signed normal components,
// B = shadow in recessed strokes, A = broad wash. No screen-space sampling.
export function stoneRelief(){
  const side=384, count=side*side;
  const heights=new Float32Array(count), washes=new Float32Array(count);
  let seed=34017;
  function next(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  // Piecewise linear interpolation keeps breaks and shelves visible. The coarser
  // octaves are elongated along bedding, the smallest ones form a stone grain.
  for(const [nx,ny,weight] of [[4,7,.56],[9,16,.30],[21,38,.18],[52,94,.115],[133,161,.073],[384,384,.037]]){
    const grid=Float32Array.from({length:nx*ny},next);
    for(let y=0,p=0;y<side;y++){
      const fy=y*ny/side,iy=Math.floor(fy),v=fy-iy;
      const row=iy*nx, down=((iy+1)%ny)*nx;
      for(let x=0;x<side;x++,p++){
        const fx=x*nx/side,ix=Math.floor(fx),u=fx-ix,j=(ix+1)%nx;
        const l=grid[row+ix],r=grid[row+j],a=grid[down+ix],b=grid[down+j];
        const z=u+v<1? l+(r-l)*u+(a-l)*v : b+(a-b)*(1-u)+(r-b)*(1-v);
        heights[p]+=weight*(z-.48);
        if(nx<52)washes[p]+=weight*z;
      }
    }
  }
  // Split dry brush tips and little chips rather than a continuous granite grain.
  const at=(x,y)=>((y+side)%side)*side+(x+side)%side;
  for(let i=0;i<1700;i++){
    const x=next()*side,y=next()*side,len=next()**3*17+1,k=next()*.24-.15;
    for(let j=0;j<len;j++){
      const u=Math.floor(x+j),v=Math.floor(y+j*k+next()*.8),a=next()*.125;
      heights[at(u,v)]-=a;heights[at(u,v+1)]+=a*.45;
    }
  }
  const data=new Uint8ClampedArray(count*4);
  for(let y=0,p=0;y<side;y++)for(let x=0;x<side;x++,p++){
    const a=heights[at(x-1,y)],b=heights[at(x+1,y)];
    const c=heights[at(x,y-1)],d=heights[at(x,y+1)];
    const X=(a-b)*4,Y=(c-d)*4,inv=127/Math.hypot(X,Y,1);
    data[4*p]=128+X*inv;data[4*p+1]=128+Y*inv;
    data[4*p+2]=255-1270*Math.max(0,(a+b+c+d)*.25-heights[p]);
    data[4*p+3]=128+430*(washes[p]-.52);
  }
  const tex=new T.DataTexture(new Uint8Array(data.buffer),side,side,T.RGBAFormat);
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}
