import * as T from './three.js'
import {makeSculpture} from './sculptures.js'
import {asTexture} from './binding.js'

const pi=Math.PI
const metal=(color,metalness=.46)=>new T.MeshStandardMaterial({color,roughness:.29,metalness})

function die() {
  const group=new T.Group()
  const cube=new T.Mesh(new T.RoundedBoxGeometry(.39,.39,.39,4,.048),metal(0xfff1ce,.08))
  cube.castShadow=true
  group.add(cube)
  const dark=metal(0x102937),red=metal(0xa32a20)
  const dots=new T.SphereGeometry(.027,16,10)
  const normals=[]
  for(const [number,x,y] of [[1,-pi/2,0],[6,pi/2,0],[3,0,0],[4,0,pi],[2,0,pi/2],[5,0,-pi/2]]){
    const side=new T.Group()
    side.rotation.set(x,y,0,'YXZ')
    cube.add(side)
    normals[number]=new T.Vector3(0,0,1).applyQuaternion(side.quaternion)
    const pip=(a,b)=>{
      const p=new T.Mesh(dots,number===1?red:dark)
      p.position.set(a*.098,b*.098,.195)
      p.scale.z=.12
      side.add(p)
    }
    if(number%2)pip(0,0)
    if(number>=2){pip(-1,-1);pip(1,1)}
    if(number>=4){pip(-1,1);pip(1,-1)}
    if(number===6){pip(1,0);pip(-1,0)}
  }
  const up=new T.Vector3(0,1,0)
  const start=new T.Quaternion(),target=new T.Quaternion(),spin=new T.Quaternion()
  const axis=new T.Vector3(1,.4,.75).normalize()
  let elapsed=1,face=1,record=false
  function toss(event={},fixed){
    face=fixed||1+Math.floor(Math.random()*6)
    record=event.record!==false
    elapsed=fixed?1:0
    start.copy(cube.quaternion)
    target.setFromUnitVectors(normals[face],up)
    if(fixed)land()
  }
  function land(){
    cube.position.set(0,.196,0)
    cube.quaternion.copy(target)
    if(record)T.emit('die:landed',{face})
  }
  toss({record:false},1)
  return {group,activate:toss,force(n){toss({},1+((Math.round(n)-1)%6+6)%6);return face},
    update(dt){
      if(elapsed>=1)return
      elapsed+=dt
      if(elapsed>=1)return land()
      // Three parabolic flights of decreasing amplitude, then align a face.
      const [t,h]=elapsed<.6?[elapsed/.6,.48]:elapsed<.86?[(elapsed-.6)/.26,.105]:[(elapsed-.86)/.14,.033]
      cube.position.set(.13*Math.sin(elapsed*2*pi),.196+4*h*t*(1-t),.07*Math.sin(elapsed*pi))
      const mix=1-(1-elapsed)**2
      cube.quaternion.slerpQuaternions(start,target,mix).multiply(spin.setFromAxisAngle(axis,4*pi*mix))
    }}
}

function plinth() {
  const group=new T.Group()
  const dial=document.createElement('canvas')
  dial.width=dial.height=512
  const ctx=dial.getContext('2d')
  ctx.translate(256,256)
  const g=ctx.createRadialGradient(0,0,16,0,0,260)
  g.addColorStop(0,'#1c6267')
  g.addColorStop(1,'#0c2434')
  ctx.fillStyle=g
  ctx.fillRect(-256,-256,512,512)
  ctx.strokeStyle='#e7b554'
  ctx.lineWidth=2
  for(const radius of [108,179,207,242]){
    ctx.beginPath()
    ctx.arc(0,0,radius,0,pi*2)
    ctx.stroke()
  }
  ctx.fillStyle='#ffe3a3'
  for(let i=0;i<96;i++){
    ctx.rotate(pi/48)
    ctx.fillRect(216,0,i%4?8:21,i%4?2:4)
  }
  const base=new T.Mesh(new T.CylinderGeometry(.496,.522,.061,72),metal(0xd0a557))
  base.receiveShadow=base.castShadow=true
  const surface=new T.Mesh(new T.CircleGeometry(.483,72),new T.MeshStandardMaterial({map:asTexture(dial)}))
  surface.rotation.x=-pi/2
  surface.position.y=.032
  surface.receiveShadow=true
  group.add(base,surface)
  return group
}

export function createExhibits(book,stage){
  const mount=plinth(),axis=new T.Group(),items=new Map()
  axis.position.y=.033
  mount.add(axis)
  book.add(mount)
  let current=null,lift=0,active='',solid=1
  const buttons=()=>Array.from(stage.querySelectorAll('button[data-solid]'))
  stage.addEventListener('click',e=>{
    const button=e.target.closest('button[data-solid]')
    if(button&&current?.select){
      solid=buttons().indexOf(button)
      current.select(solid)
    }
  })
  const dice=die()
  items.set('probability',dice)
  T.on('die:throw',e=>dice.activate(e))
  function show(id,progress,dt,time,paused,page) {
    if(id!==active){
      if(current)axis.remove(current.group)
      active=id
      axis.rotation.set(0,0,0)
      lift=0
      if(!items.has(id))items.set(id,makeSculpture(id))
      current=items.get(id)
      if(current){
        axis.add(current.group)
        if(current.select)current.select(solid=1)
      }
    }
    lift+=(progress-lift)*(1-Math.exp(-dt*(progress?10:29)))
    if(progress===0&&lift<.05)lift=0
    mount.visible=!!current&&lift>.01
    if(!mount.visible)return
    mount.scale.setScalar(lift)
    mount.position.set(.753,.243-.108*(Math.max(1,page)-1)/13,-.11)
    current.update(paused&&current!==dice?0:dt,time)
  }
  function activate(){
    if(!current)return
    if(current.select){
      solid=(solid+1)%5
      const btn=buttons()[solid]
      if(btn)btn.click()
      else current.select(solid)
    }else current.activate?.()
  }
  return {mount,show,activate,forceFace:dice.force,
    rotate(x,y){
      axis.rotation.y+=x*.013
      axis.rotation.x=T.MathUtils.clamp(axis.rotation.x+y*.007,-.48,.48)
    }}
}
