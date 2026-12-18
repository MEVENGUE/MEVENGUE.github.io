import * as T from './three.js'
import { printPage } from './manuscript.js'
import {createCase} from './case.js'

const W=1.498, D=2, PI=Math.PI
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))

export function asTexture(canvas){
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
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

export function bind(scene, {preview=false}={}) {
  const {book,cover,pose,lid,leftBlock}=createCase(T)
  scene.add(book)
  const left=sheet(true),right=sheet(false),front=sheet(false,true),verso=sheet(true,true)
  const four=[left,right,front,verso]
  four.forEach(({face})=>book.add(face))
  // In the homepage tour the left stack folds with the front board, even
  // when closing on the final chapter. The hinge is the book's local origin.
  const stack=new T.Group()
  if(preview){
    book.add(stack)
    stack.add(leftBlock,left.face)
    leftBlock.position.y=left.face.position.y=-.045
  }
  const textures=new Map()
  function print(face,index,side) {
    const key=index*2+Number(side>0)
    if(!textures.has(key))textures.set(key,asTexture(printPage(index,side,preview?480:undefined)))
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
  function layout(p,corner,time,open=smooth(p)) {
    const first=Math.max(1,Math.floor(p))
    const turn=Math.max(0,p-first)
    const leaf=turn>0&&turn<1
    const travel=clamp((p-1)/13)
    const rightHeight=.185-.108*travel, leftHeight=.077+.108*travel
    const valley=.184-.048*open
    pose(open,rightHeight,leftHeight,valley,time)
    if(preview){
      stack.visible=leftBlock.visible=left.face.visible=open>0
      stack.rotation.z=(open-1)*PI
      stack.position.y=lid.position.y
      // Compress the folded paper between the two boards as the hinge settles.
      const fit=Math.max(.04,(.193-rightHeight-.005)/(leftHeight-.041))
      stack.scale.y=fit+(1-fit)*smooth(open*2)
    }else left.face.visible=open>.48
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
