import {markSkin} from './flower.js';
import * as T from 'three';

// Local space follows the GLB: Y up, +Z forward, +X is the actor's left.
// The controller owns travel. Clip time is sampled from the action clock so
// hit stop, slow motion and the interrupted third punch stop the body too.
const clamp = x => Math.max(0, Math.min(1, x));
const ease = (a, b, x) => T.MathUtils.smoothstep(x, a, b);
const rad = Math.PI / 180;
const vec = xyz => new T.Vector3(...xyz);
const rot = ([yaw, pitch, roll]) =>
  new T.Quaternion().setFromEuler(new T.Euler(pitch*rad, yaw*rad, roll*rad, 'YXZ'));
const zero = [0,0,0];
const fist = {R: [-.012,-.104,.044], L: [.012,-.104,.044]};
// A shaft rests in the hollow behind the first joints of the fingers.
const staffGrip = {R:[.039,-.101,.043], L:[-.039,-.101,.043]};
const remap = (u, pivot, hit, end) =>
  u < pivot ? hit * u/pivot : hit + (end-hit)*(u-pivot)/(1-pivot);

// Arm/leg solver for this particular rig, using the same hinge planes as
// motion.py. Align bind and target bases instead of choosing a wrist roll
// from Euler angles. The fist is the end effector, not the wrist.
function basis(axis, normal) {
  const x = axis.clone().normalize();
  const z = normal.clone().normalize();
  const y = new T.Vector3().crossVectors(z, x).normalize();
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}
function chain(upper, lower, tip, offset) {
  const a = lower.position.clone(), b = tip.position.clone().add(vec(offset));
  const first = a.length(), second = b.length();
  const normal = new T.Vector3().crossVectors(a,b);
  const qa = basis(a,normal).invert(), qb = basis(b,normal).invert();
  const max = first + second - .002;
  return function solve(parent, delta, pole, tipRotation, soft=.07) {
    let d = delta.length();
    if (!tipRotation && d>max-soft) d=max-soft*Math.exp(-(d-max+soft)/soft);
    d = T.MathUtils.clamp(d, Math.abs(first-second)+.022, max);
    const dir = delta.normalize();
    const outward = pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const hinge = new T.Vector3().crossVectors(outward, dir);
    const u = (first*first + d*d - second*second) / (2*d);
    const joint = outward.multiplyScalar(Math.sqrt(Math.max(0,first*first-u*u))).addScaledVector(dir,u);
    const start = basis(joint, hinge).multiply(qa);
    const end = basis(dir.multiplyScalar(d).sub(joint), hinge).multiply(qb);
    upper.quaternion.copy(parent).invert().multiply(start);
    lower.quaternion.copy(start).invert().multiply(end);
    if (tipRotation) tip.quaternion.copy(end).invert().multiply(tipRotation);
    else tip.quaternion.identity();
  };
}

// Unit interval stage directions. Fist targets and ankles are in actor space.
const relaxed = {
  hip:[-.035,.86,-.018], belt:[-6,0,2], chest:[-13,-2,5], head:[2,-6,-4],
  R:[-.59,.92,.1], L:[.46,1.02,.34], RC:zero, LC:zero,
  RE:[-.9,-.9,-.65], LE:[.9,-.9,-.65], grip:[.32,.24],
  rk:[-.44,0,1],
  r:[-.26,.11,-.13], l:[.26,.11,.16], rf:[-8,0,0], lf:[2,0,0],
};
const at = props => ({...relaxed, ...props});
function mix(a,b,t) {
  const out = {};
  for (const key in a) out[key] = a[key].map((v,i) => v + t*(b[key][i]-v));
  return out;
}
function sample(keys,x) {
  if (x<=keys[0][0]) return keys[0][1];
  for (let i=1; i<keys.length; i++) {
    const [b, end] = keys[i];
    if (x>b) continue;
    const [a, start] = keys[i-1], t = (x-a)/(b-a);
    // Monotone cubic tangents retain momentum through intermediate keys.
    const [p, prev] = keys[i-2] || keys[i-1];
    const [n, next] = keys[i+1] || keys[i];
    const slope = (v,w) => v*w>0 ? 2*v*w/(v+w) : 0;
    const out = {};
    for (const k in start) out[k] = start[k].map((v,j)=>{
      const w = end[k][j], rate = (w-v)/(b-a);
      const m0 = p<a ? slope((v-prev[k][j])/(a-p), rate) : 0;
      const m1 = b<n ? slope(rate, (next[k][j]-w)/(n-b)) : 0;
      return v+(w-v)*t*t*(3-2*t)+(b-a)*t*(1-t)*((1-t)*m0-t*m1);
    });
    return out;
  }
  return keys[keys.length-1][1];
}

// A front kick, right sole driving horizontally. Sink onto the supporting
// leg, lead with the knee, let the hip pass through, then step down in front.
const kick = [
  [0,relaxed],
  [.16,at({hip:[.105,.775,-.055],belt:[-7,0,0],chest:[-11,9,3],head:[0,2,-2],
    R:[-.48,1.03,.32],L:[.45,1.31,.54],r:[-.25,.237,-.105],rf:[-5,25,0]})],
  [.34,at({hip:[.179,.859,.038],belt:[12,-3,-2],chest:[-11,-5,0],head:[0,7,2],
    R:[-.47,1.31,.346],L:[.424,1.423,.51],r:[-.09,.685,.414],rf:[9,-18,0],rk:[-.26,.91,.55]})],
  [.47,at({hip:[.162,.898,.173],belt:[26,-8,-3],chest:[9,-19,6],head:[-3,6,-2],
    R:[-.534,1.172,-.017],L:[.59,1.19,.398],r:[-.028,1.015,1.061],rf:[12,-84,-3],grip:[.71,.52],
    rk:[-.24,1,.1],RE:[-1,-.22,-1.3]})],
  [.545,at({hip:[.163,.885,.213],belt:[27,-10,-4],chest:[13,-21,6],head:[-2,10,-1],
    R:[-.56,1.095,-.066],L:[.602,1.074,.365],r:[-.02,1.0,1.09],rf:[12,-88,-3],
    rk:[-.24,1,.1],RE:[-1,-.22,-1.3]})],
  [.703,at({hip:[.142,.828,.148],belt:[18,-3,0],chest:[5,-3,4],head:[1,7,0],
    R:[-.485,1.167,.029],L:[.565,1.105,.473],r:[-.105,.596,.554],rf:[8,-29,0],rk:[-.26,.91,.55]})],
  [.855,at({hip:[.021,.767,.111],belt:[12,1,3],chest:[6,11,6],head:[3,3,-3],
    R:[-.479,1.036,.319],L:[.533,.94,.219],r:[-.25,.11,.348],rf:[2,0,0]})],
  [1,at({hip:[-.025,.84,.04],belt:[7,1,2],chest:[7,3,2],head:[1,-3,-3],
    r:[-.25,.11,.24],l:[.265,.11,-.098],R:[-.54,.963,.387],L:[.57,.92,.025]})],
];
// A missed kick has nothing to push back against. The leg falls out
// ahead, the knee takes the torso's weight, then the rear foot catches up.
// The keys use seconds. Keep the original approach through contact.
const missedKick = [
  [.32,kick[3][1]],
  [.39,at({hip:[.132,.864,.222],belt:[31,-6,-4],chest:[18,-13,9],head:[-3,11,-2],
    R:[-.607,1.043,-.114],L:[.658,1.088,.244],r:[-.061,.902,1.067],rf:[14,-71,-5],
    rk:[-.3,.91,.32],RE:[-1,-.23,-1.19]})],
  [.51,at({hip:[.031,.783,.249],belt:[25,7,-5],chest:[24,8,13],head:[-7,9,-2],
    R:[-.595,1.02,.428],L:[.698,1.11,.088],r:[-.159,.32,.697],rf:[5,-29,-2],
    rk:[-.47,.22,1],grip:[.36,.14]})],
  [.575,at({hip:[-.055,.719,.194],belt:[21,11,-3],chest:[27,21,11],head:[-6,14,0],
    R:[-.387,.972,.788],L:[.657,1.078,.161],r:[-.216,.11,.403],rf:[-3,-5,0],
    grip:[.28,.12]})],
  [.646,at({hip:[-.126,.627,.187],belt:[19,16,1],chest:[20,32,5],head:[-3,16,2],
    R:[-.239,.789,.919],L:[.625,.938,.407],r:[-.216,.11,.371],rf:[-4,0,0],
    l:[.229,.236,-.363],lf:[8,27,0],grip:[.19,.11]})],
  [.754,at({hip:[-.091,.711,.127],belt:[11,9,1],chest:[6,23,1],head:[-3,1,3],
    R:[-.373,.904,.749],L:[.559,.931,.572],r:[-.216,.11,.26],rf:[-4,0,0],
    l:[.253,.256,-.224],lf:[7,16,0],grip:[.21,.15]})],
  [.84,at({hip:[-.036,.77,.07],belt:[6,3,1],chest:[-8,9,3],head:[0,-4,0],
    R:[-.499,.972,.58],L:[.471,.937,.503],r:[-.216,.11,.223],rf:[-4,0,0],
    l:[.269,.11,-.109],lf:[9,0,0]})],
  [.97,kick[7][1]]
];
const wind = [
  [0,relaxed],
  [.33,at({hip:[.05,.80,-.025],belt:[6,2,-1],chest:[15,6,-7],head:[4,-4,-6],
    R:[-.402,1.14,.467], L:[.76,1.307,.324],LE:[1,-.55,-.76],grip:[.25,.67]})],
  [.71,at({hip:[.102,.826,-.06],belt:[16,-2,-1],chest:[28,-4,-4],head:[5,-6,-3],
    R:[-.32,1.12,.475], L:[.752,1.894,.095],LE:[1,-.35,-.91],LC:[2,0,14],grip:[.22,.92]})],
  [1,at({hip:[.083,.833,-.061],belt:[19,-2,-2],chest:[34,-9,3],head:[2,-5,-4],
    R:[-.362,1.053,.428], L:[.478,2.177,-.071],LE:[1,-.17,-.86],LC:[-4,0,29],grip:[.22,1]})]
];
const swingImpact = at({hip:[-.026,.778,.092],belt:[-29,2,4],chest:[-41,15,8],head:[-4,4,2],
  R:[-.445,1.073,.099],L:[.047,1.479,1.038],LE:[1,-.16,-.29],LC:[-14,0,9],grip:[.29,1]});
const swingThrough = at({hip:[-.068,.744,.067],belt:[-31,4,6],chest:[-59,19,12],head:[-6,7,4],
  R:[-.391,.958,-.105],L:[-.393,1.331,.719],LE:[1,-.39,-.3],LC:[-14,0,7],grip:[.37,1]});
function swingLoad(charge,fromStraight) {
  const pose=sample(wind,charge);
  return fromStraight ? mix(comboAnchors.punch,pose,ease(0,.305,charge)) : pose;
}
function swing(u,charge,fromStraight) {
  const start = swingLoad(charge,fromStraight);
  if (u<.31) {
    // Release always moves forward immediately, even partway through a lift.
    const t=u/.31, out=mix(start,swingImpact,t*(1.58-.58*t));
    const arc=t*(.6+.4*t);
    out.L = start.L.map((v,j)=> v+(swingImpact.L[j]-v)*arc);
    out.L[0] += (.15+.087*charge)*Math.sin(Math.PI*t);
    out.L[2] += .11*Math.sin(Math.PI*t);
    out.grip[1]=Math.min(1,start.grip[1]+2*t);
    return out;
  }
  return sample([[.31,swingImpact],[.49,swingThrough],[.74,at({hip:[-.056,.782,.04],
    chest:[-38,10,9],L:[.055,1.142,.649],R:[-.534,1.034,.082],grip:[.31,.72]})],[1,relaxed]],u);
}

// The third tap attacks with the leading (left) foot. Chamber the right
// fist under the ribs for the fourth stroke. A hold loads the standing leg,
// while the free sole stays level enough to read the impending stamp.
const chamber=at({hip:[.012,.787,.046],belt:[-13,1,2],chest:[-25,6,5],head:[-2,2,-2],
  r:[-.265,.11,-.15],l:[.23,.11,.235],R:[-.46,1.095,.134],L:[.355,1.28,.641],
  grip:[.81,.31]});
const hookSettle=at({hip:[-.061,.764,.061],belt:[-20,3,4],chest:[-39,14,8],head:[-6,6,2],
  R:[-.453,1.021,.051],L:[-.262,1.315,.68],LE:[1,-.34,-.41],grip:[.63,.98]});
const stampLoad=[
  [0,hookSettle],
  [.13,at({hip:[-.106,.721,.021],belt:[-18,5,4],chest:[-31,16,8],head:[-1,5,-1],
    R:[-.492,1.034,.088],L:[.048,1.242,.683],LE:[1,-.46,-.42],grip:[.7,.75]})],
  [.23,at({hip:[-.112,.755,-.048],belt:[-13,3,2],chest:[-24,11,7],head:[-2,4,-2],
    R:[-.521,1.105,.145],L:[.429,1.3,.617],l:[.245,.19,.232],lf:[2,8,0],grip:[.6,.28]})],
  [.64,at({hip:[-.19,.812,-.073],belt:[-17,0,5],chest:[-20,0,1],head:[0,8,-3],
    R:[-.635,1.21,.061],L:[.448,1.45,.422],l:[.149,.474,.307],lf:[4,5,0],grip:[.8,.34]})],
  [1,at({hip:[-.186,.804,-.085],belt:[-17,-3,6],chest:[-19,-4,1],head:[0,11,-2],
    R:[-.686,1.25,.042],L:[.562,1.55,.347],l:[.125,.644,.321],lf:[6,1,0],grip:[.91,.29]})]
];
const stomp=at({hip:[-.011,.71,.076],belt:[-14,4,-2],chest:[-25,17,1],head:[0,11,-2],
  R:[-.461,1.033,.076],L:[.402,1.197,.722],l:[.215,.11,.31],r:[-.265,.145,-.243],rf:[-10,9,0],
  grip:[.84,.51]});
