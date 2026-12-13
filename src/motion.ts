import RAPIER from '@dimforge/rapier3d-compat'
import { ground, halfWidth, nearest } from './roads'
import { chassisSpec, contact, intersects, trikeSpec, vehicleLength, vehicleWidth } from './incidents'
import { stops,stopPosition } from './rides'
import { shoreMargin } from './shore'
import type { Input, Obstacle, Pose, State, Van } from './types'

export const dt = 1 / 60
export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))
export const angle = (x: number) => Math.atan2(Math.sin(x), Math.cos(x))
export const approach = (x: number, to: number, step: number) => x + clamp(to - x, -step, step)
type XZ = { x: number; z: number }
export const distance = (a: XZ, b: XZ) => Math.hypot(a.x - b.x, a.z - b.z)
export function pose(x: number, z: number, heading = 0, speed = 0): Pose {
  return {x, y: ground(x, z), z, heading, speed}
}
export function local(p: Pose, right: number, forward: number) {
  const s = Math.sin(p.heading), c = Math.cos(p.heading)
  return {x: p.x + right * c + forward * s, z: p.z + right * s - forward * c}
}
export const door = (v: Van, side: number, reach = 0.97) => local(v, side * reach, 0.81)
export const cartCenter = (p:Pose) => local(p,0,1.03)
export function inside(p: Pose, q: XZ, halfWidth: number, halfLength: number) {
  const x = q.x - p.x, z = q.z - p.z, c = Math.cos(p.heading), s = Math.sin(p.heading)
  return Math.abs(x * c + z * s) < halfWidth && Math.abs(x * s - z * c) < halfLength
}

const up = {w: 1, x: 0, y: 0, z: 0}
const turn = (h: number) => ({x: 0, y: -Math.sin(h / 2), z: 0, w: Math.cos(h / 2)})
const attendant = {x: 1, z: -203}
const radius = 0.31

/** Clearance left between the point and the edge of walkable paving. */
function margin(x: number, z: number) {
  if (z > 190) {
    if (z < 208) return 9 - Math.abs(x)
    return Math.min((z < 208.3 ? 3 : 3.7) - Math.abs(x), 216 - z)
  }
  if (z < -184) return Math.min(12 - Math.abs(x), z + 207)
  const n = nearest(x, z)
  return halfWidth(n.road) + 2.8 - n.distance
}

let ready: Promise<void> | undefined
export function initPhysics() {
  return ready ??= RAPIER.init()
}

