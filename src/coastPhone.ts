import {link} from './coastLink'
import {career,conditions,depot,damage} from './imperiaCareer'
import {town,nearestStop,stops,harbour,fuel,powered} from './neighbourhood'
import {person,type Visit} from './imperia'
import {distance} from './motion'

const action=(key:string,name:string,disabled=false)=>'<button data-action="im-'+key+'"'+(disabled?' disabled':'')+'>'+name+'</button>'
export function phone(v:Visit,tab:string){
  const t=town(v),c=career(v),here=nearestStop(v)
  const app=(id:string,label:string)=>action('phone-'+id,label)
  const buy=(id:string,label:string,price=0,disabled=false)=>action('town-'+id,label+(price?' · €'+price:''),disabled||c.cash<price)
  const bar='<div class="phone-bar"><b>RIVIERA</b><span>'+conditions(v.tick).time+'</span><b>€'+c.cash+'</b></div>'
  let title='Phone',body=''
  if(tab==='bank'){
    title='Bank'
    const joint=link.session
    body=(joint?'<h3 id="joint-balance">Shared session · €'+joint.balance+'</h3><p id="joint-friend">Friend · €'+(joint.peer?.cash??0)+' cash · €'+(joint.peer?.bank??0)+' bank</p>'+
      action('joint-in','Share up to €50',!c.cash)+action('joint-out','Take up to €50',!joint.balance):'')+'<h3>Balance · €'+t.bank+'</h3><p>Transfers move up to €50 at a time. Fines come out of cash.</p>'+
      buy('deposit','Deposit',0,!c.cash)+buy('withdraw','Withdraw',0,!t.bank)+
      (t.letAt===undefined?buy('property','Buy marina flat',200):'<p>Marina flat · €45 rent every 24 game hours.</p>')
  }else if(tab==='life'){
    title='Daily life'
    body='<p>Food '+Math.ceil(t.hunger)+'% · Water '+Math.ceil(t.thirst)+'% · Rest '+Math.ceil(t.sleep)+'%</p>'+
      (t.meals?buy('picnic','Picnic · '+t.meals+' meals left'):'')+buy('food','Panino & water',5)+buy('medic','Call ambulance on foot',10,v.driving||(v.condition?.health??100)>=100)+
      buy('workout','Street workout',0,v.driving||v.tick<(t.training??0))+
      buy('fish',t.fishing===undefined?'Cast line':'Reel in',0,v.driving||!harbour(v))+
      '<p>Stop on foot near the marina or Calata Cuneo to fish. Use E when a fish bites. Caught '+(t.catch??0)+'.</p>'+
      '<p>Sleep at Casa dei portici. Exercise builds respect. Current respect '+t.respect+'.</p>'
  }else if(tab==='auto'){
    title='Roadside'
    body='<p>Fuel '+Math.ceil(fuel(v))+'% · '+(t.puncture===(v.vehicle??'lampo')?'Flat tyre · Visit a garage':'Tyres OK')+' · Heat '+Math.round(t.heat?.[v.vehicle??'lampo']??0)+'%'+'</p>'+
      buy('fuel',depot(v)?'Fill up free':'Fuel delivery',depot(v)?0:10,!powered(v)||fuel(v)>=100||Math.abs(v.car.speed)>.2)+
      (damage(v)>=95?buy('tow','Emergency repair · up to €30'):'')+
      buy('tune','Sport gearing at garage',60,!depot(v)||!powered(v)||t.upgrades.includes(v.vehicle??'lampo'))+
      action('depot','Route to garage')+action('fleet','Vehicles')
  }else if(tab==='bus'){
    title='Coastal bus'
    body='<p>Board on foot within 18 m of a stop. Press E to leave early.</p>'+stops.map((stop,i)=>
      (here!==i&&here>=0&&!v.driving?buy('bus-'+i,'Ride to '+stop.name):action('stop-'+i,stop.name+' · '+Math.round(distance(stop,person(v)))+' m',i===here&&!v.driving))).join('')
  }else if(tab==='link'){
    title='Two players'
    body='<p id="link-state">'+link.status+'</p>'+
      (link.connected?action('wave','Wave')+action('meet','Route to friend'):(
        '<p>Direct connection for trusted friends on a reachable network. Session only. Both players see balances, police, combat and traffic. Friendly fire is on. Disconnecting restores your solo save. Codes contain network details. Share privately.</p>'+
        action('link-host','1 · Create invite')+
        '<textarea id="link-output" readonly aria-label="Your code" placeholder="Your invite or reply"></textarea>'+
        action('link-copy','Copy your code')+
        '<textarea id="link-input" maxlength="30000" aria-label="Friend code" placeholder="Paste their invite or reply"></textarea>'+
        action('link-join','2 · Join and send reply')+action('link-finish','3 · Host accepts reply')))+
        action('link-close','Disconnect')
  }else{
    body='<div class="phone-apps">'+app('bank','Bank')+app('life','Daily life')+app('auto','Roadside')+
      app('bus','Bus')+action('map','Map')+app('link','Two players')+
      action('work','City')+action('time','Weather')+'</div>'+
      '<p>Contacts '+Object.keys(t.friends).length+' · Respect '+t.respect+'</p>'
  }
  return {title,body:'<div class="phone">'+bar+body+(tab?app('','Back to phone'):'')+'</div><button data-action="resume">Resume</button>'}
}

