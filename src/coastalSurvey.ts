import porto from './porto-stereo.json'
import hits from './quay-splats.json'
import {area,width,height,decodeSplats,projectSurvey} from './maurizioField'

export const quayIds=Object.keys(hits).map(Number)
export const portoOffset=1+quayIds.length
export function coastalSamples(pietro:ArrayBuffer){
  const samples=new Float32Array((portoOffset+porto.length)*area*2)
  samples.set(decodeSplats(pietro,1))
  for(const [panel,points] of Object.values(hits).entries()){
    for(const [u,v,d] of points){
      const x=Math.round(u*(width-1)),y=Math.round(v*(height-1))
      const i=((panel+1)*area+y*width+x)*2
      const n=samples[i+1]
      samples[i]=(samples[i]*n+d)/(n+1)
      samples[i+1]++
    }
  }
  for(const [id,points] of porto.entries()){
    for(const [x,y,mm] of points){
      const index=2*((portoOffset+id)*area+y*width+x)
      samples[index]=mm*.001
      samples[index+1]=1
    }
  }
  return samples
}

let fields:Float32Array|undefined
export async function prepareCoastalSurvey(){
  if(fields)return
  const response=await fetch('./materials/pietro-splats.bin')
  if(!response.ok)throw Error('Missing oratory observations')
  const result=await projectSurvey(coastalSamples(await response.arrayBuffer()))
  fields=result.depth
  document.documentElement.dataset.borghi=result.backend
}
export function localDepth(panel:number,u:number,v:number){
  if(!fields||panel<0||u<=0||v<=0||u>=1||v>=1)return 0
  const x=u*(width-1),y=v*(height-1),i=Math.floor(x),j=Math.floor(y)
  const k=panel*area+j*width+i
  const row=(n:number)=>fields![n]*(1-x+i)+fields![n+1]*(x-i)
  return row(k)*(1-y+j)+row(k+width)*(y-j)
}