/** Resident static query world. Moving actors use their current, unsmoothed poses. */
export class Collision {
  private world = new RAPIER.World({x: 0, y: -9.81, z: 0})
  private capsule = new RAPIER.Capsule(0.55, radius)
  private camera = new RAPIER.Ball(0.17)
  private chassis = new RAPIER.Cuboid(0.97, 0.9, 2.25)
  private trike = new RAPIER.Cuboid(trikeSpec.width,.863,trikeSpec.length)
  get spec(){return chassisSpec(this.state)}
  constructor(private state: State, obstacles: Obstacle[]) {
    for (const o of obstacles) {
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(o.w * 0.5, o.h * 0.5, o.d * 0.5)
        .setTranslation(o.x, o.y, o.z).setRotation(turn(o.heading ?? 0)))
    }
    // Build the static broad phase before the first scene query.
    this.world.step()
  }
  dispose() {
    this.world.free()
  }
  cameraDistance(x: number, y: number, z: number, dx: number, dy: number, dz: number) {
    const length = Math.hypot(dx, dy, dz)
    if (!length) return 0
    const hit = this.world.castShape({x,y,z}, up, {x: dx, y: dy, z: dz}, this.camera, 0.02, 1, true)
    return length * (hit?.time_of_impact ?? 1)
  }
  visible(from: Pose, to: XZ, doorTarget = false) {
    const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz)
    if (d < 0.05) return true
    if (!doorTarget) {
      for (let t = 0.15; t < 1; t += 0.2) {
        if (inside(this.state.van, { x: from.x + t * dx, z: from.z + t * dz }, this.spec.width, this.spec.length)) return false
      }
    }
    const ray = new RAPIER.Ray({x: from.x, y: from.y + 1.24, z: from.z}, {x: dx, y: 0, z: dz})
    // Ignore the mounting surface in the final 18 cm at the target.
    return !this.world.castRay(ray, Math.max(0, 1 - 0.18 / d), true)
  }
  canStand(p: Pose) {
    // The paved courtyard connects two Market sidewalks. Its interior remains
    // foot-only so the driving envelope and curb telemetry stay road-relative.
    const court = Math.min(8 - Math.abs(p.x + 28), 8 - Math.abs(p.z + 15))
    const arcade = this.state.phase === 'explore'
      ? Math.min(5.1 - Math.min(Math.abs(p.z - 189.88), Math.abs(p.z - 178.76)), p.x + 17.9, -7.7 - p.x)
      : -Infinity
    if (Math.max(margin(p.x, p.z), court, arcade, shoreMargin(this.state,p.x,p.z)) < radius || inside(this.state.van, p, this.spec.width + radius, this.spec.length + radius)) return false
    if (distance(p, attendant) < 0.58) return false
    const run=this.state.programs
    if(this.state.phase==='explore'&&run&&(distance(p,run)<.57||distance(p,cartCenter(run))<.76))return false
    for (const a of this.state.actors) {
      if (a.kind === 'car' ? inside(a,p,vehicleWidth(a)+radius,vehicleLength(a)+radius) : distance(p, a) < 0.52) return false
    }
    return !this.world.intersectionWithShape({x: p.x, y: p.y + 0.88, z: p.z}, up, this.capsule)
  }
  clearPath(start: XZ, end: Pose) {
    const y = ground(start.x, start.z)
    const dy = end.y - y
    if (Math.abs(dy) > 0.25) return false
    const delta = {x: end.x - start.x, y: dy, z: end.z - start.z}
    if (Math.hypot(delta.x, delta.z) < 0.005) return true
    return !this.world.castShape({x:start.x, y:y + 0.88, z:start.z}, up, delta, this.capsule, 0, 1, true)
  }
  stand(side: number) {
    const v = this.state.van, pos = door(v, side, 1.48)
    const end = pose(pos.x, pos.z, v.heading)
    return this.canStand(end) && this.clearPath(door(v, side), end) ? end : null
  }
  protect(p:Pose){
    const {width:w,length:l}=this.spec
    const ride=this.state.ride
    const run=this.state.programs
    if(this.state.phase==='explore'&&run&&(inside(p,run,w+.35,l+.39)||inside(p,cartCenter(run),w+.53,l+.56)))return true
    if(ride?.stage==='done'&&inside(p,stopPosition(1-ride.from,true),w+.34,l+.35))return true
    return inside(p,attendant,w+.48,l+.45) ||
      stops.some((stop,i)=>this.state.ride?.from!==i&&inside(p,stop,w+.34,l+.35)) ||
      !this.state.seated && inside(p,this.state.foot,w+.35,l+.35) ||
      this.state.actors.some(a=>a.kind!=='car'&&inside(p,a,w+.33,l+.33))
  }
  stop(p:Pose){
    if(this.protect(p)){
      this.state.van.speed=this.state.van.slip=0
      this.state.van.braking=true
    }else contact(this.state,p)
  }
  canDrive(p: Pose) {
    const {width,length}=this.spec
    const chassis=this.spec===trikeSpec?this.trike:this.chassis
    if (this.world.intersectionWithShape({x: p.x,y: p.y + 1.03,z: p.z}, turn(p.heading), chassis)) return false
    // Keep a continuous bypass outside a parked van, even on the narrow climb.
    for (const f of [-length,length]) {
      for (const r of [-width,width]) {
        const c = local(p, r, f)
        if (Math.max(margin(c.x,c.z),shoreMargin(this.state,c.x,c.z,true)) < 1.2 || c.z > 207.8) return false
      }
    }
    return !this.protect(p)&&!this.state.actors.some(a=>a.kind==='car'&&intersects(p,width,length,a))
  }
}

export function walk(foot: Pose, i: Input, collision: Collision) {
  const ahead = i.forward - i.brake, scale = Math.hypot(i.steer, ahead)
  if (scale > 0.001) {
    const target = i.yaw + Math.atan2(i.steer, ahead)
    foot.heading += clamp(angle(target - foot.heading), -0.21, 0.21)
  }
  const deep = foot.y < -1.24
  const targetSpeed = deep ? (i.run ? 2.15 : 1.22) : i.run ? 4.5 : 1.6
  const speed = approach(foot.speed, scale > 0.001 ? targetSpeed : 0, dt * (deep ? 5 : scale ? 14 : 21))
  if (!speed) { foot.speed = 0; return }
  const dx = speed * dt * Math.sin(foot.heading), dz = -speed * dt * Math.cos(foot.heading)
  // Axis sliding lets the courier walk along the van, through the doorway and around a corner.
  const x0 = foot.x, z0 = foot.z, y0 = foot.y
  function move(x: number, z: number) {
    const next = pose(x, z)
    if (Math.abs(next.y - y0) > Math.max(0.016, Math.hypot(x - x0, z - z0) * 0.56) || !collision.canStand(next)) return false
    foot.x = x
    foot.y = next.y
    foot.z = z
    return true
  }
  if (!move(x0 + dx, z0 + dz)) {
    if (Math.abs(dx) > Math.abs(dz)) { if (!move(x0 + dx, z0)) move(x0, z0 + dz) }
    else if (!move(x0, z0 + dz)) move(x0 + dx, z0)
  }
  foot.speed = Math.hypot(foot.x - x0, foot.z - z0) / dt
}

