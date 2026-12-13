import {leg,launchLeg,shuttleAt,launchAt} from './shore'
import {letters,delivered,pendingLetter} from './letters'
import {actor,routeGoal,sites} from './alba'
import {available,cityLines,harborGoal,harborLines,landmarks,route,type Landmark} from './navigation'
import {aboard} from './rides'
import {distance} from './motion'
import type {State} from './types'

const button=(key:string,label:string,disabled=false)=>'<button data-action="'+key+'"'+(disabled?' disabled':'')+'>'+label+'</button>'
const active=(s:State)=>s.city?.active?s.city:undefined
export function canMark(s:State){
  return !s.life.job&&!s.life.trial&&!aboard(s)&&!s.shore.ride&&!s.shore.swim&&s.shore.course<0
}
function chart(s:State){
  const c=active(s),p=c?actor(c):s.seated?s.van:s.foot
  const goal=c?routeGoal(c):harborGoal(s)
  const scale=c?1.13:.61
  const xy=(v:{x:number,z:number})=>[Math.round(174+scale*v.x),Math.round(146+scale*v.z)]
  const lines=c?cityLines:harborLines.slice(0,s.phase==='explore'&&s.shore.enabled!==false?6:4)
  const path=(points:{x:number,z:number}[],cls:string)=>'<polyline class="'+cls+'" points="'+points.map(xy).join(' ')+'"/>'
  const [x,z]=xy(p)
  const labels=c?[[133,111,'Market'],[215,111,'Fort'],[133,192,'Port'],[215,192,'Piazza']]:
    [[108,19,'Ferry'],[92,106,'Market'],[286,145,'Waterfront'],[100,268,'Workshop']]
  if(!c&&lines.length>4)labels.push([51,174,'Cove'])
  let svg='<svg class="coast-chart" viewBox="0 0 348 292" role="img" aria-label="North up. Arrow marks your position.">'+
    '<path class="land" d="'+(c?'M51 23H297V269H51Z':'M151 7H190L194 61Q261 88 250 167L212 207L196 224V282H151V222L136 187L138 172H82V121H137L145 90L161 60Z')+'"/>'+
    lines.map(l=>path(l,'street')).join('')+
    (goal?path(route(p,goal,!!c),'course'):'')+
    labels.map(([u,v,label])=>'<text x="'+u+'" y="'+v+'">'+label+'</text>').join('')+
    '<text x="322" y="24">N</text><path d="M322 30v17m-5-11 5-6 5 6" stroke="var(--paper)" stroke-width="2" fill="none"/>'
  if(goal){
    const [a,b]=xy(goal)
    svg+='<rect class="mark" x="-7" y="-7" width="14" height="14" transform="translate('+a+' '+b+') rotate(45)"/>'
  }
  return svg+'<path class="you" transform="translate('+x+' '+z+') rotate('+p.heading*180/Math.PI+')" d="M0 -12L9 9L0 5L-9 9Z"/></svg>'
}

function departures(s:State){
  if(s.phase!=='explore'||s.shore.enabled===false||!canMark(s))return ''
  function stop(k:Landmark,index:number,boat=false){
    const run=boat?launchAt(s.worldTick):shuttleAt(s.worldTick)
    const duration=boat?launchLeg:leg,cycle=duration*(boat?2:3)
    const wait=Math.ceil(((duration*index-s.worldTick%cycle+cycle)%cycle)/60)
    const time=run.stationary&&run.stop===index?'Leaves in '+run.seconds:'Arrives in '+wait
    return button('mark-'+k,landmarks[k].name+' · '+time+'&nbsp;s')
  }
  return '<h3>Free shuttle</h3>'+stop('cable',0)+stop('market',1)+stop('cove',2)+
    '<h3>Free launch</h3>'+stop('launch',0,true)+stop('beach',1,true)
}

