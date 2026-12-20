import * as T from 'three'
import {batch} from './bikes'
import {angle,clamp} from './motion'

// Reshape only the player's copy of the bind mesh. Keep the lid and eye
// vertices together so the blink morph still meets the new cheek profile.
export function tailor(g:T.BufferGeometry){
  const {position:p,uv,color}=g.attributes
  const smooth=T.MathUtils.smoothstep
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),region=-uv.getY(i),a=Math.abs(x)
    let light=1
    if(region===3){
      // A shorter nape, swept parting and an irregular fringe above the brows.
      const front=smooth(-z,.04,.113),side=smooth(a,.046,.09)
      const tip=1-smooth(y,1.687,1.772),top=smooth(y,1.68,1.78)
      const wave=Math.sin(x*104+z*28)*.003+Math.cos(x*185)*.002
      const lift=front*(.021+wave+.012*smooth(x,-.045,.047))*tip
      p.setXYZ(i,x*(1-.074*side*tip)-top*.006,y+lift+.009*top*front,
        z*(1-.084*tip*(1-front))-.008*top)
      light=.67+.48*top+.13*Math.sin(x*330+y*107+z*85)
    }else if(region===1&&y>1.49&&z>0){
      const nape=smooth(y,1.552,1.599)*smooth(z,.01,.054)
      const collar=1-smooth(y,1.514,1.546)
      light=1-.58*nape-.32*collar
    }else if(region===1&&y>1.54&&z<-.045){
      const jaw=(1-smooth(y,1.56,1.621))*smooth(-z,.045,.089)
      const chin=1-smooth(a,.013,.047)
      p.setXYZ(i,x*(1+.064*jaw),y-.006*chin*jaw,z-.004*chin*jaw)
      const orbit=1-smooth(Math.abs(y-1.651),.003,.014)
      light=1-.12*orbit*smooth(a,.01,.024)*(1-smooth(a,.043,.058))
    }else if(region<=0){
      // Contact darkening beneath the strap, the shoulder seam and the cuffs.
      const strap=Math.abs(x-(y-1.31)*.686)
      const back=smooth(z,.075,.132)*(1-smooth(a,.16,.22))
      const strapShadow=(1-smooth(strap,.021,.051))*back*smooth(y,1,1.13)*(1-smooth(y,1.4,1.47))
      const yoke=(1-smooth(Math.abs(y-1.37),.002,.021))*back
      const inner=smooth(a,.14,.196)*(1-smooth(a,.2,.26))*(1-smooth(y,1.29,1.42))
      light=1-.29*strapShadow-.17*yoke-.28*inner
    }
    if(light!==1)color.setXYZ(i,color.getX(i)*light,color.getY(i)*light,color.getZ(i)*light)
  }
}

