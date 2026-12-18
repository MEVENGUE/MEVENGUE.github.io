import '@fontsource-variable/fraunces/standard.css';
import '@fontsource-variable/fraunces/standard-italic.css';
import '@fontsource-variable/inter/wght.css';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const tau = Math.PI * 2;
const brass = 0xc98b36;
const ink = 0x103f43;
const stock = 0xfff4db;
const paperWidth = 3.12;
const paperDepth = 4.12;

function texture(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d')!;
  paint(ctx);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Typeset each leaf at print resolution. The line work follows the curve of the paper.
function print(side: number, model: number, fr: boolean) {
  return texture(768,1024, ctx => {
    const paper = ctx.createLinearGradient(side > 0 ? 0 : 768,0,side > 0 ? 768 : 0,0);
    for(const [offset,color] of [[0,'#8e7455'],[.04,'#d7c6a9'],[.17,'#f8edd6'],[.48,'#fff9e9'],[.89,'#fffae9'],[1,'#e1ceb0']] as const)
      paper.addColorStop(offset,color);
    ctx.fillStyle = paper;
    ctx.fillRect(0,0,768,1024);
    ctx.fillStyle = '#795e3811';
    for (let n=1;n<16500;n++) ctx.fillRect((n*7919)%768,(n*149)%1023,1.3,1.8);
    ctx.strokeStyle = '#ac803f';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(51,46,666,913);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#234448';
    ctx.font = '22px Georgia';
    ctx.fillText(fr?'LE PARADIS DES MATHÉMATIQUES':'THE PARADISE OF MATHEMATICS',384,97);
    ctx.fillText(String(model*4 + (side < 0 ? 4 : 5)),384,931);
    ctx.translate(384,510);
    if(side<0) {
      ctx.font = 'italic 54px Georgia';
      ctx.fillText((fr ? ['Les solides de Platon','Le tesseract','Les ondes'] : ['Platonic solids','The tesseract','Waves'])[model],0,-285);
      ctx.strokeStyle = '#9b6634';
      ctx.lineWidth = 2.4;
      for(let i=0;i<5;i++){
        ctx.beginPath();
        ctx.ellipse(0,0,192,110,i*Math.PI/5,0,tau);
        ctx.stroke();
      }
      ctx.strokeStyle='#184f53';
      for(let i=0;i<12;i++){
        const a=tau*i/12;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a)*194,Math.sin(a)*194);
        ctx.lineTo(Math.cos(a+tau/3)*194,Math.sin(a+tau/3)*194);
        ctx.stroke();
      }
      ctx.font = 'italic 48px Georgia';
      ctx.fillText(['V − E + F = 2','2⁴ = 16','y = A sin(ωt + φ)'][model],0,304);
    } else {
      ctx.strokeStyle = '#a37839';
      for (const rad of [135,170,235,248,255]) {
        ctx.beginPath(); ctx.arc(0,0,rad,0,tau); ctx.stroke();
      }
      for(let i=0;i<60;i++){
        ctx.rotate(tau/60);
        ctx.fillStyle='#986a33';ctx.fillRect(-1,238,2,i%5?7:22);
      }
      ctx.font='25px Georgia';
      ctx.fillText('F I G .   0' + (model+1),0,330);
    }
  });
}

function mesh<G extends T.BufferGeometry, M extends T.Material>(parent:T.Object3D,geometry:G,material:M,x=0,y=0,z=0) {
  const object = new T.Mesh(geometry,material);
  object.position.set(x,y,z);
  parent.add(object);
  return object;
}

