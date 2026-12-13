// Footprint coordinates run left to right when viewed from the fountain.
// Shop names and finishes are fictional. The centre bay is residential.
const rows:[number,number,number,number,number,number,string[]][]=[
  [2333,1181,2341.9,1143.4,0xe6b77e,0x28504b,['OTTICA','LIBRERIA','CARTA','STAMPE','MODA','LINO','SETA','FIORI']],
  [2343.7,1135.8,2352.6,1098.2,0xecdbab,0x553735,['CAFFÈ','DOLCI','GELATI','FORNO','OLIO','VINI','PASTA','SPEZIE']],
  [2407.2,1112.1,2398.9,1150.2,0xd99076,0x364a50,['STUDIO','ARTE','CORNICI','FOTO','ORO','ARGENTI','PELLI','BORSE']]
]
export const arcades=rows.map(([x,z,u,v,paint,joinery,names])=>{
  const length=Math.hypot(u-x,v-z),dx=(u-x)/length,dz=(v-z)/length
  return {x,z,u,v,paint,joinery,names,length,dx,dz,span:length/9}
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
    return i>=0&&i<=9&&Math.abs(along-i*a.span)<.46&&Math.abs(depth-2.1)<.47
  })
}