// Rest coordinates keep beard grain, washed canvas and rain stains attached
// to the same point on the moving skin. Reuse the existing linen samplers.
export function courierSurface(source:T.MeshStandardMaterial){
  const mat=source.clone(),damp={value:0}
  mat.customProgramCacheKey=()=> 'courier-canvas'
  mat.onBeforeCompile=(s,r)=>{
    source.onBeforeCompile(s,r)
    s.uniforms.coatWet=damp
    s.vertexShader='varying vec3 restPoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      restPoint=position;`)
    s.fragmentShader='varying vec3 restPoint;uniform float coatWet;\n'+s.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      vec3 site=restPoint;
      float grain=texture2D(map,site.xy*3.4+site.z*vec2(1.7,-2.3)).r;
      float stain=smoothstep(.15,.43,texture2D(map,site.xy*.63+site.z*.54).r);
      if(clothLF>.5){
        float shoulder=smoothstep(1.27,1.48,site.y);
        float hem=1.-smoothstep(.1,.42,site.y);
        float exposure=clamp(.24+.54*shoulder+.31*hem+.32*stain,0.,1.);
        diffuseColor.rgb*=.79+.27*stain+.19*grain;
        diffuseColor.rgb*=1.-coatWet*exposure*.43;
        roughnessFactor=mix(roughnessFactor,.41,coatWet*exposure);
      }else if(skinLF>.5&&site.y>1.54&&site.z<-.018){
        float jaw=site.y-.034*pow(abs(site.x)*12.,2.);
        float beard=1.-smoothstep(1.582,1.606,jaw+.006*(grain-.28));
        float lip=1.-smoothstep(.003,.011,abs(site.y-1.595));
        beard*=1.-lip*(1.-smoothstep(.018,.031,abs(site.x)));
        beard*=smoothstep(.027,.083,-site.z)*(1.-smoothstep(.069,.084,abs(site.x)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.039,.023,.016),beard*(.59-.67*grain));
        float cheek=1.-smoothstep(.004,.027,length(vec2(abs(site.x)-.044,site.y-1.632)));
        diffuseColor.rgb*=mix(vec3(1.09,1.015,.97),vec3(.98,1.12,1.06),cheek)*(.94+.22*grain);
        roughnessFactor=.51+.17*beard;
      }else if(skinLF>.5&&site.y>1.536&&site.z>.018){
        float hairline=1.573+.024*abs(site.x)*12.+.004*grain;
        float fade=smoothstep(hairline-.024,hairline+.018,site.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.019,.012)*(.72+grain),fade*.87);
      }else if(abs(regionLF-3.)<.25){
        diffuseColor.rgb*=.78+.55*grain;
        roughnessFactor=.53-.21*coatWet;
      }else if(abs(regionLF-2.)<.25){
        roughnessFactor=.46-.19*coatWet;
        diffuseColor.rgb*=.89+.31*grain-.23*coatWet;
      }`)
  }
  return {mat,damp}
}

// The original mesh holds a case. Unroll the right fingertips in bind
// space for free walking only, leaving the grip socket and palm intact.
export function courierTargets(mesh:T.SkinnedMesh){
  const g=mesh.geometry,{position:p,skinIndex,uv}=g.attributes
  const hand=mesh.skeleton.bones.findIndex(b=>b.name==='HandR')
  const open=new T.BufferAttribute(new Float32Array(p.count*3),3)
  const effort=new T.BufferAttribute(new Float32Array(p.count*3),3)
  const rings=[
    // curled height, centre, relaxed height, centre, length adjustment
    [.805,.274,.746,.273,1],[.794,.274,.748,.278,1],
    [.786,.281,.754,.288,.93],[.782,.294,.765,.298,.76],
    [.787,.307,.779,.303,.55],[.805,.311,.801,.303,.22]
  ]
  const stagger=[.009,0,.005,.017],smooth=T.MathUtils.smoothstep
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(skinIndex.getX(i)===hand){
      const ring=rings.find(([h,c])=>Math.abs(h-y)<.00001&&Math.abs(x-c)<.012)
      if(ring){
        // The widest knuckles overlap in Z. All seven vertices of a ring
        // belong to the same digit, identified by its first (zero-angle) point.
        const finger=Math.round((z+.033)/.02)
        const [,,height,c,weight]=ring
        for(let k=0;k<7;k++)open.setXYZ(i+k,c-ring[1],height+stagger[finger]*weight-y,(finger-1.5)*.002*weight)
        i+=6
      }
    }else if(uv.getY(i)===-1&&y>1.53&&z<-.065){
      const a=Math.abs(x)
      const brow=smooth(y,1.656,1.664)*(1-smooth(y,1.669,1.682))*(1-smooth(a,.024,.054))
      const jaw=(1-smooth(y,1.588,1.603))*(1-smooth(a,.028,.068))
      const lip=(1-smooth(Math.abs(y-1.595),.002,.01))*(1-smooth(a,.01,.024))
      effort.setXYZ(i,-Math.sign(x)*.002*brow,-.004*brow-.006*jaw-.002*lip,.002*jaw)
    }
  }
  open.name='Relax fingers'
  effort.name='Exertion'
  g.morphAttributes.position!.push(open,effort)
}

// A single draw attached to the existing shoulder strap at the left hip.
function dispatchBag(hips:T.Object3D){
  const b=batch(),hide=0x533523,edge=0x33231c,brass=0xb08a50,canvas=0x526154
  b.box(edge,.323,.232,.093,0,-.078,0,.026)
  b.box(canvas,.316,.213,.088,0,-.08,.015,.022)
  b.box(hide,.325,.12,.038,0,-.019,.051,.017)
  b.box(0x714931,.31,.013,.018,0,-.067,.066,.005)
  for(const side of [-1,1]){
    const x=side*.105
    b.box(edge,.036,.16,.015,x,-.085,.067,.006)
    b.box(0x895532,.026,.153,.015,x,-.082,.071,.004)
    for(const sign of [-1,1]){
      b.box(brass,.043,.005,.006,x,-.091+.017*sign,.081)
      b.box(brass,.005,.038,.006,x+sign*.019,-.091,.081)
    }
    b.box(brass,.005,.026,.006,x,-.084,.084)
    b.box(hide,.027,.059,.084,.144*side,-.16,.025,.009)
  }
  b.box(edge,.079,.037,.006,0,-.016,.071,.003)
  b.box(brass,.052,.009,.005,0,-.016,.076)
  for(let i=0;i<20;i++)b.box(0xc49b68,.009,.0016,.002,(i-9.5)*.014,-.056,.071)
  const bag=b.add(hips,.72,.08)
  bag.name='Dispatch bag'
  return bag
}

export function courierMotion(root:T.Group){
  const hips=root.getObjectByName('Hips')!,bag=dispatchBag(hips)
  const spine=root.getObjectByName('Spine')!,neck=root.getObjectByName('Neck')!,head=root.getObjectByName('Head')!
  const mesh=root.getObjectByName('Jacket') as T.SkinnedMesh
  const targets=mesh.morphTargetDictionary!,values=mesh.morphTargetInfluences!
  const legs=['L','R'].map(side=>({
    thigh:root.getObjectByName('Thigh'+side)!,shin:root.getObjectByName('Shin'+side)!,
    boot:root.getObjectByName('Boot'+side)!,arm:root.getObjectByName('Arm'+side)!,
    elbow:root.getObjectByName('Forearm'+side)!,wrist:root.getObjectByName('Hand'+side)!
  }))
  const joints=[spine,neck,head,...legs.flatMap(l=>[l.thigh,l.shin,l.boot,l.arm,l.elbow,l.wrist])]
  const base=joints.map(b=>b.quaternion.clone()),pelvis=hips.position.clone()
  const target=new T.Vector3(),bent=new T.Vector3()
  const swing=new T.Quaternion(),footRotation=new T.Quaternion()
  let exertion=0,respiration=0
  let facing:number|undefined,lead=0,pace:number|undefined,load=0,sway=0
  // Orient the rig before the sole probes run. The controller and camera
  // keep their original bearing, even during a tight reversal.
  function face(dt:number,heading:number,snap:boolean){
    if(facing===undefined||snap)facing=heading
    else if(dt>0){
      const error=angle(heading-facing)
      facing=heading-clamp(error*Math.exp(-dt*16),-.74,.74)
    }
    lead=angle(heading-facing)
    root.rotation.y=-facing
  }
  let previous=0,turn=0,look=0,impact=1,airborne=false,active=false
  // Mixer tracks can skip writes on a pause. Restore the unmodified pose first.
  function reset(){
    values[targets['Relax fingers']]=values[targets['Close grip']]=values[targets.Exertion]=0
    if(active){
      joints.forEach((b,i)=>b.quaternion.copy(base[i]))
      hips.position.copy(pelvis)
    }
    active=false
  }
  function update(time:number,dt:number,speed:number,heading:number,cameraYaw:number,phase:number,
    jump:number,swimming:boolean,climbing:boolean,reduced:boolean,cut:boolean){
    bag.visible=!swimming
    if(cut||swimming||climbing){previous=heading;impact=1;turn=look=0;airborne=false}
    if(swimming||climbing||reduced||cut)exertion=0
    // A delayed estimate of forward speed gives a signed weight transfer.
    // Filter again for the satchel, which trails the shoulders on braking.
    if(cut||swimming||climbing||reduced||jump||pace===undefined){
      pace=speed;load=sway=0
    }else if(dt>0){
      const decay=Math.exp(-dt*10)
      const push=clamp((speed-pace)*(1-decay)/(dt*19),-1,1)
      pace=speed+(pace-speed)*decay
      load+=(push-load)*(1-Math.exp(-dt*19))
      sway+=(load-sway)*(1-Math.exp(-dt*9))
    }
    if(swimming&&!climbing)return
    pelvis.copy(hips.position)
    joints.forEach((b,i)=>base[i].copy(b.quaternion))
    active=true
    const moving=T.MathUtils.smoothstep(speed,0,2.7),run=T.MathUtils.smoothstep(speed,2.7,6)
    if(climbing){
      bag.position.set(-.088,.016,.159)
      bag.rotation.set(-.11,-.31,.13,'YXZ')
      for(const leg of legs)leg.arm.rotation.x+=jump*2.3
      return
    }
    if(dt>0){
      const rate=clamp(angle(heading-previous)/dt,-4,4)
      turn+=(rate*.25-turn)*(1-Math.exp(-dt*9))
      previous=heading
      const offset=angle(cameraYaw-heading)
      const gaze=clamp(offset,-.98,.98)*(1-T.MathUtils.smoothstep(Math.abs(offset),1.89,2.95))
      look+=(gaze*(1-.7*moving)-look)*(1-Math.exp(-dt*6))
      impact=airborne&&!jump?0:Math.min(1,impact+dt)
      airborne=jump>0
    }
    const weight=reduced?0:1,step=phase*2*Math.PI
    // Recovery lags behind the legs. Integrate the extra breath phase so
    // changing pace never jumps to a different part of the inhale.
    if(!reduced){
      exertion+=(run-exertion)*(1-Math.exp(-dt*(run>exertion?2.8:.61)))
      respiration=(respiration+dt*2.35*exertion)%(2*Math.PI)
    }
    const breath=Math.sin(time*1.78+respiration+.17*Math.sin(time*.85))
    const stride=moving*(1-jump)*weight
    const tension=weight*(.11+.42*run+.08*moving)
    values[targets['Relax fingers']]=1-tension
    values[targets['Close grip']]=tension
    values[targets.Exertion]=exertion*(.86+.14*breath)
    // Let the shoulders drive the swing, then the elbows and wrists follow.
    const start=Math.max(0,load),brake=Math.max(0,-load)
    const pitch=.15*start-.105*brake
    const steer=weight*(1-jump)*lead
    const bank=turn*moving*(.05+.095*run)
    const roll=stride*(.024+.019*run)*Math.sin(step-.42)
    const twist=(.053+.028*run)*stride*Math.cos(step-.36)
    // The chest follows the new line before the hips, with a smaller
    // counter-roll at the neck to keep the horizon steady.
    spine.rotation.x-=pitch
    spine.rotation.y-=steer*.38
    spine.rotation.z+=roll
    neck.rotation.x+=pitch*.72
    neck.rotation.y-=steer*.31
    neck.rotation.z+=(weight*bank-roll)*.62
    head.rotation.y-=steer*.23
    spine.rotation.y-=twist
    head.rotation.y+=twist*.84
    spine.rotation.x-=.036*exertion*(1-moving)*(1-brake)*(1-.55*breath)
    legs.forEach(({arm,elbow,wrist},i)=>{
      const side=i===0?-1:1
      const forward=-side*Math.cos(step-.43)
      arm.rotation.x+=.12*load+.085*(load-sway)
      arm.rotation.z+=side*(.12*brake+.045*start+weight*Math.abs(bank)*.48)
      elbow.rotation.x+=.16*start+.085*brake
      arm.rotation.y+=side*stride*(.07+.19*run)*forward
      elbow.rotation.x+=stride*(.045+.14*run)*(1+forward)
      wrist.rotation.x-=stride*side*.108*Math.cos(step-1.04)
      wrist.rotation.z+=side*weight*(.065+.023*breath)*(1-moving)
    })
    const landing=weight*Math.min(1,impact/.075)*(1-T.MathUtils.smoothstep(impact,.075,.32))
    // Reuse the landing leg solve to absorb the last step without
    // lowering the shoes through the pavement.
    const drop=Math.max(.058*landing,.019*start+.045*brake)
    hips.position.y-=drop
    legs.forEach(({thigh,shin,boot,arm},i)=>{
      if(jump){
        const lead=i===0
        thigh.rotation.x+=jump*(lead?.92:.32)
        shin.rotation.x-=jump*(lead?.89:1.04)
        arm.rotation.x+=jump*(lead?.18:.92)
        arm.rotation.z+=jump*(lead?-.34:.34)
      }else if(drop){
        // Save the ankle target and shoe orientation in pelvis space. Solve
        // the knee angle, then rotate the bent leg back onto the target.
        target.copy(boot.position).applyQuaternion(shin.quaternion).add(shin.position).applyQuaternion(thigh.quaternion)
        target.y+=drop
        footRotation.copy(thigh.quaternion).multiply(shin.quaternion).multiply(boot.quaternion)
        const a=shin.position.length(),b=boot.position.length()
        const bend=Math.acos(clamp((target.lengthSq()-a*a-b*b)/(2*a*b),-1,1))
        shin.rotation.x=-bend+Math.atan2(boot.position.z,-boot.position.y)
        bent.copy(boot.position).applyQuaternion(shin.quaternion).add(shin.position).applyQuaternion(thigh.quaternion)
        swing.setFromUnitVectors(bent.normalize(),target.normalize())
        thigh.quaternion.premultiply(swing)
        boot.quaternion.copy(thigh.quaternion).multiply(shin.quaternion).invert().multiply(footRotation)
        arm.rotation.z+=(i===0?-.2:.2)*landing
      }
    })
    spine.rotation.z-=weight*bank
    spine.rotation.x+=weight*(.013*breath*(1-moving)-.114*landing-.09*jump)
    head.rotation.y-=weight*(look*.52+turn*.16+.083*Math.sin(time*.98)*(1-moving))
    head.rotation.x+=weight*(.058*landing-.018*breath)
    bag.position.set(-.088,.016+weight*.012*moving*Math.cos(step*2),.159+weight*.014*run)
    bag.rotation.set(-.11-.13*sway+weight*(.062*moving*Math.sin(step*2)-.18*jump),-.31-.12*steer,
      .13+weight*(.066*moving*Math.sin(step)-bank*.62),'YXZ')
  }
  return {reset,face,update}
}
