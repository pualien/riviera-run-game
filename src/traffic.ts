import { roads, ground, halfWidth, side } from './roads'
import { approach, cartCenter, distance, dt, inside, pose, angle, clamp } from './motion'
import { chassisSpec, intersects, isBike, vehicleLength, vehicleWidth } from './incidents'
import type { Actor, Pose, State } from './types'
import {underCover} from './shelters'
import {programStep} from './programs'

type XZ = {x:number; z:number}
type Kind = 'car' | 'walker'
type Edge = {
  id:string; from:string; to:string; allowed:Kind; speed:number; length:number
  conflict:string; open:boolean; points:(XZ & {s:number})[]
}

export class Graph {
  edges = new Map<string,Edge>()
  nodes = new Map<string,XZ>()
  private maxSpeed = 0

  constructor(private kind: Kind) {}

  add(from: string, to: string, line: XZ[], speed: number, conflict = '') {
    const id = from + '>' + to
    if (this.nodes.has(from)) line[0] = this.nodes.get(from)!
    if (this.nodes.has(to)) line[line.length - 1] = this.nodes.get(to)!
    this.nodes.set(from, line[0])
    this.nodes.set(to, line.at(-1)!)
    let length = 0
    const points = line.map((p,i) => {
      if (i) length += distance(p,line[i-1])
      return {x:p.x,z:p.z,s:length}
    })
    this.maxSpeed = Math.max(this.maxSpeed, speed)
    this.edges.set(id, {id, from, to, allowed:this.kind, speed, length, conflict, open:true, points})
  }

  path(from: string, goal: string) {
    // At M1's small node count a linear open set is cheaper than a heap.
    const frontier = [{node:from, estimate:0, cost:0, path:[] as string[]}]
    const best = new Map<string,number>([[from,0]])
    while (frontier.length) {
      frontier.sort((a,b) => b.estimate-a.estimate)
      const current = frontier.pop()!
      if (current.node === goal) return current.path
      for (const e of this.edges.values()) {
        if (e.from !== current.node || !e.open) continue
        const cost = current.cost + e.length/e.speed
        if ((best.get(e.to) ?? Infinity) <= cost) continue
        best.set(e.to,cost)
        const estimate = cost + distance(this.nodes.get(e.to)!, this.nodes.get(goal)!) / this.maxSpeed
        frontier.push({node:e.to, estimate, cost, path:current.path.concat(e.id)})
      }
    }
    return []
  }
}

const xy = (x:number,z:number) => ({x,z})
const speed = 30 / 3.6

function laneGraph() {
  const g = new Graph('car')
  // Nodes at both sides of each conflict include the entire tail of a vehicle.
  function line(a:string,b:string,points:XZ[],v=speed,conflict='') {
    g.add(a,b,points,v,conflict)
  }
  for (const direction of [1,-1]) {
    const sign = direction > 0 ? '+' : '-'
    const segment = (a:string, b:string, path:XZ[], v=speed, conflict='') =>
      direction > 0 ? line(a+sign,b+sign,path,v,conflict) : line(b+sign,a+sign,path.reverse(),v,conflict)
    const start = xy(direction * 2.6,173)
    const fork = xy(direction * 2.6,118)
    const join = xy(direction * 3.45,-142)
    const crossing = xy(direction * 3.45,-152)
    const waiting = xy(direction * 3.45,-168)
    const end = xy(direction * 3.45,-185)
    segment('workshop','fork',[start,fork])
    for (const name of ['market','waterfront'] as const) {
      const path = roads[name].map(p=>side(p,direction * halfWidth(name)*0.43))
      const v = name === 'market' ? 15/3.6 : speed
      segment('fork', name, [fork,...path.slice(0,7)], 5, 'fork')
      segment(name, name+'Exit', path.slice(6,-6), v)
      segment(name+'Exit','join',[...path.slice(-7),join], 5, 'join')
    }
    segment('join','crossing',[join,crossing], 5.2)
    segment('crossing','waiting',[crossing,waiting], 5.2,'crossing')
    segment('waiting','office',[waiting,end], 5)
    const radius = direction > 0 ? 3.45 : 2.6
    const arc = Array.from({length:19}, (_,i) => {
      const a = i * Math.PI / 18
      return xy(direction * radius * Math.cos(a), (direction > 0 ? -185 : 173) - direction * radius * Math.sin(a))
    })
    if (direction > 0) line('office+','office-',arc,2.7)
    else line('workshop-','workshop+',arc,2.7)
  }
  return g
}

