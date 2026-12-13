import {pendingLetter} from './letters'
import {freshLife,type Entry as Trade} from './life'
import type { State, Receipt } from './types'

export type Profile = {balance:number,best:Partial<Record<string,number>>,stamps:string[]}
type Snapshot = {version:1,revision:number,state:State}
type Entry = {snapshot:Snapshot,checksum:number}

function checksum(value:unknown){
  const json=JSON.stringify(value)
  let sum=2166136261
  for(let i=0;i<json.length;i++) sum=Math.imul(sum^json.charCodeAt(i),16777619)
  return sum>>>0
}
function valid(value:Entry|undefined):value is Entry {
  const snapshot=value?.snapshot
  return !!snapshot && snapshot.version===1 && snapshot.state?.id!=null &&
    Number.isSafeInteger(snapshot.revision) && checksum(snapshot)===value.checksum
}
const key=(id:string)=>'local/'+id+'/reel'
const empty=():Profile=>({balance:0,best:{},stamps:[]})
function records(receipts:Receipt[],entries:Trade[]=[]){
  const profile=empty()
  for(const r of receipts){
    profile.balance+=r.base+r.bonus
    profile.best[r.route]=Math.min(profile.best[r.route]??Infinity,r.ticks)
  }
  profile.balance+=entries.reduce((n,e)=>n+e.amount,0)
  profile.stamps=['Waterfront','Market'].filter(name=>profile.best[name]!==undefined)
  return profile
}

function open(slot:number):Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(slot===1?'last-ferry':'last-ferry-'+slot,1)
    req.onupgradeneeded=()=>{
      req.result.createObjectStore('local')
      req.result.createObjectStore('receipts')
    }
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>resolve(req.result)
  })
}

/** Revisions belong to the snapshot at capture time, never to its eventual write callback. */
export class Journal {
  private db?:IDBDatabase
  private revision=0
  constructor(readonly slot=1){}
  savedAt=0
  profile=empty()
  recovered=false
  async restore():Promise<State|undefined>{
    const db=this.db??=await open(this.slot)
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(['local','receipts'])
      const store=tx.objectStore('local')
      const head=store.get('current'),previous=store.get('previous'), ledger=tx.objectStore('receipts').getAll()
      let protectedJob:State['life']['job']=null
      previous.onsuccess=()=>{
        const record=valid(head.result)?head.result:previous.result
        const l=valid(record)?record.snapshot.state.life:undefined
        const held=l?.suspended??l?.job
        if(held&&held.kind!=='return'){
          const request=store.get('contract/'+held.id)
          request.onsuccess=()=>{protectedJob=request.result}
        }
      }
      const serial=store.get('revision'),trades=store.get('trades'),stamp=store.get('stamp')
      tx.onabort=()=>reject(tx.error)
      tx.oncomplete=()=>{
        this.revision=Math.max(this.revision,serial.result??0)
        this.savedAt=stamp.result??0
        this.profile=records(ledger.result,trades.result)
        const entry=valid(head.result)?head.result:previous.result
        this.recovered=!!head.result && entry!==head.result
        if(!valid(entry)){
          if(head.result||previous.result) reject(new Error('Cannot read the saved trip. Starting fresh will keep its credit history.'))
          else resolve(undefined)
          return
        }
        const state:State=entry.snapshot.state
        state.life??=freshLife()
        state.life.entries=trades.result??[]
        if(state.city){
          const c=state.city
          const mail=pendingLetter(state)
          if(mail>=0)c.mail=mail
          else delete c.mail
          for(const car of c.cars)if(state.life.entries.some(e=>e.id==='alba/own/'+car.kind))car.owned=true
          if(state.life.entries.some(e=>e.id.startsWith('alba/case/')))c.pass=true
          // A recovered snapshot can predate the last committed delivery.
          for(const e of state.life.entries){
            if(e.lunch)c.lunch=e.lunch
            else if(e.id.startsWith('alba/crates/'))c.lunch='catch'
            if(e.id==='alba/counter'&&!c.counter)c.counter=c.packed=true
          }
          if(c.job&&state.life.entries.some(e=>e.id===c.job?.id))c.job=undefined
        }
        if(protectedJob){
          if(state.life.suspended)state.life.suspended=protectedJob
          else state.life.job=protectedJob
        }
        if(state.life.suspended&&state.life.entries.some(e=>e.id===state.life.suspended?.id))state.life.suspended=null
        if(state.life.job&&state.life.entries.some(e=>e.id===state.life.job?.id))state.life.job=null
        const receipt=ledger.result.find(r=>r.id===state.id)
        if(receipt && !state.receipt){
          state.receipt=receipt
          state.phase='results'
          state.tick=receipt.ticks
          state.cargo='delivered'
          state.seated=false
          Object.assign(state.foot,{x:1,y:0,z:-202,speed:0,heading:0})
          state.departure=!receipt.onTime
          state.departAt=state.worldTick+Math.max(0,state.deadline-state.tick)
        }
        resolve(state)
      }
    })
  }
  capture(state:State):Snapshot{
    return {version:1,revision:++this.revision,state:structuredClone(state)}
  }
  async commit(snapshot:Snapshot,abort=false):Promise<boolean>{
    const db=this.db??=await open(this.slot)
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(['local','receipts'],'readwrite')
      const store=tx.objectStore('local'),ledger=tx.objectStore('receipts')
      const head=store.get('current'),rev=store.get('revision'),trades=store.get('trades'),all=ledger.getAll()
      let result:Profile|undefined
      all.onsuccess=()=>{
        if((rev.result??0)>=snapshot.revision)return
        const {state}=snapshot
        const receipt=state.receipt
        const existing=all.result.find(r=>r.id===state.id)
        if(existing && !receipt) return
        if(receipt){
          if(existing)state.receipt=existing
          else {
            if(receipt.id!==state.id){tx.abort();return}
            ledger.add(receipt,key(state.id))
            all.result.push(receipt)
          }
        }
        const prior:Trade[]=trades.result??[]
        const entries=state.life.entries
        // New business can only extend this profile's committed journal.
        if(prior.length>entries.length||prior.some((e,i)=>checksum(e)!==checksum(entries[i]))||
          new Set(entries.map(e=>e.id)).size!==entries.length){tx.abort();return}
        result=records(all.result,entries)
        if(result.balance<0){tx.abort();return}
        const held=state.life.suspended??state.life.job
        // Keep the last contract stop independently of district spawn saves.
        if(held&&held.kind!=='return')store.put(held,'contract/'+held.id)
        const last=valid(head.result)?head.result.snapshot.state.life:undefined
        const old=last?.suspended??last?.job
        if(old&&old.id!==held?.id)store.delete('contract/'+old.id)
        store.put(entries,'trades')
        store.put(Date.now(),'stamp')
        store.put(result,'profile')
        if(valid(head.result)) store.put(head.result,'previous')
        store.put({snapshot,checksum:checksum(snapshot)},'current')
        store.put(snapshot.revision,'revision')
        if(abort)tx.abort()
      }
      tx.onabort=()=>reject(tx.error??new Error('Write interrupted'))
      tx.oncomplete=()=>{
        if(result)this.profile=result
        resolve(!!result)
      }
    })
  }
  close(){this.db?.close()}
}
