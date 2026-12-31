import {drivetrain} from './drivetrain'
import {lip} from './calata'
import {coverContact} from './surfaceWeather'
import {approach,clamp} from './motion'
import type {Visit} from './imperia'
import type {Vehicle} from './fleet'
import type {Input} from './types'

const wheelbase=2.58
type Grade=(x:number,z:number)=>number

// One 60 Hz simulation tick. The wheelbase and steering angle determine
// curvature. Use the axle contacts rather than the camera's smoothed pitch.
export function driveCar(v:Visit,i:Input,f:Vehicle|undefined,target:number,wet:boolean|number,height:Grade){
  const p=v.car,speed=Math.abs(p.speed),turn=f?.turn??1
  const forward=Math.sin(p.heading)*wheelbase/2,north=Math.cos(p.heading)*wheelbase/2
  const rise=height(p.x+forward,p.z-north)-height(p.x-forward,p.z+north)
  // Terrain samples near retaining walls can be several metres apart vertically.
  const gravity=9.81*clamp(rise/Math.hypot(wheelbase,rise),-.22,.22)
  const film=clamp(Number(wet),0,1)
  let grip=(1-.26*film)*(f?.grip??1)
  let imbalance=0,iron=0
  if(p.x>2462&&p.x<2776&&p.z>1340&&p.z<1410){
    // Each wet iron contact reduces the available force on that wheel only.
    const sideX=Math.cos(p.heading)*.788,sideZ=Math.sin(p.heading)*.788
    for(const axle of [-1,1])for(const side of [-1,1]){
      const x=p.x+axle*forward+side*sideX,z=p.z-axle*north+side*sideZ
      const contact=coverContact(x-2465,lip(x)-z)
      iron+=contact
      imbalance+=side*contact
    }
    grip*=1-.09*iron*film
  }
  if(iron>.35&&!v.onMetal&&speed>1)v.metalHit={tick:v.tick,side:Math.sign(imbalance)}
  v.onMetal=iron>.35
  // Bent tie rods introduce toe at the struck wheel. The effective
  // steering bias is smaller than the visible toe because the other tire
  // resists it. Equal damage on both sides cancels the pull.
  const crush=v.career?.crush?.[v.vehicle??'lampo']
  const left=Math.max(0,(crush?.[0]??0)-.63),right=Math.max(0,(crush?.[1]??0)-.63)
  grip*=1-.19*(left+right)
  const rearL=Math.max(0,(crush?.[2]??0)-.5),rearR=Math.max(0,(crush?.[3]??0)-.5)
  const rear=rearL+rearR
  const heat=v.town?.heat?.[v.vehicle??'lampo']??0
  grip*=1-rear*.18
  const braking=!!v.braking
  if(braking)p.heading+=(rearL-rearR)*clamp(p.speed/16,-1,1)*.006
  const steerLimit=Math.min(.55,Math.atan(25/Math.max(1,speed*speed)))
  v.steer=approach(v.steer,i.steer*steerLimit*turn,.044*turn)
  const curvature=Math.tan(v.steer+(left-right)*.026)/wheelbase
  const lateral=speed*speed*Math.abs(curvature)
  // Share the contact patch between lateral force and acceleration/braking.
  // Reserve some steering authority under braking for keyboard control.
  const load=clamp(lateral/(10.5*grip),0,1)
  const traction=grip*Math.sqrt(1-.48*load*load)
  const engine=drivetrain(p.speed)
  const throttle=target&&!braking?clamp(.65+gravity*Math.sign(target)*.16,.22,1):0
  v.engineLoad=approach(v.engineLoad??0,throttle,.06)
  const power=(1-.55*clamp((heat-45)/55,0,1))*engine.drive*(f?.accel??8)*(1-.72*clamp(speed/(f?.speed??30),0,1)**2)
  const coast=2.35+.0035*speed*speed
  const rate=i.hard?15.6*traction:braking?(f?.brake??15)*.71*(1-rear*.35)*traction:
    target?power*traction:coast
  // approach prevents gravity from crossing zero while braking or stationary.
  const direction=Math.sign(target-p.speed)
  p.speed=approach(p.speed,target,Math.max(.15,rate-gravity*direction)/60)
  const cornerLimit=10.5*grip*(braking?.78:1)
  const response=Math.min(1,cornerLimit/Math.max(.01,lateral))
  const slide=i.steer*clamp((speed-6)/12,0,1)*(i.hard?.53:.055+.115*film)/(f?.grip??1)
  v.slip=approach(v.slip??0,slide,(i.hard?.042:.014)*grip)
  // The wheel on dry asphalt develops more braking force.
  if(braking)p.heading-=imbalance*film*clamp(p.speed/5,-1,1)*rate*.014/60
  p.heading+=p.speed*curvature*response/60+v.slip*.023
}
