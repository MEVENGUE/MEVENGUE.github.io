// The reader and the portfolio import these same printing and binding tools.
// Inject the renderer so a preview does not load the reader UI or change the page language.
const TAU=Math.PI*2
// Use the reader's type system with either the active translation or a fixed portfolio locale.
export function typesetter(language,font) {
  function surface(width) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = width * 4 / 3
    const ctx = canvas.getContext('2d')
    ctx.scale(width / 960, width / 960)
    ctx.direction = language() === 'ar' ? 'rtl' : 'ltr'
    return ctx
  }

  function type(ctx, text, x, y, size, color, max=770, weight=500, family='serif', align='center', spacing=0) {
    ctx.save()
    ctx.font = weight+' '+size+'px '+font(family)
    if (language()!=='ar') ctx.letterSpacing = spacing+'px'
    ctx.textAlign=align
    ctx.textBaseline='middle'
    ctx.fillStyle=color
    ctx.fillText(text,x,y,max)
    ctx.restore()
  }
  return {surface,type}
}

export function circle(ctx, x, y, r, color, width = 2) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
}
export function rule(ctx, x, y, end, color, width=2) {
  ctx.fillStyle = color
  ctx.fillRect(x,y,end-x,width)
}
export function star(ctx,x,y,r,color) {
  ctx.save()
  ctx.translate(x,y)
  ctx.beginPath()
  for(let i=0;i<16;i++){
    const a=TAU*i/16, l=r*(i%2 ? .18 : i%4 ? .55 : 1)
    ctx.lineTo(l*Math.cos(a),l*Math.sin(a))
  }
  ctx.closePath()
  ctx.fillStyle=color
  ctx.fill()
  ctx.restore()
}

// The same seed gives each new impression the same paper grain.
export function grain(ctx, strength) {
  const pat=document.createElement('canvas')
  pat.width=pat.height=192
  const chip=pat.getContext('2d'), pixels=chip.createImageData(192,192)
  let seed=127
  for(let p=0;p<pixels.data.length;p+=4) {
    seed=seed*16807%2147483647
    const gray=seed%2?255:0
    pixels.data[p]=pixels.data[p+1]=pixels.data[p+2]=gray
    pixels.data[p+3]=seed%strength
  }
  chip.putImageData(pixels,0,0)
  ctx.fillStyle=ctx.createPattern(pat,'repeat')
  ctx.fillRect(0,0,960,1280)
}

function foil(ctx){
  const g=ctx.createLinearGradient(36,30,820,1280)
  for(const [p,c] of [[0,'#bf853a'],[.18,'#fff0ad'],[.38,'#d59a4c'],[.53,'#fff3b1'],[.74,'#c18a41'],[1,'#ffe9a7']])g.addColorStop(p,c)
  return g
}

// Geometric tooling on the binding, with a compass rose and a guilloché dial.
export function paintCover(ctx, type, title, subtitle, byline) {
  const gold=foil(ctx)
  const blue=ctx.createRadialGradient(420,535,32,475,545,815)
  blue.addColorStop(0,'#185c67')
  blue.addColorStop(.58,'#113951')
  blue.addColorStop(1,'#04132b')
  ctx.fillStyle=blue
  ctx.fillRect(0,0,960,1280)
  grain(ctx,36)
  const crease=ctx.createLinearGradient(0,0,90,0)
  for(const [p,c] of [[0,'#030914cc'],[.28,'#96ccd02c'],[.43,'#000615c9'],[.6,'#badfd322'],[1,'#10214000']])crease.addColorStop(p,c)
  ctx.fillStyle=crease
  ctx.fillRect(0,0,90,1280)
  ctx.save()
  ctx.translate(18,0)
  for(const [pad,w] of [[34,3],[45,1.5],[62,4],[73,1.4]]) {
    ctx.strokeStyle=gold
    ctx.lineWidth=w
    ctx.strokeRect(16+pad,pad,908-2*pad,1280-2*pad)
  }
  for(const x of [1,-1])for(const y of [1,-1]){
    ctx.save()
    ctx.translate(x===1 ? 80:860, y===1 ? 64:1216)
    ctx.scale(x,y)
    for(const rad of [78,88,102]){
      ctx.beginPath()
      ctx.arc(0,0,rad,0,TAU/4)
      ctx.strokeStyle=gold
      ctx.lineWidth=2.3
      ctx.stroke()
    }
    star(ctx,36,36,29,gold)
    star(ctx,75,75,11,gold)
    ctx.restore()
  }
  ctx.translate(-10,0)
  let seed=301
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  for(let i=0;i<350;i++){
    const x=125+random()*710, y=390+random()*634
    star(ctx,x,y,i%17===0?9:random()*3.4+1,i%10?'#ffd9909c':'#fff3ca')
  }
  const cy=704
  ctx.save()
  ctx.translate(480,cy)
  for(const r of [141,175,216,253,269,290,295])circle(ctx,0,0,r,r===175 || r===290?gold:'#d5b275a0',r===290?4:1.75)
  for(let i=0;i<120;i++){
    ctx.rotate(TAU/120)
    rule(ctx, i%5?275:260,0,285,gold,i%5?1.5:3)
    if(i%15===0)star(ctx,295,0,18,gold)
  }
  for(let i=0;i<24;i++){
    ctx.rotate(TAU/24)
    ctx.beginPath()
    ctx.ellipse(111,0,141,56,0,0,TAU)
    ctx.lineWidth=2
    ctx.strokeStyle=i%3?'#ebbf7099':'#ffe6a1'
    ctx.stroke()
  }
  for(let i=0;i<3;i++){
    ctx.rotate(Math.PI/3)
    ctx.beginPath()
    ctx.ellipse(0,0,340,122,0,0,TAU)
    ctx.strokeStyle=gold
    ctx.lineWidth=3.5
    ctx.stroke()
    star(ctx,340,0,18,gold)
  }
  const core=ctx.createRadialGradient(0,0,0,0,0,122)
  core.addColorStop(0,'#b4eddf')
  core.addColorStop(1,'#0b2b42')
  ctx.fillStyle=core
  ctx.beginPath()
  ctx.arc(0,0,119,0,TAU)
  ctx.fill()
  circle(ctx,0,0,120,gold,5)
  star(ctx,0,0,94,gold)
  ctx.restore()
  star(ctx,480,127,33,gold)
  for(const sign of [-1,1])rule(ctx,480+sign*50,127,480+sign*168,gold)
  ctx.shadowOffsetY=5
  ctx.shadowColor='#030b1a'
  ctx.shadowBlur=6
  type(ctx,title,480,226,98,'#fff4d3',690,500)
  type(ctx,subtitle,480,333,102,'#ffe1a0',750,'italic 500')
  type(ctx,byline,480,1102,43,'#fff1c4',670,600,'sans','center',6)
  type(ctx,'M M X X V I',480,1161,22,gold,240,600)
  ctx.restore()
  return ctx.canvas
}

export function createCase(T) {
  const W=1.498, D=2, PI=Math.PI, hinge=.193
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

  function asTexture(canvas){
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

  const book=new T.Group(), lid=new T.Group()
  book.add(lid)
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
  function pose(open, rightHeight, leftHeight, valley, time) {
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
  }
  pose(0,.185,.077,.184,0)
  return {book,cover,pose,gem,lid,leftBlock}
}
