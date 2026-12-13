import {actor,collectingLemons,counterCost,atSite,cityAction,closestCar,district,fleet,jobs,passengers,routeGoal,siteKeys,sites,transit,work,type City,type Site} from './alba'
import {distance} from './motion'
import type {Page} from './activities'

const button=(key:string,label:string,disabled=false)=>
  '<button data-action="alba-'+key+'" '+(disabled?'disabled':'')+'>'+label+'</button>'
const row=(label:string,value:string|number)=>'<div class="record">'+label+'<b>'+value+'</b></div>'
const paragraph=(txt:string)=>'<p>'+txt+'</p>'
const group=(html:string)=>'<div class="options">'+html+'</div>'
const time=(ticks:number)=>(ticks/60).toFixed(1)+' s'
const range=(c:City,k:Site)=>Math.round(distance(actor(c),sites[k]))+' m'
const missionHint=(c:City)=>{
  const j=c.job
  if(!j)return ''
  if(j.kind==='crates'||j.kind==='lemons'){
    if(!j.stage)return 'Load fish on foot'
    if(collectingLemons(c))return 'Collect lemons on foot · Map to skip'
    return 'Deliver on foot · +'+work[j.kind].pay+' credits'
  }
  if(j.kind==='race')return j.stage?time(Math.max(0,5400-c.tick+j.start))+' left':'Stop in a car to start'
  if(passengers(j))return j.stage?'Stop for drop-off':'Stop in a car for pickup'
  return j.kind==='case'?['Meet Agent Riva','Read the ferry log','Talk to the vendor','Return the manifest'][j.stage]+' · On foot':'Continue on foot'
}
export function objective(c:City){
  if(c.fight)return 'Boxing · '+c.fight.hits+' / 5 · '+time(420-c.tick+c.fight.start)
  if(c.shuttle)return 'Shuttle · '+sites[c.shuttle.to].name
  const p=actor(c),target=routeGoal(c)
  if(c.job||c.pin||c.mail!==undefined&&!c.wanted)return target!.name+' · '+Math.round(distance(p,target!))+' m'
  if(c.wanted)return c.arrest?'Being detained':c.reason
  return district(p)+' · '+(c.driving<0?'On foot':fleet[c.cars[c.driving].kind].name)
}
export function detail(c:City,money:number){
  const v=c.cars[c.driving]
  return '♥ '+c.health+(v?'  ·  Car '+Math.ceil(100-v.damage*100)+'%':'')+
    (c.wanted?'  ·  Wanted '+'★'.repeat(c.wanted):'  ·  '+money+' cr')
}
export function guide(c:City){
  if(c.shuttle||c.fight)return ''
  if(c.wanted)return ['','Police','Federal Bureau','Fort patrol'][c.wanted]+' · Map to surrender'
  if(c.driving>=0&&actor(c).speed===0&&c.cars[c.driving].damage>=1)return 'Wrecked · Map to tow'
  if(c.job)return missionHint(c)
  if(c.pin)return 'Follow the gold marker'
  if(c.mail!==undefined)return 'Give letter on foot · +35 credits'
  if(c.driving<0&&closestCar(c)<0){
    const target=routeGoal(c)!
    return target.name+' · '+Math.round(distance(c.foot,target))+' m'
  }
  return ''
}

function lunchOptions(busy:boolean){
  return '<h3>Lunch order</h3>'+paragraph('Bring fish from the market to Bar Sole. Stop at the ferry for lemons to earn 20 more. No time limit.')+
    button('job-crates','Direct · 55 credits',busy)+button('job-lemons','Via ferry · 75 credits',busy)
}

