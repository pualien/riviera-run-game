import * as T from 'three'
import {batch,pivot,rounded,loft,exportScene,vec} from './mesh.mjs'

const van = new T.Scene()
const body=pivot(van,'Body')
const trim=batch('Trim',{roughness:.51,metalness:.23})
// The 2.5 m steel scan is bound to the moving panels at load time.
const paint=batch('Patina',{roughness:.53,metalness:.33})
const windows=batch('Glass',{roughness:.095,metalness:.42,transparent:true,opacity:.5})
const brake=batch('Stop',{roughness:.16,metalness:.19})
const lens=batch('Lens',{roughness:.061,metalness:.49})
const black='#17191b',rubber='#242626',chrome='#b7b3a5',dark='#343331'
const lateral=[0,0,Math.PI/2],longitudinal=[Math.PI/2,0,0]
const sides=[-1,1]
const blue='#3f737e'
const rearY=y=>2.145-.026*(y-1)**2-.029*Math.max(0,y-1)
const sideY=y=>.966-.031*(y-1)**2-.087*Math.max(0,y-1)
function band(y,width,front,back,r=.157){
  return rounded(width,back-front,r,6).map(([x,z])=>[x,y,z+(back+front)/2])
}
const levels=[.308,.355,.49,.79,.87,.96,1.008,1.03,1.064,1.11,1.28,1.55,1.79,1.86,1.915]
const tint=(hex,amount)=>(p)=>new T.Color(hex).multiplyScalar(amount(p))
const shaded=tint(blue,p=>.61+.28*p.y+.035*Math.cos(12*p.y))
// Body shell and pressed sill. The chassis narrows below the side skirts.
paint.append(loft(levels.map(y=>band(y,y<.79?1.41:2*sideY(y),
  y>1.1?-.224:-2.165+Math.max(0,y-.86)*.51,rearY(y))),true),shaded)
// Upper body has a near-vertical cargo partition behind the cab.
paint.append(loft([band(1.84,1.728,-1.2,2.088),band(1.895,1.724,-1.172,2.089),
  band(1.956,1.675,-1.107,2.067),band(1.993,1.62,-1.065,2.026),band(2.003,1.51,-.994,1.954),
  band(2.004,.34,.31,.52,.06),band(2.003,.003,.411,.414,.001)],true),shaded)