export function linkPage(){
  const output=document.querySelector<HTMLTextAreaElement>('#link-output')
  if(output)output.value=link.code
  const state=document.getElementById('link-state')
  if(!state)return
  const timer=setInterval(()=>{
    if(!state.isConnected){clearInterval(timer);return}
    if(!state.dataset.error){
      const friend=link.session?.peer
      state.textContent=link.status+(friend?' · Friend HP '+Math.ceil(friend.health)+' · Armour '+friend.armour+' · Wanted '+friend.wanted+' · Shared €'+link.session!.balance:'')
    }
    if(link.connected&&output&&output.isConnected){
      state.closest('.phone')!.querySelectorAll('button,textarea').forEach(e=>e.remove())
      state.insertAdjacentHTML('afterend',action('wave','Wave')+action('meet','Route to friend')+action('link-close','Disconnect')+action('phone-','Back to phone'))
    }
    if(output&&output.value!==link.code)output.value=link.code
  },300)
}
export async function connect(key:string){
  const output=document.querySelector<HTMLTextAreaElement>('#link-output')
  const input=document.querySelector<HTMLTextAreaElement>('#link-input')
  const state=document.getElementById('link-state')
  if(!state)return
  delete state.dataset.error
  if(key==='close'){link.close();return}
  if(!output||!input)return
  try{
    if(key==='copy'){
      output.select()
      if(output.value)await navigator.clipboard.writeText(output.value)
    }else if(key==='host'||key==='join'||key==='finish'){
      await link.negotiate(key,input.value.trim())
      output.value=link.code
    }
  }catch{
    state.dataset.error='1'
    state.textContent=key==='copy'?'Copy the selected code manually.':'Connection failed. Check the code and network.'
  }
}

export function watchBank(){
  const balance=document.getElementById('joint-balance')
  const friend=document.getElementById('joint-friend')
  const take=document.querySelector<HTMLButtonElement>('[data-action="im-joint-out"]')
  if(!balance||!take||!friend)return
  const timer=setInterval(()=>{
    if(!balance.isConnected){clearInterval(timer);return}
    const pair=link.session
    take.disabled=!pair?.balance
    balance.textContent=pair?'Shared session · €'+pair.balance:'Disconnected'
    friend.textContent=pair?.peer?'Friend · €'+pair.peer.cash+' cash · €'+pair.peer.bank+' bank':''
  },300)
}
