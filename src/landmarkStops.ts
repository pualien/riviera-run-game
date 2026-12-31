// Walking viewpoints are separate from the pin and the car's legal road arrival.
// Headings are clockwise from north. The last values set tilt and optional extra field of view.
export const walks:Record<string,[number,number,number,number,number?]>={
  'Piazza San Giovanni':[2602,1275,1.41,.29,19],
  'Collegiata di San Giovanni Battista':[2604,1270,1.72,.29,19],
  'Via San Giovanni':[2605,1300,-.17,.12],
  'Via Felice Cascione':[367,2594,-2.28,.09],
  'Via Fanny Roncati Carli':[2754,666,.48,.06],
  'Duomo di San Maurizio':[380,2739,1.38,.29,12],
  'Teatro Cavour':[345.25,2613.45,2.43,.29,26],
  'Oratorio di San Pietro':[294.5,2935,1.1,.29,23],
  'Logge di Santa Chiara':[332,2980.65,2.1,.07],
  'Convento di Santa Chiara':[355,2992.2,-1.23,.06],
  'Piazza Chiesa Vecchia':[485,2871.5,1.66,.015],
  'Borgo Parasio':[380,2922,1.22,.09],
  'Via Parasio':[399,2897.4,1.19,.13],
  'Villa Grock':[2785,660,.072,.22],
  'MACI · Villa Faravelli':[1294,1771,-.72,.29,19],
  'Museo dell’Olivo Carlo Carli':[2266,742,-1.23,.29,14],
  'Passeggiata degli Innamorati':[315,3088.5,1.55,.02],
  'Spianata Borgo Peri':[2852,1365.5,1.55,.05],
  'Borgo Foce · Scala':[169.39,3091.07,-.499,.045],
  'Borgo Foce · Largo Varese':[165,3099,0,.14],
  'Borgo Marina · Casa Lamboglia':[743,2638,-.52,.13],
  'Porto Turistico':[1037,2429,-.85,.02],
}

export const portWalk=[[2600,1271],[2604,1288],[2607,1308],[2607,1332],[2605,1351],[2606,1369]] as const

// Follow the covered Via del Monastero through two otherwise solid footprints.
export const gallery=[[326.9,2978.1],[358.2,2993.8],[361.6,2995],[384.9,3003]] as const
export const passage=[...gallery,[395.3,2999.8]] as const
export function galleryDistance(x:number,z:number){
  let nearest=Infinity
  for(let i=1;i<passage.length;i++){
    const [a,b]=passage[i-1],dx=passage[i][0]-a,dz=passage[i][1]-b
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
    nearest=Math.min(nearest,Math.hypot(x-a-dx*t,z-b-dz*t))
  }
  return nearest
}
export function galleryWing(path:number[]){
  return path[0]===329.5&&path[1]===2972.7||path[0]===363.8&&path[1]===2990.3
}

// Stair along the eastern springing of the Largo Varese arch.
export const foceSteps={width:1.04,run:5.48,count:25}
export const foceBoats=Array.from({length:11},(_,i)=>{
  const x=162+i*3.03
  return {x,z:3129.2-(x-158.6)*6.6/37.7-3.34+.42*Math.sin(i*4),yaw:.173+.066*Math.sin(i*7)}
})
export function foceObstacle(x:number,z:number){
  if(x<159||x>195||z<3084||z>3130)return false
  if(z<3091){
    const {u,d}=foceFrame(x,z)
    return u>-.12&&u<foceSteps.width+.14&&d>-.12&&d<foceSteps.run
  }
  return z>3116&&foceBoats.some(b=>{
    const dx=x-b.x,dz=z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw)
    return ((dx*c-dz*s)/1.21)**2+((dz*c+dx*s)/2.61)**2<1
  })
}

// u runs west across the arch. d increases downhill toward Largo Varese.
const span=Math.hypot(6.6,3.6),cs=6.6/span,sn=3.6/span
export function foceFrame(x:number,z:number){
  return {u:(z-3084.5)*sn-(x-166.4)*cs,d:(x-166.4)*sn+(z-3084.5)*cs}
}
export function foceWorld(u:number,d:number){
  return {x:166.4-u*cs+d*sn,z:3084.5+u*sn+d*cs}
}
export const foceFoot=foceWorld(foceSteps.width/2,foceSteps.run)
export const landingY=1.63+5.34+.0275
export function foceHeight(base:number,d:number,tread=false){
  const n=Math.max(0,Math.min(1,1-d/foceSteps.run))*foceSteps.count
  return base+(landingY-base)*(tread?Math.ceil(n):n)/foceSteps.count
}
// A pedestrian can enter only at the toe. Keep the deck distinct from the
// street below it and slide along the handrails rather than snagging on them.
export function foceWalk(p:{x:number,z:number},x:number,z:number,above:boolean){
  if(x<158||x>171||z<3082||z>3092)return
  const {run,width}=foceSteps
  let {u,d}=foceFrame(x,z)
  const prev=foceFrame(p.x,p.z)
  if(!above){
    if(prev.d<run||d>=run||u<.1||u>width-.1)return
  }else if(prev.d<-.97||prev.d>run+.01||prev.u<0||prev.u>span)return
  const pad=.22
  if(prev.u>width-pad&&d>-.2)d=-.2
  u=Math.max(pad,Math.min(d>-.2?width-pad:span-.48,u))
  d=Math.max(-.74,d)
  return {...foceWorld(u,d),above:d<run}
}
