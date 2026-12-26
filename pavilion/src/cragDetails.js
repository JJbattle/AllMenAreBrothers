// Plates in elevation rather than piles of tapered cylinders. On the north
// wall u runs east and depth runs north; on the east wall u runs south.
// Profiles wind counter-clockwise in (u, elevation) and overlap behind the lip.
export function cragDetails({crags,ground,grass,mul,random}){
  const saved=crags.strata;
  // Follow the setback on both sides of the diagonal stone route.
  const north=(u,z,d)=>[u,d+.54,z],east=(u,z,d)=>[d+2.82-.16*u,35.1-u,z];
  const chalk=0xf5ead8,ash=0xe1e4dc,blue=0xc3d2d5,ochre=0xd8c7b1;
  function plate(project,pigment,vein,depth,outline){
    const count=outline.length;
    const floor=project===east||project===north?3:1.5;
    const [u,z,d]=outline.reduce((r,p)=>r.map((x,k)=>x+p[k]/count),[0,0,0]);
    crags.strata=[random()*.82,pigment===blue?.12:.54+random()*.34,vein];
    const core=project(u,z,d),face=[],lip=[],back=[],tones=[];
    for(const [x,y,b] of outline){
      const bevel=.052+.088*random();
      face.push(project(x+(u-x)*bevel,y+(z-y)*bevel,b));
      lip.push(project(x,y,b+depth*(.08+.11*random())));
      back.push(project(x,y,b+depth));
      const damp=Math.max(0,Math.min(1,(floor+.95-y)*.95));
      tones.push(mul(pigment,(1.04+.11*random())*(1-.34*damp)));
    }
    const mid=mul(pigment,1.02),shadow=mul(pigment,.51);
    for(let i=0;i<count;i++){
      const j=(i+1)%count;
      // A sunlit broken crest and a narrow shadow beneath each break.
      const light=outline[i][0]>outline[j][0]?1.13:.79;
      const rim=mul(pigment,light);
      crags.face([core,face[i],face[j]],[mid,tones[i],tones[j]]);
      crags.face([face[i],lip[i],lip[j],face[j]],[tones[i],rim,rim,tones[j]]);
      crags.face([lip[i],back[i],back[j],lip[j]],[rim,shadow,shadow,rim]);
      crags.face([project(u,z,d+depth),back[j],back[i]],shadow);
    }
  }

  // One pale tilted outcrop, its broken crest dropping sharply towards the
  // lamp. The bluish split descending to the right is a separate face.
  plate(north,ash,-.44,2.18,[
    [6.89,2.69,36.34],[11.38,2.68,36.26],[11.46,5.34,36.6],[11.26,6.64,36.82],
    [10.68,7.39,37.04],[9.83,7.63,37.22],[8.96,6.79,36.94],[7.12,4.06,36.61]]);
  plate(north,chalk,-.63,1.09,[
    [6.86,3.15,36.09],[7.86,3.3,35.82],[9.38,5.17,35.92],[10.63,7.2,36.52],
    [10.39,7.63,36.82],[9.71,7.76,37.08],[8.98,7.13,36.79],[7.24,4.71,36.19]]);
  plate(north,blue,-.24,.95,[
    [7.69,2.78,35.89],[10.42,2.82,35.82],[11.24,5.8,36.19],
    [10.89,6.97,36.38],[10.61,6.78,36.29],[9.49,5.03,35.96]]);
  plate(north,ash,-.55,.8,[
    [7.77,2.86,35.69],[9.26,2.74,35.63],[10.34,5.06,35.9],
    [10.53,6.34,36.2],[10.27,6.24,36.1],[8.46,3.95,35.64]]);
  plate(north,ochre,-.29,.78,[
    [9.17,2.7,35.73],[11.36,2.67,35.95],[11.42,4.04,36.05],
    [10.97,4.98,36.06],[10.26,4.68,35.87]]);
  plate(north,blue,-.69,.58,[
    [6.93,2.76,35.85],[7.34,2.71,35.68],[8.27,4.25,35.77],
    [8.55,5.63,35.92],[8.22,5.48,35.89],[7.19,4.33,35.72]]);
  plate(north,ash,-.62,.52,[
    [9.35,2.78,35.57],[10.52,2.83,35.59],[10.84,3.64,35.77],
    [10.49,3.83,35.81],[9.68,3.48,35.62]]);

  // The opposing wall weathers into ledges dipping towards the approach.
  // Their lips project from the backing rock by different amounts.
  plate(east,ash,.43,1.95,[
    [.02,3.27,15.59],[3.78,2.76,15.69],[4.12,4.82,15.93],
    [3.81,6.14,16.09],[1.46,6.74,16.22],[.36,6.55,16.01]]);
  plate(east,ochre,.52,1.1,[
    [.27,5.27,15.48],[1.62,5.29,15.69],[2.17,5.08,15.72],[3.79,4.82,15.82],
    [4.17,5.16,16.08],[3.1,5.75,16.11],[2.32,6.03,15.9],[1.46,6.11,15.78],[.69,6.33,15.73]]);
  plate(east,blue,-.62,1.42,[
    [1.54,5.21,15.6],[2.45,4.86,15.52],[3.27,5.45,15.74],
    [3.78,6.56,16.35],[2.82,6.45,16.02],[2.72,6.15,15.81]]);
  plate(east,ash,-.48,1.18,[
    [2.31,3.02,15.23],[3.54,2.9,15.27],[4.04,3.72,15.4],[4.09,4.8,15.61],
    [3.71,5.08,15.73],[2.94,4.45,15.31]]);
  plate(east,blue,.38,.84,[
    [.06,2.78,15.33],[1.51,2.82,15.11],[1.37,3.28,15.08],[1.21,3.86,15.12],
    [.72,4.44,15.31],[.42,4.59,15.57]]);
  plate(east,blue,.32,1.16,[
    [.03,4.47,15.4],[1.17,4.31,15.22],[3.55,3.99,15.59],[3.93,4.31,15.68],
    [3.46,4.74,15.77],[1.04,5.16,15.47],[.11,5.03,15.48]]);
  plate(east,chalk,.41,1.05,[
    [.49,4.06,15.19],[2.67,3.57,15.2],[3.98,3.62,15.38],[3.63,3.95,15.35],
    [2.72,4.05,15.26],[.63,4.47,15.15]]);
  plate(east,ash,.26,1.13,[
    [.19,2.68,15.38],[3.99,2.75,15.22],[4.11,3.39,15.34],
    [1.36,3.95,15.11],[.47,3.86,15.22]]);

  // Broken ledges on the shaded approach. The west strip follows a
  // northward cut, the east strip faces it at the next bend.
  const west=(u,z,d)=>[3.32+.14*u-d,19.22+u,z];
  const gorge=(u,z,d)=>[7.99-.35*u+d,19.52-u,z];
  plate(west,blue,.15,1.42,[
    [0,1.26,.47],[2.16,1.22,.18],[3.37,1.39,.09],[3.59,2.74,.06],
    [3.41,3.41,.27],[2.1,3.95,.44],[.46,3.46,.53],[.26,3.04,.27]]);
  plate(west,ash,.29,1.21,[
    [.07,2.76,.31],[1.27,2.6,.16],[2.53,2.82,.06],[3.39,2.94,.14],[3.58,3.27,.24],
    [2.93,3.48,.44],[1.4,3.2,.28],[.3,3.28,.46]]);
  plate(west,ochre,.18,.84,[
    [.39,1.32,.15],[1.52,1.25,-.06],[2.56,1.82,.02],[2.99,2.23,.22],
    [1.71,2.07,.13],[1.54,2.23,.12],[.73,2.24,.21]]);
  plate(gorge,chalk,-.38,1.84,[
    [.08,1.23,.19],[2.13,1.24,.08],[3.09,1.98,.37],[3.44,3.19,.46],
    [3.38,4.63,.57],[2.63,4.84,.73],[1.54,3.65,.22],[.29,2.32,.23]]);
  plate(gorge,blue,-.44,1.13,[
    [.63,1.24,.08],[2.64,1.4,.06],[3.23,2.54,.03],[3.37,3.24,.14],
    [2.87,3.56,.15],[1.79,2.24,.01]]);
  plate(gorge,ash,-.24,.62,[
    [1.68,1.29,.02],[2.3,1.36,-.04],[2.93,1.79,-.04],[3.23,2.39,-.025],
    [2.73,2.16,.04],[2.38,1.92,.03]]);

  ground.stain(9.11,36.53,2.56,.94,.82);
  ground.stain(18.01,32.84,.98,2.68,.87);
  for(const [x,n,h] of [[7.03,36.28,.48],[8.04,36.14,.31],[10.95,36.42,.43],
    [17.58,33.7,.34],[17.32,32.51,.24],[17.07,31.14,.37]])grass(x,n,2.95,h);
  // Needle grass between the foot of the slabs and the dirt.
  for(const [x,n,h] of [[17.56,33.46,3],[17.45,32.76,3],[17.81,34.87,3],
    [3.53,20.49,1.5],[7.13,16.92,1.5],[7.56,18.21,1.5],[7.19,36.19,3]]){
    for(let i=0;i<4;i++)grass(x+random()*.12,n+random()*.21-.12,h-.063,.13+random()*.23);
  }
  // A shallow shelf beneath the right-hand pine at the widened bend.
  plate(gorge,ash,.34,1.42,[
    [3.48,1.24,.58],[4.95,1.22,.71],[5.15,1.73,.86],[4.72,2.16,.72],
    [4.19,2.26,.63],[3.76,2.04,.72]]);
  crags.strata=saved;
}