const sunk=at({...stomp,hip:[.042,.614,.121],belt:[-17,8,-3],chest:[-31,24,-4],head:[-3,16,0],
  R:[-.431,.936,.139],L:[.406,.923,.728],grip:[.94,.37]});
function stamp(u,charge) {
  const load=sample(stampLoad,charge), heavy=charge>=.235;
  const keys=[[0,load]];
  if(!heavy) {
    keys.push([.092,sample(stampLoad,.148+charge*.8)],[.205,sample(stampLoad,.5)]);
  }
  else keys.push([.22,{...mix(load,stomp,.26),l:[.187,.11+(load.l[1]-.11)*.73,.385]}]);
  keys.push([.41,stomp],[.535,mix(stomp,sunk,heavy?1:.57)],
    [.76,{...chamber,hip:[.041,.707,.084],r:[-.254,.215,-.188],rf:[-8,19,0]}],[1,chamber]);
  return sample(keys,u);
}

// The belt starts unwinding while the shoulder is still drawn back.
// Keeping these keys in actor space leaves the lunge distance to gameplay.
const driveLoad=[
  [0,chamber],
  [.45,at({...chamber,hip:[-.06,.719,-.039],belt:[-18,1,2],chest:[-34,5,8],head:[1,0,-4],
    R:[-.491,1.06,-.031],L:[.199,1.38,.721],RC:[-7,0,-1],RE:[-1,-.38,-.94],grip:[.91,.21]})],
  [1,at({...chamber,hip:[-.12,.673,-.098],belt:[-22,2,1],chest:[-44,7,11],head:[3,1,-7],
    R:[-.532,1.035,-.194],L:[.12,1.377,.792],RC:[-9,0,-2],RE:[-1,-.3,-.98],grip:[1,.13]})]
];
const penetrate=at({hip:[.087,.75,.133],belt:[24,3,-3],chest:[39,15,-4],head:[2,2,-1],
  R:[-.018,1.335,1.179],L:[.543,1.017,.111],RC:[16,0,1],RE:[-.76,-1,-.09],
  r:[-.246,.158,-.17],rf:[-10,12,0],l:[.24,.11,.28],grip:[1,.31]});
const follow=at({...penetrate,hip:[.112,.686,.21],belt:[29,5,-3],chest:[46,23,-7],head:[5,4,-2],
  R:[.016,1.269,1.353],L:[.511,.977,-.043],r:[-.23,.21,-.133],rf:[-9,27,0]});
function drive(u,charge) {
  const loaded=charge>=.235;
  const thrust=mix(penetrate,follow,loaded?.62:.05);
  return sample([
    [0,sample(driveLoad,charge)],
    // The rear leg starts the drive. Keep the hand by the ribs while the
    // belt turns past the shoulders, then send the elbow down the line.
    [.062,mix(
      at({...chamber,hip:[-.027,.729,.022],belt:[-4,2,0],chest:[-28,9,7],
        R:[-.473,1.066,.132],L:[.299,1.307,.68],grip:[.97,.26]}),
      at({...chamber,hip:[-.083,.664,-.047],belt:[-6,3,1],chest:[-38,10,9],
        R:[-.49,1.053,-.082],L:[.19,1.316,.736],grip:[1,.18]}),charge)],
    [.135,at({...chamber,hip:[-.012,.703,.019],belt:[11,3,-2],chest:[-12,13,5],head:[0,3,-3],
      R:[-.395,1.183,.369],L:[.311,1.229,.54],RE:[-.88,-.78,-.52],grip:[1,.31]})],
    [.229,at({...chamber,hip:[.057,.707,.114],belt:[24,4,-3],chest:[11,14,1],head:[1,4,-2],
      R:[-.241,1.269,.664],L:[.415,1.159,.318],RC:[9,0,2],RE:[-.74,-1,-.27],
      grip:[1,.38]})],
    [.35,thrust],[loaded?.535:.466,loaded?follow:mix(penetrate,follow,.47)],
    [.723,at({hip:[.06,.736,.098],belt:[14,3,-2],chest:[25,11,-4],head:[3,3,0],
      R:[-.175,1.28,.811],L:[.471,1.039,.258],grip:[.89,.32]})],
    [1,relaxed]
  ],u);
}

// Link fighting strokes at the recovered guard. The lesson itself freezes at contact.
const comboAnchors = {
  punch:at({hip:[.035,.814,.058],belt:[8,2,-2],chest:[12,8,-4],head:[-3,1,-1],
    R:[-.236,1.258,.636],L:[.596,1.176,.094],grip:[.94,.69],l:[.26,.11,.23]}),
  hook:hookSettle
};

// Recover into the *next* stroke. Let the right fist lead the returning
// elbow, then keep the left arm across the body as the right leg loads.
// The loose mountain stance and the officer's guard still own idle.
const recoverStraight = [
  [.5,at({...comboAnchors.punch,hip:[.079,.747,.114],belt:[19,2,-3],chest:[36,18,-5],
    R:[.004,1.346,1.114],L:[.535,1.047,.09],RC:[12,0,2],grip:[1,.41]})],
  [.704,at({...comboAnchors.punch,hip:[.054,.753,.084],belt:[9,2,-2],chest:[19,13,-7],
    R:[-.143,1.314,.753],L:[.604,1.106,.037],RE:[-.99,-.62,-.63],grip:[.96,.55]})],
  [1,comboAnchors.punch]
];
const recoverHook = [
  [.465,at({...comboAnchors.hook,hip:[-.073,.751,.049],belt:[-28,4,5],chest:[-52,16,12],
    R:[-.475,1.129,.033],L:[-.313,1.429,.658],LE:[1,-.11,-.29],grip:[.67,1]})],
  [.678,at({...comboAnchors.hook,hip:[-.107,.722,.014],belt:[-22,5,4],chest:[-42,17,9],
    R:[-.503,1.052,.018],L:[-.214,1.192,.614],LE:[1,-.48,-.43],grip:[.71,.91]})],
  [1,comboAnchors.hook]
];
// Let the left elbow travel outside instead of dropping both hands
// between the two punches. The last third belongs to the original clip.
const drawHook = [
  [0,comboAnchors.punch],
  [.13,at({...comboAnchors.punch,hip:[.079,.766,.05],belt:[9,3,-4],chest:[18,11,-10],
    R:[-.139,1.364,.639],L:[.671,1.132,.108],LE:[1,-.32,-1],grip:[.79,.83]})],
  [.23,at({...comboAnchors.punch,hip:[.074,.716,.084],belt:[-5,2,-2],chest:[14,15,-11],
    R:[-.191,1.342,.582],L:[.806,1.164,.366],LE:[1,-.14,-.76],grip:[.69,1]})]
];

// One contact per actual finishing blow. Local +X is Lu Zhishen's left;
// his right sole hits the near shin, his left stamps the other instep.
// The action clock stops at impact. The scene clock takes over for the
// short drive through the clay and the recovery after the freeze.
const straightHit=at({...penetrate,hip:[.055,.806,.166],belt:[17,1,-2],chest:[35,13,-3],head:[-4,-10,1],
  R:[.015,1.76,1.125],RC:[15,0,-18],RE:[-.81,-1,-.09],L:[.542,1.07,.149],
  r:[-.254,.145,-.164],rf:[-13,9,0]});
const driveHit=at({...follow,hip:[.092,.742,.239],chest:[48,19,-4],head:[-7,-11,1],
  R:[.005,1.74,1.21],RC:[20,0,-21],RE:[-.84,-1,-.21]});
const hookHit=at({...swingImpact,hip:[-.019,.783,.086],chest:[-38,12,7],head:[4,-11,-1],
  R:[-.451,1.23,.202],L:[.045,1.78,.91],LC:[-15,0,19],LE:[1,-.19,-.26],
  r:[-.26,.11,-.17],l:[.245,.11,.259]});
const wideHit=at({...swingImpact,hip:[-.046,.782,.1],chest:[-49,11,7],head:[6,-12,0],
  R:[-.389,.94,-.009],L:[.047,1.81,1.035],LE:[1,.35,-.29],LC:[-19,0,21],l:[.245,.11,.265]});
const soleHit=at({...kick[3][1],hip:[.064,.858,.195],belt:[14,-8,-4],chest:[-9,-17,9],
  head:[-17,13,-2],r:[-.398,.892,.909],rf:[-11,-82,0],rk:[-.34,.94,.4]});
const heelHit=at({...stomp,hip:[.085,.65,.161],chest:[-25,13,1],head:[13,23,-2],
  l:[.423,.265,.687],lf:[6,0,0],R:[-.516,1.021,.119],L:[.446,1.161,.651]});
const finishers={
  punch:[[.16,straightHit],[.243,at({...straightHit,hip:[.084,.731,.152],chest:[44,17,-6],
    R:[.047,1.681,1.181]})],[.425,chamber],[.7,relaxed]],
  drive:[[.16,driveHit],[.258,at({...driveHit,hip:[.134,.673,.238],chest:[49,24,-7],
    R:[.074,1.595,1.323],L:[.463,.894,-.093]})],
    [.46,at({hip:[.083,.734,.103],belt:[17,4,-3],chest:[29,15,-4],head:[2,4,1],
      R:[.013,1.019,.798],L:[.535,.917,.074],r:[-.263,.204,-.124],grip:[.76,.3]})],[.7,relaxed]],
  hook:[[.16,hookHit],[.27,at({...swingThrough,L:[-.324,1.485,.712],R:[-.409,1.166,.09],
    LE:[1,-.1,-.3],l:hookHit.l,r:hookHit.r})],
    [.46,at({...chamber,L:[.148,1.241,.583],grip:[.32,.65]})],[.7,relaxed]],
  swing:[[.16,wideHit],[.272,at({...swingThrough,L:[-.427,1.32,.763],l:wideHit.l})],
    [.439,at({hip:[-.047,.697,.067],belt:[-26,5,3],chest:[-49,24,9],head:[-3,7,3],
      R:[-.4,.881,-.081],L:[-.283,.922,.641],grip:[.35,.87]})],[.7,relaxed]],
  kick:[[.16,soleHit],[.244,at({...soleHit,hip:[.062,.851,.237],r:[-.412,.862,.954],
    chest:[-11,-21,10],rf:[-11,-87,0]})],[.39,kick[5][1]],[.55,kick[6][1]],[.7,kick[7][1]]],
  stamp:[[.16,heelHit],[.252,at({...heelHit,hip:[.113,.589,.184],chest:[-28,28,1],
    l:[.423,.224,.687],L:[.492,.942,.712]})],
    [.443,at({...chamber,hip:[-.012,.737,.033],l:[.315,.31,.441],lf:[8,14,0]})],
    [.568,chamber],[.7,relaxed]]
};

// Both hands stay roughly a lapel-to-sash apart. Take the weight low on
// the right, drive up through the legs, then uncoil towards the landing.
const hoist = props => at({
  r:[-.272,.11,-.144],l:[.245,.11,.2],rf:[-12,0,0],
  RE:[-.92,-.79,-.58],LE:[.84,-.71,-.48],RC:[9,0,-1],LC:[-10,0,3],grip:[.77,.86], ...props
});
const toss = [
  [0,chamber],
  [.096,hoist({hip:[.021,.714,.077],belt:[-6,7,0],chest:[-9,19,2],head:[0,9,-3],
    R:[-.323,.985,.582],L:[.206,1.345,.754],grip:[.05,.11]})],
  [.16,hoist({hip:[.018,.642,.107],belt:[1,11,0],chest:[4,26,6],head:[2,9,-3],
    R:[-.136,.879,.836],L:[.1,1.31,.815]})],
  [.218,hoist({hip:[-.043,.571,.051],belt:[-7,9,4],chest:[-10,24,9],head:[2,2,-4],
    R:[-.248,.858,.696],L:[.067,1.234,.723]})],
  [.30,hoist({hip:[-.099,.704,-.023],belt:[-17,3,3],chest:[-24,6,9],head:[4,-4,-4],
    R:[-.378,1.25,.474],L:[.073,1.49,.52],RE:[-1,-1,-.58],LE:[.96,-1,-.43]})],
  [.395,hoist({hip:[-.083,.805,-.047],belt:[-19,-3,1],chest:[-31,-12,7],head:[6,-1,-4],
    R:[-.501,1.587,.217],L:[-.064,1.725,.379],RC:[7,0,-12],LC:[-11,0,17]})],
  [.448,hoist({hip:[-.011,.856,.014],belt:[-6,-2,0],chest:[-14,-8,4],head:[5,4,-1],
    R:[-.395,1.688,.448],L:[.073,1.774,.603],RC:[12,0,-17],LC:[-14,0,18]})],
  [.49,hoist({hip:[.029,.831,.087],belt:[5,2,0],chest:[-1,10,2],head:[3,0,-2],
    R:[-.213,1.74,.684],L:[.246,1.77,.803],RC:[12,0,-13],LC:[-14,0,16]})],
  [.52,hoist({hip:[.062,.798,.167],belt:[11,7,-1],chest:[3,21,1],head:[2,-3,-2],
    R:[-.178,1.778,.902],L:[.29,1.75,1.02],RC:[16,0,-9],LC:[-19,0,14],grip:[.61,.66]})],
  [.546,hoist({hip:[.086,.765,.187],belt:[16,10,0],chest:[12,28,-2],head:[3,-2,0],
    R:[-.127,1.669,1.1],L:[.374,1.613,1.135],RC:[16,0,-9],LC:[-19,0,14],grip:[.16,.2]})],
  [.582,hoist({hip:[.115,.742,.208],belt:[21,11,0],chest:[32,31,-7],head:[4,-2,1],
    R:[.13,1.338,1.183],L:[.662,1.185,.867],RC:[14,0,-2],LC:[-6,0,4],grip:[.03,.08]})],
  [.666,hoist({hip:[.126,.681,.146],belt:[24,8,0],chest:[39,25,-9],head:[5,2,3],
    R:[.087,.895,.859],L:[.869,.948,.457],grip:[.06,.1]})],
  [.783,hoist({hip:[.029,.768,.052],belt:[7,3,1],chest:[11,11,-1],head:[1,0,1],
    R:[-.419,.836,.497],L:[.683,.925,.239],grip:[.15,.17]})],
  [.91,relaxed]
];
function throwPose(h) {
  const {pivot:p,t}=h, pose=sample(toss,t);
  if(!p || t<=0 || t>=.91) return pose;
  // Step under the monk. The rear foot catches up just as the hips dip.
  if(t<.218) {
    const gap=Math.min(.28,Math.hypot(p.start.x-p.pivot.x,p.start.z-p.pivot.z));
    pose.l[1]+=.1*clamp(gap/.14)*Math.sin(Math.PI*clamp(t/.16));
    const push=gap*ease(0,.16,t)*(1-ease(.105,.218,t));
    pose.r[2]-=push;
    pose.rf[1]+=push*92;
  }
  // Split a large change of direction into alternating steps. Each foot
  // turns around the hips in the air, then counters the root on contact.
  if(t>.16 && t<.52) {
    const yaw=p.exit-p.facing, turn=Math.atan2(Math.sin(yaw),Math.cos(yaw));
    const weight=ease(.05,1.6,Math.abs(turn));
    const pivot=(side,step,lift)=>{
      const foot=pose[side], [x,,z]=foot;
      const angle=T.MathUtils.clamp((step-ease(.16,.52,t))*turn,-.58,.58);
      foot[0]=x*Math.cos(angle)+z*Math.sin(angle);
      foot[2]=z*Math.cos(angle)-x*Math.sin(angle);
      foot[1]+=.084*weight*lift;
      pose[side+'f'][0]+=angle/rad;
    };
    const first=ease(.174,.312,t), last=ease(.363,.515,t), middle=ease(.273,.433,t);
    const rise=(a,b)=>Math.sin(Math.PI*ease(a,b,t));
    pivot(turn>0?'l':'r',(first+last)*.5,rise(.16,.29)+rise(.39,.52));
    pivot(turn>0?'r':'l',middle,rise(.29,.39));
  }
  // The lead foot lands ahead of the moving root, the back heel rolls
  // up, then the rear foot steps in underneath the recovering shoulders.
  if(t>.48) {
    const travel=t>.52?Math.min(.32,Math.hypot(h.x-p.pivot.x,h.z-p.pivot.z)):0;
    const lead=ease(.52,.655,t), follow=ease(.655,.816,t);
    pose.l[1]+=.131*Math.sin(Math.PI*lead);
    pose.l[2]+=(.28*lead-travel)*(1-ease(.82,.91,t));
    pose.r[2]-=travel*(1-follow);
    pose.r[1]+=.185*Math.sin(Math.PI*follow);
    pose.rf[1]+=23*ease(.48,.625,t)*(1-follow);
  }
  return pose;
}

