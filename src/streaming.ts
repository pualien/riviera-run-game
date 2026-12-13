// Keep a full 5 × 5 window. On a continuous drive only the outer ring
// changes, so exchange one pair per frame. A jump must fill the core now.
export const groundPixels=(small:boolean)=>small?512:768
export function districtWindow(size:number){
  const resident=new Set<number>()
  let a=Infinity,b=Infinity
  let pending:{i:number,j:number,key:number,d:number}[]=[],remove:number[]=[]
  return {
    resident,
    update(x:number,z:number,evict:(key:number)=>void,build:(key:number,i:number,j:number)=>void){
      // A small dead band avoids rebuilding a whole row on reversing at a seam.
      const center=(v:number,c:number)=>v<c*size-12||v>=(c+1)*size+12?Math.floor(v/size):c
      const u=center(x,a),v=center(z,b)
      if(u!==a||v!==b){
        a=u;b=v
        const wanted=new Set<number>()
        pending=[]
        for(let i=a-2;i<=a+2;i++)for(let j=b-2;j<=b+2;j++){
          const key=i*1000+j
          wanted.add(key)
          if(!resident.has(key))pending.push({i,j,key,d:Math.max(Math.abs(i-a),Math.abs(j-b))})
        }
        pending.sort((p,q)=>p.d-q.d)
        remove=[...resident].filter(k=>!wanted.has(k))
      }
      if(!pending.length)return false
      const count=pending[0].d<2?pending.length:1
      for(let n=0;n<count;n++){
        const old=remove.pop()
        if(old!==undefined){evict(old);resident.delete(old)}
        const {key,i,j}=pending.shift()!
        build(key,i,j)
        resident.add(key)
      }
      return true
    }
  }
}
