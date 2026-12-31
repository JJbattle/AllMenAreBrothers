// Capture only empty scenery. The stick and action buttons own their own
// pointer IDs, so a second thumb can turn the view while walking.
export function bindLook({area,reset,film,stage,enabled,takeOver,act}){
 const fingers=new Map()
 let timer,held=false
 function center(){
  film.center()
  reset.hidden=true
 }
 function clear(){
  clearTimeout(timer)
  fingers.clear()
  held=false
 }
 function show(){reset.hidden=!film.orbiting}
 function swing(p){
  if(!enabled()||p.dragging||stage.phase!==p.phase)return
  act(p.button===2?'kick':'attack')
  held=p.button!==2
  p.acted=true
 }
 function distance(){
  const [a,b]=fingers.values()
  return Math.max(12,Math.hypot(a.x-b.x,a.y-b.y))
 }
 area.addEventListener('pointerdown',e=>{
  if(e.target!==area||!enabled()||fingers.size>=2)return
  if(e.button===1){center();return}
  const p={x:e.clientX,y:e.clientY,button:e.button,phase:stage.phase}
  area.setPointerCapture(e.pointerId)
  fingers.set(e.pointerId,p)
  if(fingers.size===2){
   clearTimeout(timer)
   for(const f of fingers.values())f.dragging=true
  }else if(p.phase==='final'){
   swing(p)
  }else if(stage.fighting||p.phase==='learn'){
   // A short click strikes on release. Long presses still charge.
   timer=setTimeout(()=>swing(p),180)
  }
 })
 area.addEventListener('pointermove',e=>{
  const p=fingers.get(e.pointerId)
  if(!p||!enabled()||p.phase==='final'||p.acted)return
  const dx=e.clientX-p.x,dy=e.clientY-p.y
  if(!p.dragging&&Math.hypot(dx,dy)<5)return
  clearTimeout(timer)
  takeOver()
  p.dragging=true
  const pinching=fingers.size===2,old=pinching&&distance()
  p.x=e.clientX;p.y=e.clientY
  if(pinching)film.zoom(Math.log(old/distance()))
  else film.turn(dx/innerHeight,dy/innerHeight)
  show()
 })
 function finish(e){
  const p=fingers.get(e.pointerId)
  if(!p)return
  fingers.delete(e.pointerId)
  clearTimeout(timer)
  if(e.type==='pointerup'&&!p.dragging&&!p.acted&&p.phase===stage.phase&&enabled()){
   if(stage.fighting||p.phase==='learn')swing(p)
   else takeOver()
  }
  if(held&&p.acted){
   if(e.type==='pointerup'&&!p.dragging)stage.release()
   else if(stage.chargeHeld)stage.cancelHold()
   held=false
  }
 }
 for(const name of ['pointerup','pointercancel','lostpointercapture'])area.addEventListener(name,finish)
 area.addEventListener('wheel',e=>{
  if(!enabled()||stage.phase==='final')return
  e.preventDefault()
  takeOver()
  film.zoom(Math.max(-.35,Math.min(.35,e.deltaY*(e.deltaMode===1?.018:.001))))
  show()
 },{passive:false})
 reset.onclick=center
 window.addEventListener('keydown',e=>{if(e.code==='KeyR'&&!e.repeat&&enabled())center()})
 return {clear,center,refresh(){reset.hidden=!film.orbiting||!enabled()||stage.phase==='final'}}
}