trim.box(black,[1.45,.1,3.98],[0,.289,0],.042)
trim.box(rubber,[1.706,.055,2.95],[0,1.86,.449],.027)
// Long embossings with a rounded crown instead of a separate flat roof sheet.
for(let i=-2;i<=2;i++){
  const path=[]
  for(const [w,z,y] of [[.096,-1.03,1.98],[.099,-.966,2.013],[.098,-.9,2.018],[.098,1.778,2.018],[.096,1.85,2.013],[.086,1.928,1.995]]){
    path.push(rounded(w*2,.021,.01,2).map(([x,h])=>[i*.301+x,y+h,z]))
  }
  paint.append(loft(path),'#4f7881')
}
for(const side of sides){
  trim.tube('#2a4344',.011,[[side*.794,1.972,-1.017],[side*.803,1.973,.21],[side*.802,1.972,1.958]])
  // Pressed gutter clamps take the load of the two transverse roof rails.
  // Both feet remain outside the embossed ribs and clear the rear aerial.
  for(const z of [-.69,1.59]){
    const x=side*.791
    trim.box('#232526',[.083,.049,.169],[x,1.975,z],.012)
    const foot=[[1.99,.072,.15],[2.013,.064,.13],[2.067,.047,.085],[2.08,.06,.085]]
    trim.append(loft(foot.map(([y,w,d])=>rounded(w,d,.01,2)
      .map(([dx,dz])=>[x+dx-side*(y-1.99)*.38,y,z+dz])),true),'#454640')
    trim.cylinder('#898574',.009,.012,[x+side*.015,2.025,z],lateral,6)
    trim.box('#1e2120',[.068,.047,.092],[side*.866,2.089,z],.017)
  }
}
for(const z of [-.69,1.59]){
  const arch=[]
  for(let i=0;i<=8;i++){
    const x=(i-4)*.213
    arch.push(rounded(.04,.081,.017,2).map(([dy,dz])=>[x,2.088+dy+.02*(1-x*x/.73),z+dz]))
  }
  trim.append(loft(arch),tint('#8d897f',p=>.65+.32*Math.cos(21*p.x)+.31*Math.sin(16*p.x)))
  trim.tube('#292d2c',.008,arch.map(r=>[r[0][0],r[0][1]+.005,z]),5)
}
trim.tube(black,.006,[[.68,1.968,1.85],[.706,2.36,1.9]])
trim.cylinder(black,.019,.106,[.681,2.001,1.856],[-.12,0,-.06])
trim.cylinder(black,.038,.024,[.68,1.992,1.85])
// Grille, headlights, engine cover and sloping windshield.
paint.box(shaded,[1.846,.23,.55],[0,1.005,-1.89],.096,[-.12,0,0])
trim.box(dark,[1.88,.222,.29],[0,.427,-2.085],.072)
trim.box(black,[.924,.216,.053],[0,.815,-2.154],.022)
for(let y=.732;y<.914;y+=.044)trim.box('#656563',[.89,.009,.025],[0,y,-2.188])
trim.box(black,[1.176,.073,.046],[0,.487,-2.221],.015)
windows.box('#556371',[1.646,.018,.943],[0,1.491,-1.432],.006,[-.983,0,0])
trim.box(dark,[1.62,.114,.46],[0,1.08,-1.413],.047)
trim.box(black,[1.06,.08,.23],[0,1.096,-1.34],.024)
trim.box(black,[.21,.088,.055],[0,1.739,-1.195],.025)
trim.tube(black,.014,[[0,1.739,-1.195],[0,1.843,-1.174]])
trim.append(new T.TorusGeometry(.181,.018,6,24),black,[-.46,1.136,-1.226],[-.5,0,0])
trim.box(dark,[.31,.062,.047],[-.46,1.14,-1.226],.021)
trim.cylinder(black,.045,.179,[-.46,1.1,-1.297],[1.04,0,0])
trim.box('#26282a',[1.79,.139,.958],[0,.478,-.755],.032)
pivot(body,'Seat',-.46,.48,-.81)
pivot(body,'Shelf',.46,1.229,-.81)
for(const s of sides) {
  trim.box(dark,[.524,.13,.51],[s*.46,.828,-.777],.049)
  trim.box(dark,[.541,.593,.134],[s*.46,1.065,-.515],.063,[.12,0,0])
  trim.box(black,[.298,.187,.117],[s*.46,1.464,-.474],.053)
  for(const d of sides)trim.cylinder(chrome,.012,.188,[s*.46+d*.081,1.356,-.484])
  trim.box(black,[.412,.228,.066],[s*.68,.824,-2.144],.031,[0,-s*.102,0])
  lens.box('#e2e1cc',[.358,.18,.062],[s*.664,.83,-2.16],.029,[0,-s*.102,0])
  lens.box('#d18531',[.074,.167,.05],[s*.864,.819,-2.136],.024,[0,-s*.39,0])
  trim.tube(rubber,.015,[[s*.31,1.13,-1.698],[s*.65,1.231,-1.63]])
  trim.box(rubber,[.54,.013,.018],[s*.47,1.204,-1.654],0,[0,0,s*.081])
  paint.tube(blue,.065,[[s*.896,1.053,-1.736],[s*.879,1.207,-1.638],[s*.817,1.797,-1.218],[s*.797,1.901,-1.137]],9,true)
  paint.box(blue,[.14,.794,.12],[s*.868,1.451,-.283],.044,[0,0,s*.096])
  // Segmented wheel arches with open wells, black return trim and pressed-metal lips.
  for(const a of sides){
    const z=a*1.35
    const arc=[]
    for(let i=0;i<=24;i++) {
      const t=i*Math.PI/24
      arc.push([s*.956,.33+.406*Math.sin(t),z+.412*Math.cos(t)])
    }
    trim.tube(black,.041,arc,7)
    paint.tube(blue,.036,arc.map(([x,y,z])=>[x,y+.042,z]),8)
    trim.box(black,[.233,.46,.037],[s*.821,.345,z+.409],0,[-.102,0,0])
    if(a>0){
      trim.box('#242423',[.237,.341,.036],[s*.811,.237,1.881],.014,[-.21,0,0])
      for(let i=0;i<5;i++)trim.box(black,[.012,.227,.006],[s*.811+(i-2)*.042,.196,1.911],0,[-.21,0,0])
    }
    trim.cylinder(black,.385,.012,[s*.706,.355,z],lateral,24)
    for(const d of sides) {
      // Fill the material above the wheel arch without crossing the tire.
      const contour=[]
      for(let i=0;i<=13;i++) {
        const angle=i*Math.PI/26
        const localZ=z+d*.43*Math.cos(angle)
        contour.push([[s*.952,.328+.412*Math.sin(angle),localZ],[s*.964,.79,localZ]])
      }
      const g=loft(contour)
      // Flat faces, manually set outward normals to avoid duplicated-backface cancellation.
      const idx=[]
      for(let i=0;i<13;i++)idx.push(i*2,i*2+2,i*2+3,i*2,i*2+3,i*2+1)
      if(s*d<0)idx.reverse()
      g.setIndex(idx)
      g.computeVertexNormals()
      paint.append(g,shaded)
    }
  }
  for(const [z,d] of [[0,1.854],[-1.927,.304],[1.915,.302]]){
    paint.box(shaded,[.327,.51,d],[s*.795,.563,z],.033)
  }
  trim.box(black,[.046,.107,1.844],[s*.956,.368,0],.019)
  trim.box('#363938',[.061,.072,2.349],[s*.951,.923,.858],.021)
  trim.box(black,[.039,.044,.216],[s*.976,1.026,-.074],.017)
  // Side cargo door and inset panel seams, following the crown of the body.
  const contour=rounded(2.126,1.028,.067,4).map(([z,y])=>[s*(sideY(1.344+y)+.003),1.344+y,.867+z])
  trim.tube('#1b353b',.006,[...contour,contour[0]],5,true)
  paint.box('#366a75',[.034,.634,2.018],[s*.902,1.457,.845],.016,[0,0,s*.104])
  trim.box('#172d30',[.016,.016,2.006],[s*.949,1.139,.845],0,[0,0,s*.12])
  trim.box('#355f64',[.032,.036,1.922],[s*.912,1.733,.939],.016)
  // Independent hinge and door frame. Rotate about the front pillar.
  const cabin=pivot(body,s===1?'RightDoor':'LeftDoor',s*.953,0,-1.662)
  const steel=batch('Door',{roughness:.37,metalness:.33})
  const pane=batch('SideGlass',{roughness:.11,metalness:.23,transparent:true,opacity:.37})
  steel.box(blue,[.067,.335,1.363],[-s*.016,.959,.674],.029)
  steel.box('#345d67',[.056,.474,.564],[-s*.017,.621,1.064],.023)
  steel.box('#22282c',[.058,.061,.569],[-s*.016,.392,1.069],.021)
  steel.box(rubber,[.086,.041,1.36],[-s*.021,1.113,.675],.016)
  steel.box(black,[.048,.053,.194],[s*.028,1.022,1.192],.021)
  steel.box(chrome,[.019,.02,.133],[s*.053,1.022,1.192])
  steel.box(black,[.04,.692,.055],[-s*.053,1.448,1.323],.013,[0,0,s*.101])
  steel.tube(black,.022,[[-s*.021,1.12,.036],[-s*.103,1.82,.496],[-s*.103,1.822,1.334]])
  const glass=new T.Shape()
  glass.moveTo(-.032,1.117);glass.lineTo(-.51,1.805);glass.lineTo(-1.307,1.805);glass.lineTo(-1.307,1.117)
  const glassGeom=new T.ShapeGeometry(glass)
  glassGeom.rotateY(Math.PI/2)
  if(s<0)glassGeom.index.array.reverse()
  pane.append(glassGeom,'#4e616d',[s*.086,0,0],[0,0,s*.097])
  steel.box(rubber,[.256,.048,.095],[s*.094,1.177,.189],.021)
  steel.box(black,[.184,.233,.114],[s*.19,1.27,.214],.049,[0,s*.176,0])
  steel.box('#66777b',[.152,.199,.028],[s*.195,1.27,.261],.012,[0,s*.176,0])
  pane.box('#b2bcc0',[.144,.19,.014],[s*.197,1.27,.273],.006,[0,s*.176,0])
  steel.box(black,[.019,.353,.011],[s*.016,.957,1.35])
  const door=steel.mesh(cabin)
  const {position:p}=door.geometry.attributes
  const uv=[]
  for(let i=0;i<p.count;i++)uv.push((p.getZ(i)-1.662)/2.5+.5,p.getY(i)/2.5)
  door.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  pane.mesh(cabin)
}
// Rear barn doors. Each stamped section has its own return lip and gasket.
trim.append(new T.BoxGeometry(1.48,.022,.087),'#33332f',[0,.498,2.142])
trim.box('#343433',[1.893,.161,.247],[0,.417,2.087],.078)
trim.box('#30302f',[1.742,.028,.063],[0,.445,2.194],.013)
for(let i=0;i<2;i++)trim.box('#413e3b',[1.184,.007,.008],[0,.398+i*.012,2.211])
trim.box(black,[1.545,.025,.104],[0,.456,2.17],.011)
trim.box(black,[1.517,.058,.094],[0,.463,2.157],.03)
function project(x,y,depth) {
  return [x*(1-.073*Math.max(0,y-.99)),y,rearY(y)+depth-.024*x*x]
}
function pressed(s,cy,cx,w,h,r,profile,c,batch=paint){
  const rings=profile.map(([inset,depth])=>rounded(w-2*inset,h-2*inset,Math.max(.001,r-inset),5)
    .map(([dx,dy])=>project(s*cx+dx,cy+dy,depth)))
  return batch.append(loft(rings),c)
}
for(const s of sides) {
  const panel=(w,h,cy,cx,r,d)=>rounded(w,h,r).map(([x,y])=>project(s*cx+x,cy+y,d))
  const seam=panel(.767,1.38,1.157,.389,.052,.025)
  trim.tube('#101316',.009,[...seam,seam[0]],5,true)
  pressed(s,1.157,.389,.766,1.38,.038,[[0,.013],[.007,.036],[.022,.052],[.036,.054],[.139,.054],[.251,.048],[.379,.049]],shaded)
  // Fill the final, narrow center strip. The inner stamp is a stepped recess.
  paint.box(blue,[.015,.63,.009],[s*.389,1.15,2.185])
  // Privacy glass on the rear pair. The stepped reveal, gasket and heated
  // traces share the crown of the sheet metal. The cabin stays opaque.
  pressed(s,1.445,.389,.668,.678,.07,[[0,.055],[.009,.066],[.02,.067]],'#447682')
  pressed(s,1.445,.389,.647,.658,.063,[[0,.066],[.007,.077],[.022,.076],[.025,.069]],'#252629',trim)
  const pane=pressed(s,1.445,.389,.601,.612,.046,
    [[0,.071],[.014,.072],[.057,.077],[.132,.081],[.232,.084],[.3005,.085]],
    tint('#6c8083',p=>.38+.85*(p.y-1.14)+.23*Math.exp(-((p.y-1.632)**2)/.005)),lens)
  // Supply an analytical glass normal. A sparse ring mesh alone leaves
  // diagonal hot spots on an otherwise continuous, slightly convex pane.
  const {position,normal}=pane.attributes
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i)
    const n=vec(.083*x+.29*(x-s*.375),.16+.42*(y-1.445),1).normalize()
    normal.setXYZ(i,n.x,n.y,n.z)
  }
  for(let i=0;i<8;i++){
    const y=1.214+i*.066
    const wire=Array.from({length:7},(_,j)=>{
      const x=(j-3)*.094
      return project(s*.389+x,y,.089-.15*Math.max(x*x,(y-1.445)**2))
    })
    trim.tube('#4c433c',.00215,wire,4)
  }
  // A single wiper is fitted to the driver's rear visibility pane.
  if(s<0){
    trim.cylinder('#151918',.036,.054,[-.213,1.075,2.215],longitudinal,12)
    trim.cylinder('#464243',.021,.067,[-.213,1.075,2.219],longitudinal,8)
    trim.tube('#1e1e1d',.014,[[-.213,1.076,2.249],[-.256,1.135,2.249],[-.438,1.225,2.245]],6)
    trim.box('#181c1d',[.454,.017,.031],[-.438,1.225,2.228],.007,[.07,.024,-.075])
    trim.box('#54514a',[.399,.004,.006],[-.438,1.231,2.245],0,[.07,.024,-.075])
  }
  // Bumper corners wrap the body, with a second reflector and metal fixings.
  trim.box('#30302d',[.128,.168,.364],[.882*s,.415,2.005],.061)
  trim.box('#151618',[.083,.014,.353],[.908*s,.428,2.005],.006)
  trim.cylinder('#928877',.011,.023,[s*.835,.415,2.209],longitudinal,8)
  paint.box('#3e6e78',[.683,.045,.023],[s*.386,.66,2.186],.011)
  trim.box('#121718',[.158,.464,.092],[s*.845,.721,2.123],.034,[0,s*.085,0])
  trim.box('#5e4943',[.141,.435,.047],[s*.845,.721,2.142],.021,[0,s*.085,0])
  brake.box('#841513',[.127,.126,.055],[s*.847,.853,2.163],.025,[0,s*.084,0])
  brake.box('#791310',[.129,.129,.054],[s*.847,.584,2.163],.025,[0,s*.084,0])
  lens.box('#d57813',[.129,.045,.054],[s*.847,.765,2.163],.017,[0,s*.084,0])
  lens.box('#ada590',[.129,.084,.054],[s*.847,.699,2.163],.017,[0,s*.084,0])
  for(let i=0;i<13;i++){
    const y=.537+i*.03
    trim.box(y>.653&&y<.744?'#c5bb9f':'#651b17',[.121,.003,.003],[s*.847,y,2.19],0,[0,s*.084,0])
  }
  for(const y of [.643,.786])trim.box('#3b2823',[.135,.011,.036],[s*.847,y,2.174],.004,[0,s*.084,0])
  for(const y of [.557,.881]){
    trim.cylinder('#7a574c',.005,.014,[s*.899,y,2.185],longitudinal,6)
    trim.cylinder('#7a574c',.005,.014,[s*.797,y,2.19],longitudinal,6)
  }
  trim.box(black,[.142,.064,.03],[s*.687,.409,2.202],.014)
  lens.box('#911e13',[.114,.044,.024],[s*.687,.409,2.214],.011)
  for(const y of [.531,1.418]){
    const [x,_,z]=project(s*.772,y,.052)
    trim.box('#26292a',[.106,.084,.033],[x,y,z-.009],.009)
    trim.box('#534f43',[.095,.071,.044],[x,y,z],.007)
    for(const dy of [-.026,.026])trim.box('#292827',[.091,.008,.025],[x,y+dy,z+.016],.003)
    trim.cylinder('#645548',.017,.082,[x,y,z+.016],undefined,8)
    for(const edge of sides)trim.cylinder('#867666',.007,.015,[x+edge*.031,y,z+.019],longitudinal,6)
  }
}
// A faded crossing permit, a pressed gull badge and the ribbed load step.
trim.box('#bdae86',[.094,.071,.003],[.576,1.231,2.212],0,[.08,.043,-.063])
trim.box('#9c5833',[.086,.026,.004],[.576,1.249,2.213],0,[.08,.043,-.063])
for(let i=0;i<2;i++)trim.box('#64553d',[.059-i*.021,.005,.005],[.578,1.228-i*.013,2.214],0,[.08,.043,-.063])
trim.box('#202d2e',[.204,.064,.019],[.556,.822,2.194],.008)
for(const s of sides){
  trim.tube('#c8bfa9',.007,[[.556,.812,2.205],[.556+s*.031,.831,2.205],[.556+s*.079,.837,2.205]],5)
  trim.tube('#9e9683',.004,[[.556,.803,2.205],[.556+s*.043,.813,2.205],[.556+s*.062,.816,2.205]],4)
}
trim.box('#252726',[1.086,.045,.095],[0,.423,2.209],.016)
for(let i=-13;i<=13;i++)trim.box('#4e4c42',[.012,.003,.071],[i*.038,.447,2.213])
trim.box(black,[.011,1.315,.026],[0,1.144,2.167],0,[-.019,0,0])
// High stop strip in the sheet metal lip, with its own narrow seal.
trim.box('#1b2120',[.35,.055,.077],[0,1.928,2.058],.018)
brake.box('#8d1915',[.301,.032,.02],[0,1.928,2.093],.008)
for(let i=0;i<9;i++)trim.box('#481511',[.004,.028,.002],[(i-4)*.03,1.928,2.103])
// Plate mounting seams and a shrouded light, offset to clear the opening.
pivot(body,'Plate',-.4,.817,2.225)
trim.box('#15202a',[.561,.154,.042],[-.4,.817,2.189],.019)
trim.box('#575956',[.54,.136,.021],[-.4,.817,2.21],.009)
trim.box('#293238',[.25,.04,.055],[-.4,.915,2.206],.016)
lens.box('#c1ad8c',[.168,.009,.023],[-.4,.894,2.218],.004)
for(const side of sides)trim.cylinder('#6c675c',.007,.014,[-.4+side*.239,.818,2.227],longitudinal,8)
// Old half-turn handle, key slot and an oxidized base.
trim.box('#263238',[.231,.099,.022],[.17,.97,2.192],.017)
trim.box(black,[.21,.086,.051],[.172,.97,2.201],.023)
trim.box('#57544f',[.169,.028,.041],[.172,.977,2.229],.014)
trim.cylinder('#111111',.028,.027,[.116,.876,2.206],longitudinal,12)
trim.cylinder('#918880',.019,.029,[.116,.876,2.207],longitudinal,12)
trim.box(black,[.007,.025,.004],[.116,.876,2.222])
trim.box('#b19f82',[.108,.006,.003],[.165,.982,2.25])
for(let i=0;i<2;i++)trim.box('#2c3234',[.016,.028,.028],[.089+i*.167,.976,2.222],.007)
trim.cylinder('#666662',.044,.258,[.588,.267,1.998],longitudinal)
trim.box(black,[.087,.064,.071],[.588,.319,2.065])
trim.cylinder(black,.039,.266,[.588,.267,1.998],longitudinal)
trim.mesh(body);windows.mesh(body);lens.mesh(body)
const tail=brake.mesh(body)
const lampUV=[]
for(let i=0;i<tail.geometry.attributes.position.count;i++){
  const p=vec().fromBufferAttribute(tail.geometry.attributes.position,i)
  if(p.y>1.8)lampUV.push(.5+p.x/.301,.5+(p.y-1.928)/.032)
  else lampUV.push(.5+(Math.abs(p.x)-.847)/.127,.5+(p.y-(p.y>.74?.853:.584))/.126)
}
tail.geometry.setAttribute('uv',new T.Float32BufferAttribute(lampUV,2))
const painted=paint.mesh(body)
const uv=[],{position,normal}=painted.geometry.attributes
for(let i=0;i<position.count;i++){
  const p=vec().fromBufferAttribute(position,i),n=vec().fromBufferAttribute(normal,i)
  if(Math.abs(n.y)>.68)uv.push(p.x/2.5+.5,p.z/2.5+.5)
  else uv.push((Math.abs(n.x)>.59?p.z:p.x)/2.5+.5,p.y/2.5)
}
painted.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
// Model one steel wheel. All four pivots instance the same geometry at load.
const roller=batch('Tire',{metalness:.135,roughness:.71})
const tire=[[.17,-.09],[.227,-.108],[.282,-.106],[.317,-.085],[.324,-.072],
  [.325,-.054],[.319,-.049],[.325,-.043],[.325,-.006],[.317,0],[.325,.006],
  [.325,.043],[.319,.049],[.325,.054],[.324,.072],[.317,.085],[.282,.106],[.227,.108],[.17,.09]]
roller.append(new T.LatheGeometry(tire.map(([r,y])=>new T.Vector2(r,y)),32),rubber,[0,0,0],lateral)
roller.cylinder('#7b7973',.208,.216,[0,0,0],lateral,24)
roller.cylinder('#b0aa9a',.192,.229,[0,0,0],lateral,24)
roller.cylinder('#55554f',.088,.246,[0,0,0],lateral)
for(let i=0;i<12;i++){
  const t=i*Math.PI/6
  roller.cylinder('#171717',.023,.235,[0,.15*Math.cos(t),.15*Math.sin(t)],lateral,8)
  if(i%2===0)roller.cylinder('#bbb6ac',.012,.253,[0,.068*Math.cos(t),.068*Math.sin(t)],lateral,6)
}
roller.mesh(pivot(van,'Wheel',-.809,.325,-1.35))
await exportScene(van,'van')
