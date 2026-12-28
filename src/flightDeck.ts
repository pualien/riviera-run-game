import * as T from 'three'
import {batch} from './bikes'
import type {Vehicle} from './fleet'
import type {Visit} from './imperia'

const dark=0x171b20,trim=0x414951,metal=0xa9aba8
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

// The glass instruments share one small dynamic texture. The attitude ball
// moves opposite the aircraft, with a fixed reference symbol over the top.
export function instruments(root:T.Group,f:Vehicle,at:T.Vector3,width:number,pitch:number){
  const flight=f.air
  const factor=flight?.42:.51
  const bezel=batch()
  bezel.box(dark,width*1.1,width*(factor+.09),.041,0,0,-.023,.014)
  const frame=bezel.add(root,.41,.19)
  frame.position.copy(at);frame.rotation.x=pitch
  if(typeof document==='undefined')return ()=>{}
  const canvas=document.createElement('canvas')
  canvas.width=flight?768:384;canvas.height=Math.round(canvas.width*factor)
  const ctx=canvas.getContext('2d')!
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.generateMipmaps=false
  texture.minFilter=T.LinearFilter
  const material=new T.MeshBasicMaterial({map:texture,toneMapped:false})
  material.addEventListener('dispose',()=>texture.dispose())
  frame.add(new T.Mesh(new T.PlaneGeometry(width,width*factor),material))
  const light='#edf6f1',mint='#81e6bf',amber='#ffba48'
  function label(msg:string,x:number,y:number,size:number,color=light){
    ctx.fillStyle=color;ctx.font='600 '+size+'px monospace';ctx.textAlign='center'
    ctx.fillText(msg,x,y)
  }
  let last=-100
  return (state:Visit)=>{
    if(last<=state.tick&&state.tick-last<4)return
    last=state.tick
    const speed=Math.abs(state.car.speed),heading=(Math.round(state.car.heading*180/Math.PI)%360+360)%360
    const knots=Math.round(speed*1.94384)
    ctx.fillStyle='#10181e';ctx.fillRect(0,0,canvas.width,canvas.height)
    if(flight){
      ctx.save()
      ctx.beginPath();ctx.rect(149,0,330,322);ctx.clip()
      ctx.translate(314,163);ctx.rotate(-state.steer*.42);ctx.translate(0,(state.vertical??0)*2.65)
      ctx.fillStyle='#2269a0';ctx.fillRect(-332,-332,664,332)
      ctx.fillStyle='#774934';ctx.fillRect(-332,0,664,332)
      ctx.fillStyle=light;ctx.fillRect(-340,-1,680,3)
      for(let j=-4;j<=4;j++)if(j){
        const w=j%2?34:84
        ctx.fillRect(-w/2,j*31,w,2)
        if(j%2===0)label(String(Math.abs(j)*5),-62,j*31+6,17)
      }
      ctx.restore()
      ctx.fillStyle=amber;ctx.fillRect(229,161,62,7);ctx.fillRect(337,161,62,7);ctx.fillRect(309,159,10,10)
      label('KTS',73,54,24,mint);label(String(knots),73,179,49)
      label('ALT M',547,54,23,mint);label(String(Math.round(state.altitude??0)),547,179,43)
      for(let j=0;j<20;j++){
        ctx.fillStyle='#b2c8d1'
        ctx.fillRect(145-(j%5?10:21),13+j*15,j%5?10:21,2)
        ctx.fillRect(478,13+j*15,j%5?10:21,2)
      }
      ctx.fillStyle='#0f212a';ctx.fillRect(231,0,166,43)
      label(String(heading).padStart(3,'0')+'°',314,32,31,mint)
      label('V/S',690,54,24,mint);label((state.vertical??0).toFixed(1),690,115,31)
      label('M/S',690,146,19)
      label('SPD',690,218,23,mint)
      for(let i=0;i<10;i++){
        ctx.fillStyle=i/10<speed/f.speed?mint:'#35444a'
        ctx.fillRect(634+i*11,265-i*3,8,17+i*3)
      }
    }else{
      const kph=Math.round(speed*3.6)
      const tint=f.boat?'#80d4f4':mint
      for(let j=0;j<28;j++){
        ctx.fillStyle=j/28<speed/f.speed?(j>23?amber:tint):'#34434b'
        ctx.fillRect(16+j*12.7,14,9,13+j*.3)
      }
      label(String(f.boat?knots:kph),112,136,98)
      label(f.boat?'KNOTS':'KM/H',261,89,29,tint)
      label(String(heading).padStart(3,'0')+'°',266,135,31)
    }
    texture.needsUpdate=true
  }
}