// A spear meets the outside edge of the lead arm. Keep the right hand at
// the ribs so it can cover the opening as the left sweeps the shaft aside.
// The held block and the officer's guard have the same two planted feet.
const cover=at({hip:[-.02,.705,.012],belt:[-17,3,2],chest:[-34,16,6],head:[1,5,-2],
  r:[-.26,.11,-.18],l:[.26,.11,.18],rf:[-12,0,0],lf:[3,0,0],
  LC:[-13,0,6],RE:[-1,-.75,-.3],LE:[1,-.64,-.16],
  R:[-.436,1.011,.352],L:[.054,1.248,.596],grip:[.81,.26]});
function deflect(h) {
  const {kind,t,group,side=0,point}=h.parry;
  const low=kind==='chop' && group>0, thrust=kind==='thrust' && group>0;
  const high=kind==='chop' || kind==='hook', stamp=kind==='stamp';
  const lateral=kind==='hook' || kind==='sweep';
  const heavy=kind==='drive' || kind==='chop' || kind==='sweep';
  const beat=low?.13:.08, approach=group>0?ease(-beat,0,t):ease(0,.041,t);
  // Fingers close first. The ribs yield, then the rear leg sends the
  // hips forward before the shoulder rolls the point off the centre line.
  const recoil=(heavy?1:group===2?.82:.66)*(ease(0,.096,t)-ease(.101,.22,t));
  const push=ease(.091,.212,t)-ease(.216,.36,t);
  const sweep=ease(.012,.17,t)-ease(.18,.346,t);
  const bias=side || (lateral?-1:0);
  const turn=bias*(.24*approach+.76*recoil);
  const p={...cover,
    hip:[-.02-.064*recoil-.047*turn+.094*push,.705-.098*recoil+.052*push,
      .012-.09*recoil+.086*push],
    belt:[-17-8*recoil+6*push+8*turn,3+5*recoil,2+3*recoil],
    chest:[-34-9*recoil+13*turn+13*push,16+7*recoil+4*push,6+6*turn+4*recoil],
    head:[1+8*turn,5+10*recoil-7*push,-2+7*turn-3*recoil],
    rf:[-12,16*push,0],grip:[.97,.85],
    R:[-.436-.086*recoil+.072*push,1.011+.123*push,.352-.044*recoil+.145*push],
    L:[.054+.05*turn+.224*sweep,1.248-.073*recoil+.144*push,.596-.079*recoil+.218*push]};
  if(low || thrust) {
    p.L=[.006+.055*turn+.303*sweep,(low?.713:1.16)-.032*recoil+.20*push,
      (low?.509:.442)+.042*recoil+.302*push];
    // Track oblique spear tips through contact, not through recovery.
    // The preview precedes the root recoil applied on the impact tick.
    if(point && t<.108) {
      const follow=1-ease(.012,.108,t);
      const x=point.x-h.x,z=point.z-h.z,c=Math.cos(h.yaw),s=Math.sin(h.yaw);
      const reach=s*x+c*z+(t<0?(low?.16:.052):0);
      p.L[0]+=follow*T.MathUtils.clamp(c*x-s*z-.055*turn,-.165,.22);
      p.L[2]+=follow*T.MathUtils.clamp(reach-(low?.55:.482),-.012,.135);
    }
    p.LE=[1,low?.15:-.36,.06];
    if(low) {
      p.chest=[-28+13*push,30+6*recoil,-5+5*push];
      p.hip[1]-=.063;
      p.head[1]+=10;
      p.R=[-.383-.066*recoil,1.159-.14*recoil,.471+.139*push];
    }
  } else if(high || lateral) {
    p.L=[-.012-.161*sweep,1.38+(high?.151:0)-.091*recoil,.602-.031*recoil+.17*push];
    p.R=[-.283-.095*sweep,1.34-.146*recoil,.50-.027*recoil+.143*push];
    p.RC=[11,0,-5];
  } else if(stamp) {
    // Turn the forward shin out and take the stamp off the instep.
    p.l=[.26+.126*sweep,.11+.119*sweep,.18+.044*sweep];
    p.lf=[3+18*sweep,10*sweep,0];
    p.hip[0]-=.062*sweep;
  }
  return mix(cover,p,approach*(1-ease(.206,.36,t)));
}

// Catch a heavy blow on the outside foot. The simulation owns displacement.
function catchBalance(h,u) {
  const side=h.impactSide||1;
  const lean=ease(0,.21,u)-ease(.27,.87,u), cast=ease(.03,.33,u)-ease(.4,.96,u);
  const plant=ease(.11,.57,u), sink=ease(.19,.58,u)-ease(.61,1,u);
  const foot=side<0?'r':'l', base=cover[foot];
  const pose={...cover,
    hip:[-.02+side*.112*lean,.705-.091*sink,.012-.072*lean],
    belt:[-17+side*9*lean,3-10*lean,2-side*6*lean],
    chest:[-34+side*29*lean,16-25*lean+14*sink,6-side*23*lean],
    head:[1-side*13*lean,5-10*lean,-2+side*12*lean],
    R:[-.436-.27*cast,1.011+.18*cast,.352-.35*cast],
    L:[.054+.52*cast,1.248-.24*cast,.596-.32*cast]};
  pose[foot]=[base[0]+side*.123*plant,.11+.108*Math.sin(Math.PI*plant),base[2]-.169*plant];
  return pose;
}

// Reach past the officer's high hand, catch the middle with the right and
// take the initial shove on the rear heel. The hips start forward while
// the shoulders are still compressed. Both hands open on the same beat.
const brace = props => at({
  r:[-.302,.11,-.226],l:[.245,.11,.28],rf:[-14,0,0],lf:[6,0,0],
  RE:[-.68,-1,-.48],LE:[1,-.8,-.58],RC:[14,0,0],LC:[-12,0,5],grip:[.73,.75], ...props
});
const struggle = [
  [0,chamber],
  [.143,brace({hip:[-.047,.724,.004],belt:[-13,3,3],chest:[-24,11,6],head:[4,4,-4],
    R:[-.454,1.031,.213],L:[.473,1.31,.526],l:[.233,.211,.278],grip:[.29,.14]})],
  [.29,brace({hip:[.034,.738,.066],belt:[-9,6,1],chest:[-18,17,5],head:[2,1,-3],
    R:[-.241,1.015,.523],L:[.499,1.339,.656],rf:[-14,12,0],grip:[.065,.06]})],
  [.4,brace({hip:[.064,.749,.107],belt:[-10,4,-1],chest:[-12,13,3],head:[0,-5,-2],
    R:[-.058,1.146,.634],L:[.46,1.268,.691],rf:[-14,6,0]})],
  [.53,brace({hip:[.012,.684,.053],belt:[-10,7,1],chest:[-14,16,6],head:[2,-4,-3],
    R:[-.072,1.089,.61],L:[.429,1.273,.651]})],
  [.69,brace({hip:[-.071,.598,-.022],belt:[-15,9,4],chest:[-18,23,9],head:[4,-3,-6],
    R:[-.083,1.043,.571],L:[.428,1.196,.601],RE:[-.83,-1,-.66]})],
  [.825,brace({hip:[.002,.642,.064],belt:[-3,7,2],chest:[-13,21,7],head:[3,-8,-2],
    R:[-.051,1.11,.612],L:[.47,1.229,.656]})],
  [.97,brace({hip:[.091,.714,.147],belt:[5,4,-2],chest:[-3,15,1],head:[0,-9,1],
    R:[-.027,1.174,.638],L:[.487,1.317,.683],rf:[-14,11,0]})],
  [1.07,brace({hip:[.096,.812,.173],belt:[7,1,-3],chest:[6,7,-4],head:[-1,-6,3],
    R:[.012,1.336,.637],L:[.531,1.463,.666],rf:[-14,24,0]})],
  [1.124,brace({hip:[.088,.853,.178],belt:[6,-2,-2],chest:[8,1,-5],head:[0,-8,4],
    R:[.025,1.573,.757],L:[.609,1.709,.671],rf:[-14,29,0],grip:[.085,.07]})],
  [1.224,brace({hip:[.046,.837,.081],belt:[2,-3,-1],chest:[4,-7,-6],head:[-1,-9,4],
    R:[-.298,1.741,.675],L:[.667,1.817,.431],rf:[-14,19,0],grip:[.026,.05]})],
  [1.385,brace({hip:[-.061,.715,-.009],belt:[-12,1,1],chest:[-16,4,4],head:[1,-3,-2],
    R:[-.707,1.278,.168],L:[.502,1.467,.477],grip:[.16,.23]})],
  [1.54,brace({hip:[-.051,.761,-.028],belt:[-14,3,2],chest:[-28,7,7],head:[-1,2,-2],
    R:[-.593,1.022,-.019],L:[.33,1.253,.644],l:[.254,.178,.198],grip:[.56,.45]})],
  [1.75,chamber]
];
function contest(h) {
  const {t,bind}=h, pose=sample(struggle,t);
  if(!bind || t<=.165 || t>=1.236) return pose;
  // The same world-space line drives all four hands and the loose staff.
  // Invert only the actor's yaw; the IK targets are in metres above his feet.
  const {center,axis}=bind, s=Math.sin(h.yaw),c=Math.cos(h.yaw);
  pose.shaft=new T.Vector3(c*axis.x-s*axis.z,axis.y,s*axis.x+c*axis.z);
  // Start turning the palms before they catch. At release the fingers
  // open quickly, but the forearms continue to roll through the toss.
  pose.grasp=ease(.165,.395,t)*(1-ease(1.07,1.236,t));
  const follow=ease(.24,.4,t)*(1-ease(1.07,1.105,t));
  if(!follow) return pose;
  for(const side of ['R','L']) {
    const d=side==='L'?.475:-.06;
    const x=center.x-h.x+d*axis.x, z=center.z-h.z+d*axis.z;
    const target=[c*x-s*z,center.y-h.y+d*axis.y,s*x+c*z];
    pose[side]=pose[side].map((v,i)=>v+(target[i]-v)*follow);
  }
  return pose;
}

// Follow the falling spearman with a short body punch. Sink through the
// knees, fold at the waist, then turn the loaded shoulder down. The feet
// stay on the ordinary step, and the simulation still owns all travel.
function lowFollow(h,u) {
  const {point,timing}=h.aim;
  const left=h.action==='hook'||h.action==='swing', sign=left?-1:1;
  const x=point.x-h.x,z=point.z-h.z,c=Math.cos(h.yaw),s=Math.sin(h.yaw);
  const across=T.MathUtils.clamp(c*x-s*z,-.38,.38);
  const depth=T.MathUtils.clamp(s*x+c*z,.59,1.54);
  const reach=clamp((depth-.78)/.57);
  const wind=ease(0,.57,u/timing), send=ease(.32,1,u/timing);
  const sink=ease(.13,1,u/timing), pull=ease(timing+.046,.87,u);
  const pose=at({
    hip:[sign*(-.045+.096*sink),.738-(.224+.013*reach)*sink,.015+(.104+.203*reach)*sink],
    belt:[sign*(-11+24*sink),11+14*sink,-sign*3*sink],
    chest:[sign*(-24+46*send),19+(35+13*reach)*sink,-sign*7*send],
    head:[-sign*6,24+25*sink,0],
    grip:left?[.65,1]:[1,.65]});
  const hand=left?'L':'R', guard=left?'R':'L';
  pose[hand]=[-sign*.51*(1-send)+across*send,
    1.03+.49*wind-1.18*send+.38*pull,.14+(depth-.14)*send-.24*pull];
  pose[hand+'E']=[-sign,.18,-.78];
  pose[hand+'C']=[sign*13*send,0,-sign*11*send];
  pose[guard]=[sign*(.29+.23*send),1.18-.39*sink,.61-.33*send];
  return pose;
}

