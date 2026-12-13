import {visitAction,move,travel,person} from './imperia'
import {mailPrompt,speak} from './letters'
import {harborGoal,landmarks} from './navigation'
import {cityAction,stepCity,recoverCity} from './alba'
import {freshShore,restoreShore,recoverShore,shoreStep,shoreAction,shoreHint,requestStop,boardShuttle,boardLaunch,climbLadder,practice,shore} from './shore'
import {programAction,helpPorter} from './programs'
import {freshLife,recordReel,localOffer,tickWeather,free,contractAction,has} from './life'
import {busyRide,nearStop,rideOffer,rideObstacle,startRide,rideTick} from './rides'
import { roads, nearest, halfWidth, side } from './roads'
import { angle, clamp, Collision, distance, door, drive, initPhysics, pose, walk } from './motion'
import { createActors, Traffic } from './traffic'
import type { Input, Obstacle, Pose, Route, SimEvent, State, Transition } from './types'
export type * from './types'

export const attendant = {x: 1, z: -203}
export const poster = {x: 5, z: -198}
export const stamps = {x: -2.41, z: 208.728}
export const idleInput: Input = {steer:0, forward:0, brake:0, run:false, hard:false, interact:false, skip:false, yaw:0}

export function freshState(previous?: State): State {
  return {
    imperia:previous?.imperia?{...previous.imperia,active:false}:undefined,
    city:previous?.city?{...previous.city,active:false}:undefined,shore:freshShore(previous?.shore),life:freshLife(previous?.life),id: crypto.randomUUID(), phase:'outbound', tick:0, deadline:7200, started:false,
    worldTick:previous?.worldTick ?? 0, departure:false, departAt:0, gates:[], seated:false, cargo:'hand',
    programs:previous?.programs?.delivered?{...previous.programs}:undefined,
    foot:pose(0,211), van:{
      ...pose(1.45,203), gear:'D', steer:0, travel:0, braking:false,
      pitch:0, roll:0, heave:0, heaveRate:0, slip:0, atCurb:false, curbHits:0
    },
    anchor:pose(1.45,203), receipt:null, actors:createActors(), wet:previous?.wet ?? false,
    dusk:previous?.dusk ?? false, radio:false, opening:false
  }
}

export function routeName(gates: Route[]): Route {
  return gates.length === 2 ? 'Mixed' : gates[0] ?? 'Other'
}

// Gate normals point along the road toward the quay. Reverse crossings have no effect.
const checkpoints = (['market', 'waterfront'] as const).map(name => {
  const way = roads[name]
  const p = way[Math.floor(way.length / 2)]
  const route: Route = name === 'market' ? 'Market' : 'Waterfront'
  return { ...p, route, width:halfWidth(name) + 2.8, sin:Math.sin(p.heading), cos:Math.cos(p.heading) }
})

export class Simulation {
  transition: Transition | null = null
  readonly traffic: Traffic
  private collision: Collision
  notice=''
  private events: SimEvent[] = []
  private pressed = false
  private skipHeld = false
  private forwardHeld = false
  private brakeHeld = false
  private look = 0
  private doorSide = -1
  private posterRetained = false
  private transitionTick = 0
  private recoverHeld = false

  constructor(public state: State, obstacles: Obstacle[]) {
    state.life??=freshLife()
    state.shore??=freshShore()
    this.collision = new Collision(state, obstacles)
    this.traffic = new Traffic(state)
    this.look = state.foot.heading
  }

  dispose() {
    this.collision.dispose()
  }

  cameraDistance(x: number, y: number, z: number, dx: number, dy: number, dz: number) {
    return this.collision.cameraDistance(x,y,z,dx,dy,dz)
  }

  interrupt() {
    this.transition = null
    this.transitionTick = 0
    this.posterRetained = false
    this.pressed = this.skipHeld = this.forwardHeld = this.brakeHeld = true
  }

  resumeCityInput(){
    // Controls clears held keys on every panel change. A fresh E can land
    // before the first idle tick after closing Dispatch.
    if(this.state.city?.active||this.state.imperia?.active)this.pressed=false
  }

  explore() {
    if (this.state.phase === 'results' && !this.transition) this.state.phase = 'explore'
  }

