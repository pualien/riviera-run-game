import {danteDoors} from './dante'
import {blocks} from './calata'
import type {Visit,XY} from './imperia'

export const venues={
  gelato:{name:'Gelateria del Sole',staff:'Marta',menu:[
    {id:'pistacchio',label:'Pistacchio',price:3},{id:'fragola',label:'Fragola',price:3},{id:'water',label:'Acqua',price:0}
  ]},
  market:{name:'Emporio ligure',staff:'Dario',menu:[
    {id:'supplies',label:'Picnic basket · 3 meals',price:10},{id:'water',label:'Acqua',price:0}
  ]},
  coffee:{name:'Caffè Dante',staff:'Elsa',menu:[
    {id:'espresso',label:'Espresso',price:1},{id:'cornetto',label:'Cornetto',price:2},{id:'water',label:'Acqua',price:0}
  ]},
  books:{name:'Libreria',staff:'Ada',menu:[
    {id:'map',label:'Carta di Oneglia',price:2},{id:'book',label:'Racconti liguri',price:6}
  ]},
  home:{name:'Casa dei portici',staff:'',menu:[] as {id:string,label:string,price:number}[]},
  bakery:{name:'Focacceria',block:10,staff:'Rosa',menu:[
    {id:'focaccia',label:'Focaccia ligure',price:3},
    {id:'olive',label:'Focaccia alle olive',price:4},
    {id:'water',label:'Acqua',price:0}
  ]},
  trattoria:{name:'Trattoria del Pescatore',block:11,staff:'Bruno',menu:[
    {id:'trofie',label:'Trofie al pesto',price:8},
    {id:'pasta',label:'Pasta al pomodoro',price:7},
    {id:'water',label:'Acqua',price:0}
  ]}
}
export type Venue=keyof typeof venues
export type Room=XY&{shop?:Venue,served?:string}
export const atCounter=(room:Room)=>room.shop!=='home'&&room.z<=0&&Math.abs(room.x)<1.9
export function entrance(p:XY){
  if(p.x<2411)for(const id of ['coffee','books','home','gelato','market'] as const){
    const q=danteDoors[id]
    if(Math.hypot(p.x-q.x,p.z-q.z)<1.02)return id
  }
  if(p.x<2613||p.x>2630||p.z<1367||p.z>1371)return
  for(const shop of ['bakery','trattoria'] as const){
    const [a,b,c,d]=blocks[venues[shop].block]
    const x=p.x-(a+c)/2,z=p.z-(b+d)/2
    if(z>1&&z<3.12&&Math.abs(x+z*(d-b)/(c-a))<1.24)return shop
  }
}
export function order(v:Visit,id:string){
  const c=v.career,room=c?.room
  if(!c||!room?.shop||!atCounter(room)||room.served)return
  const item=venues[room.shop].menu.find(a=>a.id===id)
  if(!item||c.cash<item.price)return
  c.cash-=item.price
  room.served=item.id
  return item
}
