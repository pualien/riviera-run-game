import * as T from 'three'
import {paint,noise as terrainGLSL} from './surfaces'
import {reef} from './tide'

const {sin,cos,pow,PI}=Math
const tau=2*PI
type Random=()=>number

// Everything on the far shore passes through the same air. Three's local
// street fog is too dense at these distances and washed out the old roofs.
const air=`
  float day=smoothstep(.86,3.8,directionalLights[0].color.r);
  vec3 air=mix(vec3(.091,.067,.107),vec3(.39,.477,.561),day);
  float thickness=1.-exp(-.00128*length(vViewPosition));
  outgoingLight=mix(outgoingLight*.69,air,thickness);
`

function scenery(scene:T.Scene,geometry:T.BufferGeometry,name:string,map?:T.Texture){
  const mat=new T.MeshStandardMaterial({roughness:1,fog:false,map:map??null})
  mat.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',air+`
      #ifdef USE_MAP
      // Only a few apartments have lights on. Light the individual panes.
      float key=fract(sin(dot(floor(vMapUv*vec2(3.,4.)),vec2(17.,55.))+vColor.r*49.)*397.67);
      float dark=1.-smoothstep(.064,.12,diffuseColor.g);
      outgoingLight+=vec3(.66,.32,.073)*(1.-day)*dark*step(.74,key);
      #endif
      #include <opaque_fragment>
    `)
  }
  const pose=new T.Object3D(),color=new T.Color()
  const matrices:T.Matrix4[]=[],hues:T.Color[]=[]
  return {
    add(x:number,y:number,z:number,w:number,h:number,d:number,yaw:number,tint:number,brightness=1,tilt=0){
      pose.position.set(x,y,z);pose.scale.set(w,h,d)
      pose.rotation.set(0,yaw,tilt,'YXZ')
      pose.updateMatrix()
      matrices.push(pose.matrix.clone())
      hues.push(color.setHex(tint).multiplyScalar(brightness).clone())
    },
    build(){
      const mesh=new T.InstancedMesh(geometry,mat,matrices.length)
      mesh.name=name
      matrices.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,hues[i])})
      scene.add(mesh)
    }
  }
}

function apartments(random:Random){
  // The six metre plinth goes below grade on steep sites. Smaller silhouettes
  // expose only the top rows of windows. The ochre stone remains below.
  return paint(192,384,c=>{
    c.fillStyle='#fffcf4';c.fillRect(0,0,192,384)
    c.fillStyle='#4b3b32';c.fillRect(0,0,192,8)
    c.fillStyle='#c9b8a5';c.fillRect(0,8,192,8)
    c.fillStyle='#958878';c.fillRect(0,248,192,136)
    c.fillStyle='#564842';c.fillRect(0,248,192,11)
    for(let i=0;i<3;i++)for(let j=0;j<4;j++){
      const x=i*64+20,y=j*55+23
      c.fillStyle='#e7d8c5';c.fillRect(x-3,y-2,27,32)
      c.fillStyle=random()>.79?'#aba595':'#27302e';c.fillRect(x,y,19,29)
      c.fillStyle='#524438';c.fillRect(x-6,y+29,31,5)
      if(random()>.47){c.fillStyle='#425448';c.fillRect(x-9,y,7,26);c.fillRect(x+21,y,7,26)}
    }
  })
}

// At 300 m a crown spans only a few pixels. Use a solid asymmetric
// volume so the ridgeline stays intact when the view changes.
function canopy(){
  const geo=new T.IcosahedronGeometry(.5)
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    p.setXYZ(i,x*(1-.38*y),y+.08*x-.12*z,z*(1-.49*y))
  }
  geo.computeVertexNormals()
  return geo
}

export function headlands(scene:T.Scene,random:Random){
  const levels=Array.from({length:10},(_,i)=>Float32Array.from({length:6<<i},()=>random()*2-1))
  const noise=(angle:number,i:number)=>{
    const a=levels[i],x=(angle+3)%1*a.length,j=Math.floor(x),f=x-j
    return a[j]+(a[(j+1)%a.length]-a[j])*f*f*(3-2*f)
  }
  const pos:number[]=[],color:number[]=[],ids:number[]=[]
  const cliff=new T.Color(),evergreen=new T.Color(0x415338),stone=new T.Color(0xa58a71)
  const walls=scenery(scene,new T.BoxGeometry(),'Hillside apartments',apartments(random))
  const tile=scenery(scene,new T.ConeGeometry(1,1,4).rotateY(PI*.25),'Tile roofs')
  const solid=scenery(scene,new T.BoxGeometry(),'Parapets and chimneys')
  // Keep the pre-existing coastal lots in the same seeded order.
  for(let i=0;i<200*3+1100*3;i++)random()
  const pines=scenery(scene,canopy(),'Hillside groves')
  const rock=scenery(scene,new T.IcosahedronGeometry(1,0),'Breakwater rock')
  const plaster=[0xe4ac81,0xd7cfb6,0xc37858,0xffd69a,0xcca478,0xcab491,0xffebc6]
  const N=1024,M=20
  for(let i=0;i<=N;i++){
    const u=i/N,t=tau*u
    let h=40+noise(u,0)*33+noise(u,1)*18
    for(let k=2;k<9;k++)h+=noise(u,k)*36*pow(.59,k)
    const radius=307+noise(u,1)*43+noise(u,3)*18
    // Several valleys carry villages. The tall campanile is visible on the
    // first east-facing bend of the Waterfront road.
    const gap=Math.min(...[.037,.13,.208,.291,.398,.535,.738,.908].map(v=>Math.abs(v-u)))
    const density=1-T.MathUtils.smoothstep(gap,.009,.052)
    for(let j=0;j<=M;j++){
      const v=j/M
      const rough=noise(u+.012*v,6)*1.8+noise(u-.023*v,4)*4
      const d=radius+v*113+rough
      const terrace=1-.32*density*(1-v)
      const y=-4+Math.max(14,h)*pow(v,.82)*terrace+(j>0?rough*.49+noise(u+v*.003,8)*1.15:0)
      const x=26+sin(t)*d,z=-cos(t)*d
      pos.push(x,y,z)
      cliff.copy(evergreen).lerp(stone,T.MathUtils.smoothstep(.86-v+rough*.071+random()*.25,.62,1.1))
        .multiplyScalar(.51+random()*.55).toArray(color,color.length)
      if(i*j){
        const p=i*(M+1)+j
        ids.push(p-M-2,p,p-M-1,p-M-2,p-1,p)
      }
      if(i===N||!j)continue
      const yaw=-t+(random()-.5)*.49
      if(y<3 && y> -3 && random()<.47){
        rock.add(x-sin(t)*2,y-.5,z+cos(t)*2,1.8+random()*3,1+random()*2.2,2.5+random()*4,yaw,0x8c7965,.42+random()*.74,random()*.75)
      }
      if(y<.4)continue
      const tower=i===298&&j===11
      if(tower){
        const at=(dy:number,w:number,h:number,tint:number)=>solid.add(x,y+dy+9,z,w,h,w,yaw,tint)
        at(0,4.6,30,0xe1bd84);at(7,4.94,.37,0xf0dfbb);at(15,5.2,.72,0x854132);at(17.25,4,4,0x393334)
        for(const a of [-1,1])for(const b of [-1,1]){
          solid.add(x+2*(a*cos(yaw)+b*sin(yaw)),y+26.25,z+2*(b*cos(yaw)-a*sin(yaw)),.87,4,.87,yaw,0xfad495)
        }
        at(19.6,5.27,.85,0xf0dfbb)
        tile.add(x,y+31.5,z,3.65,5,3.65,yaw,0x4f7562)
        at(25.2,.39,1.76,0x574137)
      }else if(j%3===0&&(i+j)%5===0&&j<=12&&y<39&&random()<density*1.14-v*.85){
        const w=5.1+random()*5,d=5.3+random()*3.8,h=3.64+random()*8.1
        const hue=plaster[Math.floor(random()*plaster.length)]
        walls.add(x,y+h-10,z,w,20,d,yaw,hue,.53+random()*.55)
        if(random()<.84)tile.add(x,y+h+.97,z,w*.76,2.07,d*.76,yaw,0xb65d38,.55+random()*.55)
        else solid.add(x,y+h+.13,z,w+.33,.42,d+.33,yaw,0xf1dfc3)
        if(random()<.6)solid.add(x+2,y+h+.77,z-.69,.82,2.24,1.07,yaw,0xe0b383)
        if(h>8)solid.add(x+sin(yaw)*d*.5,y+h-4,z+cos(yaw)*d*.5,w*.77,.49,1.13,yaw,0x814c34)
      }else if(random()<.28+noise(u+v*.04,4)*.26){
        const slim=random()<density*.45
        const h=slim?7+random()*7:3.7+random()*6
        const w=slim?h*.23:h*(.94+random()*.43)
        pines.add(x,y+h*.32,z,w,h,w*.81,yaw,slim?0x364b2b:0x667946,.4+random()*.97,(random()-.5)*.19)
      }
    }
  }
  // Lantern and keeper's shed on the limestone reef. The new fittings use
  // the existing coast batches except for the tapered tower and beacon.
  const {x,y:z}=reef,white=0xf2e5cf,iron=0x20343b,red=0xb73920
  for(let i=0;i<53;i++){
    const r=Math.sqrt(i/53),a=i*2.39996
    rock.add(x+sin(a)*6*r,1.3-2.86*r,z+cos(a)*9.4*r,2.4+random(),1.89+random()*1.23,3.8,a,0x927966,.61+random()*.5,random()*.72)
  }
  const shaft=scenery(scene,new T.CylinderGeometry(.445,.5,1,18),'Reef light')
  shaft.add(x,2.14,z,6.17,2.94,6.17,0,0x827561)
  for(let i=0;i<3;i++)shaft.add(x,5.26+i*3.3,z,4.81-i*.46,3.31,4.81-i*.46,0,i===1?red:white)
  shaft.add(x,13.65,z,4.87,.5,4.87,0,iron)
  shaft.add(x,14.18,z,3.29,.83,3.29,0,white)
  shaft.add(x,16.4,z,3.71,.66,3.71,0,iron)
  shaft.add(x,16.91,z,2.94,.37,2.94,0,iron)
  solid.add(x,17.92,z,.095,2.03,.095,0,iron)
  for(let i=0;i<10;i++){
    const a=tau*i/10
    solid.add(x+1.43*sin(a),15.34,z+1.43*cos(a),.128,1.61,.12,a,iron)
    solid.add(x+2.18*sin(a),14.38,z+2.18*cos(a),.084,1.05,.082,a,iron)
    solid.add(x+2.09*sin(a+.314),14.91,z+2.09*cos(a+.314),1.39,.09,.089,a+.314,iron)
  }
  for(let i=0;i<3;i++)solid.add(x-2.38+i*.23,5.18+i*3.3,z,.29,1.07,.59,0,iron)
  solid.add(x,3.33,z+4.32,4.51,3.78,4.1,0,white)
  tile.add(x,5.83,z+4.32,3.59,1.42,3.4,0,red)
  solid.add(x-2.32,3.97,z+4.29,.16,1.38,.83,0,iron)
  const beacon=new T.Mesh(new T.CylinderGeometry(1.34,1.34,1.54,16),new T.MeshBasicMaterial({color:new T.Color(3.4,1.82,.5)}))
  beacon.position.set(x,15.32,z)
  scene.add(beacon)
  for(const batch of [walls,solid,tile,pines,rock,shaft])batch.build()
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.setIndex(ids)
  g.computeVertexNormals()
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1,fog:false})
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 site;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      site=position;
    `)
    s.fragmentShader='varying vec3 site;\n'+terrainGLSL+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 uv=site.xz*.19+site.y*.27;
      float grove=fbm(uv);
      float cliff=fbm(site.xz*.085+site.y*.037);
      outgoingLight*=.45+.53*grove+.78*smoothstep(.35,.8,cliff);
      outgoingLight=mix(outgoingLight,outgoingLight*vec3(.38,.56,.4),smoothstep(.41,.69,grove+cliff*.22));
      ${air}
      #include <opaque_fragment>
    `)
  }
  scene.add(new T.Mesh(g,m))
  // A second ridge behind the lower saddle. Distinct geometry retains the
  // sense of depth through the player camera's full 400 m journey.
  const peaks:number[]=[],triangles:number[]=[]
  for(let i=0;i<=N;i++){
    const u=i/N,t=tau*u
    let top=96+noise(u+.49,0)*74
    for(let j=1;j<8;j++)top+=noise(u+.49,j)*49*pow(.66,j)
    const x=sin(t),z=-cos(t)
    peaks.push(560*x,-5,560*z,608*x,top,608*z)
    const n=i*2
    if(i)triangles.push(n-2,n,n+1,n-2,n+1,n-1)
  }
  const horizon=new T.BufferGeometry()
  horizon.setAttribute('position',new T.Float32BufferAttribute(peaks,3));horizon.setIndex(triangles)
  const backdrop=new T.MeshStandardMaterial({color:0x627785,fog:false,roughness:1})
  backdrop.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 ridge;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      ridge=position;
    `)
    s.fragmentShader='varying vec3 ridge;\n'+terrainGLSL+s.fragmentShader.replace('#include <opaque_fragment>',air+`
      float mantle=fbm(ridge.xz*.052+ridge.y*.006);
      float ravine=fbm(ridge.xz*.013-ridge.y*.007);
      float height=smoothstep(30.,144.,ridge.y);
      float valley=mix(.75,.41,height)+.19*(mantle+ravine-1.);
      outgoingLight=mix(outgoingLight*.61,air*vec3(.86,.95,1.07),valley);
      #include <opaque_fragment>
    `)
  }
  horizon.computeVertexNormals()
  scene.add(new T.Mesh(horizon,backdrop))
}