  garage(action:string){
    const s=this.state,l=s.life
    if(l.trial&&action==='end'){
      const {van,foot,anchor,vehicle,incident}=l.trial
      Object.assign(s,{van,foot,anchor,incident,seated:false})
      l.vehicle=vehicle;l.trial=null
      return 'Trial ended · Vehicle restored'
    }
    if(!free(s)||!has(l,'boathouse')||s.shore.enabled===false)return 'Finish the current activity first'
    if(action==='practice')return practice(s)?'Follow the numbered gates':'Course unavailable'
    const trial=action==='trial'
    if(action==='trike'&&!has(l,'trike'))return 'Acquire the trike first'
    const bay=trial?shore.practice:shore.bay
    const target=pose(bay.x,bay.z,Math.PI)
    const previous=l.vehicle
    l.vehicle=action==='van'?'van':'trike'
    if(!this.collision.canDrive(target)){
      l.vehicle=previous;return 'Bay blocked · Vehicle unchanged'
    }
    if(trial)l.trial=structuredClone({van:s.van,foot:s.foot,vehicle:previous,anchor:s.anchor,incident:s.incident})
    Object.assign(s.van,target,{gear:'D',steer:0,slip:0,heave:0,heaveRate:0,pitch:0,roll:0,braking:true,atCurb:false})
    s.incident=undefined
    s.anchor={...target}
    if(trial){s.seated=true;Object.assign(s.foot,target)}
    return trial?'Yard trial · E to return':(action==='van'?'Van':'Trike')+' ready in the bay'
  }

  rest(){
    const s=this.state
    if(!free(s)||this.transition||Math.abs(s.van.speed)>.1)return false
    const next=s.worldTick+18000-s.worldTick%18000
    const old=s.dusk
    while(s.worldTick<next){
      s.worldTick++
      tickWeather(s)
      this.traffic.step()
    }
    s.dusk=!old
    if(s.worldTick>=s.departAt)s.departure=true
    return true
  }

  recover() {
    if(this.state.imperia?.active){
      travel(this.state.imperia,person(this.state.imperia))
      this.recoverHeld=true;return true
    }
    if(this.state.city?.active){this.notice=recoverCity(this.state.city);this.recoverHeld=true;return true}
    if (this.transition || busyRide(this.state) || this.state.phase === 'results') return false
    if(this.state.life.trial){this.garage('end');return true}
    if(recoverShore(this.state)){this.notice='Back on dry ground';this.recoverHeld=true;return true}
    const { van, anchor, seated, foot } = this.state
    const road = nearest(anchor.x, anchor.z)
    const points = roads[road.road]
    const candidates = [anchor]
    for (const p of points) {
      if (p.z > 203 || p.z < -194) continue
      const q = side(p, 1.8)
      candidates.push(pose(q.x, q.z, p.heading))
    }
    const next = candidates.sort((a,b) => distance(a, anchor) - distance(b, anchor))
      .find(p => this.collision.canDrive(p))
    if (!next) return false
    Object.assign(van, next, { speed:0, gear:'D', steer:0, pitch:0, roll:0, heave:0, heaveRate:0,
      slip:0, atCurb:false, braking:false })
    if (seated) Object.assign(foot, next, { speed:0 })
    this.recoverHeld = true
    return true
  }

  private sideToEnter() {
    const {foot, van} = this.state
    if (Math.abs(van.speed) >= 0.5) return 0
    const side = (foot.x - van.x) * Math.cos(van.heading) + (foot.z - van.z) * Math.sin(van.heading) > 0 ? 1 : -1
    const target = door(van, side)
    if (distance(foot, target) > 2 || !this.collision.visible(foot, target, true)) return 0
    const end = this.collision.stand(side)
    if (!end || !this.collision.clearPath(foot, end)) return 0
    return side
  }

  private sideToExit() {
    if (Math.abs(this.state.van.speed) >= 0.1) return 0
    if (this.collision.stand(this.doorSide)) return this.doorSide
    if (this.collision.stand(-this.doorSide)) return -this.doorSide
    return 0
  }

