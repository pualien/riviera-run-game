// Rebuild solely from the pinned local toolchain. Original root GLBs remain untouched.
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {gzipSync} from 'node:zlib'
import {strict as assert} from 'node:assert'
const dir='public/models'
mkdirSync(dir,{recursive:true})
const props=['quay','quay-far','case','board','handcart','mooring']
for(const name of props){
  const src=name.startsWith('quay')?name:'assets/sculta/'+name
  const path=dir+'/'+name+'.glb'
  const result=execFileSync(process.execPath,['node_modules/sculta-3d/bin/sculta.mjs','eval',
    '--strict','--scene','--out',path,src+'.sculta'],{encoding:'utf8'})
  assert.match(result,/WT=ok NM=0/)
  if(name.startsWith('quay'))assert(readFileSync(path).equals(readFileSync(name+'.glb')),name+' changed')
}
await import('./van.mjs')
await import('./courier.mjs')
await import('./people-lod.mjs')
const inventory={}
for(const name of [...props,'van','courier']) {
  const b=readFileSync(dir+'/'+name+'.glb')
  const gltf=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)))
  let triangles=0,primitives=0
  for(const node of gltf.nodes)if(node.mesh!=null){
    for(const p of gltf.meshes[node.mesh].primitives){
      const attrs=p.attributes
      assert(attrs.NORMAL!=null&&attrs.POSITION!=null)
      triangles+=gltf.accessors[p.indices??attrs.POSITION].count/3
      primitives++
    }
  }
  inventory[name]={bytes:b.length,gzip:gzipSync(b).length,triangles,materials:gltf.materials.length,primitives}
}
assert.equal(inventory.quay.triangles,664)
assert.equal(inventory['quay-far'].triangles,76)
for(const [name,w,h] of [['linen',512,513],['linen-nr',256,257]]){
  inventory[name]={bytes:readFileSync(dir+'/'+name+'.webp').length,resident:Math.ceil(w*h*4*4/3)}
}
const far=readFileSync(dir+'/courier-far.bin')
inventory['courier-far']={bytes:far.length,gzip:gzipSync(far).length,triangles:far.length/6}
writeFileSync('docs/model-inventory.json',JSON.stringify(inventory,null,2)+'\n')
console.table(inventory)