// The left hand keeps one collar socket through all three blows. The right
// fist pauses above the skull until the player releases, then falls in an arc.
const kneel = props => at({hip:[.018,.566,.103],belt:[-7,19,0],chest:[-15,42,-4],head:[1,44,0],
  r:[-.32,.11,-.26],l:[.286,.11,.25],R:[-.433,.91,.623],L:[.169,.52,.796],
  LE:[1,-.26,-.17], RE:[-1,-.35,-.61],LC:[-16,0,-8],grip:[.61,.78], ...props});
const collar = kneel({});
// Find the loose coat before pulling. The grip closes on the cloth between
// .46 and .59 seconds, and rises with the same pull used by the officer.
const takeHold=[
  [0,relaxed],
  [.198,kneel({hip:[.033,.715,.033],belt:[-4,8,0],chest:[-18,25,1],head:[4,33,0],
    R:[-.611,.963,.207],L:[.307,.708,.655],grip:[.37,.06]})],
  [.374,kneel({hip:[.066,.544,.132],belt:[-7,21,-1],chest:[-17,47,-2],head:[3,54,-3],
    R:[-.562,.827,.402],L:[.176,.456,.711],grip:[.36,.03]})],
  [.46,kneel({hip:[.054,.515,.14],belt:[-7,24,0],chest:[-14,49,-4],head:[1,56,-1],
    R:[-.546,.794,.445],L:[.156,.405,.73],grip:[.43,.16]})],
  [.59,kneel({hip:[.024,.513,.121],belt:[-8,23,0],chest:[-14,48,-5],head:[2,54,0],
    R:[-.498,.817,.494],L:[.161,.45,.755],grip:[.49,.78]})],
  [.77,collar],
  [1.02,kneel({hip:[.009,.572,.092],chest:[-17,41,-4],R:[-.452,.933,.58],grip:[.74,.78]})]
];
const loaded = kneel({hip:[-.051,.585,.063],belt:[-14,13,0],chest:[-28,27,-5],head:[-2,48,3],
  R:[-.407,1.835,.19], RC:[2,0,-22],LC:[-23,0,-21], RE:[-1,.1,-.64],grip:[1,.78]});
const halted = kneel({hip:[.012,.551,.089],belt:[3,20,-1],chest:[4,42,-6],head:[3,48,-2],
  R:[-.176,1.036,.809],RC:[12,0,-7],RE:[-1,.37,-.42],grip:[1,.78]});
const blow = kneel({hip:[.016,.552,.053],belt:[9,24,0],chest:[10,41,-7],head:[1,61,-5],
  R:[-.016,.555,.572],RC:[9,0,0],RE:[-1,-.03,-.49],grip:[1,.78]});
const recoil=[
  takeHold.at(-1)[1],
  kneel({hip:[.035,.528,.125],chest:[2,49,-7],head:[0,54,-4],R:[-.33,.79,.558],grip:[.89,.78]}),
  kneel({hip:[.014,.512,.123],chest:[-4,51,-9],head:[0,55,-2],R:[-.387,.823,.506],grip:[.93,.78]})
];
const tense={...loaded,hip:[-.059,.577,.05],chest:[-32,26,-6],R:[-.425,1.862,.094]};
const cocked=[
  loaded,
  {...loaded,chest:[-31,29,-8],R:[-.515,1.766,.128],RE:[-1,.28,-.62]},
  {...tense,R:[-.377,1.898,.143],RC:[5,0,-26],head:[2,49,2]}
];
function liftFist(u,round,tension) {
  const peak=round?cocked[round]:mix(loaded,tense,tension);
  const arc=kneel({hip:[-.058,.585,.046],belt:[-14,15,0],chest:[-33,32,0],
    R:[round===1?-.71:-.62,1.438,.309],RC:[-6,0,-17],LC:[-20,0,-19],RE:[-1,.2,-.72],grip:[.96,.78]});
  // The first fist is already high when the street appears. In the next
  // two lifts the elbow leads, so even a short valid hold has a full arc.
  return sample([[0,recoil[round]],[round?.33:.54,arc],[1,peak]],u);
}
function strikeDown(u,round,start) {
  const second=round===2;
  const swing=kneel({hip:[-.037,.58,.07],belt:[-3,16,0],chest:[-14,33,-3],head:[0,49,1],
    R:[second?-.49:-.41,Math.min(1.668,start.R[1]-.09),.642],RC:[7,0,-17],
    LC:[-19,0,-19],RE:[-1,.27,-.63],grip:[1,.78]});
  const contact=second?{...blow,chest:[15,43,-9],R:[.013,.555,.575]}:blow;
  // Follow the head as it turns. Preserve the knuckle-to-palm thickness
  // through recoil instead of burying the hand inside the face.
  const through={...contact,hip:[.038,second?.478:.495,.093],chest:[20,51,-9],
    R:second?[.052,.526,.54]:[-.069,.537,.553]};
  return sample([[0,start],[.207,swing],[.43,halted],[.515,{...contact,R:[-.055,.69,.627]}],
    [.55,contact],[second?.738:.707,through],[1,recoil[second?2:1]]],u);
}
// The voice arrests the fist. The elbow yields, then the eyes find the
// speaker before the grip opens. Times here are seconds in the halt shot.
const shock={...halted,head:[13,1,-5],chest:[6,37,-5],LC:[-23,0,-16],R:[-.276,1.011,.76]};
const stop = [[0,halted],[.09,halted],
  [.167,{...halted,head:[6,38,-3],R:[-.164,.988,.797]}],
  [.396,{...halted,head:[8,12,-3],R:[-.218,1.028,.796]}],
  [.619,shock],[1.008,{...shock,head:[16,-2,-4],R:[-.29,1.025,.747]}],
  [1.355,{...shock,head:[14,1,-3],R:[-.307,1.10,.728],grip:[.91,.78]}],
  [1.66,{...shock,head:[10,7,-2],R:[-.329,1.105,.703],grip:[.75,.78]}],
  [1.776,{...shock,L:[.194,.526,.793],R:[-.344,1.065,.69],grip:[.6,.29]}],
  [1.91,{...shock,L:[.295,.579,.76],R:[-.367,.979,.67],grip:[.48,.06]}],
  [2.11,kneel({hip:[-.01,.67,.041],belt:[1,13,0],chest:[9,25,-3],head:[15,2,-2],
    R:[-.39,.905,.604],L:[.394,.68,.517],grip:[.31,.143]})],
  [2.3,at({hip:[-.022,.833,.03],head:[-2,12,2],R:[-.541,.945,.317],L:[.583,.921,.274],grip:[.18,.13]})]];

// Look from one statue to the other before calling them down. The left
// palm turns up, beckons once, then sweeps out to include both figures.
const hail=props=>at({
  r:[-.287,.11,-.145],l:[.263,.11,.235],rf:[-11,0,0],lf:[9,0,0],
  roll:[2,-3],RE:[-1,-.79,-.86],LE:[1,-.67,-.56],grip:[.28,.16],...props
});
const callOut=[
  [0,hail({hip:[.015,.795,.04],belt:[-11,3,-1],chest:[-16,11,4],head:[3,-8,-3],
    R:[-.591,.913,-.11],L:[.428,1.084,.521]})],
  [.24,hail({hip:[-.057,.835,-.032],belt:[1,0,2],chest:[12,-5,2],head:[36,-20,-6],
    R:[-.467,1.008,.384],L:[.586,.93,.078]})],
  [.42,hail({hip:[-.086,.817,-.066],belt:[3,-1,4],chest:[14,-11,3],head:[33,-24,-4],
    R:[-.405,.982,.403],L:[.769,1.179,.243],grip:[.45,.08],roll:[2,-27]})],
  [.669,hail({hip:[.024,.854,.018],belt:[-9,-1,-1],chest:[-11,-9,7],head:[29,-17,-5],
    R:[-.53,.951,.104],L:[.589,1.925,.592],LE:[.91,-.47,-.84],LC:[-12,0,18],
    grip:[.45,.04],roll:[2,-49]})],
  [.876,hail({hip:[.045,.839,.064],belt:[-14,0,-3],chest:[-18,-6,9],head:[16,-15,-7],
    R:[-.571,.918,-.026],L:[.381,1.906,.611],LE:[1,-.57,-.78],LC:[-14,0,17],
    grip:[.49,.46],roll:[2,-37]})],
  [1.047,hail({hip:[.049,.806,.078],belt:[-17,0,-2],chest:[-27,2,8],head:[-28,-13,-5],
    R:[-.586,.892,-.155],L:[.129,1.598,.698],LC:[-12,0,11],grip:[.51,.59],roll:[2,-25]})],
  [1.239,hail({hip:[.012,.824,.041],belt:[-13,-2,1],chest:[-24,-7,8],head:[-34,-18,-1],
    R:[-.651,1.081,.214],L:[.41,1.66,.68],LC:[-14,0,10],
    grip:[.177,.09],roll:[32,-48]})],
  [1.432,hail({hip:[-.012,.838,-.014],belt:[-4,-2,0],chest:[-7,-11,4],head:[-28,-20,2],
    R:[-.702,1.192,.426],L:[.936,1.679,.256],LC:[-5,0,16],
    grip:[.067,.041],roll:[47,-42]})],
  [1.585,hail({hip:[-.041,.81,-.024],belt:[-3,2,1],chest:[-4,-3,1],head:[-11,-14,-4],
    R:[-.519,1.026,.339],L:[.781,1.318,.203]})],
  [1.79,hail({hip:[-.053,.776,-.036],belt:[-6,2,3],chest:[-14,9,6],head:[7,-18,-5],
    R:[-.522,.938,.19],L:[.48,.941,.381],grip:[.49,.28]})],
  [2.08,hail({hip:[-.048,.835,-.044],belt:[-7,0,3],chest:[-16,1,5],head:[5,-21,-2],
    R:[-.58,.953,.153],L:[.41,1.092,.456],grip:[.42,.22]})]
];
function callFace(b,t) {
  const pulse=(a,b,c,d)=>ease(a,b,t)-ease(c,d,t);
  const first=pulse(.54,.656,.762,.936),last=pulse(1.097,1.222,1.398,1.554);
  const breath=pulse(.316,.423,.429,.507);
  const blink=pulse(.914,.963,.981,1.04)+pulse(1.552,1.595,1.613,1.677);
  b.Jaw.rotation.x=.058*breath+.213*first+.247*last;
  b.Brow.position.y=.123+.005*breath+.003*first-.004*last+.006*ease(1.74,1.95,t);
  b.Brow.rotation.z=.046*first-.039*last;
  b.Eyes.scale.y=(1-.12*first-.19*last+.09*ease(1.69,1.96,t))*(1-.94*blink);
  b.Eyes.position.y=.101+.0016*pulse(.038,.2,1.963,2.55);
}

// Lead with the unrobed right shoulder. The fist stays against the far
// side of the chest; the broad outside of the upper arm takes the load.
const shoulderHit=at({
  hip:[-.034,.765,.031],belt:[24,5,-2],chest:[57,28,4],head:[48,31,2],RC:[4,0,-5],
  R:[.191,1.274,.496],L:[.713,.986,-.249],RE:[-1,-.64,.28],LE:[.86,-.78,-.9],grip:[.9,.21]
});
const barge=[
  [0,relaxed],
  [.146,at({hip:[.074,.812,.02],belt:[-7,2,-3],chest:[-15,6,5],head:[4,3,-5],
    R:[-.48,.962,.261],L:[.463,1.183,.527],grip:[.54,.18]})],
  [.38,at({hip:[-.034,.645,.044],belt:[-9,9,1],chest:[-14,29,5],head:[-4,1,-6],
    R:[-.401,1.004,.328],L:[.366,1.163,.81],RE:[-1,-.44,-.75],grip:[.84,.19]})],
  [.51,at({hip:[-.036,.639,.075],belt:[-4,11,2],chest:[1,32,3],head:[1,4,-5],
    R:[-.235,1.091,.466],L:[.528,1.158,.673],RE:[-1,-.45,-.21],grip:[.92,.16]})],
  [.686,at({hip:[-.009,.705,.055],belt:[15,8,-3],chest:[34,31,7],head:[16,17,1],
    R:[.063,1.198,.519],L:[.703,1.021,.002],RE:[-1,-.56,.17],grip:[.93,.21]})],
  [.8,shoulderHit],
  [.869,{...shoulderHit,hip:[-.062,.666,.041],belt:[29,11,-4],chest:[61,35,6],head:[55,43,6],
    R:[.18,1.141,.508],L:[.684,.922,-.381]}],
  [.965,{...shoulderHit,hip:[-.068,.716,.109],belt:[19,10,-4],chest:[51,38,3],head:[28,27,7],
    R:[.132,1.188,.635],L:[.745,.999,-.094],grip:[.71,.089]}],
  [1.101,at({hip:[.062,.662,.143],belt:[-6,12,2],chest:[5,36,-4],head:[-1,19,4],
    R:[-.435,1.034,.757],L:[.591,1.241,.777],RE:[-1,-.31,-.28],grip:[.136,.069]})],
  [1.23,at({hip:[.068,.775,.066],belt:[-5,3,3],chest:[-20,15,2],head:[-9,3,1],
    R:[-.713,.975,.085],L:[.545,1.227,.581],grip:[.081,.168]})],
  [1.314,at({hip:[-.044,.796,.031],belt:[5,3,0],chest:[-5,8,4],head:[-3,-1,-4],
    R:[-.639,.932,.184],L:[.58,1.086,.298],grip:[.14,.16]})],
  [1.38,at({hip:[-.038,.851,.015],belt:[5,0,1],chest:[5,2,2],head:[3,-4,-3],
    R:[-.538,.936,.316],L:[.51,.994,.125]})]
];
function ramPose(t,travel) {
  const pose={...sample(barge,t)};
  const arc=(a,b)=>Math.sin(Math.PI*ease(a,b,t));
  // Footprints are measured from the take-off mark. As the doors yield
  // the left leg swings past the braced right knee to catch his weight.
  const back=ease(.048,.28,t),push=ease(.426,.759,t);
  const through=ease(.852,1.104,t),catchUp=ease(1.073,1.304,t);
  pose.r=[-.26-.031*back+.045*push,.11+.104*arc(.048,.28)+.223*arc(.426,.759)+.212*arc(1.073,1.304),
    -.13-.335*back+1.30*push+1.21*catchUp-travel];
  pose.l=[.248,.11+.27*arc(.852,1.104),.27+1.465*through-travel];
  pose.rf=[-8-9*back+14*push,22*arc(.333,.623)+21*arc(.995,1.201),0];
  pose.lf=[7,34*(ease(.593,.781,t)-ease(.893,1.043,t)),0];
  const tilt=pose.lf[1]*rad;
  pose.l[1]=Math.max(pose.l[1],.094*Math.cos(tilt)+.247*Math.sin(tilt));
  // Aim the upper arm between the two central rows of door studs.
  const shift=.071*ease(.525,.799,t)*(1-ease(.86,1.08,t));
  for(const key of ['hip','R','L']) {
    const [x,y,z]=pose[key];
    pose[key]=[x+shift,y,z];
  }
  return pose;
}