export function coastMap(s:State){
  const c=active(s)
  const p=s.seated?s.van:s.foot
  const goal=harborGoal(s)
  const pin=s.pin&&landmarks[s.pin]
  const buttons=(Object.keys(landmarks) as Landmark[]).filter(k=>available(s,k)&&!['cable','market','cove','launch','beach'].includes(k)).map(k=>
    button('mark-'+k,landmarks[k].name+' · '+Math.round(distance(p,landmarks[k]))+'&nbsp;m')).join('')
  const harbor=(pin&&goal===pin?button('mark-clear','Clear '+pin.name):'')+
    (canMark(s)?'<p>Choose a stop. Distances are straight-line estimates.</p><div class="options">'+buttons+'</div>'+departures(s):
    '<p>'+(goal?'Following your current destination.':'Finish this activity to set a waypoint.')+'</p>')
  return {title:c?'Island map':'Harbor map',body:chart(s)+(c&&routeGoal(c)?'<p>Destination · '+routeGoal(c)!.name+'</p>':'')+(c?
    (c.job?'':button('alba-places','Set a waypoint',!!c.shuttle||!!c.fight))+
    (c.pin?button('alba-unpin','Clear '+sites[c.pin].name):'')+button('alba-map','Map & jobs'):harbor)}
}

export function challenges(s:State){
  const entries=s.life.entries
  const paid=(id:string)=>entries.some(e=>e.id.startsWith('alba/'+id+'/')&&e.amount>0)
  const did=(kind:string)=>entries.some(e=>e.kind===kind)
  return [
    {id:'courier',title:'Both sides of the bay',pay:60,steps:[
      ['Deliver a film reel',did('reel')||!!s.receipt],['Finish a city fare',paid('taxi')||paid('fare')]]},
    {id:'local',title:'The lunch crowd',pay:90,steps:[
      ['Deliver chairs from the café',did('chairs')],['Supply Bar Sole',paid('crates')||paid('lemons')]]},
    {id:'driver',title:'Two circuits',pay:120,steps:[
      ['Set a Cove course time',!!(s.shore.vanBest||s.shore.trikeBest)],['Finish the seafront circuit',paid('race')]]},
    {id:'screen',title:'Opening night',pay:160,steps:[
      ['Build the outdoor screen',entries.some(e=>e.item==='cinema')],['Find the missing manifest',paid('case')]]}
  ] as const
}
export function claim(s:State,key:string){
  const award=challenges(s).find(a=>a.id===key)
  const id='coast/'+key
  if(!award||!award.steps.every(([,ok])=>ok)||s.life.entries.some(e=>e.id===id))return false
  s.life.entries.push({kind:'award',id,amount:award.pay})
  return true
}
export function coastRecord(s:State){
  const entries=s.life.entries
  const body=challenges(s).map(a=>{
    const done=entries.some(e=>e.id==='coast/'+a.id)
    const ready=a.steps.every(([,ok])=>ok)
    return '<h3>'+a.title+' · '+a.pay+' cr</h3>'+
      a.steps.map(([name,ok])=>'<div class="record">'+name+'<b>'+(ok||done?'Done':'Open')+'</b></div>').join('')+
      (done?'<p>Reward collected</p>':ready?button('claim-'+a.id,'Collect '+a.pay+' credits'):'')
  }).join('')
  const held=pendingLetter(s)
  const mail='<h3>Letters across the bay</h3><p>Meet a sender on foot in Explore. Carry one letter at a time to Porto Alba for 35 credits. Finish a job or clear a waypoint to follow the recipient.</p>'+
    letters.map((a,i)=>'<div class="record">'+a.from+' → '+a.to+'<b>'+(delivered(s,i)?'Delivered':held===i?'Carrying':'Open')+'</b></div>'+
      '<p>'+(delivered(s,i)?a.reply:held===i?a.note:a.place)+'</p>').join('')
  return {title:'Coast challenges',body:'<p>Complete each pair in any order. Each reward pays once per profile.</p>'+body+mail+
    '<p>Find harbor contracts at the Cove job board after the reel delivery. Open Dispatch in Porto Alba for city work.</p>'+button('atlas','Open local map')}
}
