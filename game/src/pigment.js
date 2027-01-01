import * as T from 'three'

// Pigment baked once into a seamless tile. Red = absorbed wash, green = exposed
// clay, blue = underdrawing. The coordinates travel with the rig, not the screen.
function abrasion(){
  const N=512, buffer=new Uint8Array(N*N*4)
  let seed=141
  const rand=()=>((seed=Math.imul(1103515245,seed)+12345>>>0)/4294967296)
  const field=Float32Array.from({length:256*256},rand)
  function noise(x,y,period){
    const a=Math.floor(x),b=Math.floor(y),mask=period-1
    x-=a;y-=b;x=x*x*(3-2*x);y=y*y*(3-2*y)
    const lo=(b&mask)*256,hi=(b+1&mask)*256,left=a&mask,right=a+1&mask
    return (field[lo+left]*(1-x)+field[lo+right]*x)*(1-y)+(field[hi+left]*(1-x)+field[hi+right]*x)*y
  }
  for(let i=0,j=0;i<N*N;i++,j+=4){
    const u=(i%N)/N,v=(i>>9)/N
    const f=k=>noise(u*k,v*k,k)
    const wide=f(8),mid=f(32),rough=f(64),pits=f(256)
    const run=noise(u*128+wide*5+mid+v*16,v*16+rough*.6,16)
    const v1=.46*wide+.28*mid+.14*rough+.12*pits
    const chip=.51*wide+.23*mid+.17*rough+.09*pits+.07*(rand()-.5)
    buffer[j]=Math.min(255,Math.max(0,46+v1*216+run*51+rand()*27))
    buffer[j+1]=Math.min(255,Math.max(0,(chip-.738)*2200))
    buffer[j+2]=Math.min(255,Math.max(0,(.13-run)*1450+(.19-mid)*400))
    buffer[j+3]=255
  }
  const map=new T.DataTexture(buffer,N,N)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}
let tile
export function glaze(mat,guardian=false){
  if(!tile)tile=abrasion()
  mat.map=tile
  mat.customProgramCacheKey=()=>guardian?'flaked-clay-2':'dyed-cloth-2'
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','').replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 wash=texture2D(map,vMapUv*0.48).rgb;
      float grain=texture2D(map,vMapUv*1.86).r;
      vec3 under=diffuseColor.rgb;
      float edge=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
      float tint=smoothstep(.74,1.,edge);
      float darken=clamp(.53+wash.r*.48+grain*.123-wash.b*.24-tint*.36,.34,1.19);
      diffuseColor.rgb=under*darken;
      ${guardian?`
        float value=dot(under,vec3(.31,.56,.13));
        float clay=smoothstep(.029,.16,value);
        float loss=clamp(wash.g*.84+max(0.,grain-.84)*.91,0.,.8)*clay;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.275,.144)*darken,loss);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.04,.025,.018),wash.b*.21);
      `:''}
    `)
  }
  return mat
}

// A single sculpted headpiece with an upturned bronze edge, loose locks,
// brow tufts and a pair of flared protective ears.
export function guardianCrown(g,p){
  const {loft,oval,stroke,band}=g
  const {red,coat,trim}=p, ink=0x261f1b, gold=0xc49757
  const gem=red?0x537a70:0x963a26
  loft(ink,[[.026,.118,.112,-.009],[.072,.133,.133,-.01],[.115,.107,.113,-.014],[.156,.081,.082,-.024]],26,.046)
  band(coat,.075,.135,.129,.036)
  for(let j=0;j<12;j++){
    const a=j*Math.PI/6
    const h=.139+.022*Math.cos(a*4)+.02*(1+Math.cos(a))
    const pt=(d,y,r)=>[Math.sin(a+d)*r,y,Math.cos(a+d)*r]
    stroke(gold,[pt(-.26,.11,.131),pt(-.127,h-.024,.142),pt(0,h,.142),pt(.127,h-.024,.142),pt(.26,.11,.131)],[.005,.009,.006,.009,.005],6)
    stroke(coat,[pt(0,.106,.132),pt(0,h-.025,.133),pt(0,h-.003,.139)],[.032,.023,.001],8)
    oval(trim,...pt(0,.094,.14),.006,.007,.006,6,4)
  }
  oval(gold,0,.14,.145,.031,.045,.012,12)
  oval(gem,0,.14,.155,.019,.027,.008,10)
  for(const s of [-1,1]){
    const pts=arr=>arr.map(([x,y,z])=>[s*x,y,z])
    stroke(gold,pts([[.104,.084,0],[.14,.101,0],[.173,.151,-.03],[.168,.185,-.04],[.196,.223,-.06]]),[.016,.027,.019,.011,.001],7)
    stroke(ink,pts([[.085,.029,.074],[.123,.042,.056],[.14,.071,.022],[.157,.065,.0]]),[.013,.017,.015,.001])
    stroke(ink,pts([[.011,.012,.118],[.041,.025,.121],[.069,.044,.108],[.091,.045,.085],[.11,.073,.074]]),[.005,.014,.016,.011,.001])
    stroke(ink,pts([[.018,-.046,.132],[.045,-.044,.124],[.072,-.058,.108],[.097,-.054,.088],[.098,-.036,.079]]),[.002,.007,.009,.005,.001])
    stroke(ink,pts([[.023,-.046,.128],[.047,-.051,.12],[.08,-.079,.105],[.092,-.095,.087]]),[.002,.007,.007,.001])
    oval(0xe3bf82,.052*s,.001,.109,.023,.012,.007)
    oval(ink,.047*s,.0,.115,.009,.011,.005,9,5)
    oval(0xf7ecc7,.046*s,.005,.12,.0026,.0026,.0015,6,4)
    for(let i=0;i<3;i++){
      const d=i*.012
      stroke(ink,pts([[.102,.02,.037],[.13+d,.007,-.042],[.126+d,-.034,-.071],[.134+d,-.047,-.044],[.138+d,-.031,-.03]]),[.015,.018,.015,.011,.001],7)
    }
    stroke(gold,pts([[.122,-.041,.008],[.146,-.066,.012],[.118,-.095,.033],[.103,-.069,.041],[.122,-.041,.008]]),.006,7)
  }
}

export function guardianLeg(g,p){
  const {loft,band,stroke,oval}=g
  const {coat,trim}=p
  loft(coat,[[-.349,.086,.088],[-.276,.099,.1],[-.189,.112,.119],[-.076,.111,.12],[-.057,.097,.105]],16,.016)
  for(const y of [-.35,-.3,-.103])band(trim,y,.09+(y+.35)*.105,.092+(y+.35)*.122,.01)
  for(const s of [-1,1])stroke(trim,[[.051*s,-.101,.105],[.077*s,-.151,.088],[.061*s,-.204,.106],[.014*s,-.259,.11],[0,-.316,.093]],[.012,.008,.008,.005,.002])
  oval(trim,0,-.146,.119,.037,.045,.01)
  oval(p.red?0x4a7465:0x983920,0,-.146,.129,.022,.028,.008)
}
