// Deterministic full take. Simulate two 60 Hz ticks per video frame.
// Only the game's own Web Audio graph is rendered. No desktop sound capture.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path')
const {pathToFileURL}=require('node:url'),{spawn,execFileSync}=require('node:child_process'),{once}=require('node:events')
async function main(){
 const out=path.resolve(process.argv[2]||'game/dist/recording')
 fs.mkdirSync(out,{recursive:true})
 const bin=process.env.FFMPEG||'ffmpeg'
 const video=path.join(out,'take.mp4'),pcm=path.join(out,'foley.pcm'),film=path.join(out,'全关试演.mp4')
 const fps=Number(process.env.FPS||30)
 if(![15,20,30,60].includes(fps))throw new Error('Use a divisor of 60')
 const args=process.env.NATIVE_GL?['--enable-gpu']:['--disable-accelerated-2d-canvas','--enable-unsafe-swiftshader','--use-angle=swiftshader']
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true,args})
 const p=await browser.newPage({viewport:{width:1152,height:648}})
 let ff
 try{
  p.on('pageerror',e=>console.error(String(e).slice(0,240)))
  await p.goto(pathToFileURL(path.join(__dirname,'dist/index.html')).href+'?qa=1&record=1')
  await p.waitForFunction(()=>window.review)
  await p.addStyleTag({content:'nav,#hint,#charging,#hud,#enemy,#pad{display:none!important}#line{font-size:32px;bottom:9%}'})
  await p.click('#watch')
  ff=spawn(bin,['-hide_banner','-loglevel','error','-y','-framerate',String(fps),'-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-c:v','libx264','-preset','fast','-crf','20','-pix_fmt','yuv420p',video],{windowsHide:true,stdio:['pipe','inherit','inherit']})
  const done=once(ff,'close')
  const dev=await p.context().newCDPSession(p)
  let last='',n=0
  for(;n<fps*178;n++){
    const phase=await p.evaluate(sec=>window.review.frame(sec).phase,1/fps)
    if(phase!==last){console.log('shot',n,phase);last=phase}
    if(phase==='end'||(process.env.SAMPLE&&n>=fps*2))break
    const bytes=Buffer.from((await dev.send('Page.captureScreenshot',{format:'jpeg',quality:93,optimizeForSpeed:true})).data,'base64')
    if(!ff.stdin.write(bytes))await once(ff.stdin,'drain')
  }
  ff.stdin.end();const [code]=await done
  if(code!==0||(!process.env.SAMPLE&&last!=='end'))throw Error('Incomplete video')
  const audio=await p.evaluate(()=>window.review.pcm())
  fs.writeFileSync(pcm,Buffer.from(audio,'base64'))
  execFileSync(bin,['-loglevel','error','-y','-i',video,'-f','s16le','-ar','48000','-ac','2','-i',pcm,'-c:v','copy','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',film],{windowsHide:true})
  console.log('OK',n,'frames',fs.statSync(film).size,'bytes',film)
 }finally{if(ff&&ff.exitCode===null)ff.stdin.end();await browser.close()}
}
main().catch(err=>{console.error(String(err).slice(0,490));process.exitCode=1})
