import * as T from 'three';

// Linear masks for a 5 m section of cliff. UV +Y is up. R is the wash
// left by the side of the brush, G the split dark point, B the damp paper.
export function brushAtlas(){
  const size=768;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  const image=ctx.createImageData(size,size),data=image.data;
  let seed=81063;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const sat=x=>Math.min(1,Math.max(0,x));
  const ease=x=>x*x*(3-2*x);

  // Periodic value noise. Each octave has zero mean so pigment shifts
  // neither lighter nor darker when the texture is minified.
  const paper=new Float32Array(size*size);
  for(const [n,amplitude] of [[4,.53],[9,.29],[23,.18],[57,.12],[143,.085],[340,.062]]){
    const lattice=Float32Array.from({length:n*n},random);
    const mean=lattice.reduce((sum,x)=>sum+x,0)/lattice.length;
    for(let y=0,k=0;y<size;y++){
      const fy=y*n/size,j=Math.floor(fy),v=ease(fy-j),row=n*j,next=n*((j+1)%n);
      for(let x=0;x<size;x++,k++){
        const fx=x*n/size,i=Math.floor(fx),u=ease(fx-i),r=(i+1)%n;
        const a=lattice[row+i]*(1-u)+lattice[row+r]*u;
        const b=lattice[next+i]*(1-u)+lattice[next+r]*u;
        paper[k]+=(a+(b-a)*v-mean)*amplitude;
      }
    }
  }
  for(let i=0;i<paper.length;i++){
    data[i*4+2]=(paper[i]+.5)*255;
    data[i*4+3]=255;
  }

  // Press down obliquely, turn once, lift into a few separate bristles.
  // The broken dark lip follows the same bend as the much wider pale stroke.
  function cut(x,y,angle,len,width,wash,ink){
    const c=Math.cos(angle),s=Math.sin(angle);
    const bend=(random()-.42)*.88,k=.24+random()*.49;
    const phase=random()*6,split=2.6+random()*3.3;
    const span=Math.ceil(width*1.35+2);
    const left=Math.floor(Math.min(x,x+c*len))-span,right=Math.max(x,x+c*len)+span;
    const top=Math.floor(Math.min(y,y+s*len))-span,bottom=Math.max(y,y+s*len)+span;
    for(let j=top;j<=bottom;j++){
      const row=((j+size)%size)*size,detail=((j+size)*7%size)*size;
      for(let i=left;i<=right;i++){
        const t=((i-x)*c+(j-y)*s)/len;
        if(t<0||t>1)continue;
        const p=row+(i+size)%size;
        // Use wrapped texels for both the profile and the pigment.
        const wet=paper[p],tooth=paper[detail+(i+size)*7%size];
        const ridge=bend*Math.min(t/k,(1-t)/(1-k));
        const w=((j-y)*c-(i-x)*s)/width-ridge+.24*wet+.28*tooth;
        if(w<-.15||w>1.45)continue;
        const fibre=Math.sin((w*split+.08*t)*6.283+phase);
        const head=t-.13-.075*fibre+.18*w-.26*w*w+.5*tooth;
        const pressure=(1+.4*wet+1.2*tooth)*(1-t);
        const edge=sat(1-Math.abs(w)*12);
        const side=sat(6*w)*sat(8*(pressure-w))*sat(12*head);
        const load=sat(1.25-1.23*t+.65*wet+1.09*tooth+.27*fibre);
        const light=wash*load*(.84*side+.45*edge);
        const dark=ink*sat(2.5*load-1.05)*sat(t*30)*edge*sat(.88+tooth*4);
        data[4*p]+=(255-data[4*p])*light;
        data[4*p+1]+=(255-data[4*p+1])*dark;
      }
    }
  }
  // Leave broad, undisturbed planes of paper between clustered cuts.
  for(let i=0;i<19;i++){
    const x=random()*size,y=random()*size,angle=1.93+random()*.68;
    const len=95+random()**2*194,width=len*(.15+.22*random());
    const dark=random()<.56;
    cut(x,y,angle,len,width,.52+random()*.41,dark ? .94 : .21);
    const n=3+Math.floor(random()*5);
    for(let j=0;j<n;j++){
      const u=(random()-.26)*len,v=(random()-.43)*width*2;
      cut(x+Math.cos(angle)*u-Math.sin(angle)*v,y+Math.sin(angle)*u+Math.cos(angle)*v,
        angle+(random()-.5)*.58,len*(.11+random()*.68),2+width*random()**2*.56,
        .35+random()*.56,dark&&j<2 ? .72 : .13);
    }
  }
  ctx.putImageData(image,0,0);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.NoColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.generateMipmaps=true;
  texture.minFilter=T.LinearMipmapLinearFilter;
  return texture;
}
