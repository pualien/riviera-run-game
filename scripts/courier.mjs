// The rig rest pose uses straight limbs. Gait clips solve the knee pole in the
// sagittal plane, marking actual foot support rather than estimated key times.
import * as T from 'three'
import {batch,loft,exportScene} from './mesh.mjs'
import {writeFileSync} from 'node:fs'
const model=new T.Scene()
const parts=batch('Courier',{roughness:.82})
const bones=[],joints={}
function joint(name,parent,x,y,z) {
  const b=new T.Bone()
  b.name=name;b.position.set(x,y,z)
  joints[name]=b;bones.push(b);parent.add(b)
  return b
}
const {sin,cos,PI}=Math,tau=PI*2
const leg=.455,ankle=.097
const pelvis=joint('Hips',model,0,ankle+2*leg,0)
const spine=joint('Spine',pelvis,0,.108,0)
const neck=joint('Neck',spine,0,.387,-.013)
const head=joint('Head',neck,0,.07,-.009)
const sides=[-1,1]
const side=s=>s===1?'R':'L'
for(const s of sides) {
  const n=side(s)
  const thigh=joint('Thigh'+n,pelvis,s*.102,0,0)
  const shin=joint('Shin'+n,thigh,0,-leg,0)
  joint('Boot'+n,shin,0,-leg,0)
  const arm=joint('Arm'+n,spine,s*.203,.307,0)
  const elbow=joint('Forearm'+n,arm,s*.046,-.303,.003)
  const hand=joint('Hand'+n,elbow,s*.032,-.249,0)
  if(s===1)joint('Grip',hand,.012,-.066,-.012)
}
joint('SeatContact',pelvis,0,-.077,.073)
model.updateMatrixWorld(true)
const skin='#ba805a',shadow='#7d4938',hair='#39271e',beard='#65432f'
const khaki='#645b4c',jack='#914522',seam='#bb7343',dark='#522c20'
const leather='#452f23',rubber='#241c17',steel='#b29974'
let seed=1001
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const bare=new Set(),eyes=new Set(),boots=new Set()
function weight(name,secondary,amount=0) {
  const target=parts.all.at(-1),p=target.attributes.position,b=bones.indexOf(joints[name])
  if(b<0)throw Error('Missing influence '+name)
  const idx=[],w=[]
  for(let i=0;i<p.count;i++){
    const t=typeof amount==='function'?amount(p.getY(i)):amount
    idx.push(b,secondary?bones.indexOf(joints[secondary]):0,0,0)
    w.push(1-t,t,0,0)
  }
  target.setAttribute('skinIndex',new T.Uint16BufferAttribute(idx,4))
  target.setAttribute('skinWeight',new T.Float32BufferAttribute(w,4))
}
function cloth(c,rings,rig,fold=.011,n=18) {
  const path=rings.map(([y,w,d,x=0,z=0,a=1],j)=>Array.from({length:n},(_,i)=>{
    const t=i*tau/n
    // Broad folds run down the length of the garment. Shorter oblique
    // creases bunch at flexion points, then flatten out towards the chest.
    const bunched=Math.exp(-((y-1.146)**2)/.015)+Math.exp(-((y-.51)**2)/.006)
    const crease=sin(t*3+j*1.36+1.24*sin(t+.7*j))
    const wrinkle=fold*(.37*sin(t*6+.14*j)+.27*sin(t*4+.09*j)+(.22+.39*bunched)*crease+.18*(rand()-.5))
    const pull=fold*(.74*sin(t*2+.23*j)+.22*cos(t*4+.37*j))
    return [x+cos(t)*(w+wrinkle),y+wrinkle*.26+pull,z+sin(t)*(d+wrinkle)]
  }))
  const material=new T.Color(c)
  parts.append(loft(path,true),(_,i)=>material.clone().multiplyScalar((.88+.24*rand())*(rings[Math.floor(i/n)][5]??1)))
  weight(...rig)
  return path
}
function tube(b,c,r,path){parts.tube(c,r,path,5,true);weight(b)}
function ell(b,c,r,at,rot,n=12,m=7){parts.ellipse(c,r,at,rot,n,m);weight(b)}
function box(b,c,d,at,r=0,rot){parts.box(c,d,at,r,rot);weight(b)}
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v))
ell('Hips',khaki,[.18,.109,.114],[0,1.012,.013])
// Belled jacket waist with an overlapping canvas yoke and seam stitching.
const jacket=cloth(jack,[
  [.942,.125,.09,0,-.013,.48],[.949,.202,.164,0,-.002,.76],[.969,.208,.167,0,-.002,1.21],
  [.986,.204,.161,0,.001,.91],[1.016,.202,.154,0,.003,.89],[1.065,.194,.143,0,.009,1.11],
  [1.093,.183,.137,0,.009,.82],[1.12,.185,.126,0,0,.78],[1.17,.179,.136,0,.008,1.15],
  [1.206,.174,.132,0,.011,.81],[1.221,.179,.139,0,.011,1.19],[1.248,.176,.134,0,.011,.81],
  [1.267,.185,.146,0,.006,1.09],[1.302,.192,.141,0,.005,.89],[1.353,.202,.15,0,.004,.88],
  [1.378,.21,.146,0,0,.83],[1.394,.224,.151,0,0,1.13],[1.439,.216,.14,0,0,1.02],
  [1.47,.162,.125,0,0,1.12],[1.494,.117,.109,0,0,.88],[1.503,.065,.069]
],['Spine','Hips',y=>clamp((1.17-y)/.12)],.011,32)
// The jacket hem rides up with the leading leg at the front of the hip.
const hem=parts.all.at(-1).attributes
for(let i=0;i<hem.position.count;i++){
  const y=hem.position.getY(i),z=hem.position.getZ(i),x=hem.position.getX(i)
  if(y>1.048||z>-.023)continue
  const raised=.55*clamp((1.048-y)/.08)*clamp((-z-.023)/.077)
  hem.skinIndex.setXYZW(i,bones.indexOf(pelvis),bones.indexOf(joints['Thigh'+side(Math.sign(x))]),0,0)
  hem.skinWeight.setXYZW(i,1-raised,raised,0,0)
}
// Turned canvas collar with a lower dark fold and double-stitched shoulder yoke.
cloth('#71311d',[[1.466,.118,.112],[1.48,.133,.125],[1.493,.126,.118],[1.535,.084,.085],[1.523,.076,.073]],['Spine'],.004)
cloth('#9a4a2b',[[1.465,.127,.123,0,-.013,.48],[1.474,.136,.128,0,-.012,1.07],
  [1.507,.112,.11,0,-.014,.96],[1.524,.093,.092,0,-.014,1.08],[1.52,.083,.086]],['Spine'],.003)