  action() {
    if(this.state.imperia?.active)return visitAction(this.state.imperia)
    if(this.state.city?.active)return cityAction(this.state.city)
    const {foot, seated, cargo, phase} = this.state
    if (this.transition || phase === 'results') return ''
    if(this.state.life.trial)return 'End trial'
    if (busyRide(this.state))return ''
    if(this.state.shore.ride||shoreAction(this.state))return shoreAction(this.state)
    const job=contractAction(this.state)
    if(job)return job
    const offer=rideOffer(this.state)
    if(offer)return rideObstacle(this.state,this.collision,nearStop(this.state),!!this.state.ride)?'':offer
    if (seated) return this.sideToExit() ? this.state.life.vehicle==='van'?'Exit van':'Exit trike' : ''
    if (cargo === 'hand' && distance(foot, attendant) <= 1.5 && this.collision.visible(foot, attendant)) return 'Hand over reel'
    const d = distance(foot, poster)
    this.posterRetained = d <= (this.posterRetained ? 1.75 : 1.5) && this.collision.visible(foot, poster)
    // Keep an aimed poster through its hysteresis band. A press on "Step closer"
    // cannot fall through to a nearby door while the courier is edging forward.
    const facingBoard = Math.cos(Math.atan2(poster.x-foot.x, foot.z-poster.z)-this.look)
    if (this.posterRetained && d > 1.5 && facingBoard > .5) return ''
    const side = this.sideToEnter()
    const score = (q: {x:number; z:number}) =>
      Math.cos(Math.atan2(q.x-foot.x, foot.z-q.z) - this.look) * 0.75 - distance(foot,q)
    const board = this.posterRetained && d <= 1.5 ? poster :
      distance(foot, stamps) <= 1.5 && this.collision.visible(foot, stamps) ? stamps : null
    if (side && (!board || score(door(this.state.van, side)) > score(board))) return this.state.life.vehicle==='van'?'Enter van':'Enter trike'
    return board === poster ? 'Read poster' : board === stamps ? 'Check stamps' : localOffer(this.state)||programAction(this.state)||mailPrompt(this.state)
  }

  hint() {
    if(this.state.city?.active||this.state.imperia?.active)return ''
    const {seated, van, foot} = this.state
    if (this.transition || this.state.phase === 'results') return ''
    const tip=shoreHint(this.state)
    if(tip)return tip
    if (seated) {
      const speed = Math.abs(van.speed)
      if(busyRide(this.state))return ''
      if(rideOffer(this.state))return rideObstacle(this.state,this.collision,nearStop(this.state),!!this.state.ride)
      if(nearStop(this.state)>=0&&speed>=.1&&!this.state.life.job&&this.state.life.vehicle==='van')return this.state.ride?'Stop to drop off':'Stop to offer a ride'
      if (speed >= 0.1) return speed < 2.5 ? 'Park to exit' : ''
      return this.sideToExit() ? '' : 'Exit blocked · move to open ground'
    }
    if (this.posterRetained && distance(foot, poster) <= 1.75 && distance(foot, poster) > 1.5) return 'Step closer'
    return ''
  }

  guidance() {
    if(this.state.city?.active||this.state.imperia?.active)return ''
    const s = this.state
    if (s.phase !== 'outbound') return ''
    const p = s.seated ? s.van : s.foot
    const n = nearest(p.x, p.z)
    const road = roads[n.road]
    const remaining = road.at(-1)!.s - n.s
    if (n.road === 'start' && Math.cos(p.heading - n.heading) >= 0)
      return '↖ Market · Waterfront ↗   ' + Math.round(remaining) + ' m'
    if (n.road === 'end' && remaining < 22) {
      const d = Math.round(distance(p, attendant))
      return (s.seated ? 'Park · finish on foot' : 'Attendant') + ' · ' + d + ' m'
    }
    const target = road.find(a => a.s > n.s + (s.seated ? 16 : 6)) ?? road.at(-1)!
    const turn = angle(Math.atan2(target.x-p.x, p.z-target.z) - (s.seated ? p.heading : this.look))
    const meters = Math.round(remaining + (n.road === 'end' ? 0 : roads.end.at(-1)!.s))
    const cue = Math.abs(turn) > 2 ? '↶ Turn around' : Math.abs(turn) < 0.22 ? '↑ Straight' : turn < 0 ? '↖ Left' : '↗ Right'
    return cue + ' · ' + meters + ' m'
  }