function suspension(v: Van, accel: number, lateral: number,spec:ReturnType<typeof chassisSpec>) {
  const sample = (right: number, f: number) => {
    const p = local(v, spec===trikeSpec&&f>0?0:spec.track*right, spec.axle*f)
    return ground(p.x, p.z)
  }
  const fl = sample(-1, 1), fr = sample(1, 1), rl = sample(-1, -1), rr = sample(1, -1)
  const centre = (fl + fr + rl + rr) * 0.25
  const roadPitch = Math.atan((fl + fr - rl - rr) / (4 * spec.axle))
  const roadRoll = Math.atan((fr + rr - fl - rl) / ((spec===trikeSpec?2:4)*spec.track))
  v.pitch += (roadPitch + clamp(accel * 0.0038, -0.04, 0.02) - v.pitch) * 0.175
  v.roll += (roadRoll + clamp(lateral * 0.0065, -0.064, 0.064) - v.roll) * 0.14
  // Damped sprung mass, 2.2 Hz, ~70% critical damping.
  v.heaveRate += ((centre - v.y - v.heave) * 190 - v.heaveRate * 19.3) * dt
  v.heave = clamp(v.heave + v.heaveRate * dt, -0.09, 0.09)
}

export function drive(v: Van, i: Input, collision: Collision, newThrottle: boolean, newBrake: boolean) {
  const spec=collision.spec,wheelbase=2*spec.axle
  const previous = v.speed, speed = Math.abs(previous)
  const throttle = i.brake || i.hard ? 0 : i.forward
  // Only an edge received while stationary may engage the opposite gear.
  if (!speed && !i.hard) {
    if (i.brake && newBrake) v.gear = 'R'
    if (throttle && newThrottle) v.gear = 'D'
  }
  const reverse = v.gear === 'R'
  const pedal = reverse ? i.brake : throttle
  const brake = reverse ? throttle : i.brake
  v.braking = i.hard || brake > 0
  if (v.braking) v.speed = approach(previous, 0, dt * (i.hard ? 10 : 6.4 * brake))
  else if (pedal) {
    const force = (reverse ? -2.7 : spec.acceleration) * pedal
    const resistance = Math.sin(v.pitch) * 9.81 + Math.sign(previous) * (0.36 + speed * speed * 0.0085)
    v.speed = clamp(previous + dt * (force - resistance), reverse ? -5.3 : 0, reverse ? 0 : spec.maxSpeed)
  } else v.speed = approach(previous, 0, dt * (0.93 + 0.005 * speed * speed))
  if (Math.abs(v.speed) < 0.08 && (!pedal || v.braking)) v.speed = 0

  const lock = Math.min(spec.lock, Math.atan(8.7 * wheelbase / Math.max(1, speed * speed)))
  v.steer = approach(v.steer, i.steer * lock, dt * (i.steer ? 2.75 : 4.5) * (0.13 + lock))
  const yawRate = v.speed * Math.tan(v.steer) / wheelbase
  v.slip += (spec.axle * yawRate - v.slip) * (v.speed ? 0.24 : 1)
  if (v.speed) {
    const h = v.heading + yawRate * dt
    const dx = dt * (v.speed * Math.sin(h) + v.slip * Math.cos(h))
    const dz = dt * (-v.speed * Math.cos(h) + v.slip * Math.sin(h))
    const next = pose(v.x + dx, v.z + dz, h)
    if (collision.canDrive(next)) {
      v.x = next.x
      v.z = next.z
      v.heading = h
      v.y = next.y
      v.travel += v.speed * dt
      const road = nearest(v.x, v.z)
      const onPromenade = v.x< -82 || v.x< -44&&v.z> -2&&v.z<10
      const touches = !onPromenade&&v.z > -184 && v.z < 190 && road.distance + spec.track + Math.abs(Math.sin(h-road.heading)) * spec.axle > halfWidth(road.road)
      if (touches && !v.atCurb) {
        v.curbHits++
        v.heaveRate = 0.36
        v.speed *= 0.67
      }
      v.atCurb = touches
    } else {
      collision.stop(next)
    }
  }
  suspension(v,(v.speed-previous)/dt,yawRate*v.speed,spec)
}
