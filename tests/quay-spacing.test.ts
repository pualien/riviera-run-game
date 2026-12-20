import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {visit,move,installDistrict} from '../src/imperia'
import {lip,fixtures,promenade,serviceTables,customer} from '../src/calata'
import {acknowledge,anglers,meetings,occupiedByLocal,passLocals,passing,passingLanes} from '../src/quayPeople'

const read=(file:string)=>JSON.parse(gunzipSync(readFileSync('public/'+file+'.bin')).toString())
installDistrict(read('imperia'),read('materials/street-map'))
const run={forward:1,brake:0,steer:0,hard:false,yaw:Math.PI,interact:false,skip:false,run:true}

test('Running into an angler stops short without blocking the return path',()=>{
  for(const a of anglers){
    const v=visit()
    v.driving=false
    Object.assign(v.foot,{x:a.x,z:a.z-2,heading:Math.PI,speed:0})
    for(let i=0;i<60;i++)move(v,run,false)
    assert.ok(Math.abs(a.z-v.foot.z-.68)<.01)
    assert.ok(v.foot.speed<.01)
    move(v,{...run,hard:true},false)
    assert.ok(!v.climb)
    for(let i=0;i<35;i++)move(v,{...run,yaw:0},false)
    assert.ok(v.foot.z<a.z-1)
  }
})
test('Passing a group preserves tangential motion and lets old saves move out',()=>{
  for(const a of meetings.flat()){
    assert.ok(occupiedByLocal(a.x,a.z))
    assert.ok(passLocals(a,a.x+.05,a.z).x>a.x)
  }
  const a=anglers[1],p={x:a.x-.5,z:a.z-.5}
  const q=passLocals(p,p.x+.1,p.z)
  assert.ok(q.x>p.x&&q.z<p.z)
  assert.ok(Math.hypot(q.x-a.x,q.z-a.z)>=.6799)
  for(const table of serviceTables){
    assert.ok(occupiedByLocal(table.x,table.z+1.76))
    assert.ok(!occupiedByLocal(table.x,table.z+2.55))
  }
})
test('A complete promenade circuit keeps passing pairs and overtaking groups apart',()=>{
  const steer=passing()
  for(let n=0;n<6000;n++){
    const t=n/10,walks=Array.from({length:14},(_,i)=>promenade(i,t))
    const lanes=passingLanes(walks)
    const z=walks.map((b,i)=>steer(i,b,t,undefined,lanes[i]).z)
    for(const [i,b] of walks.entries()){
      assert.ok(lip(b.x)-z[i]<7)
      assert.ok(!fixtures(b.x,z[i]))
    }
    for(let i=0;i<14;i++)for(let j=0;j<i;j++){
      const dx=walks[i].x-walks[j].x
      if(Math.abs(dx)<1)assert.ok(Math.hypot(dx,z[i]-z[j])>.7)
    }
  }
})
test('A walker anticipates a stationary player, passes and returns to the route at different frame rates',()=>{
  for(const fps of [20,60,120])for(const terrace of [true,false]){
    const steer=passing()
    const pose=(t:number)=>terrace?customer(0,t):promenade(0,t)
    const player=pose(5)
    let previous=pose(0).z,turned=false
    for(let i=0;i<=10*fps;i++){
      const t=i/fps,b=pose(t)
      const q=steer(0,b,t,player,b.z,terrace)
      if(Math.abs(q.heading-b.heading)>.15)turned=true
      assert.ok(Math.hypot(b.x-player.x,q.z-player.z)>.66)
      assert.ok(Math.abs(q.z-previous)<1.8/fps)
      previous=q.z
    }
    assert.ok(turned)
    assert.equal(previous,pose(10).z)
    const reset=steer(0,pose(1),1,undefined,pose(1).z)
    assert.equal(reset.z,pose(1).z)
  }
})
test('Oncoming pedestrians acknowledge one another and resume looking ahead',()=>{
  const pair=[{x:0,z:0,speed:1,heading:Math.PI/2},{x:1,z:1,speed:1,heading:-Math.PI/2}]
  for(const i of [0,1]){
    const gaze=acknowledge(pair,[0,1],i)
    assert.ok(gaze.turn>.2&&gaze.nod>0)
  }
  pair[1].x=-1
  for(const i of [0,1])assert.deepEqual(acknowledge(pair,[0,1],i),{turn:0,nod:0})
})
