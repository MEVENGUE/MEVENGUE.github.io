import test from 'node:test'
import assert from 'node:assert/strict'

// Use the very same geometry and translations as the standalone WebGL reader.
// Only the canvas paint operations need a stub for these numerical tests.
const gradient = { addColorStop() {} }
globalThis.innerWidth = 1280
globalThis.document = {
  documentElement: {},
  querySelector() { return null },
  createElement() {
    const canvas = {
      relList: { supports: () => true },
      getContext() {
        return new Proxy({
          canvas,
          createLinearGradient: () => gradient,
          createRadialGradient: () => gradient,
          createImageData: (w,h) => ({data:new Uint8ClampedArray(w*h*4)}),
          measureText: text => ({width:text.length*23})
        }, { get: (target,key) => target[key] ?? (()=>{}) })
      }
    }
    return canvas
  }
}
const app = '../public/Livres/paradis-des-mathematiques/app/'
const T = await import(app+'three.js')
const {bind} = await import(app+'binding.js')
const {createExhibits} = await import(app+'exhibits.js')

test('all translations expose ten interactive chapters, plus the front and back matter', async () => {
  for(const lang of ['fr','en','ar','zh']){
    T.setLanguage(lang)
    const pages = T.pages()
    assert.equal(pages.length,15)
    assert.equal(pages[1].kind,'toc')
    for(let i=1;i<=10;i++){
      const chapter=pages[i+1]
      assert.equal(chapter.chapter,i)
      assert.ok(chapter.name && chapter.prompt && chapter.title)
      assert.equal(T.tCopy('pages.'+chapter.id+'.title'),chapter.title)
    }
  }
  const {readdir} = await import('node:fs/promises')
  const assets = new URL(app+'assets/',import.meta.url)
  for(const chapter of T.pages().filter(p=>p.viz)){
    const file = (await readdir(assets)).find(name=>name.startsWith(chapter.viz+'-'))
    assert.equal(typeof (await import(new URL(file,assets))).mount,'function')
  }
})

test('the portfolio and reader share one closed binding without changing the reader locale', async () => {
  const {createCase,typesetter,paintCover} = await import(app+'case.js')
  const lang = T.language()
  const preview = createCase(T)
  const reader = bind(new T.Scene())
  reader.layout(0,1,0)
  for(const copy of [reader,preview]){
    copy.book.updateMatrixWorld(true)
    assert.deepEqual(copy.cover.matrixWorld.toArray(),reader.cover.matrixWorld.toArray())
  }
  assert.ok(preview.gem.parent && preview.gem.children.length)
  for(const locale of ['fr','en']){
    const {surface,type} = typesetter(()=>locale,()=> 'Georgia')
    const result = paintCover(surface(1152),type,'Title','Subtitle','Author')
    assert.deepEqual([result.width,result.height],[1152,1536])
  }
  assert.equal(T.language(),lang)
})

test('a page turns without stretching, flipping normals at rest or leaving stale faces', () => {
  const volume=bind(new T.Scene())
  for(const p of [0,.5,1,1.15,1.5,1.95,2,6,9,13.4,14,1,0]){
    volume.layout(p,1,0)
    const turning = volume.book.children.filter(m=>m.visible && m.geometry?.attributes.position.count===49*17)
    assert.equal(turning.length,p>1&&!Number.isInteger(p)?2:0)
    for(const mesh of turning){
      const a=mesh.geometry.attributes.position
      for(let j=0;j<17;j++){
        let length=0
        const v=new T.Vector3(),w=new T.Vector3()
        for(let i=0;i<48;i++){
          length+=v.fromBufferAttribute(a,j*49+i).distanceTo(w.fromBufferAttribute(a,j*49+i+1))
        }
        assert.ok(Math.abs(length-1.498)<.01)
      }
    }
    if(p>=1)for(const {geometry} of [volume.left,volume.right]){
      assert.ok(geometry.attributes.normal.getY(7)>.9)
    }
  }
})

test('each chapter can be manipulated and a die roll reports exactly one face', () => {
  const scene=new T.Scene()
  const exhibit=createExhibits(scene,{addEventListener(){},querySelectorAll(){return []}})
  const landed=[]
  const off=T.on('die:landed',({face})=>landed.push(face))
  for(let n=1;n<=10;n++){
    const page=T.pages()[n+1]
    const tick=()=>exhibit.show(page.id,1,1/30,1,false,n+1)
    tick()
    assert.equal(exhibit.mount.visible,true)
    exhibit.rotate(20,-4)
    exhibit.activate()
    for(let i=0;i<35;i++)tick()
    scene.updateMatrixWorld(true)
    scene.traverseVisible(node=>assert.ok(node.matrixWorld.elements.every(Number.isFinite)))
  }
  off()
  assert.equal(landed.length,1)
  assert.ok(landed[0]>=1 && landed[0]<=6)
})

// Sample the same motion used on the homepage, including the last leaf and
// the seam of the loop. The standalone reader retains its independent controls.
test('the automatic tour opens once, turns ten pages in order and closes without rewinding', async () => {
  const {sample,duration}=await import(app+'tour.js')
  const volume=bind(new T.Scene(),{preview:true})
  const seen=new Set(), phases=new Set(), actions=new Set()
  let previous=0
  for(let i=0;i<duration*20;i++){
    const pose=sample(i/20)
    const {open,page,chapter,phase,lift}=pose
    assert.ok(open>=0&&open<=1)
    assert.ok(page>=previous && page<=11)
    assert.ok(chapter>=0&&chapter<=10)
    phases.add(phase)
    volume.layout(page,1,i/20,open)
    volume.book.updateMatrixWorld(true)
    if(phase==='chapter'){
      assert.equal(page,chapter+1)
      assert.ok(lift>=0&&lift<=1)
      if(lift===1)seen.add(chapter)
      if(pose.age>.94)actions.add(chapter)
    }
    if(phase==='opening'||phase==='closing'){
      assert.equal(page,phase==='opening'?1:11)
      const left=volume.left.matrixWorld.elements
      assert.ok(left.every(Number.isFinite))
      if(open>.12&&open<.88)assert.ok(Math.abs(left[1])>.1)
    }
    previous=page
  }
  assert.deepEqual([...phases],['cover','opening','contents','turn','chapter','closing'])
  assert.deepEqual([...seen],[1,2,3,4,5,6,7,8,9,10])
  assert.deepEqual([...actions],[...seen])
  assert.deepEqual(sample(duration),sample(0))
  assert.ok(sample(duration-.001).open<.00001)
  assert.equal(sample(duration-.001).chapter,0)
})
