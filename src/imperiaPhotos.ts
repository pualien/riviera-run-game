import * as T from 'three'

// UV control points in a 620 × 465 reference frame. Only architecture is
// sampled. All source photos, credits and license links are in imperia-credits.txt.
const sources=new Map<string,T.Texture>()
export async function preparePhotos(){
  await Promise.all(['torrazza','civezza','cavassi','santuario-chapel','santuario-apse','santuario-road','santuario-east','santuario-west','campanile','moltedo','oneglia','maurizio','dante','oneglia-port','hills','beach','coppi','shutter','colombo','calata','setts','setts-normal','enamel','rubber'].map(async name=>{
    if(sources.has(name))return
    const map:T.Texture<HTMLImageElement|HTMLCanvasElement>=await new T.TextureLoader().loadAsync('./materials/'+name+'.jpg')
    if(name.startsWith('santuario-')||name==='campanile'){
      const canvas=document.createElement('canvas')
      const scale=1280/Math.max(map.image.width,map.image.height)
      canvas.width=map.image.width*scale;canvas.height=map.image.height*scale
      canvas.getContext('2d')!.drawImage(map.image,0,0,canvas.width,canvas.height)
      map.image=canvas
    }
    if(name==='calata'){
      // Upload only the two sampled floors. Keep control points in the
      // reference frame used by the other photos.
      const canvas=document.createElement('canvas')
      canvas.width=680;canvas.height=1080
      canvas.getContext('2d')!.drawImage(map.image,1180,660,680,1080,0,0,680,1080)
      map.repeat.set(map.image.width/680,map.image.height/1080)
      map.offset.set(-1180/680,-(map.image.height-1740)/1080)
      map.image=canvas
    }
    sources.set(name,map)
  }))
}
export function repeatScan(name:'coppi'|'shutter'|'hills'|'beach'|'setts'|'setts-normal'|'enamel'|'rubber'){
  const map=sources.get(name)!
  map.colorSpace=['setts-normal','enamel','rubber'].includes(name)?T.NoColorSpace:T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  return map
}
export function photograph(name:string){
  const map=sources.get(name)!
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  return new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.92})
}

// Each corner pair follows the perspective of a cornice or sill in the photo.
// Interpolate along both edges to avoid stretching several floors over one quad.
const bays=[
  [[313,355,414,361],[313,310,414,299],[313,256,414,239],[313,205,414,174],[313,170,414,121]],
  [[423,352,558,351],[422,297,554,282],[419,234,548,203],[416,166,541,119],[413,104,535,39]],
  [[256,350,309,353],[256,313,309,309],[256,271,309,257],[256,232,309,208],[256,200,309,172]]
]
export class StreetFronts{
  constructor(private style:'street'|'piazza'|'calata'='street'){}
  vertices:number[]=[]
  uvs:number[]=[]
  wall(a:T.Vector2,b:T.Vector2,low:number,high:number,index:number,arcade:boolean,scan?:{depth:number[],outward:number,grade:number}){
    const panels=Math.max(1,Math.round(a.distanceTo(b)/10))
    const across=scan?Math.ceil(24/panels):1
    const scale=scan?scan.outward/a.distanceTo(b):0
    const floors=Math.max(1,Math.round((high-low)/3.45))
    const up=scan?Math.ceil(20/floors):1
    for(let i=0;i<panels;i++){
      // Two storeys above the arcades, excluding the street and skyline.
      const balcony=this.style==='calata'
      const rows=balcony?[[208,263,312,290],[207,191,311,229],[206,118,310,167]]:this.style==='piazza'?[
        [154,267,246,267],[154,229,246,233],[154,177,246,188],
        [154,132,246,147],[154,94,246,113]
      ]:bays[(index+i)%bays.length]
      for(let f=0;f<floors;f++){
        const row=balcony?f%2:f===0&&arcade?0:1+(f+2)%3
        const point=(side:number,top:number)=>{
          const u=(i+side)/panels,y=low+(high-low)*(f+top)/floors
          let offset=0
          if(scan&&y>scan.grade){
            const x=u*24,z=(y-scan.grade)/(high-scan.grade)*20
            const c=Math.min(23,Math.floor(x)),r=Math.min(19,Math.floor(z))
            const sample=(k:number)=>scan.depth[k]*(1-x+c)+scan.depth[k+1]*(x-c)
            offset=scale*((1-z+r)*sample(r*25+c)+(z-r)*sample((r+1)*25+c))*.001
          }
          this.vertices.push(a.x+(b.x-a.x)*u-(b.y-a.y)*offset,y,a.y+(b.y-a.y)*u+(b.x-a.x)*offset)
          const lo=rows[row],hi=rows[row+1]
          const blend=(k:number)=>lo[k]*(1-top)+hi[k]*top
          this.uvs.push((blend(0)*(1-side)+blend(2)*side)/620,1-(blend(1)*(1-side)+blend(3)*side)/465)
        }
        for(let x=0;x<across;x++)for(let y=0;y<up;y++){
          const l=x/across,r=(x+1)/across,b=y/up,t=(y+1)/up
          point(l,b);point(r,b);point(r,t);point(l,b);point(r,t);point(l,t)
        }
      }
    }
  }
}

export function portico(parent:T.Object3D,front:number,wall:number,lintel:number,eave:number){
  const mat=photograph('maurizio')
  const panel=(x:number,z:number,width:number,base:number,height:number,q:number[])=>{
    const g=new T.PlaneGeometry(width,height,6,6)
    const uv=g.attributes.uv
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i),v=uv.getY(i)
      const sample=(k:number)=>(q[k]*(1-u)+q[k+2]*u)*(1-v)+(q[k+4]*(1-u)+q[k+6]*u)*v
      uv.setXY(i,sample(0)/620,1-sample(1)/465)
    }
    const m=new T.Mesh(g,mat)
    m.rotation.y=-Math.PI/2;m.position.set(x,base+height/2,z)
    m.receiveShadow=true;parent.add(m)
  }
  panel(wall-.02,0,23.9,lintel,eave-lintel,[206,308,415,302,215,220,409,202])
  panel(front-.02,0,24,9.37,lintel-9.37,[168,339,439,329,171,319,438,306])
  for(const z of [-16.1,16.1]){
    panel(front-.14,z,7.8,eave+.29,7.9,[108,194,163,190,115,146,167,139])
    panel(front-.04,z,8,lintel,eave-lintel,[445,297,543,284,441,193,531,178])
    panel(front-.05,z,8,0,lintel,[85,419,146,416,90,341,150,340])
  }
}
