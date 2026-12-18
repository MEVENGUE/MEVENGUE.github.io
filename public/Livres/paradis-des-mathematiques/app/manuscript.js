import { language, font, pages, tCopy as t } from './three.js'

const TAU = Math.PI * 2
const ink = '#103c40', ochre = '#936127'
const numerals = ['I','II','III','IV','V','VI','VII','VIII','IX','X']
const equations = [
  'φ = (1 + √5) / 2', 'V − E + F = 2', 'zₙ₊₁ = zₙ² + c', '16  ·  32  ·  24  ·  8',
  'P(X = k) = 1 / 6', 'A sin(2πx / T + φ)', 'f′(x) = cos(x) + 0.18',
  '∫ₐᵇ f(x) dx = F(b) − F(a)', 'T(p) = Rθ S p + t', 'n ↦ n + 1'
]
export const tocStart = 294, rowHeight = 166

function surface(width) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = width * 4 / 3
  const ctx = canvas.getContext('2d')
  ctx.scale(width / 960, width / 960)
  ctx.direction = language() === 'ar' ? 'rtl' : 'ltr'
  return ctx
}

function circle(ctx, x, y, r, color, width = 2) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
}
function rule(ctx, x, y, end, color, width=2) {
  ctx.fillStyle = color
  ctx.fillRect(x,y,end-x,width)
}
function star(ctx,x,y,r,color) {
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

function block(ctx, text, y, maxHeight, size, color, width=740, weight=400) {
  if (!text) return y
  let lines, lineHeight
  const chars=language()==='zh'
  do {
    ctx.font=weight+' '+size+'px '+font()
    lines=[]
    let line=''
    for (const word of text.split(chars ? '' : /\s+/)) {
      const next = line && !chars ? line+' '+word : line+word
      if(line && ctx.measureText(next).width>width){
        lines.push(line)
        line=word
      } else line=next
    }
    if(line) lines.push(line)
    lineHeight=size*1.28
    if(lineHeight*lines.length<=maxHeight)break
    size-=1
  } while(size>16)
  for(const line of lines){
    type(ctx,line,480,y+lineHeight*.5,size,color,width,weight)
    y+=lineHeight
  }
  return y
}

// The same seed gives each new impression the same paper grain.
function grain(ctx, strength) {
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
export function binding(back=false) {
  const ctx=surface(1152), gold=foil(ctx)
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
  type(ctx,t('paper.title1'),480,226,98,'#fff4d3',690,500)
  type(ctx,t('paper.title2'),480,333,102,'#ffe1a0',750,'italic 500')
  type(ctx,back?t('paper.fin'):'FRANCK MEVENGUE',480,1102,43,'#fff1c4',670,600,'sans','center',6)
  type(ctx,'M M X X V I',480,1161,22,gold,240,600)
  ctx.restore()
  return ctx.canvas
}

function parchment(ctx, side){
  const wash=ctx.createLinearGradient(side<0?960:0,0,side<0?0:960,0)
  for(const [p,c] of [[0,'#967453'],[.035,'#c8af84'],[.09,'#f3e5c4'],[.2,'#fff5dc'],[.68,'#fff9e6'],[.96,'#faedcd'],[1,'#dbbf8f']])wash.addColorStop(p,c)
  ctx.fillStyle=wash
  ctx.fillRect(0,0,960,1280)
  grain(ctx,13)
  ctx.strokeStyle='#ac792f96'
  ctx.lineWidth=2
  ctx.strokeRect(51,46,858,1188)
  for(const x of [51,909])for(const y of [46,1234])star(ctx,x,y,17,ochre)
}

function emblem(ctx, chapter, y, scale) {
  ctx.save()
  ctx.translate(480,y)
  ctx.scale(scale,scale)
  for(const r of [162,173,196])circle(ctx,0,0,r,'#b67c3c82')
  for(let i=0;i<60;i++){
    ctx.rotate(TAU/60)
    rule(ctx,i%5===0?176:184,0,191,ochre)
  }
  const count=chapter+3
  for(let i=0;i<count;i++){
    ctx.rotate(TAU/count)
    circle(ctx,68,0,92,'#36736c96',3)
  }
  ctx.fillStyle='#fffae5'
  ctx.beginPath()
  ctx.arc(0,0,65,0,TAU)
  ctx.fill()
  circle(ctx,0,0,65,ochre,3)
  type(ctx,['φ','Δ','ℂ','4D','⅙','∿','f′','∫','R','∞'][chapter-1]||'✦',0,0,64,ink,96)
  ctx.restore()
}

export function printPage(index,side) {
  if(!index || (index===14 && side>0))return binding(index!==0)
  const ctx=surface(innerWidth<680?600:888)
  const chapters=pages(), page=chapters[index]
  parchment(ctx,side)
  type(ctx,(page.kicker||page.name).toUpperCase(),480,116,29,ochre,702,600,'sans','center',4)
  rule(ctx,300,163,660,'#af8253')
  star(ctx,480,163,14,ochre)
  if(index===1){
    const first=side<0?0:5
    type(ctx,side<0 ? page.title:t('ui.toc'),480,225,62,ink,715,500)
    for(let i=0;i<5;i++){
      const target=chapters[2+first+i], y=tocStart+i*rowHeight
      const rtl=language()==='ar'
      circle(ctx,rtl?812:148,y+77,48,ochre,2.4)
      type(ctx,numerals[first+i],rtl?812:148,y+77,37,ochre,77)
      type(ctx,target.name,rtl?731:229,y+61,48,ink,625,600,'serif',rtl?'right':'left')
      type(ctx,target.line,rtl?731:229,y+119,28,'#5d5849',625,400,'sans',rtl?'right':'left')
      rule(ctx,112,y+rowHeight-2,848,'#bc955363')
    }
  } else if(side<0) {
    const bottom=block(ctx,page.title||page.name,211,197,70,ink,748,600)
    const end=block(ctx,page.poem||page.paperBody||t('paper.closes'),bottom+43,386,39,'#3b3426')
    if(page.chapter<=10&&page.chapter>0){
      const center=Math.min(865,Math.max(end+102,730))
      rule(ctx,151,center-66,809,'#a07e49')
      type(ctx,equations[page.chapter-1],480,center,53,ink,715,500)
      rule(ctx,151,center+64,809,'#a07e49')
      emblem(ctx,page.chapter,Math.max(996,center+176),.58)
    }else{
      emblem(ctx,0,868,1.08)
      type(ctx,'Franck MEVENGUE',480,1120,34,ochre)
    }
  }else{
    emblem(ctx,page.chapter,563,1.66)
    type(ctx,page.name,480,985,48,ink,722,600)
    block(ctx,page.line||page.paperTitle,1046,120,33,ochre,696)
  }
  type(ctx,String(index*2+(side>0?1:0)).padStart(2,'0'),480,1185,27,ochre)
  return ctx.canvas
}