  private recordGates(x: number, z: number, p: Pose) {
    const s = this.state
    for (const g of checkpoints) {
      if ((x-g.x)*g.sin - (z-g.z)*g.cos >= 0 || (p.x-g.x)*g.sin - (p.z-g.z)*g.cos < 0) continue
      if (Math.abs((p.x-g.x)*g.cos + (p.z-g.z)*g.sin) > g.width || s.gates.includes(g.route)) continue
      s.gates.push(g.route)
      if (!s.radio) {
        s.radio = true
        if (s.deadline - s.tick > 900 && Math.abs(s.van.steer) < 0.23) this.events.push('radio')
      }
      this.events.push('save')
    }
  }

  private begin(kind: Transition['kind'], side: number) {
    this.transitionTick = 0
    this.transition = {kind, progress:0, side}
    this.state.foot.speed = 0
    this.state.van.speed = 0
    this.state.van.braking = true
  }

  private interact(action: string) {
    const s = this.state
    if(action===mailPrompt(s)){
      this.notice=speak(s)
      this.events.push('shore','save');return
    }
    if(action==='Help load programs'&&helpPorter(s)){
      this.notice='Programs loaded · Next stop Caffè Stella'
      this.events.push('shore','save');return
    }
    if(action==='Board launch'){
      this.notice=boardLaunch(s)?'Aboard the launch':'Wait for the next launch'
      this.events.push('shore','save');return
    }
    if(action==='Board shuttle'||action==='Request stop'||action==='Climb ladder'||action==='End trial'){
      if(action==='Board shuttle')this.notice=boardShuttle(s)?'On board · Request your stop':'Wait for the next cabin'
      else if(action==='Request stop'){requestStop(s);this.notice='Stop requested'}
      else if(action==='Climb ladder')this.notice=climbLadder(s)
      else this.notice=this.garage('end')
      this.events.push('shore','save');return
    }
    if(action===localOffer(s)||action===contractAction(s)){this.events.push('local');return}
    if(action===rideOffer(s)){
      // Traffic may have moved into the path since the prompt was read.
      this.events.push(startRide(s,this.collision)?'save':'blocked')
      return
    }
    switch (action) {
      case 'Enter trike': case 'Enter van': this.begin('enter', this.sideToEnter()); break
      case 'Exit trike': case 'Exit van': this.begin('exit', this.sideToExit()); break
      case 'Read poster': this.events.push('poster'); break
      case 'Check stamps': this.events.push('stamps'); break
      case 'Hand over reel': {
        const onTime = s.tick < s.deadline
        s.receipt = {id:s.id, route:routeName(s.gates), ticks:s.tick, onTime, base:100, bonus:onTime ? 25 : 0, program:s.life.decision==='accepted'}
        recordReel(s)
        s.cargo = 'delivered'
        s.phase = 'results'
        if(!s.departure)s.departAt = s.worldTick + Math.max(0, s.deadline - s.tick)
        this.begin('handoff', 0)
        this.events.push('handoff')
        break
      }
    }
  }

  private advanceTransition(skip: boolean) {
    const t = this.transition!, s = this.state
    t.progress = clamp(++this.transitionTick / (t.kind === 'handoff' ? 72 : 24), 0, 1)
    if (t.progress < 1 && !(skip && t.kind === 'handoff')) return
    this.transition = null
    if (t.kind === 'handoff') {
      this.events.push('results')
      return
    }
    const end = this.collision.stand(t.side)
    if (!end || (t.kind === 'enter' && this.sideToEnter() !== t.side)) {
      this.events.push('blocked')
      return
    }
    this.doorSide = t.side
    s.seated = t.kind === 'enter'
    if (s.cargo !== 'delivered') s.cargo = s.seated ? 'van' : 'hand'
    Object.assign(s.foot, s.seated ? pose(s.van.x, s.van.z, s.van.heading) : end)
    s.van.braking = false
    this.events.push(s.seated ? 'entered' : 'exited', 'save')
  }

