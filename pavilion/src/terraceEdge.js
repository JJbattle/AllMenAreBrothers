// Coordinates in the same east/north frame as the training floor. Keep the
// mouths of both stairs clear. Each successive course wraps further round
// the spur, down to the stone footing below the pavilion.
import {soilHeight} from './soil.js';

export function terraceEdge({crags,earth,paving,grass,mul,ground,random}){
  const {cos,sin}=Math;
  const between=(a,b)=>a+(b-a)*random();
  const saved=crags.strata;
  crags.strata=[.48,.43,-.32];

  // An uneven earthen lip extends the level patch. On the south side
  // it meets the actual last row of the floor, behind the projecting rock.
  function lip(points){
    const top=mul(0xf3e7dc,1.03),clay=mul(0xcdc3af,.86),slate=mul(0xb9bcb3,.69);
    let prev;
    for(const [x,n,u,v,h] of points){
      const dx=u-x,dn=v-n;
      const section=[[x,n,0],[u,v,h],[u+dx*.24,v+dn*.24,h-.31],[u+dx*.41,v+dn*.41,-1.78]];
      if(prev){
        for(let i=0;i<3;i++){
          const a=[top,clay,slate][i],b=[clay,slate,slate][i];
          const dst=i?crags:earth;
          dst.face([prev[i],prev[i+1],section[i+1],section[i]],[a,b,b,a]);
        }
      }
      prev=section;
    }
  }
  lip([[-3.48,-5,-3.46,-5.06,-.015],[-3.12,-5,-3.21,-5.52,.036],
    [-2.71,-5,-2.89,-5.93,.072],[-2.14,-5,-2.36,-6.12,.092],
    [-1.34,-5,-1.52,-6.18,.034],[-.37,-5,-.4,-5.77,-.022],
    [.31,-5,.42,-5.5,.018],[.94,-5,.98,-5.34,.093],[1.68,-5,1.57,-5.51,.065],
    [2.6,-5,2.32,-5.98,-.052],[3.48,-5,3.36,-6.31,.015],[4.45,-5,4.4,-6.21,.124],
    [5.32,-5,5.5,-5.89,.14],[6.7,-5,6.85,-5.62,.2],[7.5,-5,7.72,-5.26,.11]]);
  lip([[4.5,6,4.51,6.16,-.02],[3.8,6,3.91,6.4,.06],[2.5,6,2.56,6.63,.022],
    [1.12,6,1.21,6.98,.19],[.07,6,.18,6.94,.075],[-1.06,6,-1.21,6.45,.011],
    [-2.74,6,-2.68,6.71,.036],[-3.54,6,-3.41,7.2,.16],[-4.7,6,-4.93,7.13,.042],
    [-5.71,6,-5.94,6.77,.013],[-7,6,-7.23,6.26,.002]]);
  lip([[-7,6,-7.23,6.26,.002],[-7,4.87,-7.55,4.93,.085],[-7,3.7,-7.2,3.57,.029],
    [-7,2.26,-7.34,2.38,.042],[-7,.5,-7.67,.19,-.02],[-7,-.94,-7.74,-1.09,.04],
    [-7,-2.88,-7.26,-2.78,.12],[-7,-4.26,-7.33,-4.06,.06],[-7,-5,-7.1,-5.1,.025]]);

  // Projecting beds with a long sunlit plane and a steep broken heel.
  // The last corner of the terrace disappears under a diagonal outcrop.
  function ledge(x,n,w,d,z,rise,a,shade=1){
    const c=cos(a),s=sin(a),u=between(.77,1.03);
    const shape=[[-1,-.1],[-.64,-.92],[.33,-1],[.88,-.66],[1,.14],[.49,.91],[-.65,.73]];
    const course=(k,b,offset)=>shape.map(([p,q],i)=>{
      const along=p*w*k+offset,across=q*d*k;
      const h=z+b+rise*(p*.54+q*.31+(i===4?.16:0));
      return [x+c*along-s*across,n+s*along+c*across,h];
    });
    const bottom=course(1.19,-2.1-rise,-.2*w),edge=course(1,-.07-rise*.4,0);
    const head=course(.74,0,w*.11),tint=mul(0xe9e6df,shade*u);
    const rim=mul(0xdedcd4,shade*.90),ink=mul(0x9babb2,.68);
    crags.connect(bottom,edge,[ink,ink,rim,rim]);
    crags.connect(edge,head,[rim,rim,tint,tint]);
    crags.face(head,tint);
    ground.stain(x,n,w*1.36,d*1.46,.77,'0,255,255',a);
  }
  for(const rock of [
    // Inside of the switchback, then two uneven groups along the drop.
    [-3.16,-5.42,.58,.39,.12,.11,-.92],[-2.68,-5.97,.95,.55,.44,.29,-.67],
    [-1.69,-6.1,1.15,.84,.49,.35,-.27],[-1.13,-5.68,.67,.39,.16,.21,-.34],
    [-.78,-6.12,1.23,.62,.24,.29,-.19],[.73,-5.55,.74,.58,.19,.17,.35],
    [1.63,-5.55,1.09,.51,.29,.32,-.58],[2.16,-6.04,.81,.44,.08,.24,-.55],
    [3.11,-6.44,.92,.67,.09,.2,.22],[4.56,-6.19,1.34,.65,.28,.26,.46],
    [5.83,-5.61,1.49,.87,.79,.63,.51],[6.81,-4.8,1.28,.84,1.32,.92,.98],
    [7.22,-3.68,1.51,.6,.85,.55,.98],[6.17,-4.59,1.08,.59,.34,.33,.71],
    [5.51,-4.9,.78,.45,.16,.17,.33],[7.59,-2.48,.86,.63,.32,.42,.92],
    // Widely spaced lookouts along the western rim, backed by the lower pines.
    [-7.23,-4.71,.99,.51,.2,.27,1.18],[-7.45,-3.19,1.16,.65,.41,.28,1.21],
    [-7.29,-2.46,.81,.75,.2,.23,1.79],[-7.64,.46,1.4,.73,.26,.24,1.37],
    [-7.22,1.39,.83,.51,.16,.2,1.03],[-7.14,3.82,1.04,.46,.18,.17,1.46],
    [-7.38,5.27,1.39,.71,.36,.49,1.35],[-6.12,6.7,1.28,.76,.39,.37,.32],
    [-4.87,7.16,1.08,.77,.21,.32,.49],[-2.56,6.91,1.41,.65,.25,.29,-.51],
    [-1.62,6.34,.81,.54,.23,.14,.21],[-.12,6.67,.93,.77,.3,.26,.12],
    [1.35,6.51,.84,.49,.31,.34,-.26],[3.52,6.27,.81,.49,.19,.16,.27],
    // A low, tapering rib on each side of the descent. No closed kerb.
    [-7.16,-5.99,.64,.98,-.21,.29,.19],[-7.39,-7.28,.86,1.21,-.5,.31,.15],
    [-7.05,-8.69,.84,.72,-1.12,.35,-.39],[-2.87,-6.56,.56,.87,-.27,.24,-.13],
    [-2.67,-7.64,.91,.74,-.53,.34,-.66],[-3.11,-8.51,.45,.62,-1.08,.18,-.41],
    // Rock partially exposed between the old pine roots and the terrace.
    [7.86,4.22,.62,.39,.35,.23,1.14],[7.82,3.43,.71,.34,.24,.23,1.32],
    [7.65,2.05,.87,.36,.16,.29,1.23],[7.57,1.52,.33,.27,.11,.16,.77]
  ])ledge(...rock);

  // Granite showing through the soil in isolated patches. These plates
  // are buried on one side; there is no continuous line round the floor.
  function flake(x,n,w,d,a,h){
    const c=cos(a),s=sin(a);
    const face=[[-.93,-.18],[-.7,-.87],[.04,-1],[.97,-.34],[.79,.52],[.34,.87],[-.72,.71]]
      .map(([u,v])=>[x+u*w*c-v*d*s,n+u*w*s+v*d*c,soilHeight(x,n)+h+.024*u+.011*v]);
    const rim=face.map(([u,v,z])=>[x+(u-x)*1.06,n+(v-n)*1.06,z-.022]);
    const ash=mul(0xe3e1d6,between(.81,1.06));
    paving.connect(rim.map(([u,v,z])=>[u,v,z-.16]),rim,mul(0xaaa391,.74));
    paving.connect(rim,face,ash);
    paving.face(face,ash);
    ground.stain(x,n,w*1.5,d*1.5,.59,'0,255,255',a);
  }
  for(const p of [[-6.38,-3.72,.83,.47,1.2,.029],[-5.89,-4.68,.64,.43,.58,.015],
    [-4.47,-4.87,.91,.45,-.18,.024],[-3.63,-4.27,.49,.44,.68,.013],
    [-2.98,-4.72,.53,.26,.35,.044],[-1.94,-4.46,.78,.29,-.39,.009],
    [.38,-4.88,.51,.39,-.28,.021],[1.29,-4.58,.64,.33,.41,.007],
    [3.4,-5.46,1.23,.49,.29,.028],[4.91,-4.66,.82,.51,.43,.03],[6.12,-3.71,.9,.56,.72,.046],
    [-6.53,.38,.75,.53,.95,.022],[-6.64,1.56,.84,.4,1.27,.021],[-6.69,4.13,1.04,.59,.98,.012],
    [-5.65,5.62,1.06,.4,-.2,.027],[-3.27,5.93,.69,.48,-.65,.021],
    [.96,5.74,.88,.31,.21,.04],[3.89,5.46,.63,.45,.23,.026],
    [4.81,5.58,.65,.38,-.26,.023],[5.9,5.86,.76,.29,.09,.018],[7.1,5.68,.58,.47,.35,.025]
  ])flake(...p);
  for(const [x,n,scale] of [[-3.18,-5.06,.75],[-2.19,-5.31,.94],[-1.7,-5.46,.63],
    [.51,-4.99,.65],[1.64,-5.01,.46],[2.06,-5.21,.76],[4.39,-5.52,.69],
    [5.18,-4.85,1],[6.31,-3.94,.77],[6.72,-3.22,.87],[-6.6,-4.18,.55],
    [-6.61,-2.67,.92],[-6.9,.46,.72],[-6.58,3.84,.48],[-6.64,4.74,.78],
    [-5.67,5.81,.43],[-2.96,5.77,.52],[-1.63,5.93,.67],[.19,6.27,.69],
    [1.39,5.83,.84],[3.56,5.94,.8],[4.25,6.1,.48],[7.43,5.64,.68],
    [7.31,4.17,.62],[7.27,3.65,.59],[7.38,1.84,.65],[7.38,1.33,.34]]){
    const a=between(-.84,.45);
    ground.stain(x,n,.96*scale,.44*scale,.63,'255,0,255',a);
    for(let i=0;i<11;i++){
      const u=x+between(-.54,.56)*scale,v=n+between(-.25,.21)*scale;
      if((u< -7&&v< -5)||(u< -3.48&&u> -6.5&&v< -5))continue;
      grass(u,v,soilHeight(u,v)-.025,scale*between(.13,.71));
    }
    for(let i=0;i<4;i++){
      const u=x+between(-.73,.74)*scale,v=n+between(-.41,.34)*scale;
      flake(u,v,between(.08,.26)*scale,between(.068,.19)*scale,a,between(.003,.034));
    }
  }
  crags.strata=saved;
}