// The drinking clip ends with both palms around the pot. Transfer the
// weight to the right hand, clear the knee, then lower it by the neck.
const potDown=[-.635,.131,.30];
const seated=props=>at({
  hip:[.01,.567,.001],belt:[0,1,0],chest:[5,4,-2],head:[34,-18,-6],
  R:[-.121,.815,.5],L:[.263,.815,.5],r:[-.34,.11,.392],l:[.328,.11,.442],
  rf:[-21,0,0],lf:[20,0,0],RE:[-.84,-1,-.64],LE:[.76,-1,-.64],
  roll:[0,0],grip:[.095,.095],jar:potDown,tilt:zero,...props
});
const lowerJar=[
  [3.36,seated({jar:[.071,.815,.5],tilt:[0,-2,0]})],
  [3.53,seated({jar:[.033,.863,.554],tilt:[0,-1,-1],head:[10,5,-6],
    R:[-.143,.922,.54],L:[.221,.863,.554],roll:[-37,0],grip:[.03,.15]})],
  [3.71,seated({jar:[-.168,.915,.586],head:[-22,21,0],chest:[-12,13,6],
    R:[-.263,1.119,.602],L:[.024,.93,.578],roll:[-74,0],grip:[.33,.07]})],
  [3.94,seated({hip:[-.031,.559,.004],belt:[-8,5,2],chest:[-29,17,12],head:[-43,31,6],
    jar:[-.548,.793,.504],tilt:[-8,1,-6],R:[-.609,1.011,.531],L:[.24,.762,.535],
    RE:[-.86,-.82,-.8],roll:[-73,33],grip:[.48,.12]})],
  [4.135,seated({hip:[-.066,.548,.009],belt:[-11,9,4],chest:[-27,31,24],head:[-48,38,11],
    jar:[-.681,.412,.348],tilt:[-12,3,2],R:[-.745,.646,.374],L:[.279,.704,.488],
    RE:[-1,-.23,-1],roll:[-60,53],grip:[.48,.16]})],
  [4.32,seated({hip:[-.088,.533,.012],belt:[-12,11,8],chest:[-26,44,33],head:[-45,42,14],
    R:[-.681,.349,.328],L:[.261,.7,.474],RC:[6,0,2],RE:[-1,.06,-1],roll:[-41,54],grip:[.48,.17]})],
  [4.413,seated({hip:[-.091,.531,.013],belt:[-12,12,8],chest:[-26,46,34],head:[-32,33,12],
    R:[-.692,.389,.338],L:[.261,.7,.474],RC:[6,0,2],RE:[-1,.06,-1],roll:[-38,56],grip:[.12,.19]})],
  [4.56,seated({hip:[-.032,.544,.052],belt:[-7,11,5],chest:[-13,36,21],head:[9,18,3],
    R:[-.724,.557,.434],L:[.289,.706,.478],RE:[-1,-.1,-1],roll:[-27,58],grip:[.08,.27]})],
  [4.76,seated({hip:[.048,.538,.087],belt:[3,13,0],chest:[5,39,3],head:[31,12,-3],
    R:[-.526,.723,.667],L:[.347,.716,.501],r:[-.331,.163,.258],rf:[-18,8,0],roll:[-11,62],grip:[.22,.31]})],
  [4.913,seated({hip:[.019,.606,.128],belt:[6,12,-2],chest:[8,34,1],head:[39,7,-5],
    R:[-.453,.877,.697],L:[.365,.74,.499],r:[-.341,.11,.165],rf:[-13,0,0],roll:[0,57],grip:[.28,.31]})],
  [5.18,seated({hip:[-.028,.815,.16],belt:[7,4,-3],chest:[11,12,-2],head:[46,1,-4],
    R:[-.503,.966,.498],L:[.48,.868,.408],r:[-.341,.11,.165],rf:[-13,0,0],roll:[0,22],grip:[.26,.12]})],
  [5.4,seated({hip:[-.028,.849,.119],belt:[8,0,0],chest:[8,-3,2],head:[39,-5,-3],
    R:[-.559,.975,.309],L:[.526,.983,.144],r:[-.341,.11,.165],rf:[-13,0,0],
    l:[.352,.122,.366],lf:[24,2,0],grip:[.22,.15]})]
];

// A phase is measured in footsteps, not seconds. Each sole stays on its
// stone just past the opposite heel strike. A moving root passes over
// that planted foot. Swing clearance is measured against the treads.
function stridePose(h,phase,dx,dz,trail=false) {
  const {d=0,length=0,across=0,along=1}=trail&&h.stair||{};
  const hill=length?ease(-.7,.35,d)*(1-ease(length-.5,length+.5,d)):0;
  const floor=(x,z)=>length?.15*T.MathUtils.clamp(Math.ceil((d+across*x+along*z)/.4),0,length/.4)
                        -.375*T.MathUtils.clamp(d,0,length):0;
  const angle=Math.PI*phase, side=Math.abs(dx), war=!trail&&h.war;
  const carry=Math.cos(angle+.08)*dz, lean=Math.sin(angle+.35);
  const lower=Math.cos(2*angle-.18), swing=Math.cos(angle-.26)*dz;
  const y=.801-.045*lower-.036*side-.019*hill;
  const p=at({
    hip:[-.045*lean,y,-.016-.017*hill],belt:[12*carry,2+3*hill,2*lean],
    chest:[-11*swing,3+8*hill+1.4*lower,-2.6*lean],
    head:[1.5*carry,-3-5*hill+.6*lower,-1.3*lean],
    R:[-.552-.068*swing,y+.154-.062*swing,.164-.302*swing],
    L:[.538-.056*swing,y+.16+.056*swing,.161+.299*swing],
    RE:[-1,-.79,-.86],LE:[1,-.79,-.86],grip:[.31,.22]
  });
  if(war){
    // Elbows stay heavy. Keep the left forearm out to turn a spear.
    p.chest=[-26-6*swing,8+lower,3-2*lean];
    p.belt[0]-=8;
    p.R=[-.433-.026*swing,1.027-.023*swing,.31-.108*swing];
    p.L=[.163-.048*swing,1.241+.03*swing,.636+.075*swing];
    p.grip=[.81,.39];
  }
  for(const foot of ['r','l']){
    const sign=foot==='r'?-1:1;
    const u=(phase+(sign>0?1:0))%2;
    const f=clamp((u-1.018)/.982),s=f*f*(3-2*f);
    const offset=2*s-u,travel=.455+offset;
    const width=.193+.31*side+(war?.03:0);
    const x=sign*width+dx*(.5+offset);
    const z=dz*travel+(war?.063*sign:0);
    // Roll off the toe and catch on the heel. On a retreat the boot
    // reverses this order. A lateral step stays close to the floor.
    const toe=ease(.51,1.013,u)*(1-ease(.29,.83,f));
    const heel=1-ease(0,.165,u)+ease(.68,.905,f);
    const pitch=(dz>0?37*toe-10*heel:9*heel-12*toe)*Math.abs(dz);
    const c=Math.cos(pitch*rad),sn=Math.sin(pitch*rad);
    const roll=(pitch>0?.227:-.116)*(1-c)+.108*sn;
    const start=floor(x,z-2*s*dz),end=floor(x,z+2*(1-s)*dz);
    const lift=Math.sin(Math.PI*f)*(.078+.031*Math.abs(dz))+
      Math.min(.18,Math.abs(end-start))*ease(0,.09,f)*(1-ease(.60,.94,f));
    const level=start+s*(end-start)+lift+Math.max(.11*c-.116*sn,.11*c+.223*sn-.006);
    p[foot]=[x,level,z+roll];
    p[foot+'f']=[sign*(4+8*side),pitch,0];
  }
  return p;
}
function trailPose(h,travel,moving) {
  const phase=travel/1.2;
  if(moving)return stridePose(h,phase,0,1.2,true);
  const {d=0,length=0,across=0,along=1}=h.stair||{};
  const hill=h.slope?1:0;
  const pose=at({hip:[-.035,.831+.044*hill,-.009],chest:[-12,7*hill-2,5],head:[2,-6-5*hill,-4]});
  for(const key of ['r','l']){
    const sign=key==='r'?-1:1;
    // Snap each sole to a tread in stair coordinates, not the facing axis.
    let x=sign*.271,z=sign*(Math.cos(phase*Math.PI)>0?-.2:.2);
    if(length&&d>-.43&&d<length+.4){
      const u=d+across*x,center=.2-.084*along;
      const shift=center+.4*Math.round((u-center)/.4)-u;
      x+=shift*across;z=shift*along;
    }
    const top=.15*T.MathUtils.clamp(Math.ceil((d+across*x+along*z)/.4),0,length/.4);
    pose[key]=[x,.11+top-.375*T.MathUtils.clamp(d,0,length),z];
    pose[key+'f']=[6*sign,0,0];
  }
  return pose;
}

// On a stop, interpolate the ankle targets before solving the legs.
// Blending the two knee angles directly can drag a shoe through a riser.
function settleTrail(h,from,to,w) {
  const pose=mix(from,to,w);
  const {d=0,length=0,across=0,along=1}=h.stair||{};
  // Lift before the riser reaches the actual sole edge. Rounding the
  // toe up to the next stone would pop a resting ankle up by 15 cm.
  const support=(x,z)=>{
    const q=(d+across*x+along*z)/.4,f=Math.floor(q);
    return .15*T.MathUtils.clamp(f+ease(.923,1,q-f),0,length/.4)
      -.375*T.MathUtils.clamp(d,0,length);
  };
  for(const side of ['r','l']) {
    const foot=pose[side],angle=pose[side+'f'][1]*rad;
    const c=Math.cos(angle),s=Math.sin(angle);
    const move=Math.abs(from[side][2]-to[side][2]);
    foot[1]+=Math.min(.212,move*.51)*Math.sin(Math.PI*w);
    const base=foot[2]-.11*s;
    const heel= support(foot[0],base-.116*c)+.11*c-.116*s;
    const toe= support(foot[0],base+.223*c)+.11*c+.223*s-.006;
    foot[1]=Math.max(foot[1],heel,toe);
  }
  return pose;
}

// Flatten the raised heel on the back of each hand, tapering to zero
// at the wrist seam and the finger joints. Work in the GLB hand frame,
// without moving the palm, fingertips or the rig's contact points.
function shapeHands(mesh) {
  if(mesh.geometry.userData.shapedHands) return;
  const {bones,boneInverses}=mesh.skeleton;
  const {skinIndex}=mesh.geometry.attributes;
  const v=new T.Vector3(),n=new T.Vector3();
  const taper=d=>ease(.002,.048,d)*(1-ease(.051,.124,d));
  let geometry;
  for(const side of ['R','L']) {
    const index=bones.findIndex(b=>b.name==='Hand'+side);
    if(index<0) continue;
    const frame=new T.Matrix4().makeRotationX(17*rad)
      .multiply(boneInverses[index]).multiply(mesh.bindMatrix);
    const inverse=frame.clone().invert();
    const sign=side==='L'?1:-1;
    for(let i=0;i<skinIndex.count;i++) {
      if(skinIndex.getX(i)!==index) continue;
      if(!geometry) geometry=mesh.geometry.clone();
      const {position,normal}=geometry.attributes;
      v.fromBufferAttribute(position,i).applyMatrix4(frame);
      const d=-v.y,k=taper(d);
      if(!k || v.x*sign<=0) continue;
      const sx=1-.114*k;
      // Inverse transpose of the local taper keeps soft highlights
      // continuous over the tendons as the arm rolls.
      const slope=(taper(d+.0001)-taper(d-.0001))/.0002;
      n.fromBufferAttribute(normal,i).transformDirection(frame);
      n.x/=sx;
      n.y-=n.x*.114*v.x*slope;
      n.transformDirection(inverse);
      normal.setXYZ(i,n.x,n.y,n.z);
      v.x*=sx;
      v.applyMatrix4(inverse);
      position.setXYZ(i,v.x,v.y,v.z);
    }
  }
  if(geometry) {
    geometry.userData.shapedHands=true;
    mesh.geometry=geometry;
  }
}

