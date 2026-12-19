import test from 'node:test'
import assert from 'node:assert/strict'
import {cityTraffic,yieldDistance,type Driver} from '../src/cityTraffic'
import {quayIndicator,quayCrossing,quayGap,serviceDistance,crossingX,advanceQuay,attention,carStopX,lip,bayDepth,servicePose} from '../src/calata'
import {visit,type Imperia} from '../src/imperia'
import {attachStreets} from '../src/streetSurvey'

function north():Driver{
  return {x:0,z:13,lane:0,d:27,speed:7,heading:0,travel:0,slot:0}
}
function west():Driver{
  return {...north(),x:13,z:0,lane:2,heading:-Math.PI/2,slot:1}
}
function intersection(){
  const city={data:{roads:[[0,6,'A',0,[0,40,0,0,0,-40]],[0,6,'B',0,[40,0,0,0,-40,0]]]},
    blocked:()=>false,clearRoad:()=>true} as unknown as Imperia
  attachStreets(city,{roadInfo:['residential','residential'].map(t=>[t,'','','yes','','']),
    heights:{},curbs:[],edges:[],furniture:[]})
  return cityTraffic(city,2)
}

test('Conflicting arrivals respect road rank, right hand priority and committed traffic',()=>{
  const a=north(),b=west()
  assert.equal(yieldDistance(a,b,1,1),8.2)
  assert.equal(yieldDistance(b,a,1,1),Infinity)
  assert.equal(yieldDistance(a,b,2,1),Infinity)
  assert.equal(yieldDistance(b,a,1,2),8.2)
  assert.equal(yieldDistance(a,{...b,x:2},2,1),8.2)
  assert.equal(yieldDistance(a,{...b,heading:0},1,1),Infinity)
})

test('Two drivers clear a crossing in the same order with either array order',()=>{
  const network=intersection()
  for(const reverse of [false,true]){
    const v=visit(),a=north(),b=west()
    v.motorists=reverse?[b,a]:[a,b]
    let braking=false,first=''
    for(let i=0;i<350;i++){
      v.tick++
      network.advance(v,{x:0,z:0})
      braking||=!!a.braking
      if(!first&&(a.z<=0||b.x<=0))first=b.x<=0?'west':'north'
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>4)
    }
    assert.ok(braking&&a.z< -3&&b.x< -3)
    assert.equal(first,'west')
  }
})

test('A pedestrian walking into the lane triggers braking before reaching it',()=>{
  const network=intersection(),v=visit(),a=north()
  v.driving=false
  Object.assign(v.foot,{x:3,z:2,speed:1.6,heading:-Math.PI/2})
  v.motorists=[a]
  network.advance(v,v.foot)
  assert.ok(a.braking&&a.speed<7)
  const reaction=attention(v,{x:1,z:7},0)
  assert.ok(reaction.weight>0&&reaction.sourceZ===a.z)
})

test('A car stops inside its marked bay and checks the full path before rejoining',()=>{
  const v=visit(),start={...v.car}
  advanceQuay(v)
  const a=v.quayTraffic![2]
  for(let n=0;n<1000&&!a.wait;n++)advanceQuay(v)
  assert.equal(a.wait,420)
  assert.equal(a.speed,0)
  assert.ok(Math.abs(a.x-carStopX)<.01&&Math.abs(lip(a.x)-a.z-bayDepth)<.01)
  Object.assign(v.car,servicePose(a.travel+10))
  for(let i=0;i<600;i++)advanceQuay(v)
  assert.ok(Math.abs(a.x-carStopX)<.01&&a.braking)
  Object.assign(v.car,start)
  for(let i=0;i<480;i++)advanceQuay(v)
  assert.ok(a.x<carStopX-12&&a.speed>0)
})

test('Oneglia crossing pauses for a committed pickup, clears both lanes and releases the queue',()=>{
  const v=visit()
  v.quayWalk=300
  v.delivery=crossingX-2484
  v.deliverySpeed=2.55
  advanceQuay(v)
  assert.equal(v.quayWalk,300)
  let crossings=0,stopped=false,resumed=false
  for(let i=0;i<12000;i++){
    advanceQuay(v)
    const q=quayCrossing(v.quayWalk!)
    if([960,2760].includes(v.quayWalk))crossings++
    if(q.walking){
      assert.ok(serviceDistance(q,v.delivery!)>1)
      for(const driver of v.quayTraffic!){
        assert.ok(quayGap(q,driver)>1)
        if(driver.braking&&!driver.speed&&Math.abs(driver.x-crossingX)<6)stopped=true
      }
    }
    if(stopped&&!q.priority&&v.quayTraffic!.some(a=>Math.abs(a.x-crossingX)<2&&a.speed>1))resumed=true
  }
  assert.ok(crossings>=6&&stopped&&resumed)
})

test('Scooter and car signal before parking and before merging, then cancel',()=>{
  const v=visit()
  advanceQuay(v)
  const vehicles=v.quayTraffic!.slice(2)
  const sequence=vehicles.map(()=>[] as number[])
  for(let i=0;i<1700;i++){
    advanceQuay(v)
    vehicles.forEach((a,k)=>{
      const signal=quayIndicator(a)
      if(sequence[k].at(-1)!==signal)sequence[k].push(signal)
      if(a.wait&&a.wait>100)assert.equal(signal,0)
    })
  }
  for(const signals of sequence)assert.deepEqual(signals,[0,1,0,-1,0])
})

test('A player stopped short of the stripes lets the pedestrian leave the curb',()=>{
  const v=visit()
  v.quayWalk=300
  v.delivery=30
  Object.assign(v.car,servicePose(crossingX-2484))
  advanceQuay(v)
  assert.equal(v.quayWalk,300)
  Object.assign(v.car,servicePose(crossingX-2484-4.9))
  advanceQuay(v)
  assert.equal(v.quayWalk,301)
})
