import * as T from 'three'
import {batch} from './bikes'
import {gustGLSL} from './mediterranean'
import {cafes} from './calata'

// Soft parts use one geometry for the daylight, shadow and reflection passes.
// The lower lip can lift, the ferrule and the ribs remain attached.
export function terraceCloth(mesh:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>,weave:T.Texture){
  const clock={value:0},wetness={value:0}
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  function deform(s:T.WebGLProgramParametersWithUniforms){
    s.uniforms.clothClock=clock
    s.vertexShader=gustGLSL+'uniform float clothClock;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float freeEdge=1.-smoothstep(3.54,4.23,position.y);
      float gust=seaBreeze(position.xz,clothClock);
      float ripples=sin(position.x*8.+position.z*5.-clothClock*4.);
      transformed+=freeEdge*freeEdge*vec3(.041*gust,.056*gust+.019*ripples,.027*gust);`)
  }
  depth.onBeforeCompile=deform
  mesh.customDepthMaterial=depth
  mesh.material.addEventListener("dispose",()=>depth.dispose())
  mesh.material.side=T.DoubleSide
  mesh.material.onBeforeCompile=s=>{
    deform(s)
    s.uniforms.dampCanvas=wetness
    s.vertexShader='varying vec3 canvasPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
      canvasPoint=position;
      #include <project_vertex>`)
    s.fragmentShader='varying vec3 canvasPoint;uniform float dampCanvas;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uvC=canvasPoint.xz+canvasPoint.y*vec2(.55,.41);
      float faded=.5+.5*sin(uvC.x*3.1+sin(uvC.y*5.7));
      float grain=texture2D(canvasWeave,uvC*1.65).r;
      float sunBleach=smoothstep(3.62,4.1,canvasPoint.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.73,.59,.37),sunBleach*(.045+.058*faded));
      diffuseColor.rgb*=clamp(.65+grain*1.1,.7,1.32)*(1.-.25*dampCanvas);
      `).replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*max(0.,-normal.y)*.105;
      #include <opaque_fragment>`)
    s.uniforms.canvasWeave={value:weave}
    s.fragmentShader='uniform sampler2D canvasWeave;\n'+s.fragmentShader
  }
  return (time:number,wet:number)=>{clock.value=time;wetness.value=wet}
}

// Small rosemary and basil pots. Leaves have a raised midrib and a bent tip.
export function herbs(scene:T.Group){
  const groups=[] as {x:number,mesh:T.Mesh}[]
  for(let i=0;i<cafes.length;i+=6){
    const p=batch(),rows=cafes.slice(i,i+6)
    for(const [j,table] of rows.entries()){
      const x=table.x-.15,z=table.z+.21,y=2.045
      const ceramic=[0x94462c,0x236565,0xc0a67e][(j+table.block)%3]
      p.append(new T.CylinderGeometry(.076,.049,.107,12),ceramic,x,y+.053,z)
      p.append(new T.CylinderGeometry(.083,.081,.024,12),ceramic,x,y+.102,z)
      p.append(new T.CylinderGeometry(.072,.072,.005,12),0x35261b,x,y+.115,z)
      const basil=table.block%2===1
      for(let k=0;k<6;k++){
        const a=k*2.4+x,b=Math.sin(a),c=Math.cos(a),h=.118+.056*Math.sin(k*14+x)
        const foot=new T.Vector3(x,y+.113,z),tip=foot.clone().add(new T.Vector3(.058*b,h,.058*c))
        p.rail(0x5e733f,.0026,foot,tip)
        for(let l=0;l<7;l++){
          const base=foot.clone().lerp(tip,.27+l*.12)
          const w=basil?.018:.005
          const leaf=new T.BufferGeometry()
          leaf.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-w,.014,.025,0,.021,.027,w,.014,.025,0,.01,.054],3))
          leaf.setIndex([0,1,2,2,1,4,0,2,3,3,2,4])
          leaf.rotateY(a+l*2.55).computeVertexNormals()
          p.append(leaf,[0x41652a,0x749343,0x9ca74e,0x466e39][(k+l)%4],base.x,base.y,base.z)
        }
      }
    }
    const mesh=p.add(scene,.8,0)
    mesh.material.side=T.DoubleSide
    groups.push({mesh,x:(rows[0].x+rows[rows.length-1].x)/2})
  }
  return (x:number)=>{for(const g of groups)g.mesh.visible=Math.abs(g.x-x)<74}
}
