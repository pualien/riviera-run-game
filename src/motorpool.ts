import {flank,bonnet} from './panelSurvey'
import {laminatedGlass} from './laminatedGlass'
import {crumple,refinePanels} from './crumple'
import {finishVehicle} from './vehicleFinish'
import type {Crush} from './imperiaCareer'
import {coachPanel} from './coachPanel'
import {cockpit} from './cockpit'
import {wipers} from './lampo'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {batch} from './bikes'

export type CarKind = 'coupe'|'sedan'|'pickup'|'police'|'federal'|'military'|'ambulance'
const finishes:Record<CarKind,number>={
  coupe:0xc24627,sedan:0x287a7a,pickup:0xe9aa45,police:0x143f66,
  federal:0x202633,military:0x616547,ambulance:0xf4eee2
}
const dark=0x171d24,seal=0x30353a,alloy=0xc6c7bd,cream=0xffefcf,red=0xc43c27
const sides=[-1,1]
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
type Parts=ReturnType<typeof batch>

function quad(parts:Parts,color:number,a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3){
  const g=new T.BufferGeometry().setFromPoints([a,b,d,b,c,d])
  g.computeVertexNormals()
  parts.append(g,color)
}

// Small enamel markings are part of the shell draw, including in the mirror
// opposite the driver. Each digit encodes one three-column row of the stencil.
const letters:Record<string,string>={
  '0':'75557','1':'26227','2':'71747','3':'71717','4':'55711','5':'74717',
  '6':'74757','7':'71122','8':'75757','9':'75717',' ':'00000',
  A:'25755',B:'65656',C:'34443',D:'65556',E:'74647',F:'74644',I:'72227',
  L:'44447',M:'57755',O:'25552',P:'65644',S:'74217',R:'65655'
}
function label(p:Parts,words:string,ink:number,h:number,start:T.Vector3,right:T.Vector3){
  const unit=h/5
  const at=(x:number,y:number)=>start.clone().addScaledVector(right,(x-words.length*2+.5)*unit)
    .add(v(0,(2.5-y)*unit,0))
  const points:T.Vector3[]=[]
  for(let i=0;i<words.length;i++){
    const rows=letters[words[i]]
    for(let row=0;row<5;row++){
      const mask=Number(rows[row])
      for(let col=0;col<3;col++){
        if(!(mask&(4>>col)))continue
        const a=i*4+col
        while(col<2&&(mask&(4>>(col+1))))col++
        const b=i*4+col+1
        points.push(at(a,row+1),at(b,row+1),at(a,row),at(b,row+1),at(b,row),at(a,row))
      }
    }
  }
  const geometry=new T.BufferGeometry().setFromPoints(points)
  geometry.computeVertexNormals()
  p.append(geometry,ink)
}

// One mesh draw per car for all four independently steered and rolling wheels.
export function runningGear(utility:boolean,sport:boolean,port?:'steel'|'alloy'){
  const p=batch(),r=utility?.36:.318,hub=utility?.194:sport?.215:.18
  const band=(profile:number[][],color:number)=>{
    const g=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),40).rotateZ(-Math.PI/2)
    p.append(g,color)
  }
  // Turn the tyre, grooves and rolled rim on the axle. Only the outer
  // face needs a rotor and lug hardware since the inner face is in shadow.
  const profile=[[hub,-.101],[r-.058,-.118],[r-.018,-.104],[r,-.082]]
  for(const x of [-.055,-.018,.018,.055])
    profile.push([r,x-.005],[r-.008,x-.003],[r-.008,x+.003],[r,x+.005])
  profile.push([r,.082],[r-.009,.097],[r-.026,.111],[r-.056,.119],[hub,.102])
  band(profile,0x242629)
  band([[hub+.017,.108],[hub+.021,.113],[hub+.025,.112]],0x303133)
  if(port){
    const steel=port==='steel',rim=steel?0xaca898:0xbabfc4
    band([[0,-.077],[hub-.019,-.077],[hub-.019,.091]],0x26282a)
    // Rolled bead, centre bore and raised mould lines on the sidewall.
    band([[hub-.025,.093],[hub-.016,.111],[hub-.011,.114],[hub-.006,.11],[hub,.102]],rim)
    band([[hub+.008,.106],[hub+.012,.112],[hub+.016,.109]],0x303235)
    band([[r-.054,.119],[r-.051,.121],[r-.048,.118]],0x343538)
    band([[r-.044,.118],[r-.042,.12],[r-.039,.116]],0x292a2c)
    if(steel){
      band([[0,.094],[.063,.096],[.077,.104],[.091,.102],[.107,.079],[.143,.075],
        [.155,.081],[.162,.097],[.174,.105],[hub,.106]],rim)
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5
        const bowl=new T.LatheGeometry([[0,.081],[.015,.081],[.018,.088],[.021,.088],[.024,.08]]
          .map(([r,x])=>new T.Vector2(r,x)),12).rotateZ(-Math.PI/2)
        p.append(bowl,0x72685a,0,.129*Math.cos(a),.129*Math.sin(a))
        p.append(new T.CircleGeometry(.015,12).rotateY(Math.PI/2),dark,.082,.129*Math.cos(a),.129*Math.sin(a))
      }
    }else{
      // Dished spokes with a polished chamfer and the vented rotor behind.
      band([[0,.062],[.074,.063],[.169,.063],[.175,.06]],0x64666a)
      band([[.167,.064],[.17,.064]],0x979797)
      for(let i=0;i<5;i++){
        const arm=new RoundedBoxGeometry(.039,.162,.076,1,.011)
        const pos=arm.attributes.position
        for(let j=0;j<pos.count;j++){
          const t=pos.getY(j)/.081
          pos.setZ(j,pos.getZ(j)*(.71-.19*t+.24*t*t))
          pos.setX(j,pos.getX(j)+.012*(1-t*t))
        }
        arm.computeVertexNormals()
        p.append(arm.translate(.085,.116,0).rotateX(i*Math.PI*.4),rim)
      }
      for(let j=0;j<25;j++){
        const a=j*Math.PI*2/25
        p.append(new T.CircleGeometry(.004,6).rotateY(Math.PI/2),dark,.064,.148*Math.cos(a),.148*Math.sin(a))
      }
    }
    band([[0,.115],[.029,.115],[.034,.112],[.058,.112],[.067,.105],[.07,.083]],rim)
    band([[0,.119],[.024,.119],[.028,.116],[.029,.11]],steel?seal:0x334457)
    band([[.023,.119],[.025,.12],[.027,.118]],alloy)
    p.rail(seal,.004,v(.106,-hub+.017,.023),v(.124,-hub+.023,.023))
  }else{
    band([[hub-.025,.093],[hub-.019,.11],[hub-.005,.111],[hub,.102],[hub,-.09],[0,-.09]],utility?seal:alloy)
    band([[0,.031],[hub-.022,.031],[hub-.022,.058],[0,.058]],0x302f2e)
    band([[.068,.059],[hub-.035,.059]],0x797775)
    const spokes=utility?8:5
    for(let i=0;i<spokes;i++){
      const a=2*Math.PI*i/spokes
      for(const sign of sport?[-1,1]:[0]){
        const arm=new T.BoxGeometry(.033,hub-.046,sport?.022:.038)
        arm.rotateX(sign*.225).translate(.084,hub*.5,sign*.013).rotateX(a)
        p.append(arm,utility?0x929087:alloy)
      }
    }
    p.rail(utility?dark:alloy,.062,v(.06,0,0),v(.111,0,0))
    p.rail(dark,.029,v(.111,0,0),v(.116,0,0))
  }
  for(let i=0;i<5;i++){
    const a=i*Math.PI*.4,y=.045*Math.cos(a),z=.045*Math.sin(a)
    if(port)p.append(new T.CircleGeometry(.014,12).rotateY(Math.PI/2),dark,.113,y,z)
    p.append(new T.CylinderGeometry(.009,.01,.012,6).rotateZ(Math.PI/2),port?0x87888a:0x535454,.115,y,z)
  }
  const unit=p.add(new T.Group(),.52)
  unit.material.side=T.DoubleSide
  const mesh=new T.InstancedMesh(unit.geometry,unit.material,4)
  mesh.name='Road wheels'
  mesh.receiveShadow=true
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const pivot=new T.Object3D()
  function roll(travel:number,steer:number,offsets?:Float32Array,zones?:Crush){
    for(let n=0;n<4;n++){
      const side=n%2?1:-1
      const bent=T.MathUtils.smoothstep(zones?.[n]??0,.63,1)
      pivot.position.set((.788-.046*bent)*side,r+(offsets?.[n]??0),(n<2?-1:1)*(1.31-.093*bent))
      pivot.rotation.set(-side*travel/r,(n<2?-steer:0)+(side<0?Math.PI:0)+side*.09*bent,side*.132*bent,'YZX')
      pivot.updateMatrix()
      mesh.setMatrixAt(n,pivot.matrix)
    }
    mesh.instanceMatrix.needsUpdate=true
  }
  return {mesh,r,roll}
}

