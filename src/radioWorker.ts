import {broadcast} from './music'
self.onmessage=({data})=>{
  const [left,right]=broadcast(data,22050)
  self.postMessage([left,right],{transfer:[left.buffer,right.buffer]})
}