function footGraph() {
  const g = new Graph('walker')
  // Separate waiting spots and sidewalk lines keep opposing pedestrians from
  // blocking each other's exit even if both reach the crossing simultaneously.
  for (const sign of ['+','-']) {
    const facing = sign === '+' ? 1 : -1
    const walkway = roads.market.slice(4).map(p=>side(p,-5.85 + facing*0.46))
    const join = xy(-9.35 + facing*0.48,-141)
    const west = xy(join.x,-160 + facing*0.54)
    const east = xy(9.35 + facing*0.48,west.z)
    const office = xy(east.x,-188), board = xy(5.85,-197.1)
    // Keep a cart-width on the kerb side of the palm and lamp post.
    const promenade = facing>0 ? [east,xy(9.81,-169),xy(9.55,-173),
      xy(10.35,-176.5),xy(10.27,-179),xy(9.83,-184),office] : [east,office]
    const path = (from:string,to:string,points:XZ[],conflict='') => {
      if (facing > 0) g.add(from,to,points,1.35,conflict)
      else g.add(to,from,points.reverse(),1.42,conflict)
    }
    path('workshop','fork',[xy(-7.3,207),xy(-7.3,110),walkway[0]])
    path('fork','market',walkway.slice(0,52))
    path('market','join'+sign,[...walkway.slice(51),join])
    path('join'+sign,'west'+sign,[join,west])
    path('west'+sign,'east'+sign,[west,east],'crossing')
    path('east'+sign,'office'+sign,promenade)
    path('office'+sign,'board',[office,xy(office.x,-196+facing*0.5),board])
  }
  return g
}

function sample(e:Edge, s:number) {
  const points = e.points
  let lo = 0, hi = points.length - 1
  while (hi > lo + 1) {
    const mid = (lo + hi) >> 1
    if (points[mid].s < s) lo = mid
    else hi = mid
  }
  const a = points[lo], b = points[hi]
  const t = clamp((s-a.s)/(b.s-a.s || 1),0,1)
  return pose(a.x+(b.x-a.x)*t, a.z+(b.z-a.z)*t, Math.atan2(b.x-a.x,a.z-b.z))
}

export function createActors(): Actor[] {
  const lanes = laneGraph(), paths = footGraph()
  const actors: Actor[] = []
  function add(id:string,kind:Actor['kind'],from:string,goal:string,start:number) {
    const graph = kind === 'car' ? lanes : paths
    const path = graph.path(from,goal)
    const edge = path.shift()!
    const link = graph.edges.get(edge)!
    const initial = sample(link,start)
    if (actors.some(a=>distance(a,initial)<5)) return
    actors.push({...initial,id,kind,edge,path,progress:start,destination:goal,wait:0,dwell:0,request:0,
      targetSpeed:link.speed,task:kind==='car'?'drive':'walk'})
  }
  add('01','car','workshop+','waterfrontExit+',14)
  add('02','car','marketExit-','market-',40)
  add('03','walker','market','board',20)
  add('04','walker','office-','market',8)
  actors.push({...pose(-4,-197), id:'05',kind:'crew',task:'loading',edge:'',path:[],progress:0,destination:'ramp',
    wait:0,dwell:0,request:0,targetSpeed:1.28})
  add('06','car','fork-','workshop+',14)
  add('07','car','waterfrontExit-','waterfront-',81)
  add('08','car','marketExit-','market-',176)
  add('09','car','waterfrontExit-','waterfront-',246)
  return actors
}

