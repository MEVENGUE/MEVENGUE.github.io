import * as T from './three.js'
import { printPage } from './manuscript.js'

const W=1.498, D=2, PI=Math.PI, hinge=.193
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const rounded=(x,y,z,r)=>new T.RoundedBoxGeometry(x,y,z,2,r)
const gilt=new T.MeshStandardMaterial({color:0xe9b75e,metalness:.48,roughness:.27})
const leather=new T.MeshStandardMaterial({color:0x102e44,roughness:.53,metalness:.1})

function mesh(parent, geometry, material, x=0, y=0, z=0){
  const object=new T.Mesh(geometry,material)
  object.position.set(x,y,z)
  object.castShadow=object.receiveShadow=true
  parent.add(object)
  return object
}

export function asTexture(canvas){
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
function striations(){
  const c=document.createElement('canvas')
  c.width=256
  c.height=192
  const ctx=c.getContext('2d')
  for(let i=0;i<192;i++){
    const l=56+35*Math.pow(Math.sin(i*1.721),2)
    ctx.fillStyle='hsl(39 62% '+l+'%)'
    ctx.fillRect(0,i,256,1)
  }
  const g=ctx.createLinearGradient(0,0,256,0)
  ;['#3a1c0866','#fff5c733','#64350026','#fff5d54d','#60310d4d'].forEach((col,i)=>g.addColorStop(i/4,col))
  ctx.fillStyle=g
  ctx.fillRect(0,0,256,192)
  return new T.MeshStandardMaterial({map:asTexture(c),roughness:.5,metalness:.12})
}

function contactShadow(book) {
  const c=document.createElement('canvas')
  c.width=512
  c.height=384
  const ctx=c.getContext('2d')
  ctx.filter='blur(12px)'
  ctx.fillStyle='rgba(0,4,8,.85)'
  ctx.fillRect(47,44,418,296)
  ctx.filter='blur(4px)'
  ctx.fillRect(55,52,402,280)
  const shadow=mesh(book,new T.PlaneGeometry(1,2.77),new T.MeshBasicMaterial({
    map:asTexture(c),transparent:true,depthWrite:false,toneMapped:false
  }),0,-.017,.04)
  shadow.rotation.x=-PI/2
  shadow.receiveShadow=shadow.castShadow=false
  return shadow
}

function ornament(cover) {
  const seal=new T.Group()
  cover.add(seal)
  seal.position.set(.788,.067,.103)
  for(const [radius,tube] of [[.186,.007],[.199,.003],[.286,.004],[.475,.003]]){
    const ring=mesh(seal,new T.TorusGeometry(radius,tube,8,90),gilt)
    ring.rotation.x=PI/2
  }
  for(let i=0;i<8;i++){
    const angle=i*PI/4
    mesh(seal,new T.OctahedronGeometry(i%2?.011:.017),gilt,.475*Math.cos(angle),.004,.475*Math.sin(angle))
  }
  const gem=new T.Group()
  seal.add(gem)
  gem.scale.y=.48
  const cut=new T.IcosahedronGeometry(.161)
  const crystal=mesh(gem,cut,new T.MeshStandardMaterial({
    color:0x41c7c3,emissive:0x082b36,flatShading:true,metalness:.32,roughness:.2
  }))
  crystal.rotation.x=.27
  crystal.add(new T.LineSegments(new T.EdgesGeometry(cut),new T.LineBasicMaterial({color:0xffe6a3})))
  for(const x of [.046,1.52])for(const z of [-.997,.997]){
    mesh(cover,rounded(.077,.071,.089,.009),gilt,x,.031,z)
    mesh(cover,new T.SphereGeometry(.012,10,8),leather,x,.063,z).scale.y=.45
  }
  return gem
}

function bookmark(book){
  const strip=new T.BufferGeometry()
  const corners=[-.053,0,0,.053,0,0,-.053,0,.308,0,0,.25,.053,0,.308]
  strip.setAttribute('position',new T.Float32BufferAttribute(corners,3))
  strip.setIndex([0,2,3,0,3,1,1,3,4])
  strip.computeVertexNormals()
  const tail=mesh(book,strip,new T.MeshStandardMaterial({color:0xa92728,side:T.DoubleSide,roughness:.61}),.26,.034,.89)
  tail.rotation.x=.118
  for(const side of [-1,1])mesh(tail,new T.BoxGeometry(.003,.003,.284),gilt,side*.042,.002,.142)
  return tail
}

// Each row of the mesh is a strip of fixed arc length. Integrating its
// local tangent avoids stretching printed letters as the free corner trails.
function sheet(reverse,moving=false) {
  const nx=moving?48:26, nz=moving?16:2, geometry=new T.BufferGeometry()
  const coords=new T.Float32BufferAttribute(new Float32Array((nx+1)*(nz+1)*3),3)
  const uv=[], triangles=[]
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    uv.push(reverse?1-i/nx:i/nx,1-j/nz)
    if(i===nx||j===nz)continue
    const a=j*(nx+1)+i,b=a+nx+1
    triangles.push(...(reverse?[a,a+1,b,b,a+1,b+1]:[a,b,a+1,b,b+1,a+1]))
  }
  geometry.setIndex(triangles)
  geometry.setAttribute('position',coords)
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const face=new T.Mesh(geometry,new T.MeshStandardMaterial({roughness:.93}))
  face.receiveShadow=true
  face.castShadow=moving
  face.frustumCulled=false
  let lastHeight, lastSpine
  function pose(h0,h1,spine,turn,corner){
    const h=reverse?h1:h0
    if(!moving&&h===lastHeight&&spine===lastSpine)return
    lastHeight=h
    lastSpine=spine
    const pulse=Math.sin(turn*PI)
    for(let j=0;j<=nz;j++){
      const depth=j/nz*2-1
      const phase=turn-.058*pulse*depth*corner
      let x=0,y=spine
      for(let i=0;i<=nx;i++){
        const s=(i-.5)/nx
        const base=(h0-spine)*4*Math.pow(1-s,3)+.072*Math.cos(s*PI)
        const end=(h1-spine)*4*Math.pow(1-s,3)+.072*Math.cos(s*PI)
        const bend=pulse*(.84*Math.cos(s*PI)-.18+.13*depth*corner*s)
        const theta=PI*phase+bend+(base*(1-turn)-end*turn)/W
        if(i){x+=W/nx*Math.cos(theta);y+=W/nx*Math.sin(theta)}
        const offset=moving?(reverse?-.002:.002):0
        coords.setXYZ(j*(nx+1)+i,x-offset*Math.sin(theta),y+offset*Math.cos(theta),depth*D/2)
      }
    }
    coords.needsUpdate=true
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
  }
  return {face,pose}
}