function poseSolver(b, clips) {
  // Hand mesh bind frame in fingers.py. Curve the four fingers inward
  // toward the middle of the palm, then lay the thumb across the first two.
  const palm=rot([0,-17,0]);
  const jointPose=(x,y,z)=>palm.clone().multiply(new T.Quaternion()
    .setFromEuler(new T.Euler(x*rad,y*rad,z*rad,'ZYX'))).multiply(palm.clone().invert());
  const sides = ['R','L'].map((s,i)=>{
    const leg = chain(b['Thigh'+s],b['Shin'+s],b['Foot'+s],zero);
    const arm = chain(b['UpperArm'+s],b['Forearm'+s],b['Hand'+s],fist[s]);
    const wrist = chain(b['UpperArm'+s],b['Forearm'+s],b['Hand'+s],zero);
    const sign=i?-1:1;
    const fingers = Object.keys(b).filter(n=>/^(Finger|Curl|Thumb)/.test(n)&&n.endsWith(s)).map(n=>{
      const read=(name,time)=>new T.Quaternion().fromArray(clips[name].tracks
        .find(t=>t.name===n+'.quaternion').createInterpolant().evaluate(time));
      const digit=Number(n.match(/\d/)?.[0]||0)-1;
      const distal=n.startsWith('Curl');
      const tight=n==='Thumb'+s ? jointPose(16,sign*5,-sign*12)
        : n==='ThumbTip'+s ? jointPose(56,sign*5,-sign*2)
        : distal ? jointPose(0,0,sign*[88,89,89,90][digit])
        : jointPose([10.9,3.5,-3.6,-12.4][digit],0,sign*(80+digit));
      const lead=digit<0?0:(digit-1.5)*.022+(distal?.048:-.017);
      const shaft=digit===3?.14:digit===2?.055:0;
      return {bone:b[n],open:read('Ready',.47),closed:i?read('Hook',.469):read('Straight',.423),tight,lead,digit,shaft};
    });
    return {s,i,leg,arm,wrist,fingers};
  });
  function solve(p,rollHeel=false,hold=0) {
    const h=rot(p.belt), c=rot(p.chest), d=rot(p.head);
    const spine=h.clone().slerp(c,.52), neck=c.clone().slerp(d,.56);
    b.Hips.position.fromArray(p.hip);
    b.Hips.quaternion.copy(h);
    if(p.trail){
      // A loaded foot cannot leave the ground when a wide stride reaches
      // the limit of the knee. Flex the standing leg instead of sliding.
      for(const {s} of sides){
        const origin=b['Thigh'+s].position.clone().applyQuaternion(h);
        const [x,y,z]=p[s.toLowerCase()];
        const dx=x-p.hip[0]-origin.x,dz=z-p.hip[2]-origin.z;
        const cap=y-origin.y+Math.sqrt(Math.max(0,.812**2-dx*dx-dz*dz));
        b.Hips.position.y=Math.min(b.Hips.position.y,cap);
      }
    }
    b.Spine.quaternion.copy(h).invert().multiply(spine);
    b.Chest.quaternion.copy(spine).invert().multiply(c);
    b.Neck.quaternion.copy(c).invert().multiply(neck);
    b.Head.quaternion.copy(neck).invert().multiply(d);
    const chest=b.Hips.position.clone().add(b.Spine.position.clone().applyQuaternion(h))
      .add(b.Chest.position.clone().applyQuaternion(spine));
    for (const {s,i,leg,arm,wrist,fingers} of sides) {
      const low=s.toLowerCase();
      const hip=b['Thigh'+s].position.clone().applyQuaternion(h).add(b.Hips.position);
      const ankle=vec(p[low]);
      const tilt=rad*p[low+'f'][1];
      if(rollHeel && tilt>0) {
        // Keep the tip of the rear shoe planted while the heel comes up.
        ankle.y=Math.max(ankle.y,.11*Math.cos(tilt)+.223*Math.sin(tilt)-.006);
        ankle.z+=.223*(1-Math.cos(tilt))+.11*Math.sin(tilt);
      } else if(!p.trail) ankle.y=Math.max(ankle.y,.11*Math.cos(tilt)+Math.sin(tilt)*(tilt>0?.236:-.116));
      const lift=i?ease(.23,.61,ankle.y):0;
      const knee=p.trail ? [i?.21:-.21,.09,1] : i?[.44-.23*lift,.85*lift,1-.51*lift]:p.rk;
      leg(h,ankle.sub(hip),vec(knee),rot(p[low+'f']));
      const clav=b['Clavicle'+s];
      clav.quaternion.copy(rot(p[s+'C']));
      const shoulderRotation=c.clone().multiply(clav.quaternion);
      const shoulder=clav.position.clone().applyQuaternion(c).add(chest)
        .add(b['UpperArm'+s].position.clone().applyQuaternion(shoulderRotation));
      // The captured collar needs a firmer end stop than a freely swinging fist.
      const soft=i ? .014+.056*ease(.5,.78,p.L[1]) : .07;
      arm(shoulderRotation,vec(p[s]).sub(shoulder),vec(p[s+'E']),null,soft);
      const twist=hold?hold*78:p.roll?.[i];
      if(twist) {
        // Roll the whole forearm as the palm turns over the jar or staff.
        // Then solve for the wrist with the grip offset removed.
        const forearm=b['Forearm'+s],hand=b['Hand'+s];
        const roll=new T.Quaternion().setFromAxisAngle(hand.position.clone().normalize(),twist*rad);
        const palm=shoulderRotation.clone().multiply(b['UpperArm'+s].quaternion)
          .multiply(forearm.quaternion).multiply(roll);
        const offset=vec(fist[s]);
        if(hold) {
          // Left palm over the pole, right palm below it. Square the
          // knuckles to the shaft with a small wrist bend.
          const across=b['Finger1'+s].position.clone().sub(b['Finger4'+s].position).normalize().applyQuaternion(palm);
          const bend=new T.Quaternion().setFromUnitVectors(across,p.shaft.clone().negate());
          palm.premultiply(new T.Quaternion().rotateTowards(bend,.58*hold));
          offset.lerp(vec(staffGrip[s]),hold);
        }
        offset.applyQuaternion(palm);
        wrist(shoulderRotation,vec(p[s]).sub(shoulder).sub(offset),vec(p[s+'E']),palm);
        forearm.quaternion.multiply(roll);
        hand.quaternion.premultiply(roll.invert());
      }
      // The little and ring fingers gather first. Leave extra room for
      // the shaft under the shorter fingers while they encircle the pole.
      const grip=p.grip[i];
      const curl=hold||p.roll ? 0 : Math.sin(Math.PI*grip)*(1-ease(.46,.72,grip));
      const pole=hold*ease(.25,.68,grip);
      for(const f of fingers) {
        f.bone.quaternion.slerpQuaternions(f.open,f.closed,grip+f.lead*curl-f.shaft*pole);
      }
    }
  }
  // Apply the same closing pose to authored clips and procedural strikes.
  // Measure the bend before the transition blend so freezing a frame
  // cannot tighten the hand again on each successive update.
  function finishHands() {
    for(const {s,fingers} of sides) {
      const angle=2*Math.acos(clamp(Math.abs(b['Finger2'+s].quaternion.w)))/rad;
      const fist=ease(69,83.5,angle);
      const thumb=ease(54,83.5,angle);
      if(thumb) for(const f of fingers) f.bone.quaternion.slerp(f.tight,f.digit<0?thumb:fist);
    }
  }
  // Let the cloth slip out under the thumb first. Keep a little more curl
  // in each outer finger so that the open hand retains its relaxed fan.
  function openHand(t) {
    if(t<=1.66) return;
    for(const {bone,open,closed} of sides[1].fingers) {
      const n=bone.name, index=Number(n.match(/\d/)?.[0]||0);
      const delay=index*.017+(n.startsWith('Curl')?.018:0);
      const out=ease(1.66+delay,1.803+delay,t);
      const rest=index?.008*index*index:0;
      const curl=.78+(rest-.78)*out;
      bone.quaternion.slerpQuaternions(open,closed,curl+.134*ease(1.955,2.29,t));
      if(n.startsWith('Finger'))bone.rotation.x+=(index-2.5)*.044*out;
    }
  }
  // The gameplay controller advances on a hit but can be blocked by an
  // opponent. Use actual travel to weight the lead step and rear heel roll.
  const ankle=new T.Vector3(),offset=new T.Vector3(),toe=new T.Vector3(0,-.11,.223)
  function step(kind,u,travel,landed,pivot) {
    const hip=b.Hips, q=hip.quaternion;
    const k=ease(0,.15,travel);
    const plant=plantTime[kind];
    const lead=clamp(u/plant),tail=ease(plant-.028,.82,u);
    // Land just as the fist reaches the opponent. The root is still
    // accelerating on the long fourth step. Pass the hips OVER the ankle
    // and track the actual displacement in case another actor blocks it.
    const reach=kind==='drive'?.286:kind==='swing'?.239:.146;
    const stop=landed??travel;
    const stride=kind==='drive'?.75:kind==='swing'?.58:.43;
    const front=.16+reach*clamp(stop/stride)*ease(0,plant,u)
      -Math.min(reach+.052,Math.max(0,travel-stop));
    const roll=k*Math.sin(Math.PI*clamp(u/.79));
    const yaw=kind==='swing'?2:3;
    for (const {i,leg,s} of sides) {
      const origin=b['Thigh'+s].position.clone().applyQuaternion(q).add(hip.position);
      const pitch=i?0:31*roll, a=pitch*rad;
      const push=i?.116*k*Math.sin(Math.PI*lead):.121*k*Math.sin(Math.PI*tail);
      const y=push+.11*Math.cos(a)+.223*Math.sin(a);
      const z=i?front:-.13-Math.min(travel,kind==='drive'?.34:.376)*(1-tail)
        +.223*(1-Math.cos(a))+.11*Math.sin(a);
      const target=new T.Vector3(i?.26:-.26,y,z);
      let shoe=rot([i?yaw:-9,pitch,0])
      if(pivot){
        // Plant in the paving plane, not relative to the moving belt. After a
        // side contact the rear foot follows the body while the lead foot stays.
        if(i && landed!==null){
          if(!pivot.front){
            pivot.front=target.clone().applyQuaternion(pivot.q).add(pivot.pos)
            pivot.heading=pivot.yaw
          }
          ankle.copy(pivot.front).sub(pivot.pos).applyQuaternion(pivot.inv)
          ankle.y=target.y
          offset.copy(ankle).sub(target).clampLength(0,.145)
          target.add(offset)
          const twist=Math.atan2(Math.sin(pivot.heading-pivot.yaw),Math.cos(pivot.heading-pivot.yaw))
          shoe=rot([yaw+T.MathUtils.clamp(twist,-.28,.28)/rad,pitch,0])
        }else if(!i){
          // During the push the rear heel rolls around the ball of the foot.
          // Release progressively before the carrying step. A turn then
          // rotates the sole about its toes instead of skating the entire foot.
          ankle.copy(pivot.back).sub(pivot.pos).applyQuaternion(pivot.inv)
          ankle.sub(offset.copy(toe).applyQuaternion(shoe))
          ankle.y=target.y
          const hold=(1-ease(.26,.47,travel))*(1-ease(plant-.025,plant+.137,u))
          target.addScaledVector(offset.copy(ankle).sub(target).clampLength(0,.145),hold)
        }
      }
      leg(q,target.sub(origin),vec([i?.37:-.44,0,1]),shoe);
    }
  }
  // During the short transition out of a planted stance, mixing the
  // angles of the thigh and shin can drag a shoe even with a fixed goal.
  // Re-solve just that leg, keeping the blended heel lift and knee plane.
  function settlePush(pin){
    const q=b.Hips.quaternion
    const thigh=q.clone().multiply(b.ThighR.quaternion)
    const joint=b.ShinR.position.clone().applyQuaternion(thigh)
    const shin=thigh.multiply(b.ShinR.quaternion)
    const delta=b.FootR.position.clone().applyQuaternion(shin).add(joint)
    const shoe=shin.multiply(b.FootR.quaternion)
    pin.sub(toe.clone().applyQuaternion(shoe))
      .sub(b.Hips.position).sub(b.ThighR.position.clone().applyQuaternion(q))
    pin.y=delta.y
    delta.add(pin.sub(delta).clampLength(0,.096))
    sides[0].leg(q,delta,joint,shoe)
  }
  // He rises astride a round stool. Carry the trailing ankle around its
  // outer edge during the turn, then resume the unmodified walking cycle.
  function clearSeat(t) {
    const hip=b.Hips,q=hip.quaternion;
    const start=b.ThighR.position.clone().applyQuaternion(q).add(hip.position);
    const s=ease(0,.203,t),free=ease(.133,.26,t);
    const target=vec([-.341-.132*Math.sin(Math.PI*s),.11+.115*ease(.032,.153,t),.165+.109*s]);
    const joints=[b.ThighR,b.ShinR,b.FootR],raw=joints.map(j=>j.quaternion.clone());
    sides[0].leg(q,target.sub(start),vec([-.62,0,1]),rot([-13+6*s,0,0]));
    joints.forEach((joint,i)=>joint.quaternion.slerp(raw[i],free));
  }
  return {solve,step,openHand,finishHands,clearSeat,settlePush};
}

// Keep the gripping forearm in Lu Zhishen's downward view. Reuse the
// live skin and its vertices; only the triangle list changes for this shot.
function grippingArm(mesh) {
  const full=mesh.geometry,arm=new T.BufferGeometry();
  const limb=mesh.skeleton.bones.map(b=>/^(Forearm|Hand|Finger[1-4]|Curl[1-4]|Thumb|ThumbTip)L$/.test(b.name));
  const {skinIndex}=full.attributes,tri=full.index.array,indices=[];
  for(let i=0;i<tri.length;i+=3) {
    if(limb[skinIndex.getX(tri[i])]||limb[skinIndex.getX(tri[i+1])]||limb[skinIndex.getX(tri[i+2])])
      indices.push(tri[i],tri[i+1],tri[i+2]);
  }
  for(const [name,attribute] of Object.entries(full.attributes))arm.setAttribute(name,attribute);
  arm.setIndex(indices);
  return firstPerson=>{mesh.geometry=firstPerson?arm:full;};
}