// Interior LOD in metres about the pilot's eye. The opaque exterior canopy
// is replaced for this pass so the view through the windows stays clear.
export function flightDeck(root:T.Group,f:Vehicle){
  const heli=f.category==='Helicopters',vintage=f.id==='biplane',p=batch()
  const color=vintage?0x76452c:heli?0x374048:0x333b43
  const y=heli?-.46:-.405,z=-.845
  const needles=new T.InstancedMesh(new T.BoxGeometry(.004,.047,.003).translate(0,.019,0),
    new T.MeshBasicMaterial({color:0xe98b46}),6)
  needles.frustumCulled=false
  const pointer=new T.Object3D()
  root.add(needles)
  p.box(color,1.87,.5,.46,0,y,z,.061)
  p.box(dark,1.89,.054,.542,0,y+.254,z,.025)
  p.box(trim,1.78,.036,.059,0,y-.146,-.599,.008)
  p.box(dark,2,.079,1.85,0,-1.12,-.17)
  if(!heli){
    p.oval(f.color,.775,.384,1.035,0,-.55,-2.015)
    for(const s of [-1,1]){
      p.rail(trim,.005,v(s*.252,-.198,-1.73),v(s*.212,-.185,-2.14))
      p.box(f.color,4.35,.098,1.23,s*2.881,-.665,.36,.04)
      if(vintage){
        p.box(0xebe0c9,4.81,.086,1.16,s*2.4,.599,-.461,.032)
        p.rail(dark,.024,v(s*.571,-.589,-.77),v(s*.96,.582,-.74))
      }
    }
  }
  for(const s of [-1,1]){
    const foot=v(s*.805,y+.21,-.981),top=v(s*.503,.467,-.448)
    p.rail(dark,.048,foot,top)
    p.rail(trim,.032,foot.clone().add(v(0,0,.03)),top.clone().add(v(0,0,.03)))
    p.box(color,.15,.65,1.54,s*.865,-.564,-.212,.049)
    p.box(dark,.106,.08,1.538,s*.838,-.236,-.215,.024)
    p.rail(dark,.046,v(s*.505,.467,-.45),v(s*.653,.444,.641))
    p.rail(metal,.016,v(s*.755,-.228,-.598),v(s*.755,-.228,-.221))
    for(let i=0;i<3;i++){
      const x=s*(.346+i*.147)
      p.rail(dark,.069,v(x,y+.086,-.631),v(x,y+.086,-.594))
      p.append(new T.TorusGeometry(.062,.004,8,32),metal,x,y+.086,-.593)
      for(let k=0;k<24;k++){
        const a=k*Math.PI/12
        p.append(new T.BoxGeometry(.0025,k%3?.006:.012,.002).rotateZ(-a),0xe0ddc9,x+.051*Math.sin(a),y+.086+.051*Math.cos(a),-.592)
      }
      p.rail(metal,.005,v(x,y+.086,-.589),v(x,y+.086,-.585))
      for(const dx of [-.059,.059])for(const dy of [-.059,.059]){
        p.rail(metal,.004,v(x+dx,y+.086+dy,-.616),v(x+dx,y+.086+dy,-.612))
        p.box(dark,.006,.0016,.002,x+dx,y+.086+dy,-.611)
      }
      p.rail(dark,.024,v(x,y-.053,-.615),v(x,y-.053,-.567))
      p.rail(metal,.015,v(x,y-.053,-.565),v(x,y-.053,-.561))
    }
    for(let j=0;j<9;j++){
      const x=s*(.31+j*.045)
      p.box(dark,.033,.052,.022,x,y-.144,-.564,.004)
      p.box(j===1?0xda5437:0x93958e,.024,.036,.018,x,y-.143,-.548,.003,j%3?.26:-.26)
    }
  }
  p.rail(dark,.048,v(-.52,.47,-.448),v(.52,.47,-.448))
  p.box(color,1.4,.086,1.31,0,.52,.139,.028)
  p.box(dark,.243,.069,.572,0,.448,-.132,.024)
  for(let i=0;i<7;i++)p.box(metal,.021,.022,.038,(i-3)*.03,.407,-.328,.004)
  if(heli){
    p.rail(dark,.022,v(0,.477,-.45),v(0,-.235,-1.18))
    p.rail(trim,.014,v(-.56,-.207,-1.07),v(-.211,-.108,-1.106))
  }
  const fascia=p.add(root,.48,.18)
  fascia.material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 dashPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      dashPoint=position;`)
    shader.fragmentShader='varying vec3 dashPoint;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float stipple=fract(sin(dot(floor(dashPoint*530.),vec3(3.2,19.1,8.5)))*3771.);
      float closeUp=1.-smoothstep(.001,.006,length(fwidth(dashPoint)));
      diffuseColor.rgb*=1.+.27*(stipple-.5)*closeUp;
      roughnessFactor+=.14*(stipple-.5)*closeUp;`)
  }
  const display=instruments(root,f,v(0,y+.078,-.582),.422,-.11)
  const controls=[-1,1].map(s=>{
    const b=batch()
    if(heli){
      b.rail(dark,.022,v(0,-.421,0),v(0,.065,0))
      b.box(dark,.064,.057,.058,0,.076,0,.017)
      b.box(0xbe3928,.024,.017,.025,-s*.014,.082,.026,.004)
      b.rail(metal,.033,v(0,-.188,0),v(0,-.17,0))
    }else{
      b.rail(dark,.019,v(0,-.079,0),v(0,.075,0))
      b.rail(dark,.021,v(0,-.076,0),v(-s*.179,-.104,-.055))
      b.box(trim,.053,.044,.042,0,.071,0,.01)
      b.box(0xd35233,.019,.012,.016,0,.079,.019,.004)
      if(s>0){
        b.box(dark,.113,.083,.086,-.178,-.099,-.051,.022)
        b.rail(trim,.028,v(-.178,-.099,-.052),v(-.178,-.099,-.37))
      }
    }
    const handle=b.add(root,.45,.16)
    handle.name=heli?(s<0?'Collective':'Cyclic'):'Yoke grip'
    return handle
  })
  function update(state:Visit){
    display(state)
    const lift=state.vertical??0
    const speed=Math.abs(state.car.speed)/f.speed
    const readings=[speed,(state.altitude??0)/240,.5+lift/32,.5-state.steer*.24,.5+lift*.011,speed*.87]
    for(let i=0;i<6;i++){
      pointer.position.set((i<3?-1:1)*(.346+(i%3)*.147),y+.086,-.59)
      pointer.rotation.z=(.5-readings[i])*4.75
      pointer.updateMatrix()
      needles.setMatrixAt(i,pointer.matrix)
    }
    needles.instanceMatrix.needsUpdate=true
    controls.forEach((handle,i)=>{
      const s=i?1:-1
      if(heli){
        handle.position.set(i?.133+state.steer*.097:-.263,i?-.329:-.381+lift*.005,i?-.446+lift*.005:-.413)
        handle.rotation.z=i?-state.steer*.24:0
      }else{
        const a=-state.steer*.44
        handle.rotation.z=a
        handle.position.set(s*.178*Math.cos(a)-.1*Math.sin(a),-.416+.1*Math.cos(a)+s*.178*Math.sin(a),-.424+lift*.003)
      }
    })
  }
  return {controls,update}
}