function blocked(a: Actor, p: XZ, state: State) {
  const car = a.kind === 'car'
  const candidate={...a,...p}
  const w=vehicleWidth(a),l=vehicleLength(a)
  const {width,length}=chassisSpec(state)
  if (car ? intersects(state.van,width+.03,length+.04,candidate) : inside(state.van,p,width+.35,length+.37)) return true
  if (!state.seated && (car ? inside(candidate,state.foot,w+.34,l+.38) : distance(p,state.foot)<0.6)) return true
  const run=state.programs
  if(run&&state.phase==='explore'&&Math.abs(run.z-p.z)<5){
    const cart=cartCenter(run)
    if(car){
      if(inside(candidate,run,w+.45,l+.49)||inside(candidate,cart,w+.53,l+.56))return true
    }else{
      // At the office entrance, let the porter clear before turning in.
      if(a.edge==='board>office-'&&a.x<7.96&&p.x>=7.96&&run.z>= -198.4&&run.z< -195.6)return true
      if(distance(p,run)<.66&&distance(p,run)<=distance(a,run)||
         distance(p,cart)<.69&&distance(p,cart)<=distance(a,cart))return true
    }
  }
  for (const b of state.actors) {
    if (a === b) continue
    if (b.kind === 'car') {
      if (car ? intersects(candidate,w+.04,l+.05,b) : inside(b,p,vehicleWidth(b)+.33,vehicleLength(b)+.32)) return true
    } else if (car ? inside(candidate,b,w+.33,l+.38) : distance(p,b)<0.58) return true
  }
  return false
}

// On the straight approach there is room between the lanes to pass an
// unattended van. Start far enough back to steer, stay on the road, and
// retain the chosen arc in saves even if the driver returns to the van.
function passPose(e:Edge,progress:number,pass:NonNullable<Actor['bypass']>){
  const p=sample(e,progress)
  const dir=e.to==='fork+'?1:-1
  const ramp=pass.centre-pass.begin-pass.hold
  const u=clamp((pass.centre-pass.begin-Math.abs(pass.centre-progress))/ramp,0,1)
  p.x+=pass.offset*u*u*(3-2*u)
  const slope=pass.offset*6*u*(1-u)*Math.sign(pass.centre-progress)/ramp
  p.heading+=Math.atan(slope*dir)
  return p
}

function considerPass(a:Actor,e:Edge,s:State){
  if(a.bypass||a.kind!=='car'||e.id!=='workshop+>fork+'&&e.id!=='fork->workshop-')return
  const dir=e.to==='fork+'?1:-1
  const ahead=dir*(a.z-s.van.z)
  if(s.seated||Math.abs(s.van.speed)>.05||Math.abs(Math.sin(s.van.heading))>.13||
    ahead<(isBike(a)?6.5:9)||ahead>18||Math.abs(a.x-s.van.x)>2||a.progress+2*ahead>e.length-2){
    if(a.parkedTicks)a.parkedTicks=0
    return
  }
  // Give the parked driver time to step clear. Test the entire path before
  // committing, then continue collision checks on every fixed tick.
  a.parkedTicks=(a.parkedTicks??0)+1
  if(a.parkedTicks<240||a.parkedTicks%30!==0||a.speed>.35)return
  if(s.actors.some(b=>b.edge===a.edge&&b.progress>a.progress&&b.progress<a.progress+ahead))return
  const width=vehicleWidth(a),length=vehicleLength(a)
  for(const x of [dir*(isBike(a)?.83:.27),dir*(isBike(a)?4.27:4.6)]){
    const pass={begin:a.progress,centre:a.progress+ahead,hold:isBike(a)?3.45:4.8,offset:x-a.x}
    let clear=true
    for(let i=0;i<=60;i++){
      const p=passPose(e,a.progress+2*ahead*i/60,pass)
      const extent=Math.abs(p.x)+width*Math.abs(Math.cos(p.heading))+length*Math.abs(Math.sin(p.heading))
      if(extent>5.85||blocked(a,p,s)){clear=false;break}
    }
    if(clear){a.bypass=pass;a.parkedTicks=0;a.targetSpeed=2.7;break}
  }
}

function crossingOccupied(s:State) {
  return Math.abs(s.van.z+160) < 3.2 && Math.abs(s.van.x) < 10 ||
    !s.seated && Math.abs(s.foot.z+160) < 1.5 && Math.abs(s.foot.x) < 8.5
}

