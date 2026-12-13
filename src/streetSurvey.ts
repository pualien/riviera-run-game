import {pavementHeight} from './streetPaving'
import type {District,XY,Imperia} from './imperia'

type Way=[string,string,string,string,string,string]
type MapLayer={curbs:number[][],heights:Record<number,number>,roadInfo:Way[],edges:[string,number[]][],furniture:[string,number,number][]}
type Furniture=XY&{kind:string,yaw:number,width:number}
type Boundary=XY&{kind:string,dx:number,dz:number}
type Sector={points:Furniture[],edges:Boundary[]}
const ways=new WeakMap<number[],Way>()
const sectors=new Map<number,Sector>()
const key=(x:number,z:number)=>Math.floor(x/192)*1000+Math.floor(z/192)
function sector(x:number,z:number){
  const k=key(x,z)
  let cell=sectors.get(k)
  if(!cell){cell={points:[],edges:[]};sectors.set(k,cell)}
  return cell
}
export function attachStreets(city:Imperia,layer:MapLayer){
  if(city.data.roads.length!==layer.roadInfo.length)throw Error('Street layer does not match district')
  sectors.clear()
  for(const [i,h] of Object.entries(layer.heights))city.data.buildings[Number(i)][0]=h
  city.data.roads.forEach((road,i)=>ways.set(road[4],layer.roadInfo[i]))
  for(const [kind,x,z] of layer.furniture){
    const road=city.street({x,z})
    if(kind==='crossing'&&road.d>4)continue
    const yaw=-road.heading
    const side=(x-road.x)*Math.cos(yaw)-(z-road.z)*Math.sin(yaw)<0?-1:1
    // Signal nodes often mark a lane center. Place poles on the verge.
    const offset=kind==='traffic_signals'||kind==='bus_stop'?Math.max(0,road.width/2+.5-road.d):0
    const u=x+side*offset*Math.cos(yaw),v=z-side*offset*Math.sin(yaw)
    sector(u,v).points.push({x:u,z:v,kind,yaw,width:road.width})
  }
  function edge(kind:string,q:number[]){
    for(let i=2;i<q.length;i+=2){
      const a=q[i-2],b=q[i-1],du=q[i]-a,dv=q[i+1]-b
      const count=Math.ceil(Math.hypot(du,dv)/(kind==='curb'?2:3))
      for(let j=0;j<count;j++){
        const dx=du/count,dz=dv/count,x=a+(j+.5)*dx,z=b+(j+.5)*dz
        sector(x,z).edges.push({x,z,dx,dz,kind})
      }
    }
  }
  for(const [kind,q] of layer.edges)edge(kind,q)
  // Estimate the observed stretches along the local road margins.
  edge('civezza',[-2567.6,3035.8,-2552.5,3036.2,-2535.6,3037.3])
  edge('cavassi',[-3622.2,1345.9,-3600.9,1317.1])
  for(const q of layer.curbs)edge('curb',q)
}

export async function streetMap(){
  const r=await fetch('./materials/street-map.bin')
  if(!r.ok||!r.body)throw Error('Missing street layer')
  return await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json() as MapLayer
}

