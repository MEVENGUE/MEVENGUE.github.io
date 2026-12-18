import { language, font, pages, tCopy as t } from './three.js'
import {circle, rule, star, grain, paintCover, typesetter} from './case.js'

const TAU = Math.PI * 2
const ink = '#103c40', ochre = '#936127'
const numerals = ['I','II','III','IV','V','VI','VII','VIII','IX','X']
const equations = [
  'φ = (1 + √5) / 2', 'V − E + F = 2', 'zₙ₊₁ = zₙ² + c', '16  ·  32  ·  24  ·  8',
  'P(X = k) = 1 / 6', 'A sin(2πx / T + φ)', 'f′(x) = cos(x) + 0.18',
  '∫ₐᵇ f(x) dx = F(b) − F(a)', 'T(p) = Rθ S p + t', 'n ↦ n + 1'
]
export const tocStart = 294, rowHeight = 166

const {surface,type}=typesetter(language,font)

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

export function binding(back=false) {
  return paintCover(surface(1152), type, t('paper.title1'), t('paper.title2'), back?t('paper.fin'):'FRANCK MEVENGUE')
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

export function printPage(index,side,width=innerWidth<680?600:888) {
  if(!index || (index===14 && side>0))return binding(index!==0)
  const ctx=surface(width)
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
