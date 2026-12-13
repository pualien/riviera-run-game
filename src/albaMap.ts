import {route,trace} from './navigation'
import {actor,routeGoal,type City} from './alba'
import {islandBlocks} from './island'

const scale=2.8,ink='#102938',paper='#fffae8',gold='#ffbc35'
let chart:HTMLCanvasElement|undefined

// The map and the 3D district share building footprints, including the gate.
function streetPlan(){
  const image=document.createElement('canvas')
  image.width=image.height=1024
  const g=image.getContext('2d')!
  g.fillStyle='#135571'
  g.fillRect(0,0,1024,1024)
  g.translate(512,512)
  g.scale(scale,scale)
  g.fillStyle='#216580'
  for(let i=-16;i<=16;i++)for(let j=-12;j<=12;j++)
    g.fillRect(j*16+i%2*8,i*12,6,.85)
  g.fillStyle='#d2c292'
  g.fillRect(-109,-109,218,218)
  g.fillStyle='#51746c'
  g.fillRect(-107,-107,214,214)
  g.fillStyle='#806854'
  g.fillRect(10,-62,52,52)
  g.fillStyle='#294451'
  for(const b of islandBlocks){
    if(b.w<1&&b.d<1)continue
    g.fillRect(b.x-b.w*.5,b.z-b.d*.5,Math.max(b.w,1.3),Math.max(b.d,1.3))
  }
  g.beginPath()
  for(const n of [-72,0,72]){
    g.moveTo(n,-102);g.lineTo(n,102)
    g.moveTo(-102,n);g.lineTo(102,n)
  }
  for(const [w,color] of [[15,'#2c5355'],[13,'#c7d6c6']] as const){
    g.strokeStyle=color;g.lineWidth=w;g.stroke()
  }
  g.setLineDash([3.5,4])
  g.lineWidth=.85;g.strokeStyle='#7d9992';g.stroke()
  return image
}

export function drawMap(canvas:HTMLCanvasElement,c:City):void{
  if(canvas.width!==360||canvas.height!==360)canvas.width=canvas.height=360
  const g=canvas.getContext('2d')
  if(!g)return
  chart??=streetPlan()
  const p=actor(c),goal=routeGoal(c)
  const x=(n:number)=>(n-p.x)*scale,z=(n:number)=>(n-p.z)*scale
  const disk=(cx:number,cy:number,r:number,fill:string)=>{
    g.beginPath();g.arc(cx,cy,r,0,Math.PI*2);g.fillStyle=fill;g.fill()
  }
  g.clearRect(0,0,360,360)
  g.save()
  g.translate(180,180)
  g.lineJoin='round'
  disk(0,0,179,ink)
  g.strokeStyle='#e6edda';g.lineWidth=2;g.stroke()
  disk(0,0,166,ink)
  g.clip()
  g.drawImage(chart,x(0)-512,z(0)-512)
  g.textAlign='center'
  g.textBaseline='middle'
  g.font='bold 24px system-ui, sans-serif'
  for(const [name,X,Z] of [['PORT',-36,36],['PIAZZA',36,36],['FORT',36,-36],['MARKET',-36,-36]] as const){
    const u=x(X),v=z(Z)
    if(Math.hypot(u,v)>105||Math.abs(u)<72&&Math.abs(v)<40)continue
    g.strokeStyle=ink;g.lineWidth=6;g.strokeText(name,u,v)
    g.fillStyle='#f0f3db';g.fillText(name,u,v)
  }

  if(goal&&!c.shuttle)trace(g,route(p,goal,true),x,z,8)
  for(const [i,car] of c.cars.entries()){
    if(i===c.driving)continue
    const u=x(car.x),v=z(car.z)
    if(Math.hypot(u,v)<24||Math.hypot(u,v)>154)continue
    g.save()
    g.translate(u,v)
    g.rotate(car.heading)
    g.fillStyle=car.owned?'#64eee1':paper
    g.beginPath();g.roundRect(-8,-14,16,28,5)
    g.lineWidth=5;g.strokeStyle=ink;g.stroke();g.fill()
    g.fillStyle=ink;g.fillRect(-6,-7,12,5);g.fillRect(-6,6,12,3)
    g.restore()
  }

  for(const unit of c.units){
    if(!unit.active)continue
    const u=x(unit.x),v=z(unit.z)
    if(Math.hypot(u,v)>158)continue
    const medical=unit.kind==='ambulance'
    g.save()
    if(Math.abs(u)<30&&v< -118)g.translate(0,-118-v)
    disk(u,v,14,ink)
    disk(u,v,11,medical?'#c73c36':c.wanted?'#e35239':'#0e65bf')
    g.fillStyle=paper
    if(medical){
      g.fillRect(u-7,v-2.5,14,5);g.fillRect(u-2.5,v-7,5,14)
    }else{
      g.beginPath()
      g.moveTo(u-7,v-6);g.lineTo(u+7,v-6);g.lineTo(u+6,v+3);g.lineTo(u,v+8);g.lineTo(u-6,v+3)
      g.fill()
    }
    g.restore()
  }

  // Keep the destination in sight even beyond the rim. A ring shows arrival
  // without covering the player's heading.
  if(goal){
    const u=x(goal.x),v=z(goal.z),d=Math.hypot(u,v)
    if(d<(c.driving<0?3.5:7)*scale){
      g.beginPath();g.arc(0,0,29,0,Math.PI*2)
      g.strokeStyle=ink;g.lineWidth=10;g.stroke()
      g.strokeStyle=gold;g.lineWidth=6;g.stroke()
    }else{
      g.save()
      const rim=v<0&&Math.abs(u)<d*.3?109:125
      const k=Math.min(rim,Math.max(46,d))/d
      g.translate(u*k,v*k)
      if(d>rim){
        g.rotate(Math.atan2(u,-v))
        g.beginPath();g.moveTo(0,-19);g.lineTo(15,10);g.lineTo(-15,10)
      }else{
        g.beginPath();g.moveTo(0,-17);g.lineTo(16,0);g.lineTo(0,17);g.lineTo(-16,0)
      }
      g.closePath()
      g.strokeStyle=ink;g.lineWidth=8;g.stroke()
      g.fillStyle=gold;g.fill()
      disk(0,0,5,ink)
      g.restore()
    }
  }

  g.save()
  g.rotate(p.heading)
  g.beginPath();g.moveTo(0,-23);g.lineTo(16,16);g.lineTo(0,10);g.lineTo(-16,16);g.closePath()
  g.strokeStyle=ink;g.lineWidth=9;g.stroke()
  g.fillStyle=paper;g.fill()
  g.restore()
  disk(0,-154,21,ink)
  g.font='800 28px system-ui, sans-serif'
  g.fillStyle=paper;g.fillText('N',0,-152)
  g.restore()
}
