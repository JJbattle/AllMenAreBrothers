// A glimpse beyond the playable limit. The lower stairs land on level stone
// before turning east around the cliff, then disappear behind a shoulder.
export function lowerBend(slab,block,grass,range){
  for(let row=0;row<4;row++){
    const n=-12+row*.75;
    let x=-6.5;
    for(const end of [-5.6+range(-.28,.24),-4.6+range(-.15,.31),-3.5]){
      slab(x,n,end-x-.006,.744,-2.06,.56+range(-.005,.005),range(.8,1.02),.017);
      x=end;
    }
    slab(-6.72,n,.22,.744,-2.18,range(.84,.95),.88);
    slab(-6.5+row*.75,-12.22,.748,.22,-2.18,range(.84,.92),.88);
  }
  for(let i=0;i<12;i++){
    const x=-3.5+.4*i,z=-1.5-.15*(i+1),join=-10.5+range(-.61,.61);
    slab(x,-12,.408,join+12-.005,z-.44,.44,range(.85,1.09),.019);
    slab(x,join,.408,-9-join,z-.44,.44,range(.85,1.09),.019);
    if(i%2===0)for(const n of [-12.22,-8.99])slab(x,n,.796,.22,z-.69,.81,.86);
  }
  // Fractured lips on the outside of the turn, kept below the skyline.
  for(let i=0;i<12;i++){
    const x=-7.46+i*.83,grade=Math.max(0,x+3.5)*.375;
    block(x,-12.97,-7.4,range(.94,1.43),range(.84,1.14),range(6.14,6.94)-grade,.04,-.1,.9);
    block(x,-14.1,-10.3,range(1.21,2),range(1.13,1.75),range(7.62,8.77)-grade,-.24,-.3,.88);
  }
  for(let i=0;i<6;i++){
    const n=-12.36+i*1.18;
    block(-7.47,n,-6.05,range(.8,1.12),range(1.05,1.61),range(4.96,5.75),-.16,-.12);
  }
  // The spurs also need a footing when peering back from beyond the cliff.
  for(let i=0;i<6;i++){
    const n=-15.77+i*1.39;
    block(-9.34,n,-11.2,range(1.78,2.41),range(1.91,2.54),range(7.41,9.08),.35,.11,.89);
    block(-11.8,n,-16.2,range(2.21,3.32),range(2.28,3.12),range(9.13,11.44),.29,.19,.89);
  }
  // A large spur blocks the far cut even from the highest orbit.
  for(let i=0;i<7;i++){
    const x=-2.65+i*1.09;
    block(x,-7.71,-5.48,1.32,1.24,range(4.66,6.02),.07,.19);
    if(i>=3)block(x,-9.08,-6.2,1.41,1.43,range(5.76,6.51),.47,.21,.92);
    if(i>=4)block(x,-13.01,-7.01,1.53,1.24,range(5.91,6.94),.25,-.23,.92);
  }
  block(-1.53,-8.86,-5.1,1.23,1.02,5.66,.08,.17,.96);
  block(1.18,-9.47,-5.73,1.99,2.05,5.08,.04,-.15,.96);
  block(2.19,-11.03,-6.62,1.98,1.83,4.72,.12,-.18,.95);
  for(let i=0;i<24;i++){
    const x=range(-6.52,-1.1),z=-1.52-Math.max(0,x+3.5)*.375;
    grass(x,range(-12.12,-11.85),z,range(.24,.75));
  }
  for(let i=0;i<20;i++){
    const n=range(-11.86,-5.17),z=Math.max(-1.5,Math.ceil((n+5)/.4)*.15);
    grass(i%3||n< -9?-6.46:-3.55,n,z-.04,range(.24,.67));
  }
}
