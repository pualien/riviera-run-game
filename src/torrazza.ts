import * as T from 'three'
import {batch} from './bikes'
import {photograph} from './imperiaPhotos'
import {tower} from './imperiaSurvey'

export function torrazza(group:T.Group,ground:number){
  const root=new T.Group()
  const {height:h,radius:r,samples}=tower
  root.position.set(-3553,ground,1292.9)
  root.rotation.y=-Math.PI*.5
  const trim=batch(),limestone=0xb9a88a
  const shell=new T.CylinderGeometry(r,r+.24,h+2,80,40,true,-Math.PI)
  const {position,uv}=shell.attributes
  for(let i=0;i<position.count;i++){
    const angle=(uv.getX(i)-.5)*Math.PI*2
    const y=uv.getY(i)*(h+2)-2,v=Math.max(0,y/h)
    let weight=.15,sum=0
    for(const [a,b,d] of samples){
      const w=Math.exp(-((angle-a)**2*23+(v-b)**2*155))
      weight+=w;sum+=w*d
    }
    const radius=r+Math.max(0,.33-v)*.68+sum/weight
    position.setXYZ(i,radius*Math.sin(angle),y,radius*Math.cos(angle))
    // Use the near elevation for the front and uninterrupted masonry behind.
    const side=Math.sin(angle)
    const x=Math.abs(angle)<1.07?393+13*v+side*87:369+26*Math.sin(angle*5)
    const row=Math.abs(angle)<1.07?359-231*v+(x-397)*.112:236-65*((v*3)%1)
    uv.setXY(i,x/740,1-row/555)
  }
  shell.computeVertexNormals()
  const masonry=new T.Mesh(shell,photograph('torrazza'))
  masonry.castShadow=masonry.receiveShadow=true
  root.add(masonry)
  trim.append(new T.CylinderGeometry(r+.06,r,.21,64),limestone,0,h,0)
  trim.append(new T.CylinderGeometry(r+.17,r+.13,.16,64),0x89765a,0,h-.95,0)
  for(let i=0;i<40;i++){
    const a=2*Math.PI*i/40
    trim.append(new T.BoxGeometry(.23,.27,.39).rotateY(a),limestone,Math.sin(a)*3.05,h-1.11,Math.cos(a)*3.05)
  }
  const sill=h*.274
  trim.box(0x362b20,.85,1.96,.14,.56,sill+.98,3.01)
  for(let i=-3;i<=3;i++)trim.box(0x181916,.031,1.91,.039,.56+i*.118,sill+.98,3.1)
  for(let i=1;i<=9;i++)trim.box(0x181916,.85,.036,.039,.56,sill+i*.19,3.1)
  for(let i=0;i<12;i++){
    const top=sill*(1-i/12)
    trim.box(i%2?limestone:0xa9987b,1.24,top+1.23,.31,.56,(top-1.23)/2,3.19+.3*i)
  }
  for(const s of [-1,1])trim.box(limestone,.16,3.14,4.52,.56+s*.69,.21,4.69,0,.62)
  trim.add(root,.91,.03)
  root.updateMatrix()
  for(const child of [...root.children]){
    child.applyMatrix4(root.matrix);child.userData.ownMaterial=true;group.add(child)
  }
}