function leaf(side:number,level:number) {
  const geo = new T.PlaneGeometry(paperWidth,paperDepth,42,6);
  geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++) {
    const u = .5 + side*pos.getX(i)/paperWidth;
    const z=pos.getZ(i);
    const y = .12 + level*(.26+.26*Math.sin(Math.PI*u**.68)+.14*(1-Math.exp(-u*15))+.035*z*u);
    pos.setXYZ(i,side*u*(paperWidth-level*.07),y,z);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildVolume(root:T.Group,fr:boolean) {
  const cloth=new T.MeshStandardMaterial({color:ink,roughness:.7});
  const gold=new T.MeshStandardMaterial({color:brass,metalness:.45,roughness:.36});
  const ribbon=new T.MeshStandardMaterial({color:0xb33c19,side:T.DoubleSide});
  const faces:T.MeshBasicMaterial[][]=[];
  const surfaces:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>[]=[];
  const cuts=[0xddc69b,0xfff6df,0xe9d2ac,stock].map(color=>new T.MeshStandardMaterial({color,side:T.DoubleSide}));
  for(const s of [-1,1]){
    mesh(root,new RoundedBoxGeometry(3.28,.15,4.44,3,.055),cloth,s*1.63,.02);
    mesh(root,new RoundedBoxGeometry(3.28,.026,4.38,1,.012),gold,s*1.63,.057);
    mesh(root,new RoundedBoxGeometry(3.15,.048,4.2,2,.022),gold,s*1.59,.115);
    for(let i=0;i<23;i++)mesh(root,leaf(s,i/23),cuts[i%4]);
    const pages = [0,1,2].map(n=>new T.MeshBasicMaterial({map:print(s,n,fr),side:T.DoubleSide}));
    surfaces.push(mesh(root,leaf(s,1),pages[0]));
    faces.push(pages);
    for(const z of [-2.145,2.145])mesh(root,new RoundedBoxGeometry(.25,.12,.17,2,.025),gold,3.14*s,.053,z);
  }
  mesh(root,new RoundedBoxGeometry(.35,.25,4.46,4,.1),cloth,0,.026);
  const strip = new T.PlaneGeometry(.21,1.4,1,14);
  strip.rotateX(-Math.PI/2);
  const pos=strip.attributes.position;
  for(let i=0;i<pos.count;i++){
    const t=(pos.getZ(i)+.7)/1.4;
    pos.setXYZ(i,pos.getX(i)-.9-.38*t,.34-.20*Math.tanh((t-.53)*10),1.49+1.4*t);
  }
  strip.computeVertexNormals();
  mesh(root,strip,ribbon);
  return (i:number)=>surfaces.forEach((s,j)=>{s.material=faces[j][i]});
}

function solids(parent:T.Group) {
  const gold = new T.MeshStandardMaterial({color:0xf5bd64,metalness:.5,roughness:.26});
  const teal = new T.MeshStandardMaterial({color:0x16777b,flatShading:true,roughness:.38,metalness:.2});
  const dark = new T.MeshStandardMaterial({color:0x0b414d,roughness:.4,metalness:.18});
  const models=[new T.Group(),new T.Group(),new T.Group()];
  parent.add(...models);
  const edges=(group:T.Group, geo:T.BufferGeometry, material:T.Material,r:number)=>{
    const wire=new T.EdgesGeometry(geo);
    const p=wire.attributes.position;
    const joints=new Set<string>();
    for(let i=0;i<p.count;i+=2){
      const a=new T.Vector3().fromBufferAttribute(p,i), b=new T.Vector3().fromBufferAttribute(p,i+1);
      const tube=mesh(group,new T.CylinderGeometry(r,r,a.distanceTo(b),7),material);
      tube.position.lerpVectors(a,b,.5);
      tube.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());
      for(const v of [a,b]){
        const key=v.toArray().join(',');
        if(!joints.has(key))mesh(group,new T.SphereGeometry(r*2.35,12,8),material).position.copy(v);
        joints.add(key);
      }
    }
    wire.dispose();
  };
  const crystal = new T.IcosahedronGeometry(1.11);
  mesh(models[0],crystal,teal);
  edges(models[0],crystal,gold,.017);
  const cube=new T.BoxGeometry(1.68,1.68,1.68);
  edges(models[1],cube,dark,.027); cube.dispose();
  const inner=new T.BoxGeometry(.8,.8,.8);
  mesh(models[1],inner,teal);
  edges(models[1],inner,gold,.022);
  for(const x of [-1,1]) for(const y of [-1,1]) for(const z of [-1,1]){
    const v=new T.Vector3(x,y,z);
    mesh(models[1],new T.CylinderGeometry(.018,.018,.44*Math.sqrt(3),8),gold,x*.62,y*.62,z*.62).quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
  }
  for(let i=0;i<24;i++){
    const pts=Array.from({length:42},(_,j)=>{
      const x=j/41*2-1;
      return new T.Vector3(x*1.35, .59*Math.sin(x*4.6+i*.21), (i-12)*.075);
    });
    mesh(models[2],new T.TubeGeometry(new T.CatmullRomCurve3(pts),48,.022,6,false),i%4?teal:gold);
  }
  for(let i=0;i<2;i++){
    const orbit=mesh(parent,new T.TorusGeometry(1.54+i*.24,.009,6,96),gold);
    orbit.rotation.set(1.24,i*.75-.4,i*.4);
    const bead=mesh(orbit,new T.SphereGeometry(.067,18,14),i?dark:gold);
    bead.position.set((i?1.78:-1.54),0,0);
  }
  return models;
}