// Trace the actual garment for the double seam, especially at the shoulder.
const yoke=jacket[16].slice(3,14)
tube('Spine',dark,.003,yoke)
tube('Spine',seam,.0015,yoke.map(([x,y,z])=>[x,y+.004,z+.001]))
const seamDown=jacket.slice(7,17).map(r=>r[8])
tube('Spine',dark,.0027,seamDown)
tube('Spine','#ac6748',.0014,seamDown.map(([x,y,z])=>[x+.003,y,z+.001]))
for(const side of [3,13]){
  tube('Spine',dark,.0026,jacket.slice(11,19).map(r=>r[side]))
}
// Worn shoulder strap. The strap and card pouch share the hem weighting.
// Each control point carries its own local width axis over the shoulder.
const strap=[
  [-.17,1.008,.111, .018,-.012,.013],[-.134,1.102,.122,.019,-.012,.009],
  [-.075,1.205,.145,.019,-.012,.006],[-.018,1.287,.157,.019,-.012,.002],
  [.056,1.393,.163,.019,-.012,-.003],[.106,1.449,.126,.021,-.012,-.009],
  [.135,1.465,.072,.022,-.01,-.004],[.149,1.473,.018,.023,-.01,0],
  [.151,1.473,-.032,.023,-.01,0],[.135,1.463,-.087,.022,-.012,0],
  [.098,1.409,-.16,.021,-.013,-.002],[.051,1.337,-.165,.02,-.013,0],
  [-.01,1.233,-.147,.02,-.013,0],[-.072,1.161,-.134,.02,-.013,.002],
  [-.126,1.076,-.126,.019,-.013,-.009],[-.176,1.021,-.087,.015,-.013,-.016],
  [-.207,.998,0,0,-.021,-.012],[-.192,.997,.081,.017,-.015,.01],[-.17,1.008,.111,.018,-.012,.013]]
