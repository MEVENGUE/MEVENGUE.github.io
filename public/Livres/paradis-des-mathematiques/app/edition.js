import * as T from './three.js'
import {bind} from './binding.js'
import {tocStart,rowHeight} from './manuscript.js'
import {createObservatory} from './observatory.js'
import {createExhibits} from './exhibits.js'

const canvas=document.getElementById('c')
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
renderer.outputColorSpace=T.SRGBColorSpace
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
const scene=new T.Scene()
scene.background=new T.Color(0x051622)
const camera=new T.PerspectiveCamera(29,1,.05,60)
scene.add(new T.HemisphereLight(0xfff9ef,0x8292ae,1.24))
const sun=new T.DirectionalLight(0xffecd4,1.85)
sun.position.set(-3,6,2)
sun.castShadow=true
sun.shadow.mapSize.setScalar(innerWidth<=700?768:1536)
Object.assign(sun.shadow.camera,{left:-2.7,right:2.7,top:2.6,bottom:-2.6,near:.1,far:16})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.bias=-.00022
sun.shadow.normalBias=.004
const rim=new T.DirectionalLight(0x9be8ff,.93)
rim.position.set(1,2,-3)
scene.add(sun,rim)
const decor=createObservatory(scene), binding=bind(scene)
const state={p:0}
const last=T.pages().length-1
const clamp=(v,min=0,max=1)=>Math.min(max,Math.max(min,v))
const ease=t=>t*t*(3-2*t)
let motion,drag,corner=1,paused=reduced,focus=false,clock=0,zoom=0,workshop=0
let experiment,version=0,loaded=-1
const controls=T.mountControls({state,goTo,onAtelier:()=>experiment?.resize?.()})
const exhibits=createExhibits(binding.book,controls.stage)
const folio=document.getElementById('folio'),ui=document.getElementById('ui')
const labels={
  fr:['Voir l’objet en détail','Livre entier','Pause','Animer','Manipuler','Glissez pour tourner · Cliquez pour agir','Sommaire'],
  en:['Inspect the object','Whole book','Pause','Animate','Interact','Drag to rotate · Click to interact','Contents'],
  ar:['تفحّص المجسم','الكتاب بالكامل','إيقاف','تحريك','تفاعل','اسحب لتدوير المجسم وانقر للتفاعل','الفهرس'],
  zh:['查看模型','整本书','暂停','播放','互动','拖动旋转，点击互动','目录']
}
function control(id,action,host){
  const button=document.createElement('button')
  button.type='button'
  button.id=id
  button.addEventListener('click',action)
  host.append(button)
  return button
}
const ribbon=document.createElement('div')
ribbon.id='model-controls'
ui.append(ribbon)
const inspect=control('inspect',()=>setFocus(!focus),ribbon)
const act=control('activate',()=>exhibits.activate(),ribbon)
const pause=control('pause',()=>{paused=!paused;copy()},ui)
function copy(){
  const words=labels[T.language()]||labels.fr
  inspect.textContent=(focus?'− ':'＋ ')+words[focus?1:0]
  inspect.setAttribute('aria-pressed',String(focus))
  act.textContent=words[4]
  act.title=words[5]
  canvas.setAttribute('aria-label',words[5])
  pause.textContent=paused?'▷':'Ⅱ'
  pause.title=words[paused?3:2]
  pause.setAttribute('aria-label',pause.title)
  pause.setAttribute('aria-pressed',String(paused))
  document.querySelector('#tocLab').textContent=words[6]
}
function setFocus(v){
  focus=v
  document.body.classList.toggle('inspect',v)
  copy()
}
function goTo(to,duration){
  controls.markSeen()
  setFocus(false)
  const from=state.p
  to=clamp(Math.round(to),0,last)
  const distance=Math.abs(to-from)
  motion=null
  if(distance<.002||reduced){state.p=to;return}
  // A chapter jump crosses the intervening leaves in a bounded interval.
  motion={from,to,start:performance.now(),duration:duration??Math.min(1900,(from===0?1190:930)+Math.max(0,distance-1)*100)}
}
async function loadStage(page){
  if(page===loaded)return
  const serial=++version
  loaded=page
  experiment?.destroy()
  experiment=null
  controls.stage.replaceChildren()
  if(page<0)return
  const host=document.createElement('div')
  host.className='instrument'
  controls.stage.append(host)
  try {
    const next=await T.mountExperiment(T.pages()[page],host,{reducedMotion:reduced})
    if(serial!==version){next.destroy();return}
    experiment=next
    requestAnimationFrame(()=>experiment?.resize?.())
  }catch{
    if(serial!==version)return
    const retry=control('retry',()=>{loaded=-1;loadStage(page)},host)
    retry.textContent=({fr:'Réessayer',en:'Try again',ar:'حاول مجددا',zh:'重试'})[T.language()]
  }
}
function resize(){
  const w=innerWidth,h=innerHeight
  const dpr=clamp(Math.sqrt(2600000/(w*h)),1,Math.min(devicePixelRatio,1.8))
  renderer.setPixelRatio(dpr)
  renderer.setSize(w,h,false)
  camera.aspect=w/h
  experiment?.resize?.()
}
addEventListener('resize',resize)
new ResizeObserver(()=>experiment?.resize?.()).observe(controls.stage)
resize()