  step(i: Input) {
    const s = this.state, events = this.events
    events.length = 0
    const press = i.interact && !this.pressed
    const skip = i.skip && !this.skipHeld
    const throttle = i.forward > 0 && !this.forwardHeld, brake = i.brake > 0 && !this.brakeHeld
    this.pressed = i.interact
    this.skipHeld = i.skip
    this.forwardHeld = i.forward > 0
    this.brakeHeld = i.brake > 0
    this.look = i.yaw
    if(s.imperia?.active){
      const v=s.imperia,driving=v.driving
      const msg=move(v,i,press)
      if(msg||this.recoverHeld){this.notice=msg||'Back on the road';this.recoverHeld=false;events.push('shore','save')}
      if(v.driving!==driving)events.push(v.driving?'entered':'exited','save')
      if(v.tick%900===0)events.push('save')
      return events
    }
    if(s.city?.active){
      const c=s.city,driving=c.driving,previous=c.job?.stage,health=c.health
      const msg=stepCity(s,i,press)
      if(msg==='menu')events.push('city')
      else if(msg){this.notice=msg;events.push('shore')}
      if(c.impact===c.tick)events.push('impact')
      if(driving!==c.driving)events.push(c.driving<0?'exited':'entered')
      if(this.recoverHeld){events.push('recovered');this.recoverHeld=false}
      if(msg&&msg!=='menu'||press||previous!==c.job?.stage||health!==c.health||c.tick%900===0)events.push('save')
      return events
    }
    if (s.phase === 'results') {
      if (this.transition) this.advanceTransition(skip)
      return events
    }

    if (!s.opening) {
      s.opening = true
      if (!skip) events.push('opening')
    }
    if (this.recoverHeld) {
      this.recoverHeld = false
      events.push('recovered', 'save')
    }
    const p = s.seated ? s.van : s.foot
    const x = p.x, z = p.z
    const transfer=rideTick(s,this.collision)
    if(transfer)events.push(transfer,'save')
    if (!this.transition&&!busyRide(s)&&!s.shore.ride) {
      if (s.seated) {
        const count = s.van.curbHits
        drive(s.van, i, this.collision, throttle, brake)
        if(s.incident?.tick===s.worldTick)events.push('impact')
        if (s.van.curbHits !== count) events.push('curb')
        Object.assign(s.foot, {x:p.x, y:p.y, z:p.z, heading:p.heading, speed:0})
        if(s.life.trial&&(p.x> -82||p.x< -142||p.z< -35||p.z>15)){
          this.garage('end');this.notice='Yard boundary · Trial finished';events.push('shore','save')
        }
        if (!s.life.trial&&distance(p, s.anchor) > 4 && p.z > -191) {
          const road = nearest(p.x,p.z)
          if (road.distance < halfWidth(road.road) - 1.5 && Math.abs(s.van.roll) < 0.2)
            s.anchor = pose(p.x,p.z,p.heading)
        }
      } else walk(s.foot, i, this.collision)
    }
    const action = press && !this.transition ? this.action() : ''
    s.worldTick++
    tickWeather(s)
    if(s.pin&&harborGoal(s)===landmarks[s.pin]&&distance(p,landmarks[s.pin])<2.5){
      delete s.pin
      events.push('save')
    }
    const update=shoreStep(s,s.shore.enabled!==false)
    if(update){this.notice=update;events.push('shore','save')}
    if (s.phase === 'outbound') {
      if (s.started) s.tick++
      else if (action || Math.abs(i.steer) + i.forward + i.brake > 0.001) s.started = true
      this.recordGates(x,z,p)
    }
    if (!s.departure && (s.phase === 'outbound' ? s.tick >= s.deadline : s.worldTick >= s.departAt)) {
      s.departure = true
      s.departAt = s.worldTick
      events.push('departure', 'save')
    }
    const delivered=s.programs?.delivered
    this.traffic.step()
    if(!delivered&&s.programs?.delivered)events.push('save')
    if (this.transition) this.advanceTransition(false)
    else if (action) this.interact(action)
    else if (press && !busyRide(s) && s.seated && Math.abs(s.van.speed) < 0.1) events.push('blocked')
    if (s.worldTick % 1800 === 0 && !this.transition) events.push('save')
    return events
  }
}

export async function createSim(state = freshState(), obstacles: Obstacle[] = []) {
  await initPhysics()
  return new Simulation(state, obstacles)
}
