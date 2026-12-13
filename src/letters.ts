import type {State} from './types'
import {distance} from './motion'

// Fixed senders are the same people placed in the harbor scene. Recipients
// walk their normal circuits in Porto Alba, even while a letter is in transit.
export const letters=[
  {x:-8.01,z:112.48,from:'Pia',to:'Dina',walker:0,place:'Bakery at the fork',
    note:'I saved the first loaf for your shift.',reply:'She still bakes before dawn for me.',thanks:'Dina sent the bread tin back.'},
  {x:8.1,z:181.6,from:'Elio',to:'Ada',walker:5,place:'Workshop pickup sign',
    note:'The old projector runs again. Front row?',reply:'Save me the seat by the aisle.',thanks:'I left two tickets at the door.'},
  {x:-51.92,z:20.56,from:'Neri',to:'Nina',walker:8,place:'Market bend above the Cove',
    note:'Your boat is back in the water.',reply:'I’ll meet him at first light.',thanks:'We took her out before breakfast.'}
] as const
export function delivered(s:State,i:number){
  return s.life.entries.some(e=>e.id==='mail/read/'+i)
}
export function pendingLetter(s:State){
  return letters.findIndex((_,i)=>s.life.entries.some(e=>e.id==='mail/send/'+i)&&!delivered(s,i))
}
export function sender(s:State){
  if(s.phase!=='explore'||s.seated||s.shore.ride||s.shore.swim||s.life.trial)return -1
  return letters.findIndex(a=>distance(s.foot,a)<2.35)
}
export function mailPrompt(s:State){
  const i=sender(s)
  if(i<0)return ''
  return (delivered(s,i)||pendingLetter(s)>=0?'Talk to ':'Take letter from ')+letters[i].from
}
export function speak(s:State){
  const i=sender(s),a=letters[i]
  if(!a)return ''
  if(delivered(s,i))return a.from+' · '+a.thanks
  const held=pendingLetter(s)
  if(held>=0)return held===i?a.from+' · '+a.note:'Deliver the letter to '+letters[held].to+' first.'
  s.life.entries.push({id:'mail/send/'+i,kind:'mail',amount:0})
  if(s.city)s.city.mail=i
  return a.to+' in Porto Alba · '+a.note
}
export function giveLetter(s:State){
  const i=pendingLetter(s),a=letters[i],c=s.city
  if(!a||!c?.active||c.mail!==i||c.driving>=0||c.job||c.wanted||c.fight||c.shuttle)return ''
  const person=c.street.people[a.walker]
  if(person.panic>0||distance(c.foot,person)>=2.25)return ''
  s.life.entries.push({id:'mail/read/'+i,kind:'mail',amount:35})
  delete c.mail
  if(!c.visits.includes(a.walker))c.visits.push(a.walker)
  c.rep++
  return a.to+' · '+a.reply+' +35 credits'
}
