import * as T from './three.js'
import {bind} from './binding.js'
import {createExhibits} from './exhibits.js'

// All times are in visible seconds. The first spread is the contents.
// The last spread stays in place while the board closes over it.
const cover=2.4, opening=1.45, contents=1.1, turn=.94, hold=3.0, closing=1.65
const start=cover+opening+contents, count=10, step=turn+hold
const end=start+count*step
export const duration=end+closing
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)

export function sample(seconds){
  const t=seconds%duration
  if(t<cover)return {phase:'cover',page:0,open:0,chapter:0}
  if(t<start)return {phase:t<cover+opening?'opening':'contents',page:1,open:ease((t-cover)/opening),chapter:0}
  if(t>=end)return {phase:'closing',page:count+1,open:1-ease((t-end)/closing),chapter:0}
  const chapter=1+Math.floor((t-start)/step)
  const age=t-start-(chapter-1)*step-turn
  if(age<0){
    const progress=ease(1+age/turn)
    return {phase:'turn',page:chapter+progress,open:1,chapter:progress<.5?chapter-1:chapter}
  }
  return {phase:'chapter',page:chapter+1,open:1,chapter,age,
    lift:ease(age/.42)*ease((hold-age)/.36)}
}

export function mount(el){
  const drawing=el.querySelector('.drawing')
  const link=el.querySelector('.tour-link'), canvas=link.querySelector('canvas')
  const fallback=el.querySelector('.drawing-fallback')
  const label=el.querySelector('[data-current]'), title=label.querySelector('strong')
  const number=label.querySelector('[data-number]'), track=el.querySelector('.track')
  const chapters=JSON.parse(label.dataset.chapters)
  const home=[title.textContent,label.href], coverText=number.textContent
  const pause=el.querySelector('[data-pause]'), restart=el.querySelector('.restore')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const fr=document.documentElement.lang==='fr'
  const pages=T.pages()
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(20,1,.6,30)
  const volume=bind(scene,{preview:true})
  const exhibits=createExhibits(volume.book,el)
  const sun=new T.DirectionalLight(0xffedce,2.1)
  sun.position.set(-4,7,3)
  sun.castShadow=true
  sun.shadow.mapSize.set(512,512)
  Object.assign(sun.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:.1,far:16})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.0005
  sun.shadow.normalBias=.006
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const rim=new T.DirectionalLight(0xb7ecff,1.35)
  rim.position.set(3,3,-4)
  scene.add(sun,rim,new T.HemisphereLight(0xfffaf1,0xc0ad99,1.42))

  let elapsed=0,previous=null,frame=0,lastChapter=-1,triggered=false
  let needsSize=true
  let visible=false,lost=false,paused=reduced.matches,disposed=false
  function caption(chapter){
    if(lastChapter===chapter)return
    lastChapter=chapter
    const [text,url]=chapter?chapters[chapter-1]:home
    number.textContent=chapter?String(chapter).padStart(2,'0')+' / '+count:coverText
    title.textContent=text
    label.href=link.href=url
    link.setAttribute('aria-label',chapter?home[0]+' · '+text:home[0])
  }

  function paint(dt){
    const {phase,page,open,chapter,age,lift}=sample(elapsed)
    const board=Math.sin(open*Math.PI)
    const leaf=phase==='turn'?Math.sin((page%1)*Math.PI):0
    const object=phase==='chapter'?pages[page].id:''
    volume.layout(page,chapter%2?1:-1,elapsed,open)
    // Keep the spine on the desk. Track the changing width and leave headroom
    // above the rising fore-edge, including the final stack of turned pages.
    const book=volume.book
    book.position.x=-.785*(1-ease((open-.32)/.68))
    book.rotation.y+=open*(.085+.048*Math.sin(elapsed*.67))
    const angle=(64-19*open-5*board+2*leaf)*Math.PI/180
    const height=Math.max(2.47+.24*open,(2.25+1.53*open)/camera.aspect)+.84*board+.23*leaf
    const d=height/(2*Math.tan(camera.fov*Math.PI/360))
    const cy=.12+.14*open+.45*board+.22*leaf
    camera.position.set(0,cy+d*Math.sin(angle),d*Math.cos(angle)-.045)
    camera.lookAt(0,cy,-.045)

    if(!object)triggered=false
    exhibits.show(object,lift||0,dt,elapsed,paused,page)
    if(object&&!triggered&&age>=.94){
      exhibits.activate()
      triggered=true
    }
    caption(chapter)
    track.firstElementChild.style.transform='scaleX('+elapsed/duration+')'
    // The cover has a rotating jewel but its contact shadow can be reused.
    renderer.shadowMap.autoUpdate=phase!=='cover'
    if(phase==='cover'&&elapsed<=dt)renderer.shadowMap.needsUpdate=true
    renderer.render(scene,camera)
    if(!fallback.hidden){
      fallback.hidden=true
      link.hidden=track.hidden=pause.hidden=restart.hidden=false
    }
  }

  function cancel(){
    cancelAnimationFrame(frame)
    frame=0
    previous=null
  }
  function schedule(){
    if(!frame&&visible&&!document.hidden&&!lost&&!disposed)frame=requestAnimationFrame(draw)
  }
  function draw(now){
    frame=0
    if(!visible||document.hidden||lost||disposed)return
    if(!paused&&previous!==null&&now-previous<31){schedule();return}
    const dt=paused||previous===null?0:Math.min(.18,(now-previous)/1000)
    previous=now
    elapsed=(elapsed+dt)%duration
    try{
      // Resizing a WebGL buffer erases it. Only resize just before a draw,
      // never from a hidden or offscreen ResizeObserver callback.
      if(needsSize){
        const {clientWidth:w,clientHeight:h}=drawing
        if(!w||!h)return
        camera.aspect=w/h
        camera.updateProjectionMatrix()
        renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(770000/(w*h))))
        renderer.setSize(w,h,false)
        needsSize=false
      }
      paint(dt)
    }catch(error){
      console.warn('Book preview unavailable',error)
      showPoster()
      return
    }
    if(!paused)schedule()
  }
  function syncViewport(){
    // A burst of layout changes can deliver several intersection records
    // together. Always use the current size and position, not a stale record.
    const rect=drawing.getBoundingClientRect()
    const height=Math.min(innerHeight,rect.bottom)-Math.max(0,rect.top)
    visible=rect.height>0&&height>=rect.height*.18&&rect.right>0&&rect.left<innerWidth
    cancel()
    schedule()
  }
  function resize(){
    needsSize=true
    syncViewport()
  }
  function playState(stop){
    paused=stop
    pause.setAttribute('aria-pressed',String(stop))
    const text=stop?(fr?'Lancer l’animation':'Play animation'):(fr?'Pause de l’animation':'Pause animation')
    pause.setAttribute('aria-label',text)
    pause.title=text
    syncViewport()
  }
  pause.addEventListener('click',()=>playState(!paused))
  restart.addEventListener('click',()=>{
    elapsed=0
    triggered=false
    playState(reduced.matches)
  })
  reduced.addEventListener('change',()=>playState(reduced.matches))
  document.addEventListener('visibilitychange',syncViewport)
  window.addEventListener('focus',syncViewport)
  function showPoster(){
    lost=true
    cancel()
    fallback.hidden=false
    link.hidden=track.hidden=pause.hidden=restart.hidden=true
    caption(0)
  }
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();showPoster()})
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;resize()})
  const size=new ResizeObserver(resize)
  size.observe(drawing)
  const view=new IntersectionObserver(syncViewport,{threshold:[0,.18]})
  view.observe(drawing)
  window.addEventListener('pagehide',event=>{
    cancel()
    if(event.persisted)return
    disposed=true
    size.disconnect()
    view.disconnect()
    renderer.dispose()
  })
  window.addEventListener('pageshow',syncViewport)
  playState(paused)
  resize()
  T.loadFonts().then(()=>{
    if(!disposed){volume.reprint();schedule()}
  })
}
