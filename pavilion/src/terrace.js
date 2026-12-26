// Survey coordinates are metres east and north. Keep the original 4 × 4 m
// model in its drawing frame [0,4] × [2,6], move its foundation as one unit.
export const origin={x:-5.25,n:-1.4};
export const atPavilion=(x,n)=>({x:x+origin.x,n:n+origin.n});
export function underRoof(x,n,pad=0){
  const u=x-origin.x,v=n-origin.n;
  return u>-pad&&u<4+pad&&v>2-pad&&v<6+pad;
}
// The short drinking bench now fronts the southwest corner so both feet
// stand on the terrace. The three long interior benches stay in place.
export const benches=[
  [-.74,.93,1.19,1.58],[.37,.76,2.62,5.32],[.95,3.38,5.3,5.68],[3.22,3.65,2.62,5.04]
];
export const seat=atPavilion(.15,1.39);
export const jarSpot=atPavilion(.81,.71);
export const standPoint=atPavilion(-.19,.38);
export const returnPoint=atPavilion(1.94,3.7);
export const practice={x:-.9,n:-.5,width:8,depth:6};

// The valley's two projected shells share the opening viewpoint.
export const overlook={eye:[8.72,5.98,13.86],yaw:.69,pitch:.216};

// Reproduce the walkable views on the comparison sheet.
// [east, north, yaw, pitch, zoom, facing]
export const viewpoints={
  turn:[13.96,43.95,1.54,-.05,1,-1.55],
  gate:[7.52,43.76,1.553,-.095,.94,-1.53],
  guardians:[-3.8,43.04,1.66,-.089,.89,-1.5],
  entry:[-18.31,44.94,1.565,.092,.94,-1.59],
  patrol:[5.98,26.54,-.445,.227,1,.21],
  wings:[-20.02,44.82,1.58,.46,1.22,-1.54],
  incense:[-20.95,44.34,1.74,.134,.76,-1.73],
  rim:[-1.92,-2.63,-2.58,.82,1.52,2.62],
  rise:[4.16,3.45,.024,.082,1.02,-1.55],
  split:[3.42,4.83,1.54,.114,.67,-.96],
  flags:[8.45,31.26,-.99,-.063,1.045,.91],
  ribbon:[8.07,30.47,-.32,.91,1.39,.839],
  road:[5.28,16.9,-.17,.28,1.11,.3],
  stairs:[5.95,21.13,-.06,.18,1.16,-.03],
  bendwall:[8.46,29.08,-1.05,.14,.84,1.05],
  low:[3.24,1.17,.096,-.1,1,-2.18],
  trace:[2.67,.05,.34,.71,1.29,-.35],
  foothill:[-5.83,-5.13,-.69,.019,1.31,.21],
  trail:[4.8,17.01,-.19,.19,.94,.34],
  flight:[5.98,21.4,-.09,.15,.94,.02],
  court:[7.79343,30.3267,-.799,.371,1,.839],
  lamp:[5.79,33.19,.47,.19,.76,-.52],
  elbow:[13.98,41.7,.52,.24,.93,-.65],
  landing:[3.96,11.84,-1.1,.925,.95,-1.14],
  upper:[-5.35,-6.16,-1.59,.223,.94,1.62],
  rear:[-4.03,5.54,-.035,.397,1,-1.57],
  incline:[-4.81,-8.23,-1.97,.68,1.38,2.01],
  overlook:[-6.05,5.42,.055,.72,1.14,-1.1]
};