const web=new T.CatmullRomCurve3(strap.map(([x,y,z])=>new T.Vector3(x,y,z)))
const cross=new T.CatmullRomCurve3(strap.map(([,,,x,y,z])=>new T.Vector3(x,y,z)))
const weave=Array.from({length:51},(_,i)=>{
  const u=i/50,p=web.getPoint(u),w=cross.getPoint(u)
  const out=w.clone().cross(web.getTangent(u)).normalize()
  return [[-1,-.005],[1,-.005],[1,.001],[.82,.0035],[0,.004],[-.82,.0035],[-1,.001]]
    .map(([offset,h])=>p.clone().addScaledVector(w,offset).addScaledVector(out,h).toArray())
})
const harness=['Spine','Hips',y=>clamp((1.17-y)/.12)]
parts.append(loft(weave,true),(_,i)=>new T.Color([2,6].includes(i%7)?'#936846':'#452e20'))
weight(...harness)
for(const edge of [3,5]){
  parts.tube('#af8c61',.00115,weave.map(row=>row[edge]),3)
  weight(...harness)
}
for(const row of [8,11]){
  const [x,y,z]=weave[row][4]
  box('Spine','#ae8d55',[.059,.009,.009],[x,y,z+.004],.002,[0,.06,-.57])
}
box('Hips','#38251b',[.117,.149,.046],[-.155,.996,.128],.018,[.035,-.58,-.12])
box('Hips','#63402a',[.119,.061,.042],[-.161,1.034,.137],.014,[.035,-.58,-.12])
ell('Hips','#ac8556',[.009,.009,.004],[-.174,1.023,.155],[0,-.58,0],8,5)
box('Hips','#78371e',[.25,.04,.026],[0,1.067,.151],.007)
tube('Hips',seam,.0016,[[-.119,1.081,.164],[0,1.081,.164],[.119,1.081,.164]])
tube('Hips',dark,.002,[[-.119,1.051,.164],[0,1.051,.164],[.119,1.051,.164]])
for(let i=0;i<5;i++)ell(i<2?'Hips':'Spine',steel,[.007,.008,.006],[0,1.025+i*.085,-.146])
for(const s of sides) {
  const n=side(s),u='Thigh'+n,l='Shin'+n,f='Boot'+n,a='Arm'+n,e='Forearm'+n,h='Hand'+n
  ell('Hips','#725233',[.012,.011,.004],[s*.098,1.067,.166])
  ell('Hips','#d3ac69',[.007,.007,.003],[s*.098,1.067,.169],undefined,8,4)
  box('Spine','#8b3519',[.122,.132,.029],[s*.089,1.324,-.133],.012,[0,s*-.17,0])
  box('Spine',jack,[.128,.045,.029],[s*.09,1.379,-.141],.012,[0,s*-.17,0])
  ell('Spine',steel,[.007,.007,.004],[s*.083,1.37,-.157])
  // Pants creases weighted between the thigh and shin at the knee.
  const legRings=[
    [.118,.066,.078,.003,.7],[.143,.085,.09,.007,1.2],[.163,.086,.091,0,.92],[.184,.079,.081,.009,.67],
    [.203,.093,.083,.015,1.09],[.236,.074,.072,.013,.78],[.327,.078,.079,.019,1.12],
    [.392,.081,.088,.016,1.06],[.469,.079,.079,.012,.85],[.49,.082,.09,.009,1.23],
    [.515,.073,.079,.004,.95],[.537,.084,.085,0,.82],[.572,.083,.092,-.005,1.15],
    [.592,.074,.083,.008,.83],[.64,.083,.083,.011,1.08],[.726,.093,.097,.013,.97],
    [.815,.103,.119,.022,.91],[.886,.096,.112,.017,.89],[.959,.085,.108,.011,.72],[1.014,.054,.072,.01,.77]]
  cloth(khaki,legRings.map(([y,w,d,z,q])=>[y,w,d,s*.102,z,q]),[l,u,y=>clamp((y-.482)/.123)],.015)
  box(u,'#514739',[.126,.103,.015],[s*.104,.87,.124],.006,[0,s*.113,-s*.079])
  box(u,'#71634e',[.132,.032,.014],[s*.111,.909,.135],.005,[0,s*.113,-s*.079])
  ell(u,'#564234',[.007,.007,.004],[s*.103,.906,.144],undefined,8,4)
  tube(u,'#867359',.0018,[[s*.053,.904,.136],[s*.053,.829,.138],[s*.107,.813,.135],[s*.16,.829,.129],[s*.16,.901,.129]])
  box(u,'#605039',[.04,.159,.137],[s*.196,.733,.012],.014,[.043,0,-s*.041])
  box(u,'#766246',[.044,.047,.147],[s*.194,.798,.015],.009)
  tube(u,'#4e422e',.003,[[s*.184,.62,.019],[s*.197,.668,.019],[s*.208,.87,.024]])
  // Leather ankle boot, outsole and laces.
  const x=s*.102
  // Rounded toe box and narrowed arch, with a continuous welt around both.
  const bootStart=parts.all.length
  const boot=[[.001,.011,.031,-.059,rubber],[.001,.065,.137,-.059,rubber],
    [.013,.069,.14,-.059,rubber],[.03,.069,.141,-.059,rubber],
    [.033,.07,.141,-.059,'#754a2c'],[.04,.069,.141,-.059,'#825934'],
    [.043,.066,.138,-.059,'#35271f'],[.069,.065,.136,-.057,leather],
    [.085,.063,.128,-.053,'#654430'],[.097,.06,.11,-.039,leather],
    [.112,.059,.093,-.025,'#452f24'],[.161,.058,.068,-.002,'#3b2b22'],
    [.168,.057,.063,-.002,'#2c201a']]
  parts.append(loft(boot.map(([y,w,d,z])=>Array.from({length:18},(_,i)=>{
    const t=i*tau/18,front=Math.max(0,-sin(t))
    const width=w*(.94+.14*front-.09*Math.exp(-((sin(t)-.27)**2)/.08))
    return [x+width*Math.sign(cos(t))*Math.abs(cos(t))**.61-s*.006*front,
      y+.005*front**6,z+d*Math.sign(sin(t))*Math.abs(sin(t))**.76]
  })),true),(_,i)=>new T.Color(boot[Math.floor(i/18)][4]))
  weight(f)
  tube(f,'#37261a',.003,[[x-.048,.074,.047],[x,.075,.078],[x+.048,.074,.047]])
  for(let i=0;i<4;i++)tube(f,'#977c5a',.003,[[x-.033,.101+i*.012,-.127+i*.009],[x,.111+i*.012,-.129+i*.009],[x+.033,.104+i*.012,-.127+i*.009]])
  for(let i=bootStart;i<parts.all.length;i++)boots.add(parts.all[i])
  // Sleeves end on the forearm, rolled above a worn leather wristband.
  const sleeve=[
    [1.019,.05,.058,.256,.72],[1.026,.071,.075,.255,1.21],[1.057,.069,.074,.254,1.18],
    [1.064,.06,.062,.254,.65],[1.082,.071,.079,.252,1.18],[1.115,.073,.073,.249,.84],
    [1.14,.074,.076,.246,1.06],[1.167,.061,.064,.243,.67],[1.188,.078,.086,.24,1.18],
    [1.218,.066,.074,.237,.82],[1.244,.074,.086,.231,1.09],[1.273,.069,.081,.224,.89],[1.355,.075,.09,.209,1.02],
    [1.4,.076,.09,.195,.96],[1.431,.068,.091,.18,1.18],[1.453,.054,.08,.159,.94],[1.461,.035,.057,.137,.88]]
  cloth(jack,sleeve.map(([y,w,d,x,q])=>[y,w,d,s*x,.007,q]),[e,a,y=>clamp((y-1.071)/.111)],.009,16)
  // The sleeve cap is sewn to the yoke. Blend it into the spine as the arm
  // swings, keeping the outer deltoid free to rise.
  const sleeveRig=parts.all.at(-1).attributes
  for(let i=0;i<sleeveRig.position.count;i++){
    const y=sleeveRig.position.getY(i),x=Math.abs(sleeveRig.position.getX(i))
    if(y<1.334)continue
    const anchored=clamp((y-1.334)/.127)*clamp((.277-x)/.088)
    sleeveRig.skinIndex.setXYZW(i,bones.indexOf(joints[a]),bones.indexOf(spine),0,0)
    sleeveRig.skinWeight.setXYZW(i,1-anchored,anchored,0,0)
  }
  // A fluted leather patch sits just proud of the rolled sleeve.
  ell(e,'#6a4b35',[.05,.072,.019],[s*.266,1.13,.067],[.071,s*.42,0])
  for(const zOff of [-1,1])tube(e,'#997759',.0016,
    [[s*.273+zOff*.014,1.192,.078],[s*.27+zOff*.035,1.164,.078-s*zOff*.009],
     [s*.269+zOff*.035,1.119,.082-s*zOff*.009],[s*.272+zOff*.012,1.079,.077]])
  cloth('#844124',[[1.021,.067,.067,s*.255,.009,.64],[1.026,.072,.074,s*.255,.009,1.21],
    [1.039,.072,.077,s*.253,.009,.73],[1.047,.078,.079,s*.253,.009,1.1],[1.063,.073,.072,s*.253,.009,.81]], [e],.004,14)
  const wrist=parts.all.length
  cloth(skin,[[.856,.021,.027,s*.282],[.88,.025,.033,s*.28,.001],
    [.901,.027,.035,s*.279,.003],[.936,.032,.039,s*.277,.004],
    [.981,.039,.045,s*.27,.002],[1.028,.045,.05,s*.262,0,.81],[1.06,.047,.05,s*.257,0,.59]], [e],.0004,14)
  cloth(skin,[[.799,.013,.028,s*.302],[.808,.019,.039,s*.298],[.825,.022,.042,s*.294],
    [.846,.025,.038,s*.285],[.861,.021,.034,s*.281],[.886,.022,.028,s*.28]], [h],.0004,12)
  for(let i=0;i<4;i++){
    const z=-.033+i*.02
    // The loaded fingers wrap back around the 26 mm grip. The opposite
    // hand hangs open, with lengths staggered from index to pinky.
    const curl=s>0?[[.274,.805,.003],[.274,.794,.008],[.281,.786,.009],
      [.294,.782,.009],[.307,.787,.011],[.311,.805,.011],[.296,.822,.009]]:
      [[.273,.746,.003],[.278,.748,.008],[.292,.758,.008],[.301,.776,.01],
       [.303,.802,.011],[.296,.824,.01]]
    const skew=s>0?0:[.009,0,.005,.017][i]
    parts.append(loft(curl.map(([xx,y,r])=>Array.from({length:7},(_,k)=>{
      const a=k*tau/7
      return [s*xx+r*cos(a),y+skew,z+r*.94*sin(a)]
    })),true),p=>new T.Color(skin).multiplyScalar(.73+clamp((Math.abs(p.x)-.278)/.031)*.33))
    weight(h)
  }
  ell(h,skin,[.014,.033,.02],[s*.27,.827,-.024],[.44,0,.13*s])
  ell(h,skin,[.012,.022,.012],[s*.271,.799,-.041],[.61,0,.24*s],9,5)
  for(let i=wrist;i<parts.all.length;i++)bare.add(parts.all[i])
  if(s<0){
    parts.cylinder('#493022',.035,.023,[s*.28,.904,.001]).scale(1,1,1.19);weight(e)
    for(const [x,r,c] of [[-.316,.023,steel],[-.319,.02,'#212422']]){
      parts.cylinder(c,r,.004,[x,.905,0],[0,0,PI/2],14);weight(e)
    }
    tube(e,'#f3d9ac',.0012,[[-.322,.915,.005],[-.322,.905,0],[-.322,.896,.013]])
  }
}
// Continuous profile from chin to crown. The nose, orbital rims, cheekbones
// and mouth share vertices, so grazing light never exposes a separate nose.
const headStart=parts.all.length
ell('Neck',skin,[.066,.116,.067],[0,1.536,-.007],undefined,18,10)
const profile=[
  // Y, half-width, skull Z centre, depth, nasal projection
  [1.544,.018,-.077,.033,0],[1.549,.034,-.066,.05,0],[1.554,.045,-.052,.067,0],
  [1.562,.058,-.04,.081,0],[1.571,.066,-.034,.084,0],[1.582,.07,-.03,.086,0],
  [1.588,.072,-.029,.089,0],[1.592,.073,-.028,.092,0],[1.595,.074,-.028,.09,0],
  [1.599,.075,-.028,.093,0],[1.604,.075,-.027,.092,.001],[1.61,.076,-.025,.094,.003],
  [1.615,.076,-.024,.095,.006],[1.618,.076,-.023,.095,.018],[1.622,.077,-.023,.096,.026],
  [1.627,.078,-.021,.096,.029],[1.633,.079,-.02,.096,.025],[1.64,.08,-.019,.096,.021],
  [1.645,.081,-.018,.097,.019],[1.65,.081,-.017,.097,.015],[1.656,.081,-.016,.098,.012],
  [1.661,.08,-.016,.101,.008],[1.667,.08,-.015,.104,.005],[1.673,.081,-.014,.104,.002],
  [1.684,.081,-.012,.105,0],[1.703,.08,-.01,.104,0],[1.722,.075,-.009,.098,0],
  [1.742,.067,-.008,.086,0],[1.761,.056,-.008,.073,0],[1.776,.034,-.008,.046,0],
  [1.78,.002,-.008,.003,0]]
