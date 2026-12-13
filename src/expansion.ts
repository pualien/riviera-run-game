import type {State} from './types'
import {freshShore,restoreShore} from './shore'
import {pose} from './motion'
import {freshLife} from './life'

// The batched shoreline geometry is a separate hashed Vite chunk. Keep a
// portable district spawn if this chunk is evicted while the player is away.
export function restoreDistrict(s:State,enabled:boolean){
  s.life={...freshLife(),...s.life}
  s.shore??=freshShore()
  s.shore.enabled=enabled
  restoreShore(s)
  if(enabled)return
  if(s.life.job&&s.life.job.kind!=='return'){
    s.life.suspended=s.life.job
    s.life.job=null
  }
  if(s.foot.x< -49||s.van.x< -49||s.life.suspended||s.life.trial){
    s.foot=pose(0,211)
    s.anchor=pose(1.45,203)
    Object.assign(s.van,s.anchor,{gear:'D',slip:0,steer:0,braking:true})
    s.seated=false
    s.life.trial=null;s.life.vehicle='van'
    s.shore={...freshShore(s.shore),enabled:false}
    if(!s.receipt)s.cargo='hand'
  }
}
export function resumeContract(s:State){
  const job=s.life.suspended
  if(!job||s.shore.enabled===false||s.life.job||s.phase!=='explore'||s.life.entries.some(e=>e.id===job.id))return false
  s.life.job=job
  s.life.suspended=null
  return true
}