function crew(a: Actor, state: State) {
  const remaining = state.receipt ? state.departAt-state.worldTick : state.deadline-state.tick
  if (state.receipt && !a.edge) {
    // Approach the street side of the board and linger while straightening the print.
    a.destination = 'apron'
    a.edge = 'visit'
    a.dwell = 0
  }
  if (a.dwell > 0) { a.dwell--; return }
  let goal:XZ
  if (a.edge === 'visit') {
    goal = a.destination === 'apron' ? xy(-4,-194) : a.destination === 'board' ? xy(4.35,-196.85) : xy(-4,-194)
    a.task = 'walk'
  } else {
    a.task = state.departure ? 'clear' : remaining <= 900 ? 'signal' : 'loading'
    goal = a.task === 'clear' ? xy(-6,-199) : a.task === 'signal' ? xy(-4,-201.5)
      : a.destination === 'ramp' ? xy(-4,-204) : xy(-4,-197)
  }
  const d = distance(a,goal)
  if (d < 0.05) {
    a.speed = 0
    if (a.edge === 'visit') {
      if (a.destination === 'apron') a.destination = 'board'
      else if (a.destination === 'board') {
        a.task = 'poster'; a.heading = 0; a.dwell = 240; a.destination = 'return'
      } else {
        a.edge = 'done'; a.destination = 'ramp'
      }
    } else if (a.task === 'loading') {
      a.destination = a.destination === 'ramp' ? 'bay' : 'ramp'; a.dwell = 90
    } else a.heading = Math.PI
    return
  }
  const step = Math.min(1.28*dt,d)
  const p = xy(a.x+(goal.x-a.x)*step/d, a.z+(goal.z-a.z)*step/d)
  if (blocked(a,p,state)) { a.speed = 0; return }
  a.heading = Math.atan2(goal.x-a.x,a.z-goal.z)
  a.x = p.x; a.z = p.z; a.y = ground(p.x,p.z); a.speed = step/dt
}

export class Traffic {
  readonly lanes = laneGraph()
  readonly paths = footGraph()
  readonly reservations = new Map<string,string>()
  constructor(private state:State) {
    for (const a of state.actors) {
      const group = this.edge(a)?.conflict
      if (group) this.reservations.set(group,a.id)
    }
  }

  private graph(a:Actor) { return a.kind === 'car' ? this.lanes : this.paths }
  private edge(a:Actor) { return this.graph(a).edges.get(a.edge) }
  private next(a:Actor) { return this.graph(a).edges.get(a.path[0]) }

  setOpen(kind:Kind,id:string,open:boolean) {
    const graph = kind === 'car' ? this.lanes : this.paths
    const edge = graph.edges.get(id)
    if (!edge || edge.open === open) return
    edge.open = open
    for (const a of this.state.actors) {
      if (a.kind !== kind || !a.path.includes(id) && a.path.length) continue
      this.plan(a)
    }
  }

  private plan(a:Actor) {
    const e = this.edge(a)!
    if (e.to === a.destination) {
      if (a.kind === 'walker') a.destination = a.destination === 'market' ? 'board' : 'market'
      else if (e.to.endsWith('Exit+')) a.destination = 'office-'
      else if (e.to === 'office-') a.destination = a.id === '01' ? 'market-' : 'waterfront-'
      else if (e.to === 'workshop+') a.destination = a.id === '01' ? 'waterfrontExit+' : 'marketExit+'
      else a.destination = 'workshop+'
    }
    a.path = this.graph(a).path(e.to,a.destination)
  }

  private decide(a:Actor,e:Edge) {
    const s = this.state
    a.targetSpeed = e.speed
    if (a.kind !== 'car') return
    const gap = 2 + 1.5*a.speed
    const sin = Math.sin(a.heading), cos = Math.cos(a.heading)
    const follow = (p:Pose, length:number, halfWidth:number,buffer=gap) => {
      const dx = p.x-a.x, dz = p.z-a.z
      const ahead = sin*dx-cos*dz, lateral = Math.abs(cos*dx+sin*dz)
      if (ahead <= 0 || ahead > gap + 13 || lateral > halfWidth+vehicleWidth(a)+.14) return
      const separation = ahead - length - vehicleLength(a)
      const lead = Math.max(0, p.speed*Math.cos(p.heading-a.heading))
      a.targetSpeed = Math.min(a.targetSpeed,Math.max(0,lead + (separation-buffer)*0.86))
    }
    if(a.bypass)a.targetSpeed=2.7
    else follow(s.van,chassisSpec(s).length,chassisSpec(s).width,
      !s.seated&&(e.id==='workshop+>fork+'||e.id==='fork->workshop-')?Math.max(7.5,gap):gap)
    if (!s.seated) follow(s.foot,0.32,0.32)
    for (const b of s.actors) {
      if (b !== a) follow(b,b.kind==='car' ? vehicleLength(b) : 0.32,b.kind==='car' ? vehicleWidth(b) : 0.32)
    }
  }

