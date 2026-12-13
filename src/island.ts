import type * as T from 'three'
import type {surfaces} from './surfaces'
import {buildQuarter} from './island-art'

type Rect={x:number,z:number,w:number,d:number}
export type House=Rect&{height:number,hue:number,sign?:string}
export const islandBlocks:Rect[]=[]
const houses:House[]=[],trees:Rect[]=[],walls:Rect[]=[],hangars:Rect[]=[],towers:Rect[]=[]
function add<T extends Rect>(list:T[],item:T){list.push(item);islandBlocks.push(item)}
function house(x:number,z:number,w:number,d:number,height:number,hue:number,sign?:string){
  add(houses,{x,z,w,d,height,hue,sign})
}
// Collision boxes and façades use the same dimensions, including the gate gap.
// All dimensions are metres, the two-lane road grid is spaced 72 metres apart.
house(-17,51,13,16,5.1,0xefbc70,'Officina')
house(-17,23,13,14,10.6,0xe68863,'Bar Sole')
house(-17,36,13,11.8,14,0xffddb4)
house(17,37,13,16,10.6,0xc0d0cf,'Police')
house(17,56,13,12,7.5,0xf5ebd3,'Clinic')
house(17,19,13,16,13.8,0xeca16d)
house(-17,-35,13,20,7.6,0xe2a752,'Market')
house(-17,-55,13,14,14,0xe8dec9,'Federal Bureau')
house(-17,-17,13,13,10.6,0xd58455)
const hues=[0xf1dfbc,0xc7d4be,0xe09678,0xffc577,0xf6b492,0xf9eacb]
for(const [i,[sx,sz]] of [[-1,1],[1,1],[-1,-1]].entries()){
  house(37*sx,17*sz,17,13,7+i*3,hues[3+i])
  house(54*sx,20*sz,14,19,13-i*3,hues[i])
  house(54*sx,39*sz,14,15,7+i*5,hues[4-i])
  house(51*sx,56*sz,20,12,10+i*3,hues[3-i])
  house(32*sx,54*sz,13,15,8.5,hues[i+2])
  for(const [x,z] of [[35,33],[41,41],[27,39],[27,12]])
    add(trees,{x:sx*x,z:sz*z,w:.7,d:.7})
}
for(const s of [-1,1]){
  for(let i=0;i<6;i++){
    const a=[-57,-37,-16,16,37,57][i]
    if(i===2||i===5)house(90*s,a,14,10,6+(s+i)%4*2,hues[i])
    else if(i!==3)house(a,s*90,14,14,6+(i+1+s)*1.5,hues[5-i])
  }
  for(const v of [10.5,28,44,61]){
    for(const dir of [-1,1]){
      add(trees,{x:s*82.5,z:dir*v,w:.75,d:.75})
      add(trees,{x:dir*v,z:s*82.5,w:.75,d:.75})
    }
  }
}
// The parade square is open all the way from the front gate to the hangars.
for(const [x,z,w,d] of [[10,-51.5,.4,21],[10,-17.5,.4,15],[36,-10,52,.4],[36,-62,52,.4],[62,-36,.4,52]])
  add(walls,{x,z,w,d})
for(const x of [13,59])for(const z of [-59,-13])add(towers,{x,z,w:4,d:4})
for(const [x,z,w,d] of [[27,-52,17,15],[47,-52,17,15],[39,-17,23,10]])
  add(hangars,{x,z,w,d})

export function buildIsland(scene:T.Scene,tex:Awaited<ReturnType<typeof surfaces>>){
  buildQuarter(scene,tex,{houses,trees,walls,towers,hangars})
}
