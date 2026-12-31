import {link} from './coastLink'
import {selected as fleetSelection} from './fleet'
import {walks} from './landmarkStops'
import {roadFinish} from './streetSurvey'
import {docks,sights,imperia,person,size,tileKey,type Visit,type XY,type Stop,type District,type Tile} from './imperia'
import {distance} from './motion'

type Ctx=CanvasRenderingContext2D
export function outline(g:Ctx,q:number[]){
  g.beginPath()
  for(let i=0;i<q.length;i+=2)g.lineTo(q[i],q[i+1])
}
export function cartography(g:Ctx,t:Tile|District,detail:boolean){
  const colors:Record<string,string>={green:detail?'#819159':'#627f68',paved:detail?'#cabfae':'#acb8a4',water:'#347990',sand:'#ebd1a2'}
  for(const [kind,path] of t.land){
    outline(g,path);g.fillStyle=colors[kind];g.fill()
  }
  g.lineJoin=g.lineCap='round'
  for(const layer of [2,3,1,0,-1]){
    for(const road of t.roads){
      const [kind,w,,tunnel,q]=road
      if(kind!==Math.max(0,layer))continue
      if(!detail&&kind===1)continue
      outline(g,q)
      g.strokeStyle=kind===2?colors.water:kind===3?'#5b5147':kind===1?'#dfd0ba':
        layer===0?detail?'#aba497':'#546865':detail?'#656768':'#f3ead2'
      g.lineWidth=detail?w+(layer===0?2:0):Math.max(5,w)+(layer===0?4:0)
      if(detail&&kind<=1){
        const f=roadFinish(road)
        if(layer===0){
          g.strokeStyle=f.bridge?'#8a8985':f.dirt?'#947e61':f.shoulder>1?'#c9b9a2':'#918577'
          g.lineWidth=w+f.shoulder
        }else{
          g.strokeStyle=f.dirt?'#a58a61':f.blocks?'#c9b9a2':f.type==='cycleway'?'#ad705e':
            f.type==='steps'?'#948979':kind===1?'#cabfae':f.shade
        }
      }
      if(tunnel&&!detail)g.setLineDash([12,10])
      g.stroke()
      g.setLineDash([])
    }
  }
  if(detail)for(const [,,name,,q] of t.roads){
    if(name!=='Calata Giovanni Battista Cuneo')continue
    g.save()
    g.translate(0,4)
    outline(g,q);g.strokeStyle='#77746e';g.lineWidth=12;g.stroke()
    for(const offset of [-4,0,4]){
      g.save();g.translate(0,offset);outline(g,q)
      g.strokeStyle=offset?'#e7d28f':'#e6e2d5';g.lineWidth=.25
      if(!offset)g.setLineDash([3,5])
      g.stroke();g.restore()
    }
    g.restore()
  }
  if(detail)for(const road of t.roads){
    const [kind,w,,,q]=road
    if(kind!==0||w<4.5)continue
    const f=roadFinish(road)
    if(f.dirt||f.blocks||f.bridge)continue
    // Keep repair seams and tire tracks clipped to the lane, with a stable
    // phase on both sides of streaming boundaries.
    g.save()
    outline(g,q)
    g.lineWidth=w*.52
    g.strokeStyle='rgba(40,37,35,.055)';g.stroke()
    for(let i=2;i<q.length;i+=2){
      const x=q[i-2],z=q[i-1],dx=q[i]-x,dz=q[i+1]-z,len=Math.hypot(dx,dz)
      if(len<12)continue
      g.save();g.translate(x,z);g.rotate(Math.atan2(dz,dx))
      const phase=Math.abs(Math.sin(x*71+z*13))
      for(let d=4+phase*18;d<len-4;d+=37){
        const offset=(phase-.5)*w*.5
        g.fillStyle='rgba(40,38,34,.21)'
        g.fillRect(d-1.6,offset-.8,3.2,1.6)
        g.fillStyle='rgba(95,94,90,.84)'
        g.fillRect(d-1.39,offset-.63,2.77,1.26)
        g.beginPath();g.arc(d,offset,.4,0,Math.PI*2)
        g.fillStyle='#414243';g.fill()
        g.lineWidth=.12;g.strokeStyle='#88827c';g.stroke()
      }
      g.restore()
    }
    g.restore()
  }
  if(detail)for(const road of t.roads){
    const [kind,w,,,q]=road
    const f=roadFinish(road)
    if(f.type==='steps'){
      outline(g,q);g.strokeStyle='#d5ccba';g.lineWidth=w;g.setLineDash([.18,.36]);g.lineCap='butt';g.stroke()
      g.setLineDash([]);g.lineCap='round'
    }
    if(kind!==0||!f.center)continue
    outline(g,q)
    g.lineWidth=.29;g.strokeStyle='#eee4c5';g.setLineDash([3.2,4.6]);g.stroke();g.setLineDash([])
  }
}
let base:HTMLCanvasElement|undefined
function background(){
  if(base)return base
  const canvas=base=document.createElement('canvas')
  canvas.width=4000;canvas.height=3000
  const g=canvas.getContext('2d')!
  g.scale(.1,.1);g.translate(23040,16000)
  outline(g,imperia.data.boundary)
  g.fillStyle='#77947a';g.fill();g.clip()
  cartography(g,imperia.data,false)
  g.fillStyle='#455a57'
  for(const b of imperia.data.buildings){outline(g,b[2]);g.fill()}
  return canvas
}
// Cache only the local map around the HUD. Build the region atlas on demand.
let mini:HTMLCanvasElement|undefined,mx=Infinity,mz=Infinity
function localMap(p:XY){
  const i=Math.floor(p.x/size),j=Math.floor(p.z/size)
  if(mini&&mx===i&&mz===j)return mini
  mx=i;mz=j
  const canvas=mini??=document.createElement('canvas')
  canvas.width=canvas.height=size*3
  const g=canvas.getContext('2d')!
  g.translate(size-i*size,size-j*size)
  g.fillStyle='#1b5369';outline(g,imperia.sea);g.fill()
  outline(g,imperia.data.boundary);g.fillStyle='#77947a';g.fill();g.clip()
  const buildings=new Set<District['buildings'][number]>()
  const land=new Set<District['land'][number]>()
  for(let u=i-1;u<=i+1;u++)for(let w=j-1;w<=j+1;w++){
    const tile=imperia.tiles.get(u*1000+w)
    if(!tile)continue
    for(const b of tile.buildings)buildings.add(b)
    for(const l of tile.land)land.add(l)
  }
  cartography(g,{land:[...land],roads:[],buildings:[],trees:[]},false)
  g.fillStyle='#455a57'
  for(const b of buildings){outline(g,b[2]);g.fill()}
  return canvas
}
let cached:{goal:XY,from:XY,path:XY[]}|undefined
export function traceVisit(v:Visit){
  const p=person(v)
  if(!v.goal)return []
  const f=fleetSelection(v)
  if(f?.air||f?.boat||v.career?.album?.trial||!v.driving)return [p,v.goal]
  if(!cached||cached.goal!==v.goal||distance(p,cached.from)>12)
    cached={goal:v.goal,from:{...p},path:imperia.route(p,v.goal)}
  return cached.path
}
type MapView=XY&{span:number}
let hudKey=''
export function renderMap(canvas:HTMLCanvasElement,v:Visit,view?:MapView,selected?:Stop){
  const p=person(v)
  if(!view){
    const patrol=v.career?.patrol
    const key=[
      link.session?.peer?.patrol?.x,link.session?.peer?.patrol?.z,
      link.guest?Math.round(link.guest.x)+','+Math.round(link.guest.z):'',
      v.town?.responders.map(a=>Math.round(a.x)+','+Math.round(a.z)).join('/'),
      Math.round(p.x*4),Math.round(p.z*4),Math.round(p.heading*100),
      v.driving?1:0,v.vehicle??'',
      v.goal?Math.round(v.goal.x)+','+Math.round(v.goal.z):'',
      patrol?Math.round(patrol.car.x)+','+Math.round(patrol.car.z):'',
      v.car?Math.round(v.car.x)+','+Math.round(v.car.z):''
    ].join('|')
    if(key===hudKey&&canvas.width===360&&canvas.height===360)return
    hudKey=key
  }
  const n=view?800:360,g=canvas.getContext('2d')!
  if(canvas.width!==n||canvas.height!==n)canvas.width=canvas.height=n
  const center=view??p,scale=n/(view?.span??(v.driving?270:156))
  const x=(a:number)=>(a-center.x)*scale,z=(a:number)=>(a-center.z)*scale
  g.clearRect(0,0,n,n);g.save();g.translate(n/2,n/2)
  if(!view){g.beginPath();g.arc(0,0,176,0,2*Math.PI);g.lineWidth=7;g.strokeStyle='#f6edd6';g.stroke();g.clip()}
  g.fillStyle='#465847';g.fillRect(-n/2,-n/2,n,n)
  if(view){
    g.save();g.scale(scale,scale);g.translate(-center.x,-center.z)
    outline(g,imperia.sea);g.fillStyle='#1b5369';g.fill();g.restore()
  }
  if(view)g.drawImage(background(),x(-23040),z(-16000),40000*scale,30000*scale)
  if(!view){
    const patch=localMap(p)
    g.drawImage(patch,x((mx-1)*size),z((mz-1)*size),size*3*scale,size*3*scale)
    // Draw crisp local road centerlines over the coarse 4 m/px atlas on the HUD minimap.
    g.save();g.scale(scale,scale);g.translate(-center.x,-center.z);g.lineCap=g.lineJoin='round'
    const tx=Math.floor(center.x/size),tz=Math.floor(center.z/size),seen=new Set<object>()
    for(let i=tx-1;i<=tx+1;i++)for(let j=tz-1;j<=tz+1;j++){
      for(const road of imperia.tiles.get(i*1000+j)?.roads??[]){
        if(seen.has(road))continue
        seen.add(road)
        const [kind,w,,,q]=road
        if(kind>1)continue
        outline(g,q)
        g.strokeStyle=kind===1?'#dfd0ba':'#f3ead2'
        g.lineWidth=kind===1?Math.max(1.5,w):Math.max(3,w)
        g.stroke()
      }
    }
    g.restore()
  }
  const path=traceVisit(v)
  g.lineJoin='round'
  if(path.length){
    g.beginPath()
    for(const a of path)g.lineTo(x(a.x),z(a.z))
    g.lineWidth=15;g.strokeStyle='#19323a';g.stroke();g.lineWidth=8;g.strokeStyle='#ffbe49';g.stroke()
  }
  const label=(title:string,u:number,w:number)=>{
    g.font='bold 27px system-ui';g.textAlign='center';g.lineWidth=7;g.strokeStyle='#153645';g.strokeText(title,u,w)
    g.fillStyle='#fff4db';g.fillText(title,u,w)
  }
  if(view){
    const used:number[][]=[[x(p.x),z(p.z),24],[367,-352,14]]
    const pin=selected??v.goal
    if(pin)used.push([x(pin.x),z(pin.z),24])
    for(const [name,a,b] of [...imperia.data.places].sort((a,b)=>+['Oneglia','Porto Maurizio'].includes(b[0])-+['Oneglia','Porto Maurizio'].includes(a[0]))){
      const u=x(a),w=z(b),half=name.length*7.7
      if(Math.abs(u)+half>392||Math.abs(w)>370||used.some(([i,j,r])=>Math.abs(u-i)<half+r+12&&Math.abs(w-j)<40))continue
      label(name,u,w);used.push([u,w,half])
    }
  }
  function mark(a:XY,color:string){
    const u=x(a.x),w=z(a.z),k=view?1:Math.min(1,145/(Math.hypot(u,w)||1))
    g.save();g.translate(u*k,w*k);g.rotate(Math.PI/4);g.fillStyle='#102938';g.fillRect(-18,-18,36,36)
    g.fillStyle=color;g.fillRect(-13,-13,26,26);g.restore()
  }
  if(fleetSelection(v)?.boat)for(const dock of docks)mark(dock,'#72eee0')
  if(v.town?.parked)mark(v.town.parked,'#7db1fa')
  if(v.town?.block)mark(v.town.block,'#ff553a')
  if(link.guest){
    mark(link.guest,'#de9dff')
    const peer=link.session?.peer
    for(const a of [peer?.patrol,peer?.block,peer?.backup])if(a)mark(a,'#ff7468')
  }
  for(const a of v.town?.responders??[])mark(a,a.kind==='backup'?'#ff6462':'#c6f594')
  if(v.career?.patrol)mark(v.career.patrol.car,'#f15650')
  if(!v.driving)mark(v.car,'#72eee0')
  if(selected||v.goal)mark((selected??v.goal)!,'#ffb839')
  label('N',view?367:0,view?-352:-138)
  g.translate(x(p.x),z(p.z));g.rotate(p.heading)
  g.beginPath();g.moveTo(0,-24);g.lineTo(17,17);g.lineTo(0,10);g.lineTo(-17,17);g.closePath()
  g.strokeStyle='#102938';g.lineWidth=9;g.stroke();g.fillStyle='#fff4db';g.fill();g.restore()
}

