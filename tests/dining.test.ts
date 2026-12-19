import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {visit,move,visitAction,installDistrict,imperia} from '../src/imperia'
import {career,service} from '../src/imperiaCareer'
import {order,venues} from '../src/quayMenu'

const read=(file:string)=>JSON.parse(gunzipSync(readFileSync('public/'+file+'.bin')).toString())
installDistrict(read('imperia'),read('materials/street-map'))
const idle={forward:0,brake:0,steer:0,hard:false,yaw:0,interact:false,skip:false,run:false}
for(const [shop,x,z] of [['bakery',2615.7,1369.1],['trattoria',2627.1,1368.9]] as const){
  test(shop+' has a walkable entrance, bounded aisle and single-charge counter',()=>{
    const v=visit(),c=career(v)
    v.driving=false
    Object.assign(v.foot,{x,z})
    assert.equal(imperia.blocked(x,z),false)
    assert.equal(visitAction(v),'Enter '+venues[shop].name)
    move(v,idle,true)
    assert.equal(c.room?.shop,shop)
    assert.equal(service(v),false)
    assert.equal(order(v,'water'),undefined)
    for(let n=0;n<100;n++)move(v,{...idle,forward:1},false)
    assert.equal(v.foot.speed,0)
    assert.equal(visitAction(v),'Order')
    const item=venues[shop].menu[0]
    assert.equal(order(v,item.id),undefined)
    assert.equal(order(v,'water')?.price,0)
    move(v,idle,true)
    c.cash=20
    assert.equal(order(v,shop==='bakery'?'trofie':'olive'),undefined)
    assert.equal(order(v,item.id),item)
    assert.equal(order(v,item.id),undefined)
    assert.equal(c.cash,20-item.price)
    move(v,idle,true)
    for(let n=0;n<80;n++)move(v,{...idle,brake:1},false)
    assert.equal(visitAction(v),'Leave')
    move(v,idle,true)
    assert.equal(c.room,undefined)
    assert.deepEqual([v.foot.x,v.foot.z],[x,z])
  })
}