export function cityPage(c:City,key:string,balance:number):Page{
  const site=atSite(c),v=c.cars[c.lastCar],busy=!!c.job||!!c.wanted||!!c.shuttle||!!c.fight
  const account=row('Balance',balance+' credits')
  const goBack=button('map','Back to map')
  if(key==='tow-info')return {title:'Roadside assistance',body:paragraph('A free tow brings you and your last car to Officina. Wrecks get an emergency fix. This ends a fare or timed lap.')+button('tow','Tow to Officina')+goBack}
  if(key==='jobs'){
    return {title:'Dispatch',body:jobs.map(k=>{
      if(k==='lemons')return ''
      if(k==='crates')return lunchOptions(busy)
      const w=work[k],locked=k==='supply'&&!c.pass
      return '<h3>'+w.title+' · +'+w.pay+'</h3>'+paragraph(k==='race'?'Nine gates in 90 seconds. Start at the southern junction.':
        w.stops.map(x=>sites[x].name).join(' → '))+
        button('job-'+k,locked?'Finish Missing manifest first':(k==='fare'||k==='taxi')?'Accept fare':k==='race'?'Enter time trial':'Take assignment',busy||locked)
    }).join('')+goBack}
  }
  if(key==='places')return {title:'Set a waypoint',body:paragraph('Follow the gold marker. Stop and step out for local services.')+
    group(siteKeys.map(k=>button('pin-'+k,sites[k].name+' · '+range(c,k),!!c.job)).join(''))+goBack}
  if(key==='stats')return {title:'City record',body:account+row('Reputation',c.rep)+row('Residents met',c.visits.length)+
    row('Garage',c.cars.filter(v=>v.owned).length+' / 3')+row('Street objects broken',c.street.broken)+row('Arrests',c.arrests)+
    row('Clinic recoveries',c.rescues)+row('Bouts won',c.fought)+row('Fort access',c.pass?'Authorized':'Restricted')+
    row('Best lap',c.best?time(c.best):'—')+goBack}
  if(key==='near'){
    const a=cityAction(c)
    if(a==='Call tow')return {title:'Vehicle disabled',body:paragraph('Tow your vehicle to Officina for a free emergency fix. Towing ends fares and races.')+button('tow','Call tow')}
    if(a.startsWith('Borrow ')){
      const car=c.cars[closestCar(c)]
      return {title:fleet[car.kind].name,body:paragraph('This car belongs to the dealership. Taking it without payment starts a police pursuit.')+
        button('borrow','Take without permission')+button('pin-garage','Find Officina',!!c.job)}
    }
    if(site){
      const rides=transit.includes(site)&&!busy?'<h3>Free shuttle</h3>'+group(transit.filter(k=>k!==site).map(k=>button('bus-'+k,sites[k].name)).join('')):''
      let body=''
      switch(site){
        case 'garage':
          body=account+row(fleet[v.kind].name,'Body '+Math.ceil(100-v.damage*100)+'%')+
            button('repair','Repair · 15 credits',!v.damage||balance<15)+
            (v.owned?group(['Lagoon','Coral','Honey','Midnight'].map((name,i)=>button('paint-'+i,name)).join('')):'')+
            '<h3>Showroom</h3>'+c.cars.map((a,i)=>{
              const spec=fleet[a.kind]
              return button((a.owned?'get-':'buy-')+i,a.owned?'Retrieve '+spec.name:'Buy '+spec.name+' · '+spec.price,busy||!a.owned&&balance<spec.price)
            }).join('')
          break
        case 'cafe':
          body=paragraph(c.lunch==='lemons'?'Today’s special · Grilled fish with ferry lemons.':c.lunch?'Today’s special · Your catch, grilled with rosemary.':'Anchovies and bread are on the house. The kitchen needs fish from the market.')+
            button('heal',c.health===100?'Full health':'Eat here · Free',c.health===100)
          if(!c.lunch)body+=lunchOptions(busy)
          else if(!c.counter)body+=account+paragraph('Open a takeaway counter for the neighborhood. Carry one free lunch at a time and eat it on foot from the map for full health.')+
            button('counter','Open takeaway · '+counterCost+' credits',balance<counterCost)
          else body+=button('pack',c.packed?'Lunch packed':'Pack lunch · Free',!!c.packed)
          break
        case 'clinic':
          body=paragraph('The clinic treats injuries free of charge.')+
            button('heal','Get treatment',c.health===100)
          break
        case 'police':
          body=paragraph(c.wanted?'Turn yourself in to end the pursuit. Your current job will end.':'The island patrol keeps a record of incidents on the road.')+(c.wanted?button('surrender','Surrender'):'')+button('stats','Read city record')
          break
        case 'ring':
          body=paragraph('Tap Box five times in seven seconds to win 20 credits. Your opponent hits back. A knockout sends you to the clinic.')+button('box','Start bout',busy)
          break
        case 'fort': case 'yard':
          body=paragraph(c.pass?'Your courier pass is valid for the parade ground.':'Restricted military grounds. Entering without a pass brings a patrol. Help Agent Riva at the Federal Bureau to get clearance.')+
            (c.pass?button('job-supply','Deliver supplies · +100',busy):button('pin-bureau','Mark Federal Bureau',busy))
          break
        case 'bureau':body=paragraph('Agent Riva · A ferry manifest went missing between here and the market. Can you bring me a copy?')+button('job-case','Missing manifest · +85',busy);break
        case 'market':body=lunchOptions(busy);break
        case 'pier':body=button('job-fare','Private hire · +45',busy)+button('return','Return to the harbor',!!c.wanted);break
      }
      return {title:sites[site].name,body:body+rides+goBack}
    }
  }
  const offer=site&&c.driving<0&&!c.shuttle&&!c.fight&&cityAction(c)===sites[site].name
  return {title:'Porto Alba',body:account+
    (c.job?row(work[c.job.kind].title,routeGoal(c)!.name)+paragraph(missionHint(c))+
        (collectingLemons(c)?button('direct','Go direct · 55 on delivery'):'')+button('cancel','Cancel job'):
      c.pin?row('Waypoint',sites[c.pin].name)+button('unpin','Clear waypoint'):'')+
    (c.wanted?paragraph(c.reason+' · '+'★'.repeat(c.wanted)+' · Surrender ends the current job.')+button('surrender','Surrender'):'')+
    (c.packed?button('eat',c.health===100?'Lunch packed · Full health':c.wanted||c.fight||c.shuttle?'Lunch packed · Finish activity':c.driving>=0?'Exit car to eat lunch':'Eat packed lunch · Full health',c.health===100||c.driving>=0||!!c.wanted||!!c.shuttle||!!c.fight):'')+
    (offer?button('near',sites[site].name):'')+
    group(button('jobs','Dispatch',busy)+button('places','Waypoints',!!c.job||!!c.shuttle||!!c.fight)+button('stats','City record')+button('tow-info','Tow vehicle',!!c.wanted||!!c.shuttle||!!c.fight))+
    group('<button data-action="atlas">Island map</button><button data-action="challenges">Coast challenges</button>')+
    paragraph('Drive the red Lampo for free. Walk up to a storefront to use its services. The shuttle stops at the ferry, clinic, café, market and bureau.')+
    button('return','Return to the harbor',!!c.wanted||!!c.shuttle||!!c.fight)}
}