export function bind(scene) {
  const book=new T.Group(), lid=new T.Group()
  book.add(lid)
  scene.add(book)
  const shadow=contactShadow(book)
  const block=striations()
  const rightBlock=mesh(book,new T.BoxGeometry(W,1,D,24,1,1),block,W/2)
  const leftBlock=mesh(book,rightBlock.geometry.clone(),block,-W/2)
  const board=rounded(1.565,.058,2.085,.024)
  mesh(book,board,leather,.78,.011)
  mesh(lid,board,leather,.78,.031)
  const spine=mesh(book,rounded(.101,.25,2.093,.043),leather,0,.107)
  const bands=[-.92,-.76,-.38,.38,.76,.92].map(z=>mesh(book,rounded(.108,.256,.024,.009),gilt,0,.107,z))
  const cover=mesh(lid,new T.PlaneGeometry(1.544,2.059),new T.MeshBasicMaterial({toneMapped:false}),.78,.061)
  cover.rotation.x=-PI/2
  cover.castShadow=false
  const gem=ornament(lid), tail=bookmark(book)
  const left=sheet(true),right=sheet(false),front=sheet(false,true),verso=sheet(true,true)
  const four=[left,right,front,verso]
  four.forEach(({face})=>book.add(face))
  const textures=new Map()
  function print(face,index,side) {
    const key=index*2+Number(side>0)
    if(!textures.has(key))textures.set(key,asTexture(printPage(index,side)))
    const material=face.material
    if(!material.map)material.needsUpdate=true
    material.map=textures.get(key)
  }
  function reprint(){
    for(const tex of textures.values())tex.dispose()
    textures.clear()
    print(cover,0,1)
  }
  reprint()
  function fitBlock(stack,height,side,valley){
    if(stack.userData.at===height&&stack.userData.binding===valley)return
    stack.userData.at=height
    stack.userData.binding=valley
    const pos=stack.geometry.attributes.position
    for(let i=0;i<pos.count;i++){
      const s=.5+side*pos.getX(i)/W
      const top=height+(valley-height-.006)*(1-s)**4
      pos.setY(i,pos.getY(i)>.043?top:.042)
    }
    pos.needsUpdate=true
    stack.geometry.computeVertexNormals()
    stack.geometry.computeBoundingSphere()
  }
  function layout(p,corner,time) {
    const open=smooth(p)
    const first=Math.max(1,Math.floor(p))
    const turn=Math.max(0,p-first)
    const leaf=turn>0&&turn<1
    const travel=clamp((p-1)/13)
    const rightHeight=.185-.108*travel, leftHeight=.077+.108*travel
    const valley=.184-.048*open
    lid.position.y=hinge-.148*open
    lid.rotation.z=open*PI
    book.position.x=-.785*(1-open)
    book.rotation.y=.126*(1-open)
    gem.rotation.y=time*.145
    shadow.scale.x=1.97*(1+open)
    shadow.position.x=.785*(1-open)+.04
    shadow.material.opacity=.88
    tail.position.x=.25-.48*open
    tail.rotation.y=-.09+.18*open
    spine.scale.y=1-.46*open
    spine.position.y=.107-.058*open
    for(const band of bands){band.position.y=spine.position.y;band.scale.y=spine.scale.y}
    leftBlock.visible=open>.48
    fitBlock(leftBlock,leftHeight,-1,valley)
    fitBlock(rightBlock,rightHeight,1,valley)
    left.face.visible=leftBlock.visible
    right.face.visible=p>.005
    front.face.visible=verso.face.visible=leaf
    if(p===0)return
    const h0=rightHeight+.004,h1=leftHeight+.004
    print(left.face,first,-1)
    print(right.face,leaf?first+1:first,1)
    left.pose(h0,h1,valley,1,corner)
    right.pose(h0,h1,valley,0,corner)
    if(leaf){
      print(front.face,first,1)
      print(verso.face,first+1,-1)
      for(const page of [front,verso])page.pose(h0+.007,h1+.007,valley+.006,turn,corner)
    }
    // A long jump through the table of contents should not keep 28 maps in GPU memory.
    if(textures.size>9){
      const live=[cover,...four.map(s=>s.face)].map(m=>m.material.map)
      for(const [key,texture] of textures)if(!live.includes(texture)){
        textures.delete(key)
        texture.dispose()
        if(textures.size<=7)break
      }
    }
  }
  return {layout,reprint,cover,book,left:left.face,right:right.face}
}