// Off-axis framing keeps the binding centred in the available reading area
// without distorting its proportions or shifting pointer coordinates.
function frame(page,turn,dt) {
  const w=innerWidth,h=innerHeight
  const portrait=w<=720&&h>w
  const side=Math.min(440,Math.max(298,w*.32))+32
  const open=ease(clamp(page))
  const chapter=page>1.5&&page<13.5
  const blend=reduced?1:1-Math.exp(-dt*9)
  zoom+=((focus?1:0)-zoom)*blend
  workshop+=((chapter?1:0)-workshop)*blend
  const reserved=workshop*(1-zoom)
  const right=portrait?0:reserved*(w<=720?w*.46:side)
  const bottom=portrait?reserved*Math.min(310,h*.35):0
  const available=Math.max(150,h-156-bottom-32*workshop)
  const props=w>=1024 ? 5.55*h/w*(1-open) : 0
  const height=Math.max(Math.min(props,3.55),(2.32+open*.12)*h/available,(2.25+1.23*open)*h/Math.max(220,w-right))
  const vertical=height*(1-zoom)+Math.max(1.63*h/available,1.62*h/w)*zoom
  const d=vertical/(2*Math.tan(camera.fov*Math.PI/360))
  const angle=(62+open*4-zoom*24-8*turn)*Math.PI/180
  const cx=.75*zoom, cy=.16+.28*zoom, cz=-.11*zoom
  camera.position.set(cx+d*.085*turn,cy+d*Math.sin(angle),cz+d*Math.cos(angle))
  camera.lookAt(cx,cy,cz)
  camera.setViewOffset(w,h,(document.dir==='rtl'?-1:1)*right*.5,bottom*.5+17*workshop+4,w,h)
}