export function roadFinish(road:District['roads'][number]){
  const [type,surface,sidewalk,oneway,lanes,bridge]=ways.get(road[4])??['','','','','','']
  const dirt=/^(earth|gravel|rocky|dirt|ground|unpaved|compacted|fine_gravel|grass)$/.test(surface)||(!surface&&/^(track|path)$/.test(type))
  const blocks=/^(sett|paving_stones|bricks|cobblestone|unhewn_cobblestone)$/.test(surface)
  const width=road[1]
  const shoulder=dirt?.44:sidewalk==='both'?3.3:sidewalk==='no'?.48:type==='residential'?1.9:width>6?.92:.6
  const shade=surface==='concrete'?'#9c9b97':type==='motorway'?'#55565a':type==='service'?'#777672':'#69696b'
  return {type,oneway,dirt,blocks,shoulder,shade,center:!dirt&&width>=6.5&&(oneway!=='yes'||Number(lanes)>=2),bridge:bridge==='yes'}
}
export function crossingPaint(g:CanvasRenderingContext2D,x:number,z:number){
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const section=sectors.get(key(x+i*192,z+j*192))
    for(const f of section?.points??[]){
      if(f.kind!=='crossing'||f.x<x-7||f.x>x+199||f.z<z-7||f.z>z+199)continue
      g.save();g.translate(f.x,f.z);g.rotate(-f.yaw)
      g.fillStyle='rgba(233,231,217,.84)'
      for(let u=-f.width/2+.32;u<f.width/2-.31;u+=.85)g.fillRect(u,-1.56,.42,3.12)
      g.restore()
    }
  }
}
type Put=(x:number,y:number,z:number,yaw:number,w:number,h:number,d:number,tint:number,pitch?:number)=>void
export function streetObjects(city:Imperia,p:XY,range:number,put:Put,bulb:Put,post:Put,stone:Put=put,rubble:Put=put){
  const steel=0x465152,cream=0xe6e1d3
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const section=sectors.get(key(p.x+i*192,p.z+j*192))
    if(!section)continue
    for(const {kind,x,z,dx,dz} of section.edges){
      if((x-p.x)**2+(z-p.z)**2>range**2)continue
      const a=kind==='curb'?pavementHeight(city,x-dx/2,z-dz/2):city.height(x-dx/2,z-dz/2)
      const b=kind==='curb'?pavementHeight(city,x+dx/2,z+dz/2):city.height(x+dx/2,z+dz/2)
      const y=(a+b)/2,span=Math.hypot(dx,dz),len=Math.hypot(span,b-a)
      const yaw=Math.atan2(dx,dz),pitch=-Math.atan2(b-a,span)
      if(kind==='curb'){
        if(len<.08)continue
        const hue=Math.sin(x*134+z*98)
        put(x,y-.064,z,yaw,.21,.35,len-.012,hue>.4?0xb4ada1:hue<-.4?0xa9a59b:0xafaa9e,pitch)
      }else if(kind==='fence'||kind==='guard_rail'){
        put(x,y+.43,z,yaw,.073,1.14,.073,steel)
        for(const h of [.46,.88])put(x,y+h,z,yaw,.067,.082,len+.02,0x848782,pitch)
      }else{
        const hedge=kind==='hedge',rough=kind==='cavassi'||kind==='retaining_wall'
        const height=kind==='retaining_wall'?.87:kind==='civezza'?2.43:kind==='cavassi'?1.46:1.28
        const place=hedge?put:rough?rubble:stone
        place(x,y+height/2-.21,z,yaw,hedge?.61:.3,height+.39,len+.03,hedge?0x4b6231:0xfff6e8,pitch)
        if(!hedge)put(x,y+height,z,yaw,.38,.096,len+.04,0xc0ad95,pitch)
      }
    }
    for(const {x,z,kind,yaw} of section.points){
      if(kind==='crossing'||(x-p.x)**2+(z-p.z)**2>range**2)continue
      const y=city.height(x,z),c=Math.cos(yaw),s=Math.sin(yaw)
      const box=(u:number,h:number,v:number,w:number,d:number,l:number,t:number)=>
        put(x+u*c+v*s,y+h,z-u*s+v*c,yaw,w,d,l,t)
      if(kind==='street_lamp'){
        post(x,y+2.55,z,yaw,.095,5.35,.095,steel)
        post(x,y+.27,z,yaw,.18,.8,.18,steel)
        for(const h of [.65,4.92,5.06])post(x,y+h,z,yaw,.16,.065,.16,0x293838)
        post(x,y+5.73,z,yaw,.24,.14,.24,steel)
        post(x,y+5.22,z,yaw,.43,.09,.43,0x293838)
        post(x,y+5.66,z,yaw,.51,.086,.51,steel)
        for(const u of [-.15,.15])box(u,5.43,0,.024,.4,.024,steel)
        bulb(x,y+5.43,z,yaw,.33,.36,.33,0xffdb95)
      }else if(kind==='bench'){
        for(const side of [-.64,.64])box(0,.2,side,.53,.48,.083,steel)
        for(let k=0;k<4;k++)box(.148*k-.22,.48,0,.134,.061,1.71,0x98603f)
        for(let k=0;k<3;k++)box(.27,.63+k*.14,0,.08,.113,1.71,0x835437)
        for(const v of [-.64,.64])box(.31,.67,v,.052,.59,.056,steel)
      }else if(kind==='bus_stop'||kind==='traffic_signals'){
        post(x,y+1.36,z,yaw,.071,2.98,.071,steel)
        if(kind==='bus_stop'){
          box(0,2.54,0,.53,.6,.097,0x204372)
          box(0,2.54,0,.44,.49,.11,cream)
          box(0,2.54,0,.29,.232,.13,0x204372)
          box(0,1.43,0,.36,.54,.081,cream)
        }else{
          box(0,2.49,0,.318,1.02,.29,0x202827)
          for(let k=0;k<3;k++)box(0,2.79-k*.3,0,.173,.172,.315,[0x872520,0x80552a,0x248568][k])
        }
      }else if(kind==='bicycle_parking'){
        for(let k=0;k<3;k++){
          for(const d of [-.34,.34])box(d,.37,k*.66,.042,.86,.05,steel)
          box(0,.79,k*.66,.71,.043,.05,steel)
        }
      }else if(kind==='waste_basket'){
        post(x,y+.45,z,yaw,.41,.92,.41,0x2d4944)
        post(x,y+.94,z,yaw,.47,.07,.47,steel)
        post(x,y+.981,z,yaw,.29,.02,.29,0x141d18)
      }else{
        box(0,.53,0,.25,1.19,.25,0x436962)
        box(.17,.95,0,.26,.06,.073,0xb7af8a)
        box(.18,.12,0,.54,.23,.47,0x878474)
      }
    }
  }
}

// Bake a 2 m grid of lamp irradiance per streamed block, including overlap
// from adjoining blocks. The mask is linear data, separate from road color.
export function pavementLight(x:number,z:number){
  const pixels=new Uint8Array(96*96)
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const section=sectors.get(key(x+i*192,z+j*192))
    for(const f of section?.points??[]){
      if(f.kind!=='street_lamp')continue
      const u=(f.x-x-1)*.5,v=(f.z-z-1)*.5
      for(let b=Math.max(0,Math.ceil(v-7));b<=Math.min(95,v+7);b++)
        for(let a=Math.max(0,Math.ceil(u-7));a<=Math.min(95,u+7);a++){
          const r2=4*((a-u)**2+(b-v)**2)
          const light=Math.max(0,1-r2/196)*Math.pow(1+r2/29.5,-1.5)
          const index=(95-b)*96+a
          pixels[index]=Math.min(255,pixels[index]+Math.round(230*light))
        }
    }
  }
  return pixels
}
