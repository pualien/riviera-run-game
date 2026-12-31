import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const directory='public/materials/scans/'
const catalog=JSON.parse(readFileSync('assets/scans/terrace.json','utf8'))
for(const id of Object.keys(catalog).filter(id=>id.startsWith('3D')||id.endsWith('_01'))){
  test('Terrace glTF and its offline dependencies agree for '+id,()=>{
    const g=JSON.parse(readFileSync(directory+id+'.gltf','utf8'))
    assert.equal(g.materials.length,1)
    assert.equal(g.extensionsRequired[0],'EXT_texture_webp')
    for(const map of g.textures){
      const img=g.images[map.extensions.EXT_texture_webp.source]
      assert.equal(readFileSync(directory+img.uri).toString('ascii',8,12),'WEBP')
    }
    const b=readFileSync(directory+g.buffers[0].uri)
    assert.equal(b.length,g.buffers[0].byteLength)
    for(const mesh of g.meshes){
      const p=mesh.primitives[0],pos=g.accessors[p.attributes.POSITION],index=g.accessors[p.indices]
      assert.equal(g.accessors[p.attributes.NORMAL].count,pos.count)
      assert.equal(g.accessors[p.attributes.TEXCOORD_0].count,pos.count)
      assert.equal(index.count%3,0)
      if(id.startsWith('3D')){
        assert.equal(pos.min[1],0)
        assert.ok(pos.max[1]<.2)
        assert.equal(index.componentType,5123)
        const start=g.bufferViews[index.bufferView].byteOffset
        for(let i=0;i<index.count;i++)assert.ok(b.readUInt16LE(start+2*i)<pos.count)
      }
    }
  })
}