function trafficDent(mesh:T.Mesh){
  const g=mesh.geometry,base=g.getAttribute('position'),crushed=base.clone()
  for(let i=0;i<base.count;i++){
    const x=base.getX(i),y=base.getY(i),z=base.getZ(i)
    const front=Math.max(0,-z-1.42),tail=Math.max(0,z-1.65)
    const fold=Math.sin(9*z+2*x)
    const roof=Math.max(0,y-1.05)
    crushed.setXYZ(i,
      x*(1-.12*front-.09*tail)+.07*roof,
      y+front*(.16+.2*fold+.1*x)-.12*tail-.19*roof,
      z+front*(.47+.13*x)-tail*(.25-.12*x))
  }
  g.morphAttributes.position=[crushed]
  mesh.updateMorphTargets()
  return (amount:number)=>{mesh.morphTargetInfluences![0]=amount}
}

function dent(mesh:T.Mesh,local=false){
  return local?crumple(mesh):trafficDent(mesh)
}

// The lens channels all share a single unlit draw. Change only when the brake
// pedal, running lights or either alternating light bank changes state.
export function lenses(parent:T.Group,parts:Parts,local=false){
  const mesh=parts.add(parent)
  mesh.name='Signal lenses'
  mesh.castShadow=mesh.receiveShadow=false
  const colors=mesh.geometry.getAttribute('color')
  const banks=Array.from({length:colors.count},(_,i)=>
    colors.getX(i)>.9?0:colors.getY(i)>.9?1:colors.getZ(i)>.9?2:3)
  const off=[0xc9c5ac,0x821714,0x1e416e,0x9d1c17].map(n=>new T.Color(n))
  const on=[0xfff6df,0xff3020,0x378aff,0xff4734].map(n=>new T.Color(n).multiplyScalar(3))
  const material=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  mesh.material.dispose()
  const signals=new T.Mesh(mesh.geometry,material)
  signals.name=mesh.name
  parent.remove(mesh)
  parent.add(signals)
  const running=new T.Color(0xe1291b)
  const position=mesh.geometry.attributes.position
  let last=-1
  const damage=dent(signals,local)
  const dead=new T.Color(0x261e1b)
  return (lights:boolean,braking:boolean,tick:number,disabled:boolean,d:number,zones?:Crush)=>{
    damage(d,zones)
    let failed=0
    if(zones)for(let i=0;i<4;i++)if(zones[i]>.58)failed|=1<<i
    const phase=tick%48
    const blink=phase%24<5||(phase%24>=9&&phase%24<14)
    const mask=disabled?0:(lights?1:0)|(braking?2:0)|(lights&&blink?(phase<24?4:8):0)
    if(last===(mask|failed<<4))return
    last=mask|failed<<4
    for(let i=0;i<colors.count;i++){
      const b=banks[i],tail=b===1&&Math.abs(position.getX(i))>.25
      const corner=(position.getZ(i)>0?2:0)+(position.getX(i)>0?1:0)
      const c=(failed&(1<<corner))&&Math.abs(position.getX(i))>.25?dead:mask&(1<<b)?on[b]:tail&&(mask&1)?running:off[b]
      colors.setXYZ(i,c.r,c.g,c.b)
    }
    colors.needsUpdate=true
  }
}

