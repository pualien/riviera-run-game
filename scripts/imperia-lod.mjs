// Run once on fresh Poly Haven 1k glTF downloads. Keep full precision UVs,
// tangents and materials, compact referenced vertices for street-scale reuse.
import {MeshoptSimplifier as simplify} from 'three/addons/libs/meshopt_simplifier.module.js'
import {readFile,writeFile} from 'node:fs/promises'
await simplify.ready
for(const [name,target] of [['rock_07',1160],['planter_pot_clay',640]]){
  const base='public/materials/scans/'+name
  const gltf=JSON.parse(await readFile(base+'.gltf','utf8'))
  const bytes=await readFile(base+'.bin')
  const primitive=gltf.meshes[0].primitives[0]
  const access=i=>gltf.accessors[i],view=i=>gltf.bufferViews[access(i).bufferView]
  const at=i=>bytes.byteOffset+(view(i).byteOffset||0)
  const p=primitive.attributes.POSITION,k=primitive.indices
  const pos=new Float32Array(bytes.buffer,at(p),access(p).count*3)
  const idx=new Uint16Array(bytes.buffer,at(k),access(k).count)
  const [out,error]=simplify.simplify(idx,pos,3,target*3,.04)
  const ids=[...new Set(out)],lookup=new Map(ids.map((id,i)=>[id,i]))
  const chunks=[]
  let offset=0
  for(const i of [...Object.values(primitive.attributes),k]){
    const v=view(i),a=access(i),stride=v.byteLength/a.count
    const data=i===k?Buffer.from(Uint16Array.from(out,id=>lookup.get(id)).buffer):
      Buffer.concat(ids.map(id=>bytes.subarray((v.byteOffset||0)+stride*id,(v.byteOffset||0)+stride*(id+1))))
    a.count=data.length/stride
    if(i===p)for(const d of [0,1,2]){
      const values=ids.map(id=>pos[3*id+d])
      a.min[d]=Math.min(...values);a.max[d]=Math.max(...values)
    }
    v.byteOffset=offset;v.byteLength=data.length
    chunks.push(data);offset+=data.length
  }
  gltf.buffers[0].byteLength=offset
  await writeFile(base+'.bin',Buffer.concat(chunks))
  await writeFile(base+'.gltf',JSON.stringify(gltf))
  console.log(name,out.length/3,error)
}