function openSpread(book:T.Group,fr:boolean) {
  const change=buildVolume(book,fr);
  const exhibit=new T.Group();
  exhibit.position.set(1.48,2.06,0);
  book.add(exhibit);
  const models=solids(exhibit);
  // Soft contact shadows on the desk and the right leaf, independent of GPU shadow maps.
  for(const ground of [true,false]){
    const map=texture(256,256,ctx=>{
      ctx.filter=ground?'blur(10px)':'blur(21px)';
      ctx.fillStyle=ground?'#35221088':'#27352477';
      if (ground) ctx.fillRect(38,36,180,185);
      else { ctx.beginPath(); ctx.arc(128,128,77,0,tau); ctx.fill(); }
    });
    const sh=mesh(book,new T.PlaneGeometry(ground?9:2.55,ground?6.28:2.5),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),ground ? .05 : 1.55, ground ? -.13 : .81, ground ? .11 : 0);
    sh.rotation.x=-Math.PI/2;
  }
  return {change,models,exhibit};
}

export async function mount(el:HTMLElement) {
  const canvas=el.querySelector('canvas')!;
  const fallback=el.querySelector<HTMLElement>('.drawing-fallback')!;
  const labels=[...el.querySelectorAll<HTMLAnchorElement>('[data-plate]')];
  const reset=el.querySelector<HTMLButtonElement>('.restore')!;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  // Share the physical cover with the reader, without running its page or language controls.
  const fr=document.documentElement.lang==='fr';
  const face=(family:string)=>family==='sans'?'"Inter Variable", sans-serif':'"Fraunces Variable", Georgia, serif';
  const [binding]=await Promise.all([
    import(/* @vite-ignore */ el.dataset.case!),
    ...['500 98px '+face('serif'),'italic 500 102px '+face('serif'),'600 43px '+face('sans')]
      .map(font=>document.fonts.load(font).catch(()=>null))
  ]);
  const {surface,type}=binding.typesetter(()=>fr?'fr':'en',face);
  const title=fallback.querySelector('img')!.alt;
  const breakAt=title.lastIndexOf(' ');
  const print=binding.paintCover(surface(1152),type,title.slice(0,breakAt),title.slice(breakAt+1),'FRANCK MEVENGUE');
  const coverMap=new T.CanvasTexture(print);
  coverMap.colorSpace=T.SRGBColorSpace;
  coverMap.anisotropy=4;
  const jacket=binding.createCase({
    RoundedBoxGeometry, Group:T.Group, Mesh:T.Mesh, CanvasTexture:T.CanvasTexture, SRGBColorSpace:T.SRGBColorSpace,
    MeshBasicMaterial:T.MeshBasicMaterial, MeshStandardMaterial:T.MeshStandardMaterial, DoubleSide:T.DoubleSide,
    BufferGeometry:T.BufferGeometry, Float32BufferAttribute:T.Float32BufferAttribute, PlaneGeometry:T.PlaneGeometry,
    TorusGeometry:T.TorusGeometry, OctahedronGeometry:T.OctahedronGeometry, IcosahedronGeometry:T.IcosahedronGeometry,
    EdgesGeometry:T.EdgesGeometry, LineSegments:T.LineSegments, LineBasicMaterial:T.LineBasicMaterial,
    BoxGeometry:T.BoxGeometry, SphereGeometry:T.SphereGeometry
  });
  jacket.cover.material.map=coverMap;
  const closed=new T.Group();
  closed.add(jacket.book);
  const front=new T.OrthographicCamera(-1,1,1,-1,.1,30);
  front.position.set(0,9,4.35);
  front.lookAt(0,.12,-.045);
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-4,4,3,-3,.1,55);
  camera.position.set(1,8.7,12);
  camera.lookAt(0,.64,0);
  const book=new T.Group();
  scene.add(book,closed);
  scene.add(new T.HemisphereLight(0xfffaf1,0xc0ad99,1.58));
  const sun=new T.DirectionalLight(0xfff0ce,2.4);
  sun.position.set(-5,9,4);
  const rim=new T.DirectionalLight(0xbcf4ff,2);
  rim.position.set(4,4,-4);
  scene.add(sun,rim);

  // Print the interior leaves and construct the exhibits only when requested.
  let spread:ReturnType<typeof openSpread> | undefined;
  let index=0, angle=0, target=0, pitch=0, targetPitch=0, time=0;
  let previous=0,frame=0,visible=false,lost=false,paused=false;
  const reader = el.closest('[data-library]')?.querySelector('dialog');
  let drag:{x:number;y:number;yaw:number;pitch:number;id:number;moved:boolean}|null=null;
  function show(n:number){
    const wasClosed=index===0;
    index=(n+labels.length)%labels.length;
    closed.visible=index===0;
    book.visible=!closed.visible;
    if(wasClosed!==closed.visible) {
      angle=target=closed.visible?0:.48;
      pitch=targetPitch=0;
    }
    if(book.visible){
      spread ??= openSpread(book,fr);
      spread.change(index-1);
      spread.models.forEach((obj,i)=>{obj.visible=i===index-1});
    }
    labels.forEach((link,i)=>{link.hidden=i!==index});
    invalidate();
  }
  let frontTop=1.225;
  function resize(){
    const {clientWidth:w,clientHeight:h}=canvas;
    if(!w||!h)return;
    const span=Math.max(8.64,6.88*w/h);
    camera.right=span/2;camera.left=-span/2;
    camera.top=span*h/(2*w);camera.bottom=-camera.top;
    camera.updateProjectionMatrix();
    frontTop=Math.max(1.225,1.18*h/w);
    renderer.setPixelRatio(Math.min(2,window.devicePixelRatio));
    renderer.setSize(w,h,false);
    invalidate();
  }
  function invalidate(){
    if(!frame && visible && !lost && !document.hidden)frame=requestAnimationFrame(draw);
  }
  function draw(now:number){
    frame=0;
    if(!visible||lost||document.hidden||reader?.open)return;
    if (!drag && !motion.matches && now-previous < 30) {invalidate();return;}
    const dt=Math.max(0,Math.min(.06,(now-previous)/1000));
    previous=now;
    if(!motion.matches&&!paused&&!drag) time+=dt;
    const k=motion.matches?1:1-Math.exp(-dt*12);
    angle+=(target-angle)*k;pitch+=(targetPitch-pitch)*k;
    if(closed.visible){
      // Leave space for the corners and ribbon as the diagonal sweeps across the frame.
      front.top=frontTop+.245*Math.abs(Math.sin(angle))+.31*Math.abs(pitch);
      front.bottom=-front.top;
      front.right=front.top*camera.right/camera.top;
      front.left=-front.right;
      front.updateProjectionMatrix();
      closed.rotation.set(pitch,angle,0,'YXZ');
      jacket.gem.rotation.y=.145*time;
      renderer.render(scene,front);
    }else if(spread){
      const {models,exhibit}=spread;
      book.rotation.set(pitch,angle,0,'YXZ');
      exhibit.position.y=2.06+.066*Math.sin(time*1.1);
      const n=index-1;
      models[n].rotation.set(n===2 ? .05 : .33,.28+time*(n===2 ? .13 : .26),n===2?0:.19);
      renderer.render(scene,camera);
    }
    if(!motion.matches&&((!drag&&!paused)||Math.abs(angle-target)+Math.abs(pitch-target)>.0005)) invalidate();
  }
  const pause = el.querySelector<HTMLButtonElement>('[data-pause]')!;
  function pauseState() {
    pause.hidden = motion.matches || lost;
    pause.setAttribute('aria-pressed',String(paused));
    invalidate();
  }
  pause.addEventListener('click',()=>{paused=!paused;pauseState()});
  motion.addEventListener('change',pauseState);
  function reveal(ok:boolean){
    canvas.hidden=!ok;fallback.hidden=ok;
    el.querySelectorAll('button').forEach(button=>button.hidden=!ok);
    if (ok) pauseState();
    if(!ok)labels.forEach((link,i)=>link.hidden=i!==0);
  }
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;reveal(false)});
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;reveal(true);resize();show(index)});
  canvas.addEventListener('pointerdown', e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag={x:e.clientX,y:e.clientY,yaw:angle,pitch,id:e.pointerId,moved:false};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e=>{
    if(!drag||e.pointerId!==drag.id)return;
    if(!drag.moved && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
    drag.moved=true;
    target=drag.yaw+(e.clientX-drag.x)*.012;
    targetPitch=T.MathUtils.clamp(drag.pitch+(e.clientY-drag.y)*.006,-.28,.52);
    invalidate();
  });
  canvas.addEventListener('pointerup',e=>{
    if(!drag||drag.id!==e.pointerId||drag.moved||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    // Keep the blank space around the rendering inert.
    const rect=canvas.getBoundingClientRect();
    const ray=new T.Raycaster();
    ray.setFromCamera(new T.Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),closed.visible?front:camera);
    if(ray.intersectObject(closed.visible?closed:book,true).some(hit=>{
      const mat=(hit.object as T.Mesh).material;
      return !Array.isArray(mat)&&mat&&!mat.transparent;
    }))labels[index].click();
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;invalidate()});
  canvas.addEventListener('keydown',e=>{
    if(e.key==='Enter'){e.preventDefault();labels[index].click();return}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();target+=e.key==='ArrowLeft'?-.3:.3;invalidate();
    }else if(e.key==='Home'){e.preventDefault();reset.click();}
  });
  reset.addEventListener('click',()=>{
    const initial=closed.visible?0:.48;
    targetPitch=0;target=initial+Math.round((angle-initial)/tau)*tau;invalidate();
  });
  el.querySelector('[data-prev]')!.addEventListener('click',()=>show(index-1));
  el.querySelector('[data-next]')!.addEventListener('click',()=>show(index+1));
  reader?.addEventListener('close',invalidate);
  document.addEventListener('visibilitychange',invalidate);
  motion.addEventListener('change',invalidate);
  reveal(true);show(0);resize();
  const size=new ResizeObserver(resize);size.observe(canvas);
  const observe=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;invalidate()});
  observe.observe(el);
  window.addEventListener('pagehide',e=>{
    if(e.persisted)return;
    lost=true;cancelAnimationFrame(frame);size.disconnect();observe.disconnect();
    renderer.dispose();
  });
}
