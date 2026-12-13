// Run with node --import tsx scripts/venue-survey.mjs after building the street survey.
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Imperia,sights} from '../src/imperia.ts'

const load=path=>JSON.parse(gunzipSync(readFileSync(path)))
const survey=name=>load('output/imperia-survey/streets/'+name+'.json.gz')
const observations=Object.entries(survey('observations'))
const pairs=Object.keys(survey('camera-pairs')).map(k=>k.split(' '))
const city=new Imperia(load('public/imperia.bin'))
for(const stop of sights){
  const {name,x,z}=stop
  const distances=observations.map(([id,[a,b]])=>[id,Math.hypot(a-x,b-z)])
  const nearby=new Map(distances.filter(([,d])=>d<=75))
  const stereo=pairs.filter(([a,b])=>nearby.has(a)&&nearby.has(b))
  const street=city.street(stop,true)
  console.log(name,nearby.size,stereo.length,Math.round(Math.min(...distances.map(([,d])=>d))),Math.round(Math.hypot(street.x-x,street.z-z)),street.name)
}