const ray=new T.Raycaster(), point=new T.Vector2()
function hit(e) {
  point.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2)
  ray.setFromCamera(point,camera)
  if(exhibits.mount.visible && ray.intersectObject(exhibits.mount,true).length)return 'model'
  if(state.p===0 && ray.intersectObject(binding.cover,false).length)return 'open'
  if(state.p===1) {
    const m=ray.intersectObjects([binding.left,binding.right],false)[0]
    if(m){
      const row=Math.floor(((1-m.uv.y)*1280-tocStart)/rowHeight)
      if(row>=0&&row<5)return row+2+(m.object===binding.right?5:0)
    }
  }
  return null
}
canvas.addEventListener('pointerdown',e=>{
  if(drag||!e.isPrimary||e.button!==0)return
  controls.dismissOverlays()
  const target=focus?'model':hit(e)
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,start:state.p,target,moved:false}
  canvas.setPointerCapture(e.pointerId)
})
canvas.addEventListener('pointermove',e=>{
  if(!drag){canvas.style.cursor=hit(e)?'pointer':'grab';return}
  if(e.pointerId!==drag.id)return
  const dx=e.clientX-drag.x
  if(!drag.moved && Math.hypot(dx,e.clientY-drag.y)<6)return
  drag.moved=true
  if(drag.target==='model')exhibits.rotate(e.clientX-drag.lastX,e.clientY-drag.lastY)
  else {
    motion=null
    corner=drag.y/innerHeight*2-1
    state.p=clamp(drag.start-clamp(dx/Math.min(455,innerWidth*.45),-1,1),0,last)
  }
  drag.lastX=e.clientX
  drag.lastY=e.clientY
})
function endDrag(e) {
  if(!drag||drag.id!==e.pointerId)return
  const {target,moved,start}=drag
  drag=null
  if(moved&&target!=='model'){
    const advance=Math.abs(state.p-start)>.29
    goTo(advance?(state.p>start?Math.ceil(state.p):Math.floor(state.p)):Math.round(start),510)
  } else if(!moved&&e.type==='pointerup'){
    if(target==='model')exhibits.activate()
    if(target==='open')goTo(1)
    if(typeof target==='number')goTo(target)
  }
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,endDrag)
addEventListener('keydown',e=>{
  if(e.key==='Escape'&&focus){setFocus(false);e.stopImmediatePropagation();return}
  if(e.target.closest('input,textarea,select,a,dialog')||document.body.matches('.sheet-open,.info-open'))return
  const delta=({ArrowRight:1,PageDown:1,ArrowLeft:-1,PageUp:-1})[e.key]
  if(delta||e.key==='Home'||e.key==='End'||(e.key===' '&&!e.target.closest('button'))){
    e.preventDefault()
    goTo(e.key==='Home'?0:e.key==='End'?last:(motion?.to??Math.round(state.p))+(delta||1))
  }
},true)
function reprint(){binding.reprint()}
T.on('lang',()=>{
  controls.applyCopy()
  copy()
  loadStage(-1)
  reprint()
  T.loadFonts().then(reprint)
})
T.loadFonts().then(reprint)
copy()
let prev=0,previousPage=-1
function animate(now) {
  if(!canvas.hidden)requestAnimationFrame(animate)
  if(document.hidden||canvas.hidden)return
  if(now-prev<1000/(motion||drag?62:paused?20:state.p===0?21:31))return
  const dt=Math.min(.09,(now-prev)/1000)
  prev=now
  if(!paused)clock+=dt
  if(motion){
    const t=clamp((now-motion.start)/motion.duration)
    state.p=motion.from+(motion.to-motion.from)*ease(t)
    if(t===1){state.p=motion.to;motion=null;corner=1}
  }
  const p=state.p
  const settled=Number.isInteger(p)&&!motion
  const turn=p>=1?Math.sin((p%1)*Math.PI):0
  const view=controls.update(p)
  const id=view.item.id
  loadStage(settled&&view.item.viz?view.page:-1)
  frame(p,turn,dt)
  binding.layout(p,corner,clock)
  const visible=settled&&view.item.viz
  exhibits.show(visible?id:'',visible?1:0,dt,clock,paused,p)
  ribbon.hidden=!exhibits.mount.visible
  document.body.classList.toggle('model',!ribbon.hidden)
  document.body.classList.toggle('cover',p<.1)
  if(p!==previousPage){
    document.getElementById('prev').disabled=p===0
    document.getElementById('next').disabled=p===last
  }
  decor(clock)
  // The stationary cover does not need another full shadow pass for the rotating gem.
  renderer.shadowMap.autoUpdate=p!==0
  if(p===0&&previousPage!==0)renderer.shadowMap.needsUpdate=true
  renderer.render(scene,camera)
  previousPage=p
  if(!document.body.classList.contains('ready'))document.body.classList.add('ready')
}
window.__book={
  get p(){return state.p},
  set p(v){motion=null;state.p=clamp(v,0,last);setFocus(false)},
  goTo,setLang:T.setLanguage,forceFace:exhibits.forceFace
}
requestAnimationFrame(animate)
export {tCopy as t} from './three.js'
