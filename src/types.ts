// All spatial quantities are in metres, seconds and radians. Y is up.
// Heading starts along -Z, increasing toward +X. Mesh yaw is -heading.
export type Pose = { x: number; y: number; z: number; heading: number; speed: number }
export type Van = Pose & {
  gear: 'D' | 'R'
  steer: number // front wheel angle, positive right
  travel: number // signed longitudinal distance for rolling wheels
  braking: boolean
  pitch: number // local X rotation, positive nose up
  roll: number // local Z rotation, positive right side up
  heave: number // sprung body offset from road
  heaveRate: number
  slip: number // rightward local velocity
  curbHits: number
  atCurb: boolean
}
export type Actor = Pose & {
  id: string
  kind: 'car' | 'walker' | 'crew'
  task: string
  edge: string
  path: string[]
  progress: number
  wait: number
  dwell: number
  request: number
  targetSpeed: number
  destination: string
  bypass?: {begin:number;centre:number;hold:number;offset:number}
  parkedTicks?:number
}
export type Route = 'Waterfront' | 'Market' | 'Mixed' | 'Other'
export type Receipt = {
  id: string
  route: Route
  ticks: number
  onTime: boolean
  base: number
  bonus: number
  program: boolean
}
export type State = {
  imperia?:import('./imperia').Visit
  pin?:import('./navigation').Landmark
  shore:import('./shore').ShoreState
  life:import('./life').Life
  ride?:import('./rides').Ride
  programs?:import('./programs').ProgramRun
  incident?:import('./incidents').Incident
  id: string
  phase: 'outbound' | 'results' | 'explore'
  tick: number
  deadline: number
  started: boolean
  worldTick: number
  departure: boolean
  departAt: number
  gates: Route[]
  seated: boolean
  cargo: 'hand' | 'van' | 'delivered'
  foot: Pose
  van: Van
  anchor: Pose
  receipt: Receipt | null
  actors: Actor[]
  wet: boolean
  dusk: boolean
  opening: boolean
  radio: boolean
}
export type Input = {
  command?:import('./encounters').Command
  steer: number // -1 left, 1 right
  forward: number // 0..1
  brake: number // 0..1, also backward
  lift?:number
  hard: boolean
  run: boolean
  interact: boolean
  skip: boolean
  yaw: number // camera heading (positive right)
}
export type SimEvent = 'opening' | 'radio' | 'departure' | 'handoff' | 'results' | 'entered' | 'exited' | 'poster' | 'stamps' | 'blocked' | 'curb' | 'shore' | 'local' | 'impact' | 'passenger' | 'recovered' | 'save'
export type Transition = { kind: 'enter' | 'exit' | 'handoff'; progress: number; side: number }
export type Obstacle = { x: number; y: number; z: number; w: number; h: number; d: number; heading?: number }
