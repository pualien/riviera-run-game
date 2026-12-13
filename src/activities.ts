import type {State} from './types'
import {Journal} from './save'
import {resumeContract} from './expansion'
import {shore} from './shore'
import {contracts,contractAction,advanceJob,project,type Work,type Outfit,free,accept,deliver,localOffer,jobGoal,marketOpen,quote,returned,shop,stock,buy,has,helped,marquee,type Card,type Item} from './life'
import {nearest} from './roads'

export type Preview={card?:Card,item?:Item,dusk?:boolean}
export type Page={title:string,body:string,preview?:boolean,live?:boolean}
type Host={
  garage:(action:string)=>string,state:()=>State,balance:()=>number,blocked:()=>boolean,rest:()=>boolean,
  page:(page:Page)=>void,resume:(msg:string,save:boolean)=>void,preview:(p?:Preview)=>void,slot:number
}
const btn=(key:string,label:string,disabled=false)=>'<button data-action="life-'+key+'" '+(disabled?'disabled':'')+'>'+label+'</button>'
const p=(str:string)=>'<p>'+str+'</p>'
const row=(l:string,r:string|number)=>'<div class="record">'+l+'<b>'+r+'</b></div>'
const period=(dusk:boolean)=>dusk?'Dusk':'Golden hour'
export class Activities{
  constructor(private host:Host){}
  private card?:Card
  private item?:Item
  private dusk=false
  private code=''
  private say(title:string,body:string,preview=false,live=false){
    this.host.page({title,body,preview,live})
  }
  private finish(message='',save=false){
    this.host.preview()
    this.host.resume(message,save)
  }
  private async profiles(){
    const html=await Promise.all([1,2,3].map(async slot=>{
      const db=new Journal(slot)
      try{
        const s=await db.restore()
        const zone=s?nearest(s.foot.x,s.foot.z).road:''
        const when=db.savedAt?new Date(db.savedAt).toLocaleString():''
        const tag='Profile '+slot+(this.host.slot===slot?' · Selected':'')
        const text=s?zone+' · '+s.phase+' · '+db.profile.balance+' credits':'New courier'
        return btn('slot-'+slot,tag)+p(text+' '+when+(db.recovered?' · Recovered':''))
      }catch{return p('Profile '+slot+' · Unavailable, save retained')}
      finally{db.close()}
    }))
    if(this.code==='profiles')this.say('Select profile',html.join(''))
  }
  adjust(dx:number,dy:number){
    if(!this.card||!['card','replace'].includes(this.code))return
    this.card.yaw+=dx
    this.card.tilt=Math.min(.94,Math.max(-.72,this.card.tilt+dy))
    this.host.preview({card:this.card})
  }
  clear(){this.code='';this.card=undefined;this.item=undefined;this.host.preview()}
  act(key:string){
    const h=this.host,s=h.state(),l=s.life,r=s.receipt,money=h.balance()
    this.code=key
    if(key==='profiles'){void this.profiles();return}
    if(key.startsWith('slot-')){
      const n=Number(key.slice(5))
      this.say('Profile '+n,p('Continue with this local profile? Each courier keeps separate progress.')+btn('use-'+n,'Use profile '+n))
      return
    }
    if(key.startsWith('use-')){
      try{localStorage.setItem('last-ferry/slot',key.slice(4));location.reload()}
      catch{this.say('Profiles',p('Storage is unavailable. Your current save is unchanged.'))}
      return
    }
    if(h.blocked()&&key!=='guide'){this.say('Save pending',p('Return to Pause and retry the save before starting another activity.'));return}
    if(key==='near')key=contractAction(s)||localOffer(s)
    if(key===contractAction(s)&&key){this.finish(advanceJob(s),true);return}
    if(key==='Community jobs'||key==='Boathouse desk'){
      const owned=has(l,'boathouse')
      const choices=(Object.keys(contracts) as Array<keyof typeof contracts>).map(k=>{
        if(k==='circuit'&&!owned)return ''
        const job=contracts[k]
        const needsVan=k==='circuit'&&l.vehicle!=='van'
        return p(job.pickup+' → '+job.to+' · '+(k==='circuit'?'2 drops':'1 drop'))+
          (needsVan?btn('retrieve-van','Retrieve van for circuit · Free',!free(s)):btn('job-'+k,job.title+' · +'+job.pay,!free(s)))
      }).join('')
      const count=l.entries.filter(e=>e.kind==='circuit').length
      const earned=l.entries.reduce((n,e)=>n+Math.max(0,e.amount),0)
      this.say(key,row('Balance',money)+row('Service income',earned)+row('Circuits',count)+
        (l.job?p(jobGoal(s))+btn('cancel','Cancel job'):'')+choices+
        (owned?(project(l)===2?p('The outdoor screen is open at dusk.'):this.purchase(project(l)?'cinema':'lights')):this.purchase('boathouse')))
      return
    }
    if(key.startsWith('job-')){
      const ok=accept(s,key.slice(4) as Work)
      this.finish(ok?jobGoal(s):'Finish your current work first',ok);return
    }
    if(key==='Garage'){
      this.say('Garage',row('Balance',money)+(!has(l,'boathouse')?this.purchase('boathouse'):
        p('Retrieve one vehicle in the clear bay. Practice through all five gates for a clean time.')+
        btn('retrieve-van','Retrieve van · Free',!free(s))+
        (has(l,'trike')?btn('retrieve-trike','Retrieve cargo trike',!free(s))+this.purchase('trikePaint'):
          btn('trial','Try the trike · Free',!free(s))+this.purchase('trike'))+
        btn('practice','Practice · '+l.vehicle,!free(s))))
      return
    }
    if(key.startsWith('retrieve-')||key==='trial'||key==='practice'){
      this.finish(h.garage(key.replace('retrieve-','')),true);return
    }
    if(key==='Outdoor cinema'){
      this.say('Cinema by the sea',p(project(l)===2?s.dusk?'Now playing · Over the bay':'The show begins at dusk.':'Visit the boathouse desk to restore the promenade lights and screen.')+
        btn('rest','Rest at the beach',!free(s)))
      return
    }
    if(key==='Try on jackets'){this.say('Sartoria',row('Balance',money)+this.wardrobe(true));return}
    if(key.startsWith('wear-')){
      const look=key.slice(5) as Outfit
      if(look==='rust'||has(l,look))l.outfit=look
      this.finish('Outfit saved',true);return
    }
    if(key.startsWith('patch-')){
      const patch=key.slice(6)
      l.patch=patch==='driver'||patch==='swim'?patch:''
      this.finish('Jacket updated',true);return
    }
    if(key==='resume-contract'){const ok=resumeContract(s);this.finish(ok?jobGoal(s):'Restore the shoreline pack and reopen first',ok);return}
    if(key==='Speak to Lina'){
      l.met=true
      this.say('Lina · Print stall',p(helped(l)?'They asked for another run! Could you carry my new program?':'Will you take my program card to the screening?')+
        p('Clock keeps running · same pay <b id="offer-clock"></b>')+btn('carry','Carry the card')+btn('decline','Decline this trip'),false,true)
    }else if(key==='carry'||key==='decline'){
      if(localOffer(s)!=='Speak to Lina')return this.finish()
      l.decision=key==='carry'?'accepted':'declined'
      this.finish(key==='carry'?'Program attached to reel':'Lina · Another time, then.',true)
    }else if(key==='Visit Lina'){
      l.met=true
      this.say('Lina',p(!marketOpen(s)?'Closed for the evening. Leave crates in the drop box.':helped(l)?'I saw my name on the poster. Thank you!':'I print the programs for the island cinema.')+row('Market stock',stock(l)+' / 4'))
    }else if(key==='order'){
      l.inspected=true
      this.say('Teo’s order',p('Take one crate to Lina’s stall by the workshop. The drop box stays open all night.')+
        row('Market stock',stock(l)+' / 4')+row('Payment',quote(l)+' credits')+btn('accept','Accept & collect',!free(s)||returned(s))+btn('leave','Leave order'))
    }else if(key==='accept'){
      this.finish(accept(s,'return')?'Crate collected · return to Lina':'Finish your current trip first',true)
    }else if(key==='leave')this.finish('',true)
    else if(key==='Deliver crate'){
      const pay=l.job?.pay
      if(localOffer(s)===key&&deliver(s))this.finish('Crate delivered · +'+pay,true)
    }else if(key==='cancel')this.say('Cancel this job?',p('Release the cargo and give up this payment. Your reel delivery stays on record.')+btn('drop','Cancel job'))
    else if(key==='drop'){l.job=null;l.suspended=null;this.finish('Job cancelled',true)}
    else if(key==='Café table'){
      const delivery=s.programs?.delivered?p(s.programs.helped?'Thanks for loading the programs. Take one!':'Fresh programs from the ferry office.'):''
      this.say('Caffè Stella',p(helped(l)?'Lina · That’s my new print in the window. Save me a seat tonight!':r?.onTime?'Teo · We made the sailing. Meet me at the courtyard tonight.':'Teo · I’ve kept your reel safe for the morning.')+delivery+btn('rest','Rest at the café',!free(s)))
    }else if(key==='rest'){
      this.say('Rest here?',p('Advance the harbor to '+period(!s.dusk)+'. No charge. Your delivery record stays as it is.')+btn('sleep','Rest until '+period(!s.dusk),!free(s)))
    }else if(key==='sleep'){
      if(h.rest())this.finish(period(s.dusk)+' · Rested',true)
      else this.finish('Finish your job and park first')
    }else if(key==='invite'){
      l.invited=true
      this.say('Under the new lights',p('Lina · I kept the first two seats.')+p('Teo · I’ll bring the reel after the last boat.')+btn('leave','Skip · Invitations sent'))
    }else if(key==='Workshop'){
      const next:Item=marquee(l)?'letters':'frame'
      this.say('Projection workshop',p(marquee(l)===2?'The marquee shines over the harbor.':'Restore the cinema sign above the workshop.')+
        row('Balance',money)+this.purchase('paint')+this.purchase(next)+(marquee(l)===2&&!l.invited?btn('invite','Invite Lina & Teo'):'')+this.wardrobe(false)+this.cards())
    }else if(key.startsWith('preview-')||key==='toggle'){
      if(key!=='toggle'){this.item=key.slice(8) as Item;this.dusk=['cinema','lights','letters'].includes(this.item)||s.dusk}
      else this.dusk=!this.dusk
      const item=this.item!,product=shop[item],left=money-product.price
      h.preview({item,dusk:this.dusk})
      this.say(product.title,p(money+' − '+product.price+' = '+left+' credits')+btn('toggle','View at '+period(!this.dusk))+
        btn('buy',left<0?'Need '+(-left)+' more credits':'Confirm purchase',left<0||has(l,item)),true)
    }else if(key==='buy'&&this.item){
      const ok=buy(l,this.item,money)
      if(ok&&(this.item==='marine'||this.item==='lemon'))l.outfit=this.item
      this.finish(ok?shop[this.item].title+' · Purchased':'Purchase unavailable',ok)
    }else if(key==='Frame postcard'||key==='Tern postcard'){
      this.card={x:s.foot.x,y:s.foot.y+1.66,z:s.foot.z,yaw:key==='Tern postcard'?-1.98:1.88,tilt:key==='Tern postcard'?-.12:.025,fov:57,dusk:s.dusk}
      this.act('card')
    }else if(key==='card'&&this.card){
      h.preview({card:this.card})
      this.say(period(this.card.dusk),p('Drag or use arrows. Only the camera position stays on this device.')+btn('keep','Keep postcard'),true)
    }else if(key==='keep'&&this.card){
      if(l.cards[period(this.card.dusk)]){this.code='replace';this.say('Replace postcard?',btn('replace','Replace saved view'),true)}
      else this.act('replace')
    }else if(key==='replace'&&this.card){
      l.cards[period(this.card.dusk)]={...this.card}
      this.finish('Postcard saved',true)
    }else if(key.startsWith('view-')){
      const card=l.cards[key.slice(5)]
      if(card){h.preview({card});this.say('From the harbor',p(period(card.dusk)+' · Saved view'),true)}
    }else if(key==='guide'){
      const h=s.shore,score=(n:number)=>n?(n/60).toFixed(1)+' s':'—'
      this.say('Harbor journal',
        (l.suspended?p('Contract paused · '+l.suspended.kind)+btn('resume-contract','Resume contract',s.shore.enabled===false)+btn('cancel','Cancel job'):'')+
        (s.shore.enabled===false?p('Shoreline unavailable. Retry the offline download and reopen.'):'')+
        '<h3>People</h3>'+p('Lina · '+helped(l)+' programs delivered'+(l.invited?' · Screening invitation sent':''))+
        '<h3>Places</h3>'+row('Marquee',['Unrestored','Frame repaired','Lit'][marquee(l)])+row('Market stock',stock(l)+' / 4')+this.cards()+
        row('Boathouse',has(l,'boathouse')?'Open':'Public board')+row('Terns',h.terns?'Found':'Lookout')+
        '<h3>Personal bests</h3>'+row('Buoy swim',score(h.swimBest))+row('Van course',score(h.vanBest))+row('Trike course',score(h.trikeBest))+
        '<h3>Work</h3>'+p(l.job?jobGoal(s):s.phase==='outbound'?'Take the reel to the ferry. Lina’s print stall is on the left outside the workshop.':'Read the ferry poster for a crate order. Visit the café on Workshop Road to rest.')+
        (l.job?btn('cancel','Cancel job'):'')+
        (!l.dismissed?p(s.shore.enabled===false?'The Cove is closed. Restore the offline pack to reopen the shoreline.':'Reach the Cove through the Market arch, by free shuttle or by launch from the pier beside the shuttle. Find contracts at the boathouse board.')+btn('dismiss','Hide suggestion'):''))
    }else if(key==='dismiss'){l.dismissed=true;this.finish('',true)}
    else this.finish()
  }
  private wardrobe(store:boolean){
    const s=this.host.state(),l=s.life,h=s.shore
    return '<h3>Wardrobe</h3>'+btn('wear-rust','Rust canvas · Free',l.outfit==='rust')+
      (['marine','lemon'] as const).map(item=>has(l,item)?btn('wear-'+item,shop[item].title,l.outfit===item):store?this.purchase(item):'').join('')+
      (h.swimBest?btn('patch-swim','Wear buoy patch'):'')+
      (h.vanBest||h.trikeBest?btn('patch-driver','Wear driver patch'):'')+
      (l.patch?btn('patch-none','Remove patch'):'')
  }
  private cards(){return Object.keys(this.host.state().life.cards).map(t=>btn('view-'+t,'Postcard · '+t)).join('')}
  private purchase(item:Item){
    const owned=has(this.host.state().life,item)
    return btn('preview-'+item,shop[item].title+' · '+(owned?'Owned':shop[item].price),owned)
  }
}