  private reserve() {
    // FIFO by first eligible approach, with stable ID as a tie breaker. Entries
    // are released only after the actor passes the far stop line.
    const waiting = this.state.actors.filter(a=>a.request > 0)
    waiting.sort((a,b)=>a.request-b.request || a.id.localeCompare(b.id))
    for (const a of waiting) {
      const next = this.next(a)
      if (!next?.conflict || this.reservations.has(next.conflict)) continue
      // When the first exit is still blocked, a follower taking a different
      // turn must not claim the junction ahead of the head of its queue.
      if(waiting.some(b=>b.edge===a.edge&&b.progress>a.progress))continue
      if (next.conflict === 'crossing' && crossingOccupied(this.state)) continue
      if (blocked(a,next.points.at(-1)!,this.state)) continue
      this.reservations.set(next.conflict,a.id)
    }
  }

  step() {
    const s = this.state
    programStep(s)
    for (const a of s.actors) {
      if (a.kind === 'crew') { crew(a,s); continue }
      const e = this.edge(a)!
      considerPass(a,e,s)
      if (!a.path.length && a.destination === e.to) this.plan(a)
      const next = this.next(a), left = e.length - a.progress
      if (next?.conflict && left <= (a.kind === 'car' ? 8 : 1.8)) a.request ||= s.worldTick
      const near = e.conflict || next?.conflict || distance(a,s.seated ? s.van : s.foot)<45
      if ((s.worldTick + Number(a.id)) % (near ? 6 : 30) === 0) this.decide(a,e)
    }
    this.reserve()
    for (const a of s.actors) {
      if (a.kind === 'crew') continue
      if (a.dwell > 0) { a.dwell--; continue }
      const e = this.edge(a)!, next = this.next(a)
      if(a.kind==='walker'&&!a.request&&!e.conflict&&s.life?.auto&&s.life.climate.rain>.18&&underCover(a.x,a.z)){
        a.task='shelter';a.speed=0;continue
      }
      const left = e.length-a.progress
      const stop = !next || !next.open || (next.conflict && this.reservations.get(next.conflict) !== a.id)
      // Cars coming down the Waterfront meet the Market turn at an angle.
      // Wait one length farther back so their noses clear that turn.
      const setback=stop&&e.to==='waterfront-'?3.5:.1
      const max = Math.sqrt((stop ? 0 : next!.speed**2) + 10*Math.max(0,left-setback))
      const target = Math.min(a.targetSpeed,max)
      const v = approach(a.speed,target,dt * (target>a.speed ? 2.6 : 6))
      const travel = Math.min(left,v*dt)
      const p = a.bypass?passPose(e,a.progress+travel,a.bypass):sample(e,a.progress+travel)
      if ((travel && blocked(a,p,s)) || (!travel && left > 0.11) || (stop && left<=0.11)) {
        a.task = 'wait'
        a.speed = 0
        if (++a.wait === 240 && !e.conflict) this.plan(a)
        continue
      }
      a.wait = 0
      a.task = a.kind === 'car' ? 'drive' : e.conflict ? 'cross' : 'walk'
      a.speed = v
      a.heading += clamp(angle(p.heading - a.heading),-0.08,0.08)
      a.x = p.x; a.y = p.y; a.z = p.z
      a.progress += travel
      if(a.bypass&&a.progress>=2*a.bypass.centre-a.bypass.begin)delete a.bypass
      if (left - travel < 0.001 && next && !stop) {
        if (e.conflict) this.reservations.delete(e.conflict)
        if (a.kind === 'walker' && (e.to === 'board' || e.to === 'market')) {
          a.dwell = a.id === '03' ? 330 : 210
          a.task = e.to === 'board' ? 'poster' : 'wait'
          a.speed = 0
        }
        a.edge = a.path.shift()!
        a.progress = 0
        a.request = 0
        a.targetSpeed = next.speed
      }
    }
  }
}