export function makeCar(kind:CarKind,paint=finishes[kind],lampo=false,coastal=false,model?:string){
  const wagon=model==='estate'||model==='trail',player=lampo||!!model
  const sport=kind==='coupe',pickup=kind==='pickup',rescue=kind==='ambulance'
  const patrol=kind==='police',agency=kind==='federal',army=kind==='military'
  const utility=model==='trail'||pickup||army||rescue||agency,service=patrol||rescue||agency||army
  const root=new T.Group(),body=new T.Group()
  root.name=kind
  root.add(body)
  const p=batch(),windows=batch(),splinters=batch(),lamp=batch()
  const wheels=runningGear(utility,sport,coastal||player?'alloy':undefined)
  root.add(wheels.mesh)
  const sill=utility?.265:.195,waist=utility?1.016:sport?.854:.913
  const height=utility?1.732:sport?(player?1.393:1.305):1.466
  const nose=utility?-1.12:-1.04,wind=utility?-.764:sport?(player?-.354:-.39):-.514
  const back=pickup||rescue?.525:army||agency||wagon?1.944:sport?1.65:1.472
  const gutter=pickup||rescue?.455:army||agency||wagon?1.822:sport?.727:.943
  const topHalf=utility?.763:.687
  const arch=wheels.r+.064,lip=army?dark:utility?seal:paint

  // Loft the lower panels between the curved arch lips, pinching the front
  // and rear corners into the bumpers. The load bed remains open from above.
  const cambered=player||coastal
  const stations=cambered?[-2.03,-2,-1.96,-1.92,-1.81]:[-2.03,-1.92]
  for(const z of [-1.31,1.31]){
    for(let i=0;i<=20;i++)stations.push(z-arch*Math.cos(i*Math.PI/20))
    if(z<0)stations.push(-.76,0,.53,.76)
  }
  if(cambered){
    stations.push(1.81,1.96,2,nose,back)
    for(let i=1;i<12;i++)if(i!==6)stations.push(-.76+i*1.52/12)
  }
  stations.push(1.92,2.03)
  if(player)for(let i=1;i<20;i++)stations.push(-2.03+(nose+2.03)*i/20)
  if(cambered)stations.sort((a,b)=>a-b)
  const heightAt=(z:number)=>waist-Math.max(0,-z+nose)*(sport?.124:.071)-Math.max(0,z-1.81)*.12
  const widthAt=(z:number)=>.907-.37*Math.max(0,Math.abs(z)-1.856)
  const section=(z:number,side:number)=>{
    const delta=Math.abs(Math.abs(z)-1.31)
    const low=delta<=arch+.00001?wheels.r+Math.sqrt(Math.max(0,arch*arch-delta*delta)):sill
    const w=widthAt(z),h=heightAt(z)
    if(sport||player){
      // A convex door skin rolls out into the wheel shoulders. Hold the
      // window rail and bottom sill at their original attachment points.
      const flare=.052*Math.exp(-((delta/.42)**2))
      const profile=player
        ?[[0,0],[.12,.001],[.17,.002],[.23,.003],[.31,.005],[.42,.009],[.51,.012],[.64,.013],[.73,.014],[.84,.022],
          [.91,.017],[.96,-.001],[.993,-.038],[1,-.082]]
        :[[0,0],[.23,.003],[.51,.012],[.73,.014],[.84,.022],
        [.91,.017],[.96,-.001],[.993,-.038],[1,-.082]]
      return profile.map(([t,offset])=>v(side*(w+offset+flare*Math.sin(Math.PI*t)+(player?flank(z,t):0)),low+(h-low)*t,z))
    }
    const upper=h-.083
    return [v(side*w,low,z),v(side*(w+.007),upper,z),v(side*(w+.003),h-.048,z),
      v(side*(w-.014),h-.02,z),v(side*(w-.045),h-.004,z),v(side*(w-.082),h,z)]
  }
  // Share vertices along the skin so a moving highlight crosses the
  // wheel arches continuously. Keep hard edges at the lips and deck.
  if(sport||cambered)for(const side of sides){
    const rows=stations.map(z=>section(z,side)),stride=rows[0].length
    const skin=new T.BufferGeometry().setFromPoints(rows.flat())
    const indices:number[]=[]
    for(let i=1;i<rows.length;i++)for(let j=1;j<stride;j++){
      const a=(i-1)*stride+j-1,b=a+stride
      indices.push(a,b,a+1,b,b+1,a+1)
    }
    skin.setIndex(indices)
    skin.computeVertexNormals()
    p.append(skin,paint)
  }
  const crown=(z:number,t:number)=>{
    const rise=(coastal?.046:.032)*Math.min(1,Math.abs(z-(z<0?nose:back))*4)
    const shoulder=coastal?.014*Math.exp(-(((Math.abs(t)-.72)/.18)**2)):0
    return v((widthAt(z)-.082)*t,heightAt(z)+(rise+shoulder)*(1-t*t)+(player&&z<0?bonnet(z,t,nose):0),z)
  }
  if(cambered)for(const front of [true,false]){
    const rows=stations.filter(z=>front?z<=nose:z>=back)
    const steps=player&&front?36:12
    const deck=new T.BufferGeometry().setFromPoints(rows.flatMap(z=>
      Array.from({length:steps+1},(_,j)=>crown(z,2*j/steps-1))))
    const indices:number[]=[]
    for(let i=1;i<rows.length;i++)for(let j=0;j<steps;j++){
      const a=(i-1)*(steps+1)+j,b=a+steps+1
      indices.push(a,b,a+1,a+1,b,b+1)
    }
    deck.setIndex(indices)
    deck.computeVertexNormals()
    p.append(deck,paint)
    if(coastal){
      // Roll the stamped lid down over the radiused front and rear panels.
      const end=front?rows[0]:rows[rows.length-1]
      const rim=(t:number)=>crown(end,t)
      const bottom=(t:number)=>v(rim(t).x,heightAt(end)-.091,end)
      for(let j=0;j<12;j++){
        const a=j/6-1,b=(j+1)/6-1
        quad(p,paint,rim(a),rim(b),bottom(b),bottom(a))
      }
    }
    if(front)for(const side of sides){
      const seam=(z:number)=>crown(z,side*5/6).add(v(0,.002,0))
      for(let j=1;j<rows.length;j++)p.rail(seal,.004,seam(rows[j-1]),seam(rows[j]))
    }
  }
  for(let i=1;i<stations.length;i++){
    const a=stations[i-1],b=stations[i]
    for(const s of sides){
      const left=section(a,s),right=section(b,s)
      if(!sport&&!cambered)for(let j=0;j<left.length-1;j++)quad(p,paint,left[j],right[j],right[j+1],left[j+1])
      if(Math.abs(Math.abs((a+b)*.5)-1.31)<arch){
        const inner=(point:T.Vector3)=>v(s*.59,point.y-.012,point.z)
        quad(p,dark,left[0],inner(left[0]),inner(right[0]),right[0])
        const edge=(point:T.Vector3)=>v(s*.931,point.y+.026,point.z)
        quad(p,lip,left[0],right[0],edge(right[0]),edge(left[0]))
      }
    }
    if(!cambered&&(!pickup||b<=.53)){
      const deck=(z:number,side:number)=>section(z,side).at(-1)!
      quad(p,paint,deck(a,-1),deck(b,-1),deck(b,1),deck(a,1))
    }
  }
  p.box(dark,1.37,.17,3.83,0,sill+.022,0)
  p.box(dark,1.4,.4,3.76,0,sill+.241,0)
  p.box(paint,1.794,.41,1.76,0,sill+.21,0)
  for(const s of sides){
    const z=s*2.03,h=heightAt(z)
    if(coastal)p.append(coachPanel(1.69,h-sill,.155,.073,0,s*.012),paint,0,(h+sill)*.5,z-s*.075)
    else p.box(paint,1.69,h-sill,.155,0,(h+sill)*.5,z-s*.075,.041)
    p.box(utility?seal:paint,1.755,.161,.152,0,sill+.088,z,.054)
    p.box(army?dark:alloy,1.632,.026,.045,0,sill+.124,z+s*.068)
    p.box(dark,1.794,.061,.099,s*.018,sill+.02,z-.008*s)
  }
  // Seats and dashboard sit behind the dark window film.
  if(coastal)root.userData.coastalPaint=paint
  if(player||coastal)body.userData.cabinDimensions={waist,height,nose,wind}
  const instruments=player?cockpit(body,waist,model):undefined
  if(player){
    p.box(dark,1.65,.084,.64,0,waist-.027,back-.32,.031)
    p.box(dark,1.65,.082,.321,0,waist-.026,nose+.16,.028)
    for(const s of sides)p.box(seal,.093,.076,back-nose,s*.809,waist-.002,(nose+back)*.5,.021)
  }else p.box(dark,1.635,.103,back-nose,0,waist+.006,(nose+back)*.5,.04)
  p.box(seal,1.57,.087,.266,0,waist+.074,nose+.162,.03)
  if(!player)p.append(new T.TorusGeometry(.144,.015,6,16).rotateX(-.52),dark,-.41,waist+.14,nose+.418)
  if(!player)for(const side of sides){
    for(const z of pickup||rescue||sport?[.18]:[.16,.914]){
      const x=side*.395
      p.box(dark,.51,.314,.11,x,waist+.107,z,.042,.149)
      if(coastal){
        for(const pin of [-.072,.072])p.box(alloy,.012,.09,.012,x+pin,waist+.263,z+.031)
        for(const k of [-1,1])p.box(0x37302d,.072,.296,.147,x+k*.219,waist+.108,z-.023,.035,.149)
        for(let i=-2;i<=2;i++)p.box(0x38383c,.32,.007,.012,x,waist+.103+i*.047,z-.062+i*.007)
      }
      p.box(0x443938,.247,.132,.107,x,waist+(sport?.285:.346),z+.036,.049)
    }
  }
  // Each pane has a matching set of irregular fragments at the seals.
  // Revealing the broken set opens the cabin without another full glass draw.
  const panes:number[][]=[]
  function pane(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3){
    panes.push([windows.vertexCount(),splinters.vertexCount()])
    if(coastal){
      // A crowned pane with zero displacement along the four seals.
      const pane=new T.PlaneGeometry(1,1,12,5)
      const points=pane.attributes.position
      for(let i=0;i<points.count;i++){
        const u=.5+points.getX(i),t=.5+points.getY(i)
        const point=a.clone().lerp(b,u).lerp(d.clone().lerp(c,u),t)
        const lift=16*u*(1-u)*t*(1-t)
        if(panes.length<=2)point.z+=(panes.length===1?-.032:.024)*lift
        else point.x+=Math.sign(a.x)*.017*lift
        points.setXYZ(i,point.x,point.y,point.z)
      }
      pane.computeVertexNormals()
      windows.append(pane,0x344452,0,0,0)
    }else quad(windows,0x3e6271,a,b,c,d)
    const middle=a.clone().lerp(c,.5)
    for(const [start,end] of [[a,b],[b,c],[c,d],[d,a]]){
      p.rail(dark,.022,start,end)
      for(let i=0;i<7;i++){
        const left=start.clone().lerp(end,i/7)
        const right=start.clone().lerp(end,(i+1)/7)
        const tip=left.clone().lerp(right,.47).lerp(middle,.053+.247*((i*13)%5)/5)
        const g=new T.BufferGeometry().setFromPoints([left,right,tip])
        g.computeVertexNormals()
        splinters.append(g,0x87a9ac)
      }
    }
  }
  const bottom=(s:number,z:number)=>v(s*.852,waist+.031,z)
  const roof=(s:number,z:number)=>v(s*topHalf,height-.043,z)
  const cracks=player?laminatedGlass(body,bottom(-1,nose),bottom(1,nose),roof(-1,wind),roof(1,wind)):undefined
  pane(bottom(-1,nose),bottom(1,nose),roof(1,wind),roof(-1,wind))
  if(!rescue)pane(bottom(1,back),bottom(-1,back),roof(-1,gutter),roof(1,gutter))
  // Rubber perimeter seals, articulated wiper arms and rear heater
  // filaments lie on the sloping glass, batched into the sprung shell.
  for(const rear of [false,true]){
    if(rear&&rescue)continue
    const panePoint=(u:number,t:number)=>{
      const q=bottom(u,rear?back:nose).lerp(roof(u,rear?gutter:wind),t)
      q.z+=rear?.009:-.009
      return q
    }
    for(const t of [.014,.975])p.rail(dark,.014,panePoint(-1,t),panePoint(1,t))
    if(rear){
      for(let j=1;j<10;j++)p.rail(0x765040,.0018,panePoint(-.94,j/11),panePoint(.94,j/11))
    }else if(!player)for(const start of [-.85,-.02]){
      const joint=panePoint(start+.33,.155)
      p.rail(seal,.009,panePoint(start,.035),joint)
      p.rail(dark,.012,panePoint(start+.025,.11),panePoint(start+.635,.2))
    }
  }
  // Cambered roof skin with rolled edges and rubber channels at both sides.
  const cap=coastal?coachPanel(topHalf*2+.077,.118,gutter-wind+.132,.057,.024,0):new RoundedBoxGeometry(topHalf*2+.077,.118,gutter-wind+.132,3,.058)
  const pos=cap.attributes.position,normal=cap.attributes.normal
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),depth=gutter-wind+.132
    pos.setY(i,pos.getY(i)+.033-.061*x*x-.059*z*z/(depth*depth))
    const n=v(normal.getX(i)+.122*x*normal.getY(i),normal.getY(i),normal.getZ(i)+.118*z*normal.getY(i)/(depth*depth)).normalize()
    normal.setXYZ(i,n.x,n.y,n.z)
  }
  p.append(cap,paint,0,height-.014,(wind+gutter)*.5)
  for(const s of sides){
    const x=s*(topHalf-.043)
    for(let i=0;i<6;i++){
      const channel=(t:number)=>v(x,height+.079-.061*x*x-.059*(t-.5)**2,wind+t*(gutter-wind))
      p.rail(seal,.008,channel(i/6),channel((i+1)/6))
    }
    const wipe=(x:number,t:number)=>v(x,waist+.036+t*(height-waist-.074),nose-.009+(wind-nose)*t)
    if(!player)p.rail(dark,.012,wipe(s*.37,.04),wipe(s*.37+.09,.15))
    if(!player)p.rail(seal,.014,wipe(s*.37-.235,.105),wipe(s*.37+.32,.19))
    // Hood seams follow the fall toward the nose.
    if(!cambered)p.rail(seal,.006,v(s*.59,heightAt(-1.93)+.002,-1.93),v(s*.68,waist+.002,nose))
  }
  if(!player){
    const hubX=-.386,hubY=waist+.145,hubZ=-.585
    p.append(new T.TorusGeometry(.164,.019,7,28).rotateX(-.39),dark,hubX,hubY,hubZ)
    p.rail(seal,.042,v(hubX,hubY,hubZ+.005),v(-.386,waist+.035,-.875))
    for(let i=0;i<3;i++){
      const a=i*2*Math.PI/3
      p.rail(alloy,.014,v(hubX,hubY,hubZ),v(hubX+.156*Math.sin(a),hubY+.144*Math.cos(a),hubZ-.059*Math.cos(a)))
    }
  }
  if(player){
    // Headliner follows the underside of the roof, with a folded sun visor on each side.
    p.box(0x28272a,topHalf*2-.022,.022,gutter-wind+.076,0,height-.083,(wind+gutter)*.5,.009)
    for(const s of sides)p.box(0x353236,.484,.026,.148,s*.378,height-.102,wind+.091,.012,-.1)
  }
  p.box(dark,.245,.068,.059,0,height-.142,wind+(player?-.015:.061),.024)
  p.rail(seal,.014,v(0,height-.132,wind+(player?-.015:.061)),v(0,height-.052,wind+(player?-.015:.061)))
  for(const s of sides){
    pane(bottom(s,nose),bottom(s,back),roof(s,gutter),roof(s,wind))
    p.rail(paint,.046,bottom(s,nose),roof(s,wind))
    p.rail(paint,utility?.071:.057,bottom(s,back),roof(s,gutter))
    p.rail(alloy,.014,bottom(s,nose),bottom(s,back))
    const post=pickup||rescue?.32:sport?.517:.187
    p.rail(dark,.05,bottom(s,post),roof(s,post))
    if(army||agency||wagon)p.rail(paint,.053,bottom(s,1.059),roof(s,1.059))
    if(!utility)quad(p,paint,bottom(s,back),roof(s,gutter),roof(s,gutter-.147),bottom(s,back-.32))
    // Door shut lines, belt molding, pulls and mirrored side pods.
    p.box(seal,.035,.075,1.76,s*.898,sill+.038,0)
    for(const z of [post,...(!pickup&&!rescue&&!sport?[.86]:[])]){
      if(sport){
        const seam=section(z,s)
        for(let i=1;i<seam.length-2;i++)p.rail(seal,.005,seam[i-1],seam[i])
      }else p.box(dark,.009,waist-sill-.117,.012,s*.912,(waist+sill)*.5,z)
      p.box(dark,.032,.054,.182,s*.915,waist-.118,z-.147)
      p.box(alloy,.043,.027,.154,s*.922,waist-.111,z-.147)
    }
    p.rail(seal,.024,v(s*.84,waist+.032,nose+.188),v(s*.962,waist+.109,nose+.256))
    p.box(utility?seal:paint,.193,.111,.111,s*.99,waist+.142,nose+.257,.04)
    p.box(0x9aaeb0,.143,.073,.02,s*.99,waist+.143,nose+.31)
  }

  if(pickup){
    p.box(seal,1.614,.064,1.45,0,.679,1.252)
    for(let i=-5;i<=5;i++)p.box(0x42464a,.057,.024,1.375,i*.127,.712,1.248)
    for(const s of sides){
      p.box(paint,.108,.328,1.439,s*.79,waist-.163,1.25)
      p.box(dark,.122,.034,1.414,s*.79,waist+.009,1.249)
      p.box(seal,.231,.185,.827,s*.666,.74,1.31,.063)
      p.rail(alloy,.041,v(s*.707,waist,.642),v(s*.707,1.539,.642))
      p.rail(alloy,.034,v(s*.707,1.48,.642),v(s*.707,waist,1.168))
    }
    p.rail(alloy,.041,v(-.707,1.539,.642),v(.707,1.539,.642))
    p.box(seal,1.55,.305,.089,0,.853,.558)
    p.box(dark,.312,.061,.031,0,.907,2.038)
  }
  if(model==='rosso'){
    p.box(dark,1.44,.137,.16,0,.24,2.067,.03)
    for(let j=-3;j<=3;j++)p.box(0x36393b,.021,.144,.27,j*.126,.191,2.046,.009,-.15)
    for(const s of sides){
      p.box(dark,.062,.105,1.75,s*.907,.228,0,.025)
      p.box(dark,.093,.132,.276,s*.785,.954,1.867,.024)
      for(let i=0;i<5;i++)p.box(dark,.32,.018,.024,s*.46,.872,1.68+i*.036)
    }
  }
  if(sport){
    if(!coastal)for(const s of sides){
      p.box(dark,.036,.088,.122,s*.565,.891,1.859)
      if(!player){
        p.box(dark,.125,.035,.42,s*.387,.821,-1.491,.016,-.126)
        for(let i=0;i<5;i++)p.box(seal,.117,.013,.022,s*.387,.85-.011*i,-1.333-i*.072)
      }
    }
    // Tapered wing tips, an inset tail panel and a wraparound rub strip.
    if(!coastal){
      p.box(paint,1.636,.055,.194,0,.936,1.859,.027,-.085)
      p.box(seal,1.55,.019,.147,0,.91,1.869,.009)
    }
    p.box(0x242226,1.648,.207,.045,0,.66,2.038,.022)
    p.box(dark,1.77,.079,.102,0,.31,2.083,.035)
    p.box(alloy,1.646,.014,.026,0,.34,2.129)
    for(const s of sides){
      p.box(dark,.067,.08,.32,s*.853,.31,1.947,.033)
      p.box(dark,.045,.089,1.79,s*.912,.228,0,.022)
      p.rail(seal,.009,v(s*.81,.82,1.94),v(s*.81,.855,1.67))
      p.rail(dark,.016,bottom(s,back-.08),roof(s,gutter-.046))
      p.box(seal,.043,.041,.203,s*.926,.738,.364,.02)
      p.box(alloy,.049,.015,.154,s*.929,.745,.364)
      p.append(new T.TorusGeometry(.053,.008,6,24),alloy,s*.561,sill-.003,2.087)
    }
  }
  if(wagon){
    for(const side of sides){
      for(const z of [-.26,1.53])p.box(dark,.084,.085,.19,side*.61,height+.075,z,.025)
      p.box(alloy,.049,.043,2.01,side*.61,height+.122,.635,.019)
      p.rail(seal,.008,v(side*.786,waist,2.036),v(side*.786,sill+.2,2.036))
    }
    p.rail(dark,.016,v(-.09,waist+.065,1.96),v(.34,waist+.182,1.936))
    p.rail(seal,.011,v(.02,waist+.159,1.94),v(.63,waist+.206,1.929))
    p.box(paint,1.49,.045,.179,0,height+.019,1.898,.022)
  }
  if(agency||army){
    for(const s of sides){
      p.box(seal,.077,.081,2.329,s*.64,height+.073,.574)
      p.box(dark,.166,.074,1.621,s*.905,sill+.022,0)
      for(const z of [-1.31,1.31]){
        p.box(dark,.237,.202,.04,s*.778,.239,z+.411)
      }
    }
    for(const z of [-.35,1.49])p.box(dark,1.29,.046,.078,0,height+.104,z)
    p.box(dark,.402,.067,.031,0,waist-.133,2.035)
    p.rail(dark,.017,v(-.449,waist+.145,1.969),v(.248,waist+.162,1.969))
    if(army){
      for(let i=0;i<6;i++)p.box(0x55583f,1.21,.059,.089,0,height+.115,.048+i*.192)
      p.box(0x454836,1.062,.17,.699,0,height+.225,.518,.044)
      for(const side of sides)p.box(dark,.064,.186,.715,side*.351,height+.225,.518)
    }
  }
  if(rescue){
    p.box(paint,1.819,1.234,1.559,0,1.509,1.235,.078)
    p.box(paint,1.532,.233,.886,0,1.844,.225,.093)
    p.box(dark,.016,1.468,.028,0,1.276,2.024)
    for(const s of sides){
      p.box(0x263e48,.652,.425,.028,s*.37,1.604,2.022,.013)
      p.box(dark,.059,.124,.019,s*.081,1.179,2.037)
      p.box(red,.776,.16,.022,s*.407,.982,2.025)
      p.box(red,.027,.577,.577,s*.917,1.555,1.281)
      for(const [h,w] of [[.143,.433],[.432,.141]]){
        p.box(cream,.021,h,w,s*.931,1.555,1.281)
      }
      lamp.box(s<0?0x0000ff:0,.281,.115,.045,s*.664,1.954,2.023)
    }
  }
  // Rear valance, engine grille, projector lenses and brake light clusters.
  const headY=heightAt(-2)-.141,tailY=waist-.192
  if(coastal&&sport){
    p.box(paint,.925,.158,.074,0,headY,-2.047,.031)
    p.box(seal,1.71,.045,.045,0,headY-.122,-2.092,.014)
    p.box(seal,1.04,.105,.032,0,.252,-2.113,.013)
    for(const side of sides){
      p.box(dark,.239,.102,.042,side*.645,.269,-2.111,.016)
      lamp.box(0xff0000,.172,.071,.02,side*.645,.269,-2.137,.01)
      p.box(seal,.027,.047,1.81,side*.918,.51,0,.01)
      p.box(0xe4a24a,.029,.037,.089,side*.92,.525,-.806)
      p.box(paint,.098,.061,.16,side*.57,heightAt(1.9)+.017,1.92,.016)
    }
    p.box(paint,1.54,.052,.143,0,heightAt(1.9)+.061,1.949,.024)
  }else{
    p.box(dark,.846,sport?.096:.199,.027,0,headY,-2.047)
    for(let i=-1;i<=1;i++)p.box(utility?seal:alloy,.812,.011,.021,0,headY+i*(sport?.028:.051),-2.067)
    p.box(alloy,.099,.075,.026,0,headY,-2.082)
    p.box(paint,.055,.041,.016,0,headY,-2.099)
  }
  p.box(dark,1.226,.075,.058,0,sill+.047,-2.095)
  if(!utility){
    // Recessed rear diffuser, bumper seam and a high stop lamp.
    p.box(seal,1.52,.083,.162,0,sill+.004,2.023,.032)
    for(let i=-3;i<=3;i++)p.box(dark,.023,.085,.228,i*.136,sill-.022,2.011)
    lamp.box(0x00ff00,.405,.027,.049,0,waist+.047,back+.004,.01)
    p.box(dark,1.66,.018,.039,0,sill+.194,2.028)
    for(const s of sides){
      p.box(dark,.019,.027,1.68,s*.916,sill+.093,0)
      p.box(alloy,.026,.012,1.67,s*.919,sill+.109,0)
    }
  }
  if(!utility)p.box(dark,1.596,.149,.032,0,tailY,2.043)
  for(const s of sides){
    p.box(seal,.369,.171,.035,s*.634,headY,-2.045,.017)
    if(coastal){
      p.box(alloy,.313,.141,.04,s*.598,headY,-2.066,.015)
      for(const x of [.524,.669])lamp.box(0xff0000,.133,.105,.03,s*x,headY,-2.092,.019)
      for(const line of [-1,1])p.box(seal,.314,.008,.015,s*.598,headY+line*.06,-2.096)
      p.box(dark,.008,.115,.016,s*.597,headY,-2.097)
      p.box(0xf19a3a,.078,.115,.033,s*.776,headY,-2.068,.009)
      p.box(0xae4015,.276,.031,.027,s*.609,tailY+.056,2.087,.006)
      p.box(0x5b1211,.007,.092,.012,s*.609,tailY,2.096)
    }else if(sport){
      for(const x of [.538,.681]){
        p.append(new T.CylinderGeometry(.067,.067,.042,16).rotateX(Math.PI/2),alloy,s*x,headY,-2.063)
        lamp.append(new T.CylinderGeometry(.051,.051,.035,16).rotateX(Math.PI/2),0xff0000,s*x,headY,-2.079)
      }
    }else{
      lamp.box(0xff0000,.276,.099,.046,s*.603,headY,-2.068,.022)
      p.box(alloy,.009,.11,.041,s*.593,headY,-2.073)
    }
    if(!utility){
      // Individual reflector cells under a rolled metal surround.
      if(!coastal)for(let j=-3;j<=3;j++)p.box(0x671719,.005,.085,.007,s*(.61+j*.034),tailY,2.095)
      for(const row of [-1,1])p.box(alloy,.364,.007,.012,s*.613,tailY+row*.061,2.082)
      for(let j=0;j<4;j++)p.box(seal,.013,.055,.026,s*(.51+j*.077),sill+.051,-2.116)
    }
    if(!coastal)p.box(0xef9436,.051,.108,.033,s*.776,headY,-2.068)
    p.box(dark,utility?.207:.385,utility?.29:.153,.051,s*(utility?.701:.613),tailY,2.047,.024)
    lamp.box(0x00ff00,utility?.164:.321,utility?.151:.09,.038,s*(utility?.701:.613),tailY,2.074,.015)
    p.box(0xf89742,utility?.153:.044,utility?.044:.09,.021,s*(utility?.701:.773),tailY+(utility?.103:0),2.085,coastal?.008:0)
    p.box(cream,utility?.153:.041,utility?.041:.076,.024,s*(utility?.701:.449),tailY-(utility?.102:0),2.085,coastal?.008:0)
    p.box(0xa83022,.196,.034,.023,s*.667,sill+.087,2.108)
    if(sport||s<0){
      p.append(new T.CylinderGeometry(.063,.063,.193,14).rotateX(Math.PI/2),alloy,s*.561,sill-.003,1.987)
      p.append(new T.CircleGeometry(.046,14),dark,s*.561,sill-.003,2.085)
    }
  }
  const plate=Object.keys(finishes).indexOf(kind)
  for(const s of sides){
    const y=s===1?tailY:sill+.156
    p.box(dark,.542,.142,.037,0,y,s*2.091)
    p.box(0xece2c4,.512,.119,.016,0,y,s*2.113)
    p.box(0x1a4657,.047,.118,.017,-s*.233,y,s*2.115)
    label(p,'IS '+(316+plate*83),dark,.084,v(.022*s,y,s*2.123),v(s,0,0))
  }

  if(service){
    for(const s of sides){
      const y=waist-.318
      const background=rescue?red:agency?dark:army?0x464832:cream
      p.box(background,.021,.205,1.698,s*.917,y,0)
      p.box(agency?0xebc574:army?0xb8b391:rescue?red:0xffba39,.023,.025,1.702,s*.917,y-.138,0)
      label(p,patrol?'POLICE':agency?'FBI':army?'04 17':'MEDIC',patrol?0x15344a:agency?0xebc574:cream,
        .15,v(s*.931,y,0),v(0,0,-s))
      lamp.box(s<0?0x0000ff:0,.147,.044,.026,s*.291,headY,-2.091)
    }
    if(!agency&&!army){
      const z=rescue?.852:-.177,y=rescue?2.151:height+.077
      p.box(dark,1.268,.065,.253,0,y,z,.027)
      p.box(alloy,.133,.079,.226,0,y+.056,z)
      for(const s of sides)lamp.box(s<0?0x0000ff:0,.535,.096,.219,s*.332,y+.067,z,.041)
    }else{
      for(const s of sides)lamp.box(s<0?0x0000ff:0,.226,.069,.061,s*.521,waist+.079,1.954)
    }
  }

  if(lampo){
    const covers=batch()
    for(const s of sides){
      for(const x of [.538,.681]){
        p.append(new T.TorusGeometry(.061,.007,8,24),alloy,s*x,headY,-2.092)
        covers.append(new T.SphereGeometry(1,24,12).scale(.059,.059,.014),0xf7fbff,s*x,headY,-2.099)
      }
      covers.box(0xd83320,.318,.106,.019,s*.613,tailY,2.108,.009)
      p.box(seal,.39,.025,.062,s*.607,tailY+.087,2.056,.009)
      p.box(alloy,.336,.009,.025,s*.61,tailY-.068,2.089)
    }
    const lens=covers.add(body,.12,.17)
    lens.name='Lamp covers'
    lens.castShadow=false
    lens.material.transparent=true; lens.material.depthWrite=false; lens.material.opacity=.29
  }
  const shell=p.add(body,army?.56:.303,army?.148:.341)
  shell.name='Coachwork'
  if(player){
    refinePanels(shell.geometry)
    shell.userData.bonnet=new T.Vector3(nose,waist,sport?.124:.071)
  }
  shell.material.side=T.DoubleSide
  const glass=windows.add(body,.122,.287),broken=splinters.add(body,.181,.313)
  glass.name='Glazing'
  broken.name='Fractured glazing'
  for(const mesh of [glass,broken]){
    mesh.castShadow=false
    mesh.material.side=T.DoubleSide
    mesh.material.transparent=true
    mesh.material.forceSinglePass=true
    mesh.material.opacity=mesh===glass?.657:.783
    mesh.material.depthWrite=false
  }
  const finish=player?finishVehicle(shell,paint):undefined
  // Select whole panes without duplicating draws. Their build order is
  // windshield, rear screen, driver and passenger side.
  const glazing=[glass,broken]
  panes.push(glazing.map(m=>m.geometry.attributes.position.count))
  if(player)for(const m of glazing)m.geometry.setIndex(new T.BufferAttribute(
    new Uint16Array(m.geometry.attributes.position.count),1))
  let windshieldBroken=false
  function selectPanes(d:number,zones?:Crush){
    const failed=zones?[
      Math.max(zones[0],zones[1])>.83,Math.max(zones[2],zones[3])>.83,
      Math.max(zones[0],zones[2])>.94,Math.max(zones[1],zones[3])>.94
    ]:Array(4).fill(d>=.63)
    cracks?.(zones)
    windshieldBroken=failed[0]
    if(zones)failed[0]=false
    glazing.forEach((m,k)=>{
      if(!player){m.visible=failed[0]===!!k;return}
      const index=m.geometry.index!
      let count=0
      for(let j=0;j<panes.length-1;j++){
        if(failed[j]!==!!k)continue
        for(let i=panes[j][k];i<panes[j+1][k];i++)index.setX(count++,i)
      }
      index.needsUpdate=true
      m.geometry.setDrawRange(0,count)
      m.visible=count>0
    })
  }
  const deform=dent(shell,player),intact=dent(glass,player),shattered=dent(broken,player)
  const signal=lenses(body,lamp,player)
  const covers=lampo?dent(body.getObjectByName('Lamp covers') as T.Mesh,player):undefined
  const wipe=player?wipers(body,waist,nose,wind,height):undefined
  let previous=-1,prior:Crush|undefined
  function update(travel:number,steer:number,braking:boolean,damage:number,lights:boolean,tick:number,offsets?:Float32Array,zones?:Crush,velocity=0){
    instruments?.(steer,velocity)
    const d=T.MathUtils.clamp(damage,0,1),disabled=d>=1
    wheels.roll(travel,steer,offsets,zones)
    signal(lights,braking,tick,disabled,d,zones)
    if(previous===d&&prior===zones)return
    prior=zones
    finish?.(zones)
    previous=d
    covers?.(d,zones)
    deform(d,zones)
    intact(d,zones)
    shattered(d,zones)
    selectPanes(d,zones)
    shell.material.color.setScalar(zones?1-.09*d:disabled?.326:1-.26*d)
    body.position.y=disabled?-.069:0
    body.rotation.z=disabled?-.065:0
    body.rotation.x=disabled?-.026:0
  }
  update(0,0,false,0,false,0)
  if(model==='mini')root.scale.set(.87,1,.71)
  return {root,body,update,wipe,headY,tailY,get windshieldBroken(){return windshieldBroken}}
}


export function makeLampo(){
  return makeCar('coupe',0xbd482c,true)
}

export function quayCoupe(){
  return makeCar('coupe',0x214a77,false,true)
}

export function fleetCar(id:string,color:number){
  return makeCar(id==='rosso'?'coupe':'sedan',color,false,false,id)
}