const falloff=(d,scale)=>Math.exp(-((d/scale)**2))
function contour(row,x){
  const [y,w,z,d,nose]=profile[row],a=Math.abs(x)
  const socket=falloff(a-.032,.019)*falloff(y-1.651,.009)
  const cheek=falloff(a-.045,.019)*falloff(y-1.633,.013)
  const temples=falloff(a-.069,.014)*falloff(y-1.661,.014)
  const wing=falloff(a-.012,.006)*falloff(y-1.622,.0047)
  const upperLip=falloff(a-.006,.005)*falloff(y-1.599,.003)
  return z-d*Math.pow(Math.max(0,1-(x/w)**2),.37)+socket*.005+temples*.003-cheek*.006
    -nose*falloff(a,.0095)-wing*.01-upperLip*.002
}
const face=loft(profile.map(([y,w,z,d],j)=>{
  // The face gets a denser grid than the rear, with samples on the bridge.
  const row=Array.from({length:17},(_,i)=>[w*cos(i*PI/16),y,z+d*sin(i*PI/16)])
  for(let i=1;i<32;i++){
    const x=-w*sin((16-i)*PI/32)*(.68+.32*(1-cos((16-i)*PI/32)))
    row.push([x,y,contour(j,x)])
  }
  return row
}),true)
// Short profile steps shape the lips and nose. Smooth the shading between
// these rings over the flanks so no lip contour runs across the cheek.
const faceNormals=face.attributes.normal
const ringSize=faceNormals.count/profile.length
for(let pass=0;pass<4;pass++){
  const source=faceNormals.clone()
  for(let i=ringSize;i<source.count-ringSize;i++){
    const x=Math.abs(face.attributes.position.getX(i))
    const k=clamp((x-.019)/.022)*.31
    const normal=new T.Vector3().fromBufferAttribute(source,i).multiplyScalar(1-2*k)
    for(const delta of [-ringSize,ringSize])normal.addScaledVector(new T.Vector3().fromBufferAttribute(source,i+delta),k)
    faceNormals.setXYZ(i,...normal.normalize().toArray())
  }
}
parts.append(face,p=>{
  const x=Math.abs(p.x),y=p.y
  const sideburn=clamp((x-.067)/.011)*clamp((1.692-y)/.017)*clamp((-.012-p.z)/.016)
  const stubble=clamp((1.588+.035*(x/.077)**2-y)/.019)
  const jaw=falloff(y-1.566,.026)*falloff(x-.042,.031)
  const fold=falloff(x-.013-.38*(1.623-y),.006)*falloff(y-1.608,.015)
  const moustache=clamp((.026-x)/.007)*falloff(y-1.606,.005)
  const socket=falloff(x-.032,.021)*falloff(y-1.651,.012)
  const blush=falloff(x-.045,.025)*falloff(y-1.63,.011)
  const c=new T.Color(skin)
  if(p.z<-.018){
    c.lerp(new T.Color('#c36b56'),.5*blush+.31*falloff(x,.015)*falloff(y-1.628,.009))
    c.multiplyScalar(1-.17*fold-.12*jaw)
    c.lerp(new T.Color('#93533f'),.73*socket)
    c.lerp(new T.Color(beard),Math.max(stubble*.68,sideburn,moustache*.81))
    if(x<.021&&y>1.591&&y<1.6)c.lerp(new T.Color('#9c5243'),.89)
  }
  if(y>1.675)c.lerp(new T.Color(hair),clamp((y-1.715+.056*(x/.081)**3)/.008))
  return c.multiplyScalar(.942+.092*rand())
})
weight('Head')
tube('Head','#623429',.0012,[[-.02,1.594,-.117],[-.009,1.595,-.119],[0,1.594,-.12],[.01,1.595,-.119],[.02,1.594,-.117]])
for(const s of sides){
  // Ear helix, concha and tragus, each anchored to the skull.
  ell('Head',skin,[.012,.029,.016],[s*.08,1.628,-.009],[.092,0,-.17*s])
  ell('Head',shadow,[.004,.016,.009],[s*.089,1.63,-.009],[.12,0,-.17*s])
  tube('Head','#cc8965',.0028,[[s*.09,1.629,-.021],[s*.091,1.646,-.019],[s*.088,1.649,-.008],[s*.088,1.641,.001],[s*.087,1.624,.001]])
  ell('Head',skin,[.004,.007,.005],[s*.09,1.623,-.017],undefined,8,4)
  ell('Head','#532d25',[.0034,.0016,.0032],[s*.009,1.618,-.128],undefined,7,4)
  // The lids converge at the corners, leaving only an almond of sclera.
  const eye=(u,v)=>[s*(.032+u*.014),1.651+.0011*u+v*(1-u*u),-.113+.0056*u+.005*u*u]
  const arc=v=>[-.99,-.6,0,.6,.99].map(u=>eye(u,v))
  const eyeStart=parts.all.length
  const sclera=loft([arc(-.0038),arc(.0045)])
  // The face is an open patch; don't span the inner and outer corners.
  sclera.setIndex(Array.from(sclera.index.array.slice(0,-6)))
  if(s>0)sclera.index.array.reverse()
  sclera.computeVertexNormals()
  parts.append(sclera,'#d7c3ad');weight('Head')
  ell('Head','#483126',[.005,.0044,.0017],[s*.032,1.6521,-.1135],[0,-s*.38,0],10,5)
  ell('Head','#221917',[.0027,.0027,.001],[s*.032,1.6521,-.1146],[0,-s*.38,0],7,4)
  ell('Head','#e4cbaa',[.0008,.0008,.0006],[s*.032+.001,1.6536,-.1156],[0,-s*.38,0],6,4)
  for(let i=eyeStart;i<parts.all.length;i++)eyes.add(parts.all[i])
  tube('Head','#593429',.0012,arc(.0049))
  tube('Head','#ae7050',.0014,arc(-.0048))
  tube('Head','#976249',.0015,arc(.008))
  tube('Head','#533829',.0024,[[s*.013,1.665,-.119],[s*.024,1.667,-.117],[s*.041,1.668,-.109],[s*.057,1.664,-.096]])
}
for(let i=headStart;i<parts.all.length;i++)bare.add(parts.all[i])
// A continuous swept cap follows the changing hairline. Tapered layered
// strands use the same flow field to keep their roots embedded in the scalp.
const hairPoint=(a,u,raised=0)=>{
  const t=a+.65*u+.056*sin(u*6+a*4)
  const pitch=1.77+.78*Math.max(0,sin(t))-.49*Math.max(0,-sin(t))+.025*cos(t*13)
  const phi=u*pitch
  const nape=clamp((u-.83)*5)*Math.max(0,sin(t))
  const w=(.092+raised+.002*cos(t*9+u*5)-.006*nape)*sin(phi)
  const y=1.677+(.112+raised)*cos(phi)+.002*sin(t*8+u*6)
  return [cos(t)*w-.014*Math.pow(1-u,2),y,-.009+sin(t)*w*1.31]
}
const hairStart=parts.all.length
const cap=loft(Array.from({length:14},(_,j)=>Array.from({length:36},(_,i)=>hairPoint(i*tau/36,1-j*.0769))),true)
parts.append(cap,()=>new T.Color(hair).multiplyScalar(.48+.48*rand()))
weight('Head')
for(let i=0;i<110;i++){
  const t=i*tau/110+.042*rand(),u0=.44*rand(),length=.9+rand()*.139-u0
  const shade=new T.Color('#4a3023').multiplyScalar(.49+rand()*.89)
  const width=.038+rand()*.117,h=.003+.011*rand()
  const strips=Array.from({length:7},(_,j)=>{
    const f=j/6,u=u0+f*length
    const a=t+.22*sin(Math.PI*f)+.052*sin(f*8+4*t)
    const w=width*(1-f*f*.98)
    const raised=h*Math.sin(Math.PI*f)+.0008
    return [hairPoint(a-w,u,raised*.54),hairPoint(a,u,raised+.0015),hairPoint(a+w,u,raised*.31)]
  })
  const g=loft(strips)
  const indices=[]
  for(let j=0;j<6;j++){
    const a=3*j
    indices.push(a,a+1,a+3,a+1,a+4,a+3,a+1,a+2,a+4,a+2,a+5,a+4)
  }
  g.setIndex(indices);g.computeVertexNormals()
  parts.append(g,(_,k)=>shade.clone().multiplyScalar(k%3===1?1.08:.58))
  weight('Head')
}
// A negative V labels untextured sections of this one-draw skin. The
// shader never samples the weave for skin, hair, leather or corneas.
const skinUV=[]
for(const [index,g] of parts.all.entries()){
  const tag=eyes.has(g)?-4:index>=hairStart?-3:boots.has(g)?-2:bare.has(g)?-1:0
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    // The scan spans 27.1 cm. Leave UVs continuous across repeat boundaries.
    if(tag)skinUV.push(0,tag)
    else skinUV.push(p.getX(i)/.271,p.getY(i)/.271)
  }
}
const geom=parts.geometry()
geom.setAttribute('uv',new T.Float32BufferAttribute(skinUV,2))
const mesh=new T.SkinnedMesh(geom,parts.mat)
mesh.name='Jacket'
model.add(mesh)
mesh.bind(new T.Skeleton(bones))
const clips=[],manifest=[]
const contact={walk:.52,run:.32}
const stride={walk:1.41,run:2.49}
function clip(label,duration,frames) {
  const tracks=[]
  for(const name of Object.keys(joints)) {
    const times=[],values=[]
    for(let i=0;i<=frames;i++) {
      const t=i/frames,cycle=sin(t*tau),u=label==='exit'?1-t:t
      const moving=label in stride,run=label==='run',sit=label==='seated'?1:['enter','exit'].includes(label)?u:0
      const reach=label==='handoff'?sin(t*PI):0
      const bob=moving?(.019-(run?.037:.019)*cos((t-.05)*tau*2)):0
      // Transfer body weight to the planted foot. Counter the pelvis in
      // the thigh so the sole does not slide laterally with each stride.
      const sway=moving?(run?.012:.023)*sin((t+(run?.09:0))*tau):0
      const height=moving?(run?.879:.909)+bob:T.MathUtils.lerp(1.001,.504,sit)
      const rotations={
        Hips:[0,0,0],Spine:[moving?-.053-(run?.13:0):-.02*sin(t*tau)-reach*.172,moving?-.118*cos(t*tau):.042+.029*sin(t*tau),moving?.027*cycle:-.022],
        Neck:[moving?(run?.15:.049):0,moving?.085*cos(t*tau):0,0],
        Head:[-.022+.015*sin(t*tau),moving?.033*cos(t*tau):-.082+.091*sin(t*tau),moving?-.021*cycle:.018],
      }
      for(const s of sides) {
        const n=side(s),phase=(t+(s>0?0:.5))%1
        const stance=contact[label]??.5,travel=stride[label]??0
        const swing=clamp((phase-stance)/(1-stance))
        const f=travel*(phase-stance*.5-swing*swing*(3-2*swing))
        const lift=moving?(run?.368:.131)*sin(swing*PI)**2:0
        const dz=moving?f:(s===1?.073:-.079)
        const drop=height-ankle-lift
        const bend=Math.acos(clamp(Math.hypot(drop,dz)/(2*leg)))
        const theta=Math.atan2(-dz,drop)+bend
        const roll=moving?sin(PI*swing)*(run?.98:.37):0
        rotations['Thigh'+n]=[T.MathUtils.lerp(theta,1.613,sit),moving?0:-.096*s*(1-sit),-Math.atan2(sway,drop)]
        rotations['Shin'+n]=[T.MathUtils.lerp(-2*bend,-1.484,sit),0,0]
        rotations['Boot'+n]=[T.MathUtils.lerp(2*bend-theta-roll,-.065,sit),0,0]
        const swingArm=moving?-s*cos((t-.067)*tau)*(run?.73:.41):0
        rotations['Arm'+n]=[swingArm-.231+.885*sit+reach*(s>0?1.13:.23),-.037*s+.176*s*sit,.012*s-.096*s*sit]
        const recoil=moving?-s*cos((t-.127)*tau):0
        rotations['Forearm'+n]=[.348+(run?.69:0)+.62*sit+reach*.355+recoil*(run?.23:.108),0,-.074*s*sit]
        rotations['Hand'+n]=[-.064*recoil,-.083*s*(1-sit),0]
        if(label==='carry'&&s>0){
          rotations.ArmR=[-.203+.035*cycle,0,.078]
          rotations.ForearmR=[.347,0,0]
          rotations.HandR=[-.133,0,0]
        }
      }
      times.push(t*duration)
      if(name==='Hips') values.push(sway,height,0)
      else if(rotations[name])values.push(...new T.Quaternion().setFromEuler(new T.Euler(...rotations[name])).toArray())
    }
    if(!values.length)continue
    if(label==='carry'&&!['ArmR','ForearmR','HandR'].includes(name))continue
    if(name==='Hips')tracks.push(new T.VectorKeyframeTrack('Hips.position',times,values))
    else tracks.push(new T.QuaternionKeyframeTrack(name+'.quaternion',times,values))
  }
  clips.push(new T.AnimationClip(label,duration,tracks))
  manifest.push({label,duration,frames,stride:stride[label],markers:label in contact?
    [{foot:'right',heelStrike:0,toeRelease:contact[label]},{foot:'left',heelStrike:.5,toeRelease:(contact[label]+.5)%1}]:[]})
}
for(const args of [['idle',3,12],['walk',1.41/1.6,48],['run',2.49/4.5,48],['carry',1,12],['seated',1,2],['enter',.35,10],['exit',.35,10],['handoff',1.2,24]])clip(...args)
writeFileSync('docs/rig.json',JSON.stringify({units:'metres',forward:'-Z',markers:'fraction of cycle',bones:bones.map(b=>b.name),clips:manifest},null,2)+'\n')
await exportScene(model,'courier',clips)