const plantTime={punch:.4,hook:.38,drive:.35,swing:.31};
export function createHero(gltf) {
  const root = new T.Group();
  root.name='鲁智深';
  const model=gltf.scene;
  root.add(model);
  const bones={},armViews=[];
  model.traverse(o=>{
    if(o.isBone) bones[o.name]=o;
    if(o.isSkinnedMesh) {
      markSkin(o);
      shapeHands(o);
      armViews.push(grippingArm(o));
      o.frustumCulled=false;
      o.castShadow=true;
      o.receiveShadow=true;
    }
  });
  const b=bones, clips=Object.fromEntries(gltf.animations.map(c=>[c.name,c]));
  const mixer=new T.AnimationMixer(model);
  const {solve,step,openHand,finishHands,clearSeat,settlePush}=poseSolver(b,clips);
  let current, previous='', oldWar=false, gait=0, time=0, facing='', faceTime=0;
  let lastCharge=0, release=0, raised=loaded, lastLift=0, blend=1, blendDuration=.1;
  const startPosition=new T.Vector3();
  let stride=0,align=0,aligned=0,trailFrame=null,trailFrom=null;
  // Seat and Jar are rigidly weighted islands in the same skinned meshes.
  // Counter-transform only their two independent armature roots when the
  // actor leaves. Neither the mixer nor walking can tow them away.
  const inn=new T.Vector3(),inverse=new T.Quaternion();
  let innYaw=null,leaving=false;
  function leaveProps(h) {
    const delta=innYaw-h.yaw;
    b.Seat.position.copy(inn).sub(root.position).applyQuaternion(inverse.copy(root.quaternion).invert());
    b.Seat.rotation.set(0,delta,0);
    b.Seat.scale.setScalar(1);
    b.Jar.rotation.set(0,delta,0);
    b.Jar.position.fromArray(potDown).applyQuaternion(b.Jar.quaternion).add(b.Seat.position);
    b.Jar.scale.setScalar(1);
  }
  let kickToe=null,kickLoaded=false,braceYaw=0;
  let pivot=null,leadAt=null,stampAt=null,braceAt=null,missAt=null,kickLand=null,ramOrigin=0;
  let paceX=0,paceZ=0,footfall=null;
  const joints=Object.values(b).filter(j=>!['Jar','Staff','Seat'].includes(j.name));
  const snapshot=()=>joints.map(j=>({q:j.quaternion.clone(),p:j.position.clone(),s:j.scale.clone()}));
  const base=snapshot(),from=snapshot(),strike=snapshot();
  function copyPose(to) {
    joints.forEach((j,i)=>{
      to[i].q.copy(j.quaternion); to[i].p.copy(j.position); to[i].s.copy(j.scale);
    });
  }
  function applyPose(src,weight) {
    joints.forEach((j,i)=>{
      j.quaternion.slerp(src[i].q,weight);
      j.position.lerp(src[i].p,weight);
      j.scale.lerp(src[i].s,weight);
    });
  }
  function play(name,second) {
    const clip=clips[name];
    if(current?.getClip()!==clip) {
      current?.stop();
      current=mixer.clipAction(clip);
      current.reset().setLoop(T.LoopOnce,1).play();
      current.clampWhenFinished=true;
      current.paused=true;
    }
    current.time=Math.max(0,Math.min(second,clip.duration));
    mixer.update(0);
    copyPose(base);
  }
  // Keep the root and planted feet from the walking cycle when approaching
  // with the fist raised. Compensate for the change of hip yaw at the spine.
  const gaitBones=joints.filter(j=>/^(Hips|Thigh|Shin|Foot)/.test(j.name));
  function movingLegs(pose) {
    copyPose(strike);
    const upper=b.Hips.quaternion.clone().multiply(b.Spine.quaternion);
    solve(pose);
    const walk=gaitBones.map(j=>({p:j.position.clone(),q:j.quaternion.clone()}));
    applyPose(strike,1);
    gaitBones.forEach((j,i)=>{
      j.quaternion.copy(walk[i].q);
      j.position.copy(walk[i].p);
    });
    b.Spine.quaternion.copy(b.Hips.quaternion).invert().multiply(upper);
  }
  const sockets={
    head:[b.Head,[0,.077,.143]],left:[b.HandL,fist.L],right:[b.HandR,fist.R],
    foot:[b.FootR,[0,-.105,.063]],stamp:[b.FootL,[0,-.105,.063]]
  };
  let gripWeight=0;
  function point(name) {
    const [bone,offset]=sockets[name]||sockets.head;
    const local=vec(offset);
    if(gripWeight && (name==='left'||name==='right')) {
      local.lerp(vec(name==='left'?staffGrip.L:staffGrip.R),gripWeight);
    }
    return bone.localToWorld(local);
  }
  function sole(foot,side) {
    const m=foot.matrixWorld.elements;
    const along=m[9]+side*.2588*m[1];
    return m[13]-.11*m[5]+Math.min(-.115*along,.223*along+.006);
  }
  function update(h,dt=0) {
    const {t=0,duration=1,war=false,speed=0,face='normal'}=h;
    // Input is idle between lessons. Keep sampling the same strike, including
    // its original start position, planted ankle and charged shoulder.
    const hold=h.action==='idle'?h.lessonHold:null;
    const action=hold?.kind??h.action??'idle';
    const u=hold?.pose??h.lessonPose??clamp(t/Math.max(.001,duration));
    const charge=clamp(hold?.charge??h.charge??0);
    let finishPivot=0;
    const trail=h.trail && (action==='walk'||action==='idle');
    const moving=action==='walk'||action==='charge'||(action==='guard'&&duration<1&&!h.parry);
    const distance=Math.hypot(h.x-root.position.x,h.z-root.position.z);
    let walking=null;
    footfall=null;
    if(trail) {
      if(action==='walk') {
        stride+=Math.min(distance,speed*dt+.003);
      }
      if(h.stair) {
        // Phase the ankle 14 cm into each tread, with room for the toe.
        const weight=ease(-.8,-.598,h.stair.d);
        if(!aligned) align=T.MathUtils.euclideanModulo(h.stair.d+.406-stride+.2,.4)-.2;
        stride+=align*(weight-aligned);
        aligned=weight;
      } else aligned=0;
      stride=T.MathUtils.euclideanModulo(stride,2.4);
      if(action==='walk')footfall=stride<1.2?'right':'left';
    } else {stride=0;aligned=0;trailFrame=trailFrom=null;}
    if(!trail&&moving&&speed>.1){
      // A step covers less ground when sidling or retreating. Keep the
      // clock tied to actual travel, including when a body blocks the way.
      const vx=h.lateral||0,vz=h.forward||(vx?0:speed);
      const rate=Math.max(1.91,Math.hypot(vx/.484,vz/(vz<0?.743:1.075)));
      const k=paceX||paceZ?1-Math.exp(-dt*24):1;
      paceX+=(vx/rate-paceX)*k;paceZ+=(vz/rate-paceZ)*k;
      gait=(gait+Math.min(dt,distance/speed)*rate)%2;
      walking={...stridePose(h,gait,paceX,paceZ),trail:true};
      footfall=gait<1?'right':'left';
    }else paceX=paceZ=0;
    // Sample the preceding stance before the controller advances or turns the root.
    const lastToe=action!==previous&&previous&&(plantTime[action]||action==='kick')&&!h.practicing&&!h.finish
      ?b.FootR.localToWorld(vec([0,-.11,.223])):null
    if (action!==previous) startPosition.copy(root.position);
    root.position.set(h.x,h.y,h.z);
    root.rotation.y=h.yaw;
    time+=dt;
    if(facing!==face) {facing=face; faceTime=0;}
    faceTime+=dt;
    const lowered=action==='raise' && previous===action && u<lastLift-.03;
    if(previous!==action || oldWar!==war || lowered) {
      leadAt=null;pivot=null;
      if(plantTime[action]&&!h.practicing&&!h.finish){
        const rear=vec([0,-.11,.223]).applyQuaternion(rot([-9,0,0])).add(vec([-.26,.11,-.13]))
        rear.applyQuaternion(root.quaternion).add(startPosition)
        if(lastToe && Math.abs(lastToe.y-rear.y)<.045){
          lastToe.y=rear.y
          rear.add(lastToe.sub(rear).clampLength(0,.095))
        }
        pivot={back:rear,
          q:root.quaternion,inv:new T.Quaternion(),pos:root.position,front:null}
      }
      copyPose(from);
      trailFrom=trailFrame;
      leaving=previous==='drink' && action==='walk';
      if(leaving) gait=0;
      if(action==='swing') release=previous==='charge'?lastCharge:charge;
      if(action==='stamp') stampAt=null;
      if(action==='kick'){
        braceAt=missAt=kickLand=kickToe=null;
        kickLoaded=false;
        if(!h.practicing&&!h.finish){
          // Start from the actual load-bearing toes. Limit the correction
          // when the previous stance was airborne or facing away.
          kickToe=vec([0,-.11,.223]).applyQuaternion(rot([-8,0,0]))
            .add(vec([-.26,.11,-.13])).applyQuaternion(root.quaternion).add(startPosition)
          if(lastToe&&Math.abs(lastToe.y-kickToe.y)<.045){
            lastToe.y=kickToe.y
            kickLoaded=lastToe.distanceTo(kickToe)<=.105
            kickToe.add(lastToe.sub(kickToe).clampLength(0,.105))
          }
        }
      }
      if(action==='ram') ramOrigin=h.x;
      if(action==='slam' && previous!=='raise') raised=cocked[(h.round||1)-1];
      blendDuration=({walk:.13,idle:war?.2:.16,guard:.083,charge:.056,kick:.078,
        hook:.065,stamp:.066,drive:.053,
        swing:.043,slam:.045,stop:.024,hit:.036,stun:.055,raise:lowered?.23:.085})[action]??.092;
      if(trail&&action==='idle')blendDuration=.24;
      if(h.practicing&&['punch','hook','stamp','drive','kick','charge','postCharge'].includes(action))blendDuration=.16;
      blend=previous && action!=='drink'?clamp(Math.min(t,dt)/blendDuration):1;
      if(hold || (previous==='postCharge'&&action==='smash'))blend=1;
      // Skipping practice cuts straight from the stool to the front
      // post. A seated pose must never be blended over open ground.
      if(action==='idle'&&t===0&&root.position.distanceToSquared(startPosition)>.81)blend=1;
      oldWar=war;
      previous=action;
    } else blend=clamp(blend+dt/blendDuration);
    // Restore raw mixer output before sampling. Three skips writes for tracks
    // unchanged since the last evaluation (including long charge holds).
    applyPose(base,1);
    gripWeight=0;
    switch(action) {
      case 'walk': {
        play('Walk',(trail?stride/2.4:gait/2)*clips.Walk.duration);
        if(walking)solve(walking);
        break;
      }
      case 'drink': {
        inn.copy(root.position);
        innYaw=h.yaw;
        const beat=u*5.4;
        play('Drink',3.75*clamp(beat/3.36));
        // The constant seat tracks may be skipped by the mixer on replay.
        b.Seat.position.set(0,0,0);
        b.Seat.quaternion.identity();
        b.Seat.scale.setScalar(1);
        if(beat>3.36) {
          const pose=sample(lowerJar,beat);
          b.Jar.position.fromArray(pose.jar);
          b.Jar.quaternion.copy(rot(pose.tilt));
          solve(pose);
          applyPose(base,1-ease(3.36,3.49,beat));
        }
        break;
      }
      case 'taunt':
        play('Challenge',u*3.15);
        solve(sample(callOut,t));
        callFace(b,t);
        break;
      case 'ram':
        play('Idle',0);
        solve(ramPose(t,ramOrigin-h.x),true);
        break;
      case 'punch':
      case 'hook': {
        const hook=action==='hook';
        if(hook)play('Hook',remap(u,.38,.469,1.009));
        else play('Straight',remap(u,.4,.423,1.041));
        if(!hook){
          // Sit into the back leg. The shoulder lags the turning belt,
          // slides forward and drops back into the original impact pose.
          const coil=ease(.018,.159,u)*(1-ease(.206,.322,u));
          const send=ease(.208,.304,u)*(1-ease(.304,.395,u));
          b.Hips.position.y-=.036*coil;
          b.Spine.rotation.y-=.095*coil;
          b.Neck.rotation.y+=.095*coil;
          b.ClavicleR.rotation.z+=.138*coil;
          b.ClavicleR.rotation.y+=.122*send;
        }
        const drawing=hook&&u<.32;
        const w=drawing?1-ease(.158,.32,u):ease(hook?.456:.483,.727,u);
        if(w>0){
          solve(sample(drawing?drawHook:hook?recoverHook:recoverStraight,u));
          if(w<1)applyPose(base,1-w);
        }
        break;
      }
      case 'stamp': {
        play('Idle',0);
        const pose=stamp(u,charge);
        const moved=root.position.distanceTo(startPosition);
        if(u>=.41) {
          // Preserve the impact point even while the body finishes advancing.
          if(stampAt===null) stampAt=moved;
          pose.l=[.215,.11,.31-Math.min(.25,Math.max(0,moved-stampAt))];
        }
        if(moved>0 && u<.84) {
          const heel=Math.min(.25,moved)*(1-ease(.39,.84,u));
          pose.r=[pose.r[0],pose.r[1]+heel*.21,pose.r[2]-heel*.74];
          pose.rf=[pose.rf[0],pose.rf[1]+heel*71,0];
        }
        solve(pose);
        break;
      }
      case 'drive':
        play('Straight',remap(u,.35,.423,1.041));
        solve(drive(u,charge));
        break;
      case 'postCharge':
      case 'smash': {
        // At 30% of Pavilion the waist is wound back and both feet are
        // still flat. Save the forward step for release, merging into
        // the original clip at impact with its original velocity.
        const planted=.30,releaseAt=.56/1.38;
        const remaining=1-clamp((u-releaseAt)/(.58-releaseAt));
        const phase=action==='postCharge'?planted*charge*(1.6-.6*charge)
          :u-(releaseAt-planted)*remaining**2;
        play('Pavilion',remap(phase,.58,.781,1.762));
        b.Hips.position.z-=.255*ease(.31,.65,phase);
        break;
      }
      case 'charge':
        lastCharge=charge;
        if(h.combo===2) {
          play('Idle',0);
          solve(sample(stampLoad,charge));
          break;
        }
        play('Idle',0);
        solve(h.combo===3?sample(driveLoad,charge):swingLoad(charge,h.combo===1));
        if(walking)movingLegs(walking);
        break;
      case 'swing':
        play('Hook',remap(u,.31,.469,1.009));
        solve(swing(u,release,h.combo===1));
        break;
      case 'kick': {
        play('Idle',0);
        const missed=h.miss&&t>=.32;
        const pose={...(missed?sample(missedKick,t):sample(kick,u))};
        // Plant the left foot on the rushing step. Keep it on that
        // flagstone through the extension, while the pelvis passes it.
        const step=ease(.024,.262,u),free=missed?ease(.573,.775,t):ease(.776,.953,u);
        const reach=ease(0,.31,root.position.distanceTo(startPosition));
        const anchor=vec([.26,.11,.16+.161*step*reach]);
        if(u>=.262&&!braceAt){
          braceAt=root.localToWorld(anchor.clone());
          braceYaw=h.yaw
        }
        // Keep the supporting shoe facing along its landing direction.
        // Let the hips continue turning toward the crossing attacker.
        const twist=braceYaw-h.yaw
        const turn=braceAt&&kickToe?T.MathUtils.clamp(Math.atan2(Math.sin(twist),Math.cos(twist)),-.40,.40):0
        if(h.finish)finishPivot=turn*(1-ease(0,.16,h.finish.t))
        else if(turn)pose.lf=[pose.lf[0]+turn/rad*(1-free),pose.lf[1],pose.lf[2]]
        if(braceAt)anchor.copy(root.worldToLocal(braceAt.clone()));
        anchor.x=T.MathUtils.clamp(anchor.x,.122,.393);
        anchor.z=T.MathUtils.clamp(anchor.z,-.29,.34);
        anchor.y=.11+.109*reach*Math.sin(Math.PI*step);
        pose.l=anchor.lerp(vec(pose.l),free).toArray();
        // Keep the toes of the driving foot down until the left sole
        // takes the load. The heel turns up before the knee accelerates.
        if(u<.345){
          const tilt=31*ease(.031,.213,u),a=tilt*rad;
          const lift=ease(.211,.345,u);
          const travel=root.position.distanceTo(startPosition),push=Math.min(.36,travel);
          const plantar=vec([-.25,.11*Math.cos(a)+.226*Math.sin(a)-.004,
            -.13-push+.223*(1-Math.cos(a))+.11*Math.sin(a)]);
          pose.rf=[pose.rf[0],tilt+(pose.rf[1]-tilt)*lift,pose.rf[2]];
          if(kickToe&&!h.practicing&&!h.finish){
            const pin=root.worldToLocal(kickToe.clone())
              .sub(vec([0,-.11,.223]).applyQuaternion(rot(pose.rf)))
            pin.y=plantar.y
            const hold=1-ease(.368,.54,travel)
            plantar.addScaledVector(pin.sub(plantar).clampLength(0,.179),hold)
          }
          pose.r=plantar.lerp(vec(pose.r),lift).toArray();
        }
        // Let the returning heel take the weight before freeing the other
        // foot. Keep the rear toes on the stone, then take one short step
        // directly to the closing stance. Do not sweep a flat sole forwards
        // through the chamber key and pull it back again.
        if(u>.703&&!h.miss&&!h.practicing&&!h.finish&&braceAt){
          const catchUp=ease(.855,.997,u)
          const heel=ease(.726,.855,u)*(1-ease(.855,.977,u))
          const pitch=16*heel,theta=pitch*rad
          const rear=root.worldToLocal(braceAt.clone())
          rear.x=T.MathUtils.clamp(rear.x,.122,.393)
          rear.z=T.MathUtils.clamp(rear.z,-.29-.112*ease(.703,.846,u),.34)
          rear.lerp(vec([.265,.11,-.098]),catchUp)
          const roll=.223*(1-Math.cos(theta))+.11*Math.sin(theta)
          const bearing=2*rad+turn*(1-catchUp)
          rear.x+=Math.sin(bearing)*roll
          rear.z+=Math.cos(bearing)*roll
          rear.y=.11*Math.cos(theta)+.236*Math.sin(theta)+.071*Math.sin(Math.PI*catchUp)
          pose.l=rear.toArray()
          pose.lf=[bearing/rad,pitch,0]

          // Set down slightly nearer the hip so that the last part of
          // the advance passes over the shoe, without a slide backwards.
          const rest=.24+.93*.33*(1-ease(.47,1,Math.max(.855,u)))*reach
          if(u<.855){
            pose.r=[pose.r[0],pose.r[1],pose.r[2]+(rest-.348)*ease(.703,.855,u)]
          }else{
            if(!kickLand)kickLand=root.localToWorld(vec([-.25,.11,rest]))
            const front=root.worldToLocal(kickLand.clone())
            pose.r=[T.MathUtils.clamp(front.x,-.35,-.15),.11,T.MathUtils.clamp(front.z,.086,.365)]
            pose.rf=[2,0,0]
          }
        }

        if(missed&&t>=.575){
          if(!missAt)missAt=root.localToWorld(vec([-.216,.11,.403]));
          const right=root.worldToLocal(missAt.clone());
          pose.r=[pose.r[0],pose.r[1],T.MathUtils.clamp(right.z,.063,.423)];
        }
        solve(pose);
        break;
      }
      case 'throw':
        play('Idle',0);
        solve(throwPose(h),true);
        break;
      case 'guard':
        if(duration>1) {
          play('Guard',0);
          const pose=contest(h);
          gripWeight=pose.grasp||0;
          solve(pose,true,gripWeight);
          if(t>1.51) applyPose(base,ease(1.51,1.735,t));
        } else if(war||h.parry) {
          play('Guard',0);
          solve(h.parry?deflect(h):cover,true);
        } else play('Brace',Math.min(.56,u*.86));
        if(walking)movingLegs(walking);
        break;
      case 'hit':
        play(war?'Guard':'Idle',0);
        if(h.impactHigh)solve(catchBalance(h,u),true);
        break;
      case 'topple':
        // The shove stops moving the root as the hips hit the paving.
        // Let the back settle and heels drop, skipping both clips' holds.
        if(u<.54)play('Knockdown',remap(u/.54,.38/.54,.48,.97));
        else play('GetUp',1.53*(u-.54)/.46);
        break;
      case 'stun': play('Stun',u*.972); break;
      case 'grab': play('Idle',0);solve(sample(takeHold,t));break;
      case 'raise':
        lastLift=u;
        raised=liftFist(u,Math.min(2,h.round||0),face==='anger'?charge:0);
        play('Idle',0);
        solve(raised);
        break;
      case 'slam': play('Idle',0);solve(strikeDown(u,h.round,raised));break;
      case 'stop': {
        play('Idle',0);
        let pose=sample(stop,t);
        if(h.aside>0&&h.aside<2){
          const k=h.aside%1,travel=.55*ease(0,1,k)
          const weight=Math.sin(k*Math.PI*2),lift=phase=>.097*Math.sin(Math.PI*phase)**2
          const a=ease(0,.54,k),b=ease(.46,1,k)
          pose={...pose,l:[.26+.55*a-travel,.11+lift(a),.16],r:[-.26+.55*b-travel,.11+lift(b),-.13],
            hip:[-.022-.064*weight,.833-.04*weight*weight,.03],chest:[-13,-2,5+4*weight]}
        }
        solve(pose);openHand(t);break;
      }
      default:
        play(war?'Guard':'Idle',0);
        b.Chest.rotation.x+=.012*Math.sin(time*2.25);
        b.Eyes.scale.y-=.94*Math.exp(-Math.pow(((time%3.89)-3.57)/.061,2));
    }
    if(h.aim?.ground&&h.aim.point&&plantTime[action]&&!h.finish) {
      // Blend with the original stroke as the target falls or rises.
      const height=({punch:1.365,hook:1.474,swing:1.456,drive:1.291})[action];
      const low=clamp((height+h.y-h.aim.point.y)/(height-.34));
      const weight=low*ease(0,h.aim.timing*.6,u)*(1-ease(h.aim.timing+.065,.962,u));
      if(weight>0){
        copyPose(strike);
        solve(lowFollow(h,u),true);
        if(weight<1)applyPose(strike,1-weight);
      }
    }
    if(plantTime[action]){
      const travel=root.position.distanceTo(startPosition);
      if(leadAt===null&&u>=plantTime[action])leadAt=travel;
      if(pivot){pivot.yaw=h.yaw;pivot.inv.copy(root.quaternion).invert()}
      step(action,u,travel,leadAt,h.finish||h.practicing?null:pivot);
    }
    if(trail) {
      const pose=trailPose(h,stride,action==='walk');
      trailFrame=trailFrom && blend<1 ? settleTrail(h,trailFrom,pose,ease(0,1,blend)) : pose;
      solve({...trailFrame,trail:true});
    }
    if(action!=='drink' && innYaw!==null) leaveProps(h);
    const finish=h.finish;
    if(finish && finishers[finish.kind]) {
      const {kind,t}=finish, hold=ease(0,.16,t);
      if(hold<1) copyPose(strike);
      else blend=1; // Seeking straight to the freeze must use the same contact.
      const pose=sample(finishers[kind],t);
      if(kind==='stamp' && hold<1) {
        const [x,y,z]=pose.l;
        solve({...pose,l:[x,y+.247*Math.sin(Math.PI*hold),z]},true);
      } else solve(pose,true);
      if(hold<1) applyPose(strike,1-hold);
    }
    // Unwind the planted shoe around the vertical after the finishing
    // pose has blended. This keeps the sole level and the striking leg
    // on its authored mark throughout the cut to the hold.
    if(finishPivot){
      const parent=b.Hips.quaternion.clone().multiply(b.ThighL.quaternion).multiply(b.ShinL.quaternion)
      const axis=vec([0,1,0]).applyQuaternion(parent.invert())
      b.FootL.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis,finishPivot))
    }
    if(face==='search') {
      const f=faceTime;
      const lift=ease(.76,1.75,f)-ease(2.15,2.76,f);
      b.Head.rotation.x-=lift*.41;b.Neck.rotation.x-=lift*.22;
      const angle=37*ease(.02,.31,f)-79*ease(.5,.86,f)+42*ease(1.13,1.5,f);
      b.Neck.rotation.y+=angle*rad*.37;
      b.Head.rotation.y+=angle*rad*.63;
      b.Brow.position.y+=.005;
      b.Jaw.rotation.x+=.057;
    } else if(face==='daze'){
      const d=ease(.32,1.32,faceTime),shut=ease(1.31,1.52,faceTime)
      b.Head.rotation.z+=.056*Math.sin(faceTime*3.3)*d
      b.Head.rotation.x+=.083*d
      b.Brow.position.y+=.004*d
      b.Eyes.scale.y=(1-.39*d)*(1-.995*shut)
      b.Jaw.rotation.x+=.04*d
    } else if(face==='shock') {
      const startle=ease(.073,.258,t), breath=ease(.28,.59,t)-ease(.95,1.48,t);
      const soften=ease(1.33,2.13,t);
      const blink=ease(1.11,1.164,t)-ease(1.164,1.242,t);
      b.Brow.position.y+=.012*startle+.002*breath-.006*soften;
      b.Brow.rotation.z+=.035*breath;
      b.Jaw.rotation.x+=.046*startle+.059*breath-.028*soften;
      b.Eyes.scale.y=1+.26*startle-.15*soften-.98*blink;
    } else if(face==='anger') {
      const shout=ease(.07,.23,faceTime)-ease(.87,1.18,faceTime);
      b.Brow.position.y-=.005;
      b.Jaw.rotation.x+=.012+shout*(.096+.04*Math.sin(faceTime*16));
    }
    // A protected strike keeps its hands and planted feet on the authored arc.
    if(h.impactT<.21&&!h.finish) {
      const k=(ease(0,.039,h.impactT)-ease(.045,.21,h.impactT))*(h.impactHigh?1.26:1);
      const side=h.impactSide||1;
      b.Neck.rotation.z-=side*.144*k;
      b.Head.rotation.y+=side*.122*k;
      if(!h.impactProtected&&!h.impactHigh) {
        b.Chest.rotation.z+=side*.084*k;
        b['Clavicle'+(side<0?'R':'L')].rotation.y-=side*.146*k;
      }
    }
    finishHands();
    if(blend<1 && !trailFrom) applyPose(from,1-ease(0,1,blend));
    if(action==='kick'&&kickLoaded&&blend<1&&u<.211&&!h.finish&&!h.practicing){
      settlePush(root.worldToLocal(kickToe.clone()))
    }
    if(leaving && t<.26) clearSeat(t);
    root.updateMatrixWorld(true);
    // Interpolating bent knees can temporarily straighten a supporting leg.
    // Check the heel and toe box after blending, without lifting a free foot.
    if((blend<1 && !trail) || ['kick','swing','punch','hook','stamp','drive'].includes(action)) {
      const floor=Math.min(sole(b.FootL,1),sole(b.FootR,-1));
      const rise=root.matrixWorld.elements[13]-floor;
      if(rise>.001) {
        b.Hips.position.y+=Math.min(.065,rise);
        b.Hips.updateMatrixWorld(true);
      }
    }
  }
  function firstPerson(on){for(const showArm of armViews)showArm(on);}
  return {root,update,point,firstPerson,get trailFoot(){return footfall}};
}

export {chain};
