// Start the untrimmed take at the transition to the path. By this point
// the roof has settled and the last tile cue has already played.
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
const route=new Set(['trail','scouts','help','bend','gate','ascent'])

function distanceGain(s){
  if(s.phase==='trail'){
    const a=s.actors.find(a=>a.kind==='wood'&&a.flag!=='gone')
    if(!a)return .149
    // Follow the singer, including when the player stops on the stairs.
    // He passes downhill (+Z), then disappears behind the bend.
    const dz=a.z-s.hero.z
    const distance=Math.hypot(a.x-s.hero.x,dz,a.y-s.hero.y)
    return .19+.19*(1-smooth((distance-1.4)/9))-.041*smooth(dz/8)
  }
  if(s.phase==='scouts'||s.phase==='help')return .149
  if(s.phase==='bend')return .149-.028*smooth((-s.hero.z-36)/8)
  // The retreat into the gate is followed by one last flight of steps.
  // Clear the last syllable before the close-up and spoken challenge.
  return .121*smooth((s.hero.x+3.62)/10.9)
}

// The high end opens out at the passing point, then softens as the rocks
// intervene. Use the same smoothed distance envelope in play and export.
const cutoff=level=>2350+9350*smooth((level-.135)/.245)
function mountainAir(ctx,out){
  const filter=ctx.createBiquadFilter()
  filter.type='lowpass'
  filter.Q.value=-4
  filter.frequency.value=cutoff(0)
  filter.connect(out)
  return filter
}

// Stream the MP3 on the same clock/output as the game's Foley. Keeping a
// decoded stereo copy for the entire scene would be expensive on phones.
function stream(url){
  const take=new Audio(url)
  take.preload='auto'
  take.loop=true
  let gain,air,volume=0,running=false,primed=false,generation=0,retry
  function level(value){
    volume=value
    if(gain){
      gain.gain.value=value
      if(value>0)air.frequency.value=cutoff(value)
    }
    else {take.muted=value===0;take.volume=value}
  }
  level(0)
  function unlock(context){
    if(context&&!gain&&context.createMediaElementSource){
      try{
        const out=context.createGain()
        out.gain.value=volume
        out.connect(context.destination)
        air=mountainAir(context,out)
        air.frequency.value=cutoff(volume)
        context.createMediaElementSource(take).connect(air)
        gain=out;take.volume=1;take.muted=false
      }catch{ /* Keep direct element playback if the bridge is unavailable. */ }
    }
    if(running||primed)return
    // Warm the very same element in the opening click. An old completion
    // must never stop the sung line after a fast tutorial skip.
    primed=true
    const id=generation
    take.play().then(()=>{
      if(id===generation){take.pause();take.currentTime=0}
    },()=>{if(id===generation)primed=false})
  }
  function cancelRetry(){
    if(!retry)return
    for(const event of ['pointerup','keydown','click'])removeEventListener(event,retry,true)
    retry=null
  }
  function play(){
    const id=generation
    take.play().catch(error=>{
      if(id!==generation||error.name!=='NotAllowedError')return
      const blocked=performance.now()
      retry=()=>{
        cancelRetry()
        if(!running||id!==generation)return
        // Don't replay the opening line late if autoplay was blocked.
        if(take.duration>0)take.currentTime=(take.currentTime+(performance.now()-blocked)/1000)%take.duration
        play()
      }
      for(const event of ['pointerup','keydown','click'])addEventListener(event,retry,true)
    })
  }
  function run(value){
    if(value===running)return
    running=value;generation++;cancelRetry()
    if(value)play()
    else take.pause()
  }
  function rewind(){
    generation++;running=false;cancelRetry();take.pause();take.currentTime=0
  }
  return {unlock,run,level,rewind,get position(){return take.currentTime},
    get playing(){return running&&!take.paused}}
}

// Only the existing ?qa&record export needs a sample buffer. Schedule
// against the simulated clock rather than the wall time of the recording.
function recording(url,offline){
  const ctx=offline.context,out=ctx.createGain()
  const air=mountainAir(ctx,out)
  out.gain.value=0;out.connect(ctx.destination)
  let buffer,source,offset=0,start=0
  const base64=url.slice(url.indexOf(',')+1)
  const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(base64):Uint8Array.from(atob(base64),c=>c.charCodeAt(0))
  const ready=ctx.decodeAudioData(bytes.buffer).then(b=>{buffer=b})
  const position=()=>source?(offset+offline.time-start)%buffer.duration:offset
  function run(value){
    if(!!source===value)return
    if(value){
      start=offline.time;source=ctx.createBufferSource()
      source.buffer=buffer;source.loop=true;source.connect(air);source.start(start,offset)
    }else{
      offset=position();source.stop(offline.time);source=null
    }
  }
  function level(value){
    out.gain.setValueAtTime(value,offline.time)
    if(value>0)air.frequency.setValueAtTime(cutoff(value),offline.time)
  }
  return {ready,unlock(){},run,level,
    rewind(){run(false);offset=0},get position(){return position()},get playing(){return !!source}}
}

export function createSong(url,offline=null){
  const music=offline?recording(url,offline):stream(url)
  let enabled=true,paused=false,active=false,defeated=false,volume=0,sent=0
  function mix(){
    const play=active&&!paused&&!defeated
    // Muting changes the gain only. Unmuting should reveal the current
    // verse, whereas pausing the game should preserve the exact sample.
    const level=play&&enabled?volume:0
    if(level!==sent){sent=level;music.level(level)}
    music.run(play)
  }
  function reset(){
    active=paused=defeated=false
    volume=0;mix();music.rewind()
  }
  function event(e,s){
    if(e.type!=='phase'||e.phase!=='trail'||s.broken!==1||active)return
    active=true;volume=distanceGain(s);mix()
  }
  function update(s,dt){
    if(!active)return
    defeated=s.phase==='defeat'
    if(!defeated&&!route.has(s.phase)){
      active=false;volume=0;mix();return
    }
    if(!paused&&!defeated){
      const target=distanceGain(s)
      volume=Math.abs(volume-target)<.0001?target:target+(volume-target)*Math.exp(-dt*9)
    }
    mix()
  }
  return {ready:music.ready,unlock:music.unlock,event,update,reset,
    pause(value){paused=value;mix()},setEnabled(value){enabled=value;mix()},
    get playing(){return music.playing},get position(){return music.position},get volume(){return sent}}
}
