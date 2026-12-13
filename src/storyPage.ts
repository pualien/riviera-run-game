import {album,chapter,courses,frames,properties,reputation,seconds,titles} from './sunday'
import {career} from './imperiaCareer'
import type {Visit} from './imperia'

const action=(key:string,label:string,disabled=false)=>
  '<button data-action="im-'+key+'" '+(disabled?'disabled':'')+'>'+label+'</button>'

export function storyPage(v:Visit,tab:string){
  const c=career(v),a=album(v),n=chapter(v),rep=reputation(v)
  const tabs=['Story','Album','Districts','Property']
  const nav='<nav class="story-tabs">'+tabs.map(name=>
    '<button data-action="im-page-'+name+'" aria-pressed="'+(name===tab)+'">'+name+'</button>').join('')+'</nav>'
  const header='<div class="story-stats"><span>€'+c.cash+'</span><span>Reputation '+rep+'</span><span>'+a.found.length+' / 4 tins</span></div>'
  let body=''
  if(tab==='Story'){
    const story=[
      '',
      'Lina · “My mother used to show films on the quay. I found her charts in the booth. Can you take them to the naval museum?”',
      'Teo · “Lina’s mother drew a film strip along the coast. I was her projectionist. Pick me up at Museo Navale and I’ll show you where we kept the reels.”',
      'Teo · “We split the film between four tins when the theatre flooded. Two will give us enough footage for a show. Try the arches of Santa Chiara first.”',
      'Emi · “I fixed the projector. The theatre offered us its stage, but Lina wants a free show on the quay. Load up at Borgo Marina. You pick the venue.”',
      a.ending==='theatre'?'Teo plays the piano under the screen at Teatro Cavour. Halfway through, Lina recognises her mother carrying the very chair she is sitting in. The theatre books a second Sunday.':'The wind catches the sheet over Calata Cuneo. Dockworkers tie it down with fishing line. When the old harbour fills the screen, Lina hears the whole quay singing her mother’s tune.'
    ]
    body='<h3>'+(n===5?'Epilogue':'Chapter '+n+' / 4')+' · '+titles[n]+'</h3><p>'+story[n]+'</p>'
    if(c.job)body+='<p>Current job · '+c.job.client+' · '+(c.job.loaded?c.job.end.name:c.job.pickup.name)+'</p>'+action('track','Return to job')
    else if(n===1)body+=action('chapter-charts','Take the charts · €220')
    else if(n===2)body+=action('chapter-ride','Drive Teo to Teatro Cavour · €240')
    else if(n===3)body+=action('page-Album','Follow the clues')
    else if(n===4)body+=action('chapter-theatre','Teatro Cavour · Teo +2 · €340')+action('chapter-quay','Calata Cuneo · Lina +2 · €340')
    else body+=action('screening','Visit the premiere site')
    body+='<h3>People</h3><p>Each job earns trust with the client. At three points they add €25 to future jobs.</p>'+
      Object.entries(a.trust).map(([name,value])=>'<div class="record">'+name+'<span>'+(value>=3?'Friend':value?'Contact':'New')+' · '+value+'</span></div>').join('')
  }else if(tab==='Album'){
    body='<p>Find the tins on foot and open them for €60 each. Collect all four to unlock the lemon jacket.</p>'
    if(a.found.length===4)body+=action('jacket-lemon','Wear lemon canvas')+action('jacket-rust','Wear original jacket')
    frames.forEach((f,i)=>{
      const found=a.found.includes(i)
      body+='<h3>0'+(i+1)+' · '+(found?f.title:f.name)+'</h3>'+(found?'<p>'+f.note+'</p>':action('clue-'+i,'Mark '+f.name,!!c.job))
    })
    if(c.job)body+='<p>Finish your job before setting another destination.</p>'
  }else if(tab==='Districts'){
    body='<p>Start at the course, pass each amber gate in order and beat your best time to earn a prize. The clock stops when paused.</p>'
    for(const key of ['run','boat'] as const){
      const course=courses[key],best=a.best[key]
      body+='<h3>'+course.name+'</h3><p>'+(key==='run'?'Run south from Piazza San Giovanni to the water. Use Shift or push the pad to the edge.':'Pilot the Mogano around four offshore gates and back to the start.')+'</p>'+
        '<p>Personal best · '+(best?seconds(best):'No time yet')+'</p>'+action('trial-'+key,'Start · €'+course.reward+' per record',!!c.job)
    }
    if(c.job)body+='<p>Finish your job to enter a course.</p>'
  }else{
    body='<p>Earn reputation through jobs and discoveries. Each property includes direct travel to its district.</p>'
    properties.forEach((p,i)=>{
      body+='<h3>'+p.name+'</h3><p>'+p.perk+'</p>'+(a.properties.includes(i)?
        action('visit-'+i,'Owned · Travel here',!!c.job):
        action('purchase-'+i,'Buy · €'+p.price+' · Reputation '+p.rep,!!c.job||rep<p.rep||c.cash<p.price))
    })
    if(c.job)body+='<p>Finish your job to manage property.</p>'
  }
  return {title:'The Sunday Reel',body:header+nav+body+action('work','Back to jobs')}
}
