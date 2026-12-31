import {MathUtils as M} from 'three'
import survey from './panel-survey.json'

// Both grids store millimetres relative to their registration planes.
// Fade to the original welded boundaries before building the crush targets.
function sample(grid:number[][],u:number,v:number){
  const x=M.clamp(u,0,1)*(grid[0].length-1),y=M.clamp(v,0,1)*(grid.length-1)
  const i=Math.min(Math.floor(x),grid[0].length-2),j=Math.min(Math.floor(y),grid.length-2)
  const row=(k:number)=>M.lerp(grid[k][i],grid[k][i+1],x-i)
  return .001*M.lerp(row(j),row(j+1),y-j)
}
export function flank(z:number,t:number){
  const edge=(1-M.smoothstep(Math.abs(z),.57,.82))*M.smoothstep(t,0,.19)*(1-M.smoothstep(t,.79,1))
  return edge*sample(survey.doors,.5+z/1.6,t)
}
export function bonnet(z:number,t:number,nose:number){
  const u=(z+2.03)/(nose+2.03)
  const edge=M.smoothstep(u,0,.19)*(1-M.smoothstep(u,.79,1))*(1-M.smoothstep(Math.abs(t),.67,1))
  return edge*sample(survey.deck,u,Math.abs(t))
}
