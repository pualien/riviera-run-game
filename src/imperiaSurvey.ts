import {streetLight} from './streetLight'
import * as T from 'three'

async function field(file:string,width:number,height:number,packed=false,channels:2|4=4){
  const r=await fetch('./materials/imperia-'+file+'.bin')
  if(!r.ok||!r.body)throw Error('Missing Imperia '+file)
  const data=new Uint8Array(await (packed?new Response(r.body.pipeThrough(new DecompressionStream('gzip'))):r).arrayBuffer())
  if(data.length!==width*height*channels)throw Error('Invalid Imperia '+file)
  const map=new T.DataTexture(data,width,height,channels===2?T.RGFormat:T.RGBAFormat)
  map.magFilter=T.LinearFilter
  map.minFilter=channels===2?T.LinearFilter:T.LinearMipmapLinearFilter
  map.generateMipmaps=channels===4
  map.needsUpdate=true
  return map
}
type Stereo={levels:number[],marks:Record<string,[number,number,number]>}
export let tower:{height:number,radius:number,samples:number[][]}
export let registered:[number,number,number[]][]
export let relief:{annex:number[],marks:number[][],plaster:number[],gable:number[]}
export let colomboHeight:number
export let cathedral:Stereo
export let survey:{satellite:T.DataTexture,shore:T.DataTexture,streets:T.DataTexture,light:Awaited<ReturnType<typeof streetLight>>}
let rgb:Uint8Array
async function regionalColour(){
  const result=await fetch('./materials/riviera-colour.bin')
  if(!result.ok||!result.body)throw Error('Missing regional survey')
  rgb=new Uint8Array(await new Response(result.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
  if(rgb.length!==1600*1200*3)throw Error('Invalid regional survey')
}
export function localColour(x:number,z:number){
  const u=Math.floor((x+23040)/25),v=Math.floor((z+16000)/25)
  if(!rgb||u<0||u>=1600||v<0||v>=1200)return
  const i=(u+1600*v)*3
  if(rgb[i]+rgb[i+1]+rgb[i+2]<10)return
  return [rgb[i],rgb[i+1],rgb[i+2]]
}
export async function prepareSurvey(){
  if(survey)return
  const [satellite,shore,streets,stereo,coastHouse,depth,edges,light,towerSurvey]=await Promise.all([
    field('sentinel',1024,1024),field('shore',4096,2048,true,2),field('streets',1024,1024,true),
    fetch('./materials/maurizio-survey.json').then(r=>r.json()),
    fetch('./materials/colombo.json').then(r=>r.json()),
    fetch('./materials/survey-relief.json').then(r=>r.json()),
    fetch('./materials/facade-relief.json').then(r=>r.json()),streetLight(),
    fetch('./materials/torrazza.json').then(r=>r.json()),regionalColour()
  ])
  tower=towerSurvey
  registered=edges
  relief=depth
  colomboHeight=coastHouse.height
  cathedral=stereo
  survey={satellite,shore,streets,light}
}

export function vegetation(x:number,z:number){
  const u=Math.floor(x/10.5+512),v=Math.floor(z/10.5+512)
  if(u<0||u>=1024||v<0||v>=1024)return 0
  const offset=4*(v*1024+u),local=survey.streets.image.data!
  const ndvi=survey.satellite.image.data![offset+3]/127.5-1
  return ndvi+(local[offset+2]/255-.18)*.24*local[offset+3]/255
}

// Return only the green fraction supported by a nearby street observation.
export function vergeCover(x:number,z:number){
  const u=Math.floor(x/10.5+512),v=Math.floor(z/10.5+512)
  if(u<0||u>=1024||v<0||v>=1024)return 0
  const i=4*(v*1024+u),data=survey.streets.image.data!
  return data[i+2]*data[i+3]/65025
}