const btn=(key:string,name:string)=>'<button data-imp="'+key+'">'+name+'</button>'
export const mapBody='<div class="imp-map"><canvas aria-label="Imperia, north up. Drag to pan or tap a road."></canvas>'+
  '<div>'+btn('plus','Zoom in')+btn('minus','Zoom out')+btn('here','Locate')+btn('coast','Riviera')+'</div></div>'+
  '<div class="imp-pick"><strong aria-live="polite"></strong><div class="options">'+btn('set','Route here')+btn('go','Travel here')+'</div></div>'+
  '<input type="search" aria-label="Find a street, landmark or village" placeholder="Sanremo, Alassio, street or landmark" maxlength="70"><div class="imp-results options"></div>'+
  '<p>Tap the map or search. Walking stops park your car on a nearby road. Routes are for play only.</p>'+
  '<p class="imp-credit">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · <a href="./imperia.bin" download>ODbL data</a> · <a href="./riviera.bin" download>Coast</a> · <a href="./imperia-credits.txt" target="_blank" rel="noopener">Photos &amp; terrain</a></p>'
export function mapEvents(menu:HTMLElement,v:Visit,done:(to:Stop,go:boolean)=>void){
  const canvas=menu.querySelector('canvas')!,field=menu.querySelector('input')!,title=menu.querySelector('strong')!
  const results=menu.querySelector<HTMLElement>('.imp-results')!
  let view={x:person(v).x,z:person(v).z,span:11000},selected=v.goal??sightsNear()
  function sightsNear(){
    const p=person(v)
    return sights.reduce((a,b)=>distance(a,p)<distance(b,p)?a:b)
  }
  function draw(){
    title.textContent=selected.name+' · '+Math.round(distance(person(v),selected))+' m'+(walks[selected.name]?' · On foot':'')
    renderMap(canvas,v,view,selected)
  }
  const focus=(a:XY,span=1450)=>{view={x:a.x,z:a.z,span};draw()}
  const normalize=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,'').trim()
  function search(){
    results.replaceChildren()
    const term=normalize(field.value).replace(/^via cascione/, 'via felice cascione').replace(/^piazza della chiesa/, 'piazza chiesa')
    for(const a of imperia.places.filter(p=>normalize(p.name).includes(term.replace(/^basilica/, 'collegiata'))).slice(0,term?12:sights.length+22)){
      const button=document.createElement('button');button.textContent=a.name
      button.onclick=()=>{selected=a;focus(a);field.blur();canvas.scrollIntoView({block:'center'})}
      results.append(button)
    }
    if(!results.childElementCount)results.textContent='No matches. Try part of the name.'
  }
  field.oninput=search
  for(const b of menu.querySelectorAll<HTMLButtonElement>('[data-imp]'))b.onclick=()=>{
    switch(b.dataset.imp){
      case 'plus':focus(view,Math.max(180,view.span/2));break
      case 'minus':focus(view,Math.min(44000,view.span*2));break
      case 'coast':focus({x:-3600,z:-1800},41000);break
      case 'here':focus(person(v),700);break
      case 'go':case 'set':done(selected,b.dataset.imp==='go')
    }
  }
  let drag:{x:number,y:number,view:MapView}|undefined
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,view}}
  canvas.onpointermove=e=>{
    if(!drag)return
    const ratio=view.span/canvas.clientWidth
    focus({x:drag.view.x+(drag.x-e.clientX)*ratio,z:drag.view.z+(drag.y-e.clientY)*ratio},view.span)
  }
  canvas.onpointercancel=()=>{drag=undefined}
  canvas.onpointerup=e=>{
    if(drag&&Math.hypot(drag.x-e.clientX,drag.y-e.clientY)<6){
      const r=canvas.getBoundingClientRect()
      const a=imperia.street({x:view.x+((e.clientX-r.left)/r.width-.5)*view.span,z:view.z+((e.clientY-r.top)/r.height-.5)*view.span},true)
      selected={x:a.x,z:a.z,name:a.name||'Road pin'};draw()
    }
    drag=undefined
  }
  search();draw()
}
