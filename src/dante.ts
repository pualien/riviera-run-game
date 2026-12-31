import survey from './dante-survey.json'
// Footprint coordinates run left to right when viewed from the fountain.
// Shop names and finishes are fictional. The centre bay is residential.
const rows:[number,number,number,number,number,number,string[]][]=[
  [2333,1181,2341.9,1143.4,0xeabd77,0x28504b,['OTTICA','LIBRERIA','CARTA','MODA','LINO','FIORI']],
  [2343.7,1135.8,2352.6,1098.2,0xecdbab,0x553735,['CAFFÈ','DOLCI','GELATI','FORNO','OLIO','VINI','PASTA','SPEZIE']],
  [2407.2,1112.1,2398.9,1150.2,0xd99076,0x364a50,['STUDIO','ARTE','CORNICI','FOTO','ORO','ARGENTI','PELLI','BORSE']]
]
export const arcades=rows.map(([x,z,u,v,paint,joinery,names],index)=>{
  const length=Math.hypot(u-x,v-z),dx=(u-x)/length,dz=(v-z)/length
  const profile=index===0?survey:undefined
  const bays=profile?.crowns.length??9,span=length/bays
  const pier=profile?span-2*(Math.max(...profile.crowns)-profile.spring):.68
  return {x,z,u,v,paint,joinery,names,length,dx,dz,span,bays,profile,pier}
})
export type Arcade=typeof arcades[number]

export function danteWall(ax:number,az:number,bx:number,bz:number){
  return arcades.find(({x,z,u,v})=>ax===x&&az===z&&bx===u&&bz===v||ax===u&&az===v&&bx===x&&bz===z)
}

export function pierAt(x:number,z:number){
  if(x<2331||x>2410||z<1096||z>1184)return false
  return arcades.some(a=>{
    const along=(x-a.x)*a.dx+(z-a.z)*a.dz
    const depth=(z-a.z)*a.dx-(x-a.x)*a.dz
    const i=Math.round(along/a.span)
    return i>=0&&i<=a.bays&&Math.abs(along-i*a.span)<a.pier/2+.12&&Math.abs(depth-2.1)<.47
  })
}

// Coordinates use the same local axes as the rendered arcade piers.
export function arcadePoint(row:number,bay:number,depth=1.15){
  const a=arcades[row],s=(bay+.5)*a.span
  return {x:a.x+s*a.dx-depth*a.dz,z:a.z+s*a.dz+depth*a.dx,heading:Math.atan2(-a.dz,-a.dx)}
}
export const danteDoors={gelato:arcadePoint(1,2),market:arcadePoint(1,4),coffee:arcadePoint(1,0),books:arcadePoint(0,1),home:arcadePoint(0,Math.floor(arcades[0].bays/2))}
export function coveredArcade(x:number,z:number){
  return x>2331&&x<2411&&z>1096&&z<1184&&arcades.some(a=>{
    const s=(x-a.x)*a.dx+(z-a.z)*a.dz
    const d=(z-a.z)*a.dx-(x-a.x)*a.dz
    return s>=0&&s<a.length&&d>=0&&d<=2.4
  })
}
