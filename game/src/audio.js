import court from '../foley/court.pcm'
import gate from '../foley/gate.pcm'
import accuse from '../foley/accuse.pcm'
import call from '../foley/call.pcm'
import ouch from '../foley/ouch.pcm'
import aiya from '../foley/aiya.pcm'
import heiyo from '../foley/heiyo.pcm'

// Offline Foley. Each cue is excited by the simulation, including the three
// drum strokes and the cut to silence before the interrupted third punch.
export function createAudio(offline=null) {
  let ctx, master, space, echoes, noise, breeze, surf, grit, breath;
  let enabled=true, paused=false, phase='intro', surge=false;
  let boots=-1, lastContact=-1, cue=0, lastStep=-1, planted=null;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const now=()=>offline?offline.time:ctx.currentTime;
  const at=()=>now()+.004;
  const gainNode=(volume,out)=>{
    const g=ctx.createGain();
    g.gain.value=volume;
    g.connect(out);
    return g;
  };
  function glide(param,value,time=.08) {
    const t=now();
    param.cancelScheduledValues(t);
    param.setTargetAtTime(value,t,time);
  }
  function air(freq,q,rate) {
    const source=ctx.createBufferSource();
    source.buffer=noise;
    source.loop=true;
    source.playbackRate.value=rate;
    const filter=ctx.createBiquadFilter();
    filter.type='bandpass';
    filter.frequency.value=freq;
    filter.Q.value=q;
    const gain=gainNode(0,space);
    source.connect(filter).connect(gain);
    source.start(0,Math.random()*2);
    return gain.gain;
  }
  function unlock() {
    if(!enabled||paused)return;
    const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Context)return;
    if(!ctx) {
      try { ctx=offline?.context||new Context({latencyHint:'interactive'}); } catch { return; }
      const limiter=ctx.createDynamicsCompressor();
      limiter.threshold.value=-11;
      limiter.knee.value=9;
      limiter.ratio.value=8;
      limiter.attack.value=.003;
      limiter.release.value=.18;
      limiter.connect(ctx.destination);
      master=gainNode(.76,limiter);
      space=gainNode(1,master);
      // A single courtyard reflection, with a second much darker return.
      echoes=ctx.createDelay(.5);
      echoes.delayTime.value=.117;
      const low=ctx.createBiquadFilter();
      low.type='lowpass';
      low.frequency.value=1380;
      echoes.connect(low).connect(gainNode(.17,space));
      low.connect(gainNode(.23,echoes));
      noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*4.1),ctx.sampleRate);
      const samples=noise.getChannelData(0);
      for(let n=0;n<samples.length;n++)samples[n]=Math.random()*2-1;
      breeze=air(432,.59,.89);
      surf=air(128,.63,.65);
      grit=air(1840,.83,1.13);
      breath=air(856,1.13,.81);
    }
    if(!offline&&ctx.state==='suspended')ctx.resume().catch(()=>{});
  }
  function mute() {
    if(!enabled||paused)stopVoices();
    if(ctx)glide(master.gain,enabled&&!paused?.76:0,.015);
  }
  function setEnabled(value){ enabled=!!value; if(enabled)unlock(); mute(); }
  function pause(value){ paused=!!value; if(!paused)unlock(); mute(); }

  // The same installed Mandarin reader as the original, rendered once so
  // the short interjections can overlap without cancelling one another.
  const clips={court,gate,accuse,call,ouch,aiya,heiyo}
  const voices=new Set(),cache={}
  const beds={
    breath:['court',4.86,.71,.96,.92],
    ouch:['ouch',0,.59,.96,.47],
    strain:['court',1.89,1.48,.9,.95],
    aiya:['aiya',0,.61,1.09,.32],
    sigh:['court',6.09,1.26,1.03,1.34],
    heiyo:['heiyo',0,.638,.84,.43],
    wince:['court',.07,1.21,.82,.44],
    settle:['court',4.07,.79,1.05,.48]
  }
  function stopVoices(){
    for(const source of voices)source.stop()
    voices.clear()
  }
  function vocal(name,offset,length,rate,gain,pan=0,delay=0){
    if(!cache[name]){
      const b=clips[name],samples=new Int16Array(b.buffer,b.byteOffset,b.length/2)
      const clip=ctx.createBuffer(1,samples.length,22050)
      const channel=clip.getChannelData(0)
      for(let i=0;i<samples.length;i++)channel[i]=samples[i]/32768
      cache[name]=clip
    }
    const source=ctx.createBufferSource(),out=gainNode(0,master),stereo=ctx.createStereoPanner()
    source.buffer=cache[name]
    const start=at()+delay,len=Math.min(length,source.buffer.duration-offset)/rate
    source.playbackRate.setValueAtTime(rate,start)
    if(pan!==0)source.playbackRate.linearRampToValueAtTime(rate*.87,start+len)
    stereo.pan.value=pan
    source.connect(stereo).connect(out)
    out.gain.setValueAtTime(0,start)
    out.gain.linearRampToValueAtTime(gain,start+.018)
    out.gain.setValueAtTime(gain,start+len*.82)
    out.gain.linearRampToValueAtTime(0,start+len)
    const echo=ctx.createDelay(.22)
    echo.delayTime.value=.093+Math.abs(pan)*.042
    out.connect(echo).connect(gainNode(.12,master))
    voices.add(source)
    source.onended=()=>voices.delete(source)
    source.start(start,offset);source.stop(start+len)
  }
  function envelope(volume,duration,attack,start,wet) {
    const out=gainNode(0,space);
    if(wet)out.connect(echoes);
    out.gain.setValueAtTime(.00001,start);
    out.gain.linearRampToValueAtTime(Math.max(.0001,volume),start+attack);
    out.gain.exponentialRampToValueAtTime(.00001,start+duration);
    return out;
  }
  function mode(hz,end,volume,duration,delay=0,wet=false) {
    const t=at()+delay,osc=ctx.createOscillator();
    osc.frequency.setValueAtTime(hz,t);
    osc.frequency.exponentialRampToValueAtTime(end,t+Math.min(.16,duration*.68));
    osc.connect(envelope(volume,duration,.003,t,wet));
    osc.start(t);osc.stop(t+duration+.005);
  }
  function rustle(hz,end,volume,duration,delay=0,attack=.003,q=.65,wet=false) {
    const t=at()+delay,source=ctx.createBufferSource();
    const filter=ctx.createBiquadFilter();
    source.buffer=noise;
    filter.type='bandpass';
    filter.Q.value=q;
    filter.frequency.setValueAtTime(hz,t);
    filter.frequency.exponentialRampToValueAtTime(end,t+duration*.79);
    source.connect(filter).connect(envelope(volume,duration,attack,t,wet));
    source.start(t,Math.random());
    source.stop(t+duration+.005);
  }
  function slam(weight=1,delay=0) {
    const r=.94+Math.random()*.12;
    mode(145*r,48*r,.42*weight,.39,delay,true);
    mode(319*r,93*r,.18*weight,.138,delay);
    rustle(1000,108,.75*weight,.24,delay);
    rustle(3550,620,.23*weight,.078,delay+.003);
  }
  function step(strength,soil=false,delay=0) {
    const jitter=.95+Math.random()*.1;
    mode(116*jitter,58,.212*strength,.217,delay);
    rustle(747,163,.48*strength,.154,delay);
    rustle(soil?2190:1260,475,.14*strength,soil?.32:.177,delay+.024,.01);
  }
  function fracture(intensity=1) {
    rustle(2940,194,.69*intensity,.41,0,.003,.72,true);
    for(let i=0;i<7;i++){
      const delay=.013+.013*i*i+Math.random()*.045;
      mode(349+Math.random()*720,247,.094*intensity,.11,delay);
      rustle(2267,715,.26*intensity,.132,delay);
    }
  }
  // A resonant surface continues vibrating beyond the initial transient.
  function ring(hz,gain,length,delay=0) {
    const t=at()+delay,osc=ctx.createOscillator(),out=gainNode(0,space);
    osc.frequency.value=hz;
    out.gain.setValueAtTime(0,t);
    out.gain.linearRampToValueAtTime(gain,t+.002);
    out.gain.exponentialRampToValueAtTime(.032*gain,t+length*.84);
    out.gain.linearRampToValueAtTime(0,t+length);
    osc.connect(out);
    osc.start(t);osc.stop(t+length+.005);
  }
  // Irregular air pockets breaking in a tilted earthenware jar, then
  // a quieter swallow. Keep the short, damped pot resonance underneath.
  function gulp(size) {
    const pitch=.9+Math.random()*.2;
    rustle(446,171,.26*size,.451,0,.043,1.23);
    mode(114*pitch,183*pitch,.09*size,.181,.013);
    mode(241*pitch,376*pitch,.061*size,.173,.033);
    rustle(921,330,.142*size,.32,.093,.044,1.72);
    mode(155*pitch,81*pitch,.074*size,.205,.144);
    for(let i=0;i<(size>.9?5:3);i++){
      const hz=(280+375*Math.random())*pitch;
      const t=.042*i+Math.random()*.024;
      mode(hz,hz*1.78,.022*size,.091,t);
    }
  }
  function timber(weight,delay=0) {
    mode(162,87,.26*weight,.341,delay,true);
    ring(289,.083*weight,.19,delay+.004);
    ring(412,.047*weight,.141,delay+.006);
    rustle(1403,295,.48*weight,.212,delay,.002,.91);
    rustle(3210,712,.31*weight,.132,delay+.018);
  }
  function roofTiles(n,weight) {
    for(let i=0;i<n;i++){
      const t=.022*i+Math.random()*.044,hz=703+Math.random()*998;
      const g=weight*(.52+.48*Math.random())*(1-i*.62/n);
      // Dry clacks above a bed of rolling clay. Each edge strikes once.
      ring(hz,.073*g,.083+Math.random()*.084,t);
      ring(hz*1.82,.039*g,.111,t+.002);
      rustle(hz*3.6,733,.29*g,.143,t,.002,.88);
    }
    rustle(1310,182,.43*weight,.57,0,.061,.59,true);
  }
  function gateImpact(broken) {
    if(!broken){
      // The oak leaves seat together, then the knockers slap the timber.
      timber(.83);
      mode(102,57,.47,.69,0,true);
      ring(154,.101,.316,.021);
      rustle(370,85,.38,.59,.024,.031,.76,true);
      ring(728,.057,.256,.074);
      ring(1264,.027,.223,.082);
      return;
    }
    // A shoulder hits low, followed by a sharp split at the inner brace.
    mode(147,37,.63,.58,0,true);
    rustle(651,112,.77,.258,0,.004,.67,true);
    timber(1.05,.019);
    for(const t of [.031,.054,.089,.137,.18]){
      ring(260+478*Math.random(),.087,.118,t);
      rustle(2710+950*Math.random(),533,.38,.12,t,.001,.85);
    }
  }
  function guardian(e,land){
    const pitch=e.god==='blue'?1.13:.91;
    if(land){
      mode(103*pitch,39*pitch,.49,.565,0,true);
      mode(186*pitch,92*pitch,.21,.221,.008);
      rustle(751,94,.73,.33,.003,.005,.62,true);
      rustle(244,88,.4,.772,.079,.092);
    }else{
      // Painted clay breaks loose in small, hard pieces before the jump.
      rustle(1931,437,.36,.325,0,.003,.84,true);
      rustle(483,129,.52,.617,.045,.121);
      mode(132*pitch,69*pitch,.162,.358,.008);
    }
    for(let i=0;i<6;i++){
      const t=.029+i*i*.013+Math.random()*.054;
      ring((419+Math.random()*438)*pitch,.03,.079,t);
      rustle(2128,806,.174,.103,t,.002,.84);
    }
  }
  // The practice bout and monk encounters share a dry, close sound. Do
  // not double the contact for a wide punch that catches several robes.
  const brawling=()=>phase==='learn'||phase==='scouts'||phase==='help'||phase==='court1'||phase==='court2';
  // Both fighters share the same four sleeve and body sounds. The officer's
  // whoosh is emitted mid-stroke, only 85 ms before his drive makes contact.
  const duelFist=e=>phase==='duel'&&['punch','hook','stamp','drive'].includes(e.kind);
  function sleeve(kind,load,late=false){
    switch(kind){
      case 'kick':
        // First the supporting foot digs in, then the raised leg extends.
        step(.57,false,.079);
        rustle(587,97,.49,.297,.147,.109,.83);
        rustle(2081,643,.21,.17,.21,.046);
        break;
      case 'swing':
        rustle(613,84,.39+.25*load,.268,0,.066,.85);
        rustle(2100,437,.13+.14*load,.157,.026,.039);
        break;
      case 'stamp':rustle(574,129,.39,.18,.051,.055);break;
      case 'drive':
        rustle(781,113,.43+.15*load,.27,0,late?.061:.085);
        rustle(1572,472,.158,.163,late?.015:.042,.055);
        break;
      default:
        rustle(kind==='hook'?902:1363,271,.33,.184,.017,.084,.89);
    }
  }
  function soleStrike(heavy){
    const k=heavy?1.31:.92;
    mode(103,38,.424*k,.512,0,true);
    rustle(1153,171,.66*k,.223);
    rustle(184,64,.437*k,.423,.027,.022);
    for(const t of [.058,.083,.129,.191]){
      rustle(2296,582,.135*k,.108,t);
      mode(531+231*Math.random(),354,.024*k,.061,t);
    }
  }
  function bodyContact(kind,load){
    const pitch=.954+.092*Math.random();
    if(kind==='stamp'){
      // The heel already landed in the stamp event.
      rustle(823,275,.251,.172,.025,.012);
    }else if(kind==='kick'){
      // Blunt sole against the torso, then the sandal skids on stone.
      mode(123*pitch,43,.51,.575,0,true);
      mode(229*pitch,89,.209,.243,.006);
      rustle(706,134,.75,.285);
      rustle(2162,439,.26,.127,.005);
      rustle(1553,362,.18,.423,.099,.042);
      rustle(332,103,.34,.493,.026,.046,.57);
    }else if(kind==='swing'||kind==='drive'){
      const k=.69+.49*load,arc=kind==='swing';
      mode((arc?158:128)*pitch,46,.432*k,.43+.13*load,0,true);
      mode(279*pitch,109,.16*k,.127,.004);
      rustle(arc?1396:868,141,.75*k,.251);
      rustle(3413,845,.273*k,.091,.004);
      rustle(412,91,.32*k,.389,.033,.031);
    }else{
      const k=kind==='hook'?1.1:1;
      mode(184*pitch,78,.328*k,.237);
      rustle(1319,217,.598*k,.166);
      rustle(3039,613,.219*k,.072,.004);
    }
  }
  // A staff held across both palms answers the fist with a short, hollow
  // knock. Breaking the guard drives the bar up and the rear foot back.
  function staffGuard(kind,broken){
    const heavy=kind==='swing'||kind==='drive'
    const weight=broken?1.24:heavy?1.07:.79
    const pitch=.96+.08*Math.random()
    mode(356*pitch,167,.31*weight,.139,0,true)
    ring(679*pitch,.16*weight,.077)
    rustle(1591,463,.49*weight,.131,.004,.002,1.05)
    if(broken){
      mode(134,41,.45,.47,0,true)
      rustle(1092,312,.38,.26,.025,.023)
      step(.67,false,.162)
      rustle(1246,375,.26,.349,.196,.052)
    }else{
      mode(146,74,.17*weight,.176)
      rustle(859,284,.18*weight,.227,.054,.025)
    }
  }
  // Driven by stage time so hit stop and pause also suspend the collapse.
  // The jar, column lock and actual blow are individual simulation events.
  const cuesByPhase={
    ram:[
      [.45,()=>step(.96)],
      [.62,()=>rustle(739,93,.51,.308,0,.128,.77,true)],
      // The leaves hit their stops after the pause at shoulder contact.
      [1.2,()=>{timber(.57);timber(.39,.067);ring(688,.047,.212,.085);}]
    ],
    drink:[
      [.34,()=>rustle(1381,418,.135,.68,0,.12)],
      [.91,()=>gulp(.93)],[1.455,()=>gulp(.74)],
      [1.917,()=>gulp(1.11)],[2.57,()=>gulp(.83)],
      [3.14,()=>rustle(485,276,.156,.78,0,.132)],
      [3.81,()=>rustle(1434,419,.12,.61,0,.132)],
      [4.67,()=>rustle(608,1366,.139,.59,0,.099)],
      [4.91,()=>{step(.81);rustle(1437,319,.17,.57,.087,.084);}]
    ],
    break:[
      [.086,()=>step(1.06)],
      [.44,()=>{timber(.56);roofTiles(7,.69);}],
      [.73,()=>{
        roofTiles(11,1.2);mode(116,49,.36,.588,0,true);
        rustle(171,68,.57,1.02,.012,.21,.63,true);
      }],
      [.99,()=>{
        timber(1.17);mode(97,34,.47,.737,0,true);
        rustle(328,47,.81,.834,0,.027,.62,true);
      }],
      [1.13,()=>{timber(.56);roofTiles(6,.81);}]
    ]
  };
  function drum() {
    const r=.985+Math.random()*.03;
    mode(117*r,56*r,.56,1.19,0,true);
    mode(153*r,101*r,.205,.85,.009,true);
    mode(219*r,143*r,.114,.62,.012);
    rustle(3450,415,.36,.101,0,.001,.49,true);
    rustle(353,113,.34,.616,.006);
  }
  function bronze(weight=.57) {
    slam(.87*weight);
    // A wide, struck bronze vessel has several inharmonic decays.
    for(const [hz,gain,len] of [[136,.21,2.58],[213,.177,2.9],[333,.12,1.82],[548,.095,1.3],[817,.071,.93],[1438,.043,.59]]) {
      mode(hz*1.013,hz,gain*weight,len,.009,true);
      mode(hz*1.016,hz+2.8,gain*weight*.34,len*.89,.012);
    }
    rustle(4830,642,.53*weight,.189,0,.002,.91);
    rustle(406,1403,.19*weight,1.42,.11,.27);
  }
  function event(e) {
    if(e.type==='phase'){
      phase=e.phase;
      if(phase!=='enter')surge=false;
      boots=-1;
      cue=0;
      if(phase==='drink'){planted=null;lastContact=-1;lastStep=-1;}
    }
    if(e.type==='tide')surge=true;
    if(!enabled||paused||!ctx)return;
    switch(e.type) {
      case 'phase':
        glide(space.gain,phase==='halt'||phase==='wake'||phase==='end'?.014:
          phase==='recognize'?.33:1,phase==='halt'?.009:.095);
        if(phase==='struggle')rustle(183,1027,.22,.92,.051,.23);
        if(phase==='daze')rustle(113,62,.25,1.54,.04,.34);
        if(phase==='fist')rustle(215,750,.152,.56,.036,.215);
        if(phase==='front')rustle(88,334,.37,1.68,.001,.39,.82,true);
        break;
      case 'woodStep': {
        const power=(e.behind?.68:1)*(.13+.72/(1+.13*e.distance*e.distance))
        step(power*.51)
        rustle(2245,940,.24*power,.257,.032,.018)
        for(const [hz,delay] of [[508,.026],[812,.049],[613,.103]]){
          mode(hz,hz*.57,.131*power,.088,delay,true)
        }
        break
      }
      case 'scramble':
        rustle(825,278,.23,.34,0,.033)
        step(.53,false,.149);step(.43,false,.428)
        break
      case 'reinforce':
        for(let i=0;i<6;i++)step(.2+.054*i,false,.15*i)
        rustle(873,341,.23,.65,.06,.15,.87,true)
        break
      case 'join':step(.62);mode(328,159,.097,.17,.066);break
      case 'setJar':
        mode(177,122,.23,.33);
        ring(452,.113,.294,.003);
        ring(1028,.049,.172,.004);
        ring(1739,.022,.151,.005);
        rustle(1780,331,.33,.116);
        rustle(767,242,.139,.244,.063,.017);
        break;
      case 'postLock':
        rustle(462,1648,.13,.156,0,.051);
        mode(619,563,.087,.149,.061);
        rustle(2607,844,.24,.077,.06);
        break;
      case 'wind':
        if(brawling()){
          rustle(361,1114,.195,.424,0,.085,.91);
          rustle(776,183,.156,.22,0,.021);
        }else rustle(147,772,.19,.58,0,.162);
        break;
      case 'march':
        step(.61,true,.017*e.rank);
        rustle(1168+86*e.rank,418,.168,.18,.024*e.rank);
        break;
      case 'whoosh': {
        const kick=e.kind==='kick',short=e.kind==='punch'||e.kind==='hook', hi=short?1243:903;
        if(['thrust','sweep','chop'].includes(e.kind)){
          const chop=e.kind==='chop',sweep=e.kind==='sweep'
          const volume=e.by==='soldier'&&e.group===1?.56:1;
          rustle(sweep?820:1126,chop?96:161,volume*(chop?.72:.44),sweep?.54:.41,0,chop?.152:.103,.8,true);
          if(chop)step(.95,true,.09);
          break;
        }
        if(e.rush){
          step(.99,true)
          rustle(366,109,.42,.321,0,.087,.84,true)
          break
        }
        if(duelFist(e)||!e.by&&brawling()){sleeve(e.kind,e.charge??0,e.by==='luda');break;}
        if(e.kind==='stamp'){rustle(438,109,.46,.203,.031,.037);break;}
        if(e.kind==='slam'){
          rustle(557,124,.64,.27,0,.081,.93);
          rustle(1704,293,.38,.16,.063,.058);
          break;
        }
        const t=kick?.182:.006;
        rustle(hi,119,short?.39:.53,short?.233:.329,t,.072,.94);
        if(!short)rustle(2059,310,.14,.248,t+.022,.085);
        if(kick)step(.68,false,.019);
        break;
      }
      case 'stamp':
        if(phase==='duel'||!e.by&&brawling()){soleStrike(e.heavy);break;}
        step(e.heavy?1.6:1.15,phase.startsWith('army'));
        mode(95,31,e.heavy?.32:.17,.46,0,true);
        break;
      case 'spear':
        if(!e.hit&&e.kind==='chop')rustle(614,145,.37,.33,.043,.032,.93,true);
        break;
      case 'hit':
        if(now()-lastContact>.028){
          lastContact=now();
          if(duelFist(e)||!e.by&&!e.stone&&brawling()){bodyContact(e.kind,e.charge??0);break;}
          slam(({punch:.83,hook:.91,stamp:.75,drive:1.24})[e.kind]??1.13);
          if(e.stone)fracture(.46);
          if(e.kind==='kick')rustle(258,74,.63,.42,.017);
        }
        break;
      case 'blow':
        slam(e.round===2?1.28:1.12);
        mode(146,132,.055,.41,.013,true);
        if(e.round===1){
          for(const i of [0,.055,.131,.179,.285])mode(520-i*700,113,.097,.128,.033+i,true);
          rustle(863,211,.285,.41,.042,.012);
        }else{
          rustle(2493,624,.37,.369,.027,.038,.83,true);
          rustle(1714,291,.248,.47,.104,.061);
        }
        break;
      case 'block':
        if(e.perfect){
          mode(738,568,.21,.207,.008,true);
          rustle(2050,390,.46,.19,.025);
        }
        if(e.targetKind==='monk'||e.targetKind==='soldier'){staffGuard(e.kind,false);break;}
        if(['punch','hook','stamp','drive'].includes(e.kind)){
          slam(e.kind==='drive'?.86:.56);
          rustle(756,235,.34,.29,.018,.031);
          break;
        }
        mode(341,227,.235,.211,0,true);
        mode(665,553,.118,.15);
        rustle(1740,860,.43,.103);
        break;
      case 'counter':
        // The rear hand slides down the staff as the monk steps back in.
        rustle(1865,631,.28,.183,.004,.022,1.3);
        mode(293,178,.095,.104,.027);
        step(.58,false,.099);
        break;
      case 'hurt':
        if(duelFist(e)&&!e.protected)bodyContact(e.kind,0);
        else slam(e.protected?.49:e.high?.89:.62);
        rustle(532,145,e.protected?.17:.28,e.high?.44:.215,.045);
        if(e.high&&!e.protected)step(.7,false,.147);
        break;
      case 'sand': rustle(1670,213,.31,.75,.224,.057);step(.65,true,.429);break;
      case 'thud':
        if(e.kind==='censer'){bronze(1.16);mode(104,48,.34,.64,.02,true);break;}
        slam(.74);rustle(950,300,.19,.514,.063);
        if(e.kind==='armor')for(let i=0;i<5;i++)mode(697+97*i,386,.103,.21,.023*i,true);
        break;
      case 'grip':
        rustle(1837,517,.26,.228,0,.018,.67);
        step(.74,false,.119);
        break;
      case 'toss':
        rustle(688,125,.56,.59,0,.049,.78,true);
        step(.93,false,.222);
        break;
      case 'bronze': bronze();break;
      case 'knock': gateImpact(false);break;
      case 'taunt': vocal('gate',0,2,1.03,.68);break;
      case 'chip': slam(.87);rustle(1300,154,.28,.64,.08);break;
      case 'bell':
        for(const [hz,amp] of [[132,.14],[268,.08],[407,.045],[716,.025]])mode(hz,hz*.995,amp,2.8,.009)
        break;
      case 'drum': drum();break;
      case 'shut':
        rustle(307,118,.34,.618,0,.136,.85,true);
        rustle(801,328,.22,.421,.097,.117,3.8);
        for(const t of [.016,.114,.212,.298,.37,.43])rustle(291-t*226,98,.21,.158,t,.011,2.07);
        break;
      case 'door':gateImpact(phase==='ram');break;
      case 'latch':
        rustle(1489,489,.44,.178,0,.031,1.02);
        ring(376,.109,.141,.053);
        ring(903,.064,.122,.054);
        ring(1526,.032,.139,.058);
        mode(231,102,.24,.207,.057,true);
        rustle(2138,354,.44,.153,.053);
        break;
      case 'tide':rustle(92,291,.48,1.52,.078,.31,.46,true);break;
      case 'rumble':
        rustle(162,63,.82,1.64,0,.257,.64,true);
        rustle(783,206,.216,.82,.094,.159,1.06);
        break;
      case 'stoneWake':guardian(e,false);break;
      case 'stoneLand':guardian(e,true);break;
      case 'crack':
        if(phase==='break'){
          timber(1.17);
          mode(138,45,.51,.428,0,true);
          rustle(2756,1053,.48,.181,.026,.002,1.08,true);
          rustle(608,178,.31,.452,.066,.051,1.39);
          for(const t of [.019,.057,.078,.137,.21]){
            rustle(2020+Math.random()*1080,552,.29,.085,t,.001,.74);
            ring(280+Math.random()*398,.069,.099,t);
          }
        }else{slam(1.12);fracture();}
        break;
      case 'deitySlam':
        if(e.god==='red'){
          mode(102,34,.66,.68,0,true);
          rustle(632,73,.71,.66,0,.009,.7,true);
          fracture(.48);
        }else if(e.move==='pierce'){
          rustle(2081,274,.74,.216,0,.008,.82,true);
          mode(613,392,.104,.258,.015,true);
        }else if(e.move==='cross'){
          rustle(825,104,.86,.423,0,.028,.72,true);
          mode(252,112,.156,.41,.018,true);
        }else{
          rustle(1420,126,.83,.35,0,.026,.66,true);
          mode(386,169,.14,.45,.025,true);
        }
        break;
      case 'breakGuard':
        if(e.targetKind==='monk'||e.targetKind==='soldier'){staffGuard(e.kind,true);break;}
        mode(515,307,.245,.24,0,true);
        rustle(2321,708,.5,.196);
        mode(136,53,.36,.34,.05,true);
        break;
      case 'shatter':
        mode(133,32,.52,.54,.054,true);
        // A brief hush while the print holds, then the fragments land.
        rustle(2108,227,.48,.55,.824,.018,.76,true);
        for(let i=0;i<6;i++)mode(467+i*73,194,.121,.136,.834+i*i*.015,true);
        break;
      case 'ink': rustle(490,85,.3,1.09,0,.061);break;
      case 'clasp':
        mode(422,205,.19,.183,0,true);
        rustle(1972,351,.56,.14);
        rustle(558,171,.26,.36,.046);
        break;
      case 'brace':
        step(1.24,true);
        rustle(856,328,.42,.388,.007,.052);
        break;
      case 'disarm':
        rustle(1624,202,.253,.36,.012,.071);
        rustle(531,187,.28,.38,.231,.114);
        break;
      case 'staffLand':
        for(const i of [0,.15,.237]){
          mode(326,227,.26*(1-i*2.5),.16,i,true);
          rustle(2610,451,.29*(1-i*2.3),.12,i);
        }
        break;
      case 'recognize': vocal('accuse',0,1,.84,.95);break;
      case 'groan': {
        const [clip,start,duration,speed,gain]=beds[e.sound]
        const pitch=[1.14,.98,.935,1.025,.89,1.075][e.index]
        vocal(clip,start,duration,speed*pitch,gain*(e.index===4?.81:1),e.pan)
        if(e.sound==='ouch')vocal('court',4.12,.79,.81,.44,e.pan,.32)
        if(e.sound==='heiyo')vocal('court',4.87,.87,.9*pitch,.61,e.pan,.43)
        break;
      }
      case 'call': vocal('call',0,.64,.77,.93);break;
    }
  }
  function update(state,dt,foot) {
    if(!enabled||paused||!ctx||!state?.hero)return;
    const h=state.hero,t=state.time,war=state.environment==='battle';
    const quiet=['intro','wake','halt','end','recognize','final'].includes(state.phase);
    const tide=(state.phase==='drums'&&surge)||war;
    const w=1+.198*Math.sin(t*.93)+.095*Math.sin(t*1.72);
    const gap=surge?1:0
    const wave=gap*(.16+.45*Math.exp(-Math.abs(state.elapsed-.92)*1.4))
    const wash=tide?(.071+.064*state.smoke+.142*state.dust)*w:.019;
    glide(breeze,quiet?0:w*(war?.086:state.phase==='drink'?.032:.052)+wave*.237,surge?.14:.35);
    glide(surf,quiet?0:wash+wave*.56,surge?.085:.21);
    glide(grit,quiet?0:.015+w*state.dust*.041+wave*gap*.061,surge?.215:.28);
    const effort=state.fighting?clamp((h.strain??0)/100):0, cycle=Math.sin(t*3.8);
    glide(breath,effort*(.18*Math.max(0,cycle)+.074*Math.max(0,-cycle)),.065);
    if(quiet||state.lag>0)return;
    if(state.phase==='gods'){
      const a=state.actors.find(b=>b.kind==='red'&&b.flag==='enemy'&&b.action==='attack')
      if(a){
        const raised=a.duration*.36,drop=a.duration*.531
        if(a.t>=raised&&a.t-dt<raised){
          rustle(248,794,.28,.415,0,.17,.77,true)
          mode(118,82,.12,.35)
        }
        if(a.t>=drop&&a.t-dt<drop)rustle(1204,71,.57,.326,0,.136,.87,true)
      }
    }
    const rival=state.rival
    if(state.phase==='duel'&&rival?.action==='attack'&&rival.rush){
      const load=rival.duration*.185,throwAt=rival.duration*.65
      if(rival.t>=load&&rival.t-dt<load)rustle(298,986,.23,.517,0,.21,.73,true)
      if(rival.t>=throwAt&&rival.t-dt<throwAt)sleeve('drive',1,true)
    }
    // Follow the actual windup. A blow interrupted before the staff is
    // in motion stays silent; a clean sidestep still hears it sweep past.
    if(brawling())for(const a of state.actors){
      if(a.kind!=='monk'||a.action!=='attack')continue
      const chop=a.move==='chop',sweep=a.move==='sweep'
      const lead=chop?.167:sweep?.145:.092
      const start=a.duration*.58-lead
      if(a.t>=start&&a.t-dt<start){
        rustle(chop?1046:sweep?769:1591,chop?93:sweep?154:342,
          chop?.54:sweep?.45:.34,lead+.173,0,lead*.78,.89,true)
      }
    }
    // The animation chooses the supporting foot for strides, side steps,
    // guard and charging. Keep the shoe and Foley on the same clock.
    if(foot&&foot!==planted&&now()-lastStep>.13){
      const weight=h.slope?.99:h.action==='walk'?.87:.61
      step(weight,war)
      if(h.slope)rustle(1351,447,.109,.156,.018)
      lastStep=now()
    }
    planted=foot
    if(h.action==='kick'&&h.miss){
      // No body contact. The forward sole slaps down before the trailing
      // foot catches the full weight. Do not queue across a pause.
      if(h.t>=.575&&h.t-dt<.575){
        step(1.18,war)
        rustle(1135,227,.26,.312,.026,.014)
        lastStep=now()
      }
      if(h.t>=.84&&h.t-dt<.84){
        step(.83,war)
        lastStep=now()
      }
    }
    if(state.phase==='rival'&&state.elapsed<3.04){
      const stepId=Math.floor(state.elapsed/.427);
      if(stepId!==boots){
        boots=stepId;
        step(.44+clamp(state.elapsed/3)*.55,true);
        rustle(2397,997,.108,.305,.03);
      }
    }
    const cues=cuesByPhase[state.phase];
    while(cues&&cue<cues.length&&state.elapsed>=cues[cue][0]){
      const [time,play]=cues[cue++];
      if(state.elapsed-time<=Math.max(.06,dt))play();
    }
  }
  return {unlock,setEnabled,event,update,pause,stopVoices,get context(){return ctx}};
}
