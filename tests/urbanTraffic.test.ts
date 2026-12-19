import test from 'node:test'
import assert from 'node:assert/strict'
import {cityTraffic,yieldDistance,type Driver} from '../src/cityTraffic'
import {advanceQuay,attention,carStopX,lip,bayDepth,servicePose} from '../src/calata'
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
