// One triangle list for every wardrobe. Keep the existing vertices, skin
// weights, material boundaries and morph targets from the full-size rig.
import {MeshoptSimplifier as simplify} from 'three/addons/libs/meshopt_simplifier.module.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const file=readFileSync('public/models/courier.glb')
const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer,'')
const jacket=scene.getObjectByName('Jacket')
const g=jacket.geometry
assert.equal(jacket.skeleton.bones.length,18)
const {position,skinWeight,skinIndex,normal}=g.attributes
// Expand the four influences to a common joint order before comparing
// vertices. The same slot can reference different bones on adjacent faces.
const attrs=new Float32Array(position.count*21)
for(let i=0;i<position.count;i++){
  for(let k=0;k<4;k++)attrs[i*21+skinIndex.getComponent(i,k)]+=skinWeight.getComponent(i,k)
  for(let k=0;k<3;k++)attrs[i*21+18+k]=normal.getComponent(i,k)
}
await simplify.ready
const [indices,error]=simplify.simplifyWithAttributes(new Uint32Array(g.index.array),position.array,3,
  attrs,21,[...Array(18).fill(.025),.002,.002,.002],null,6000*3,.009,['ErrorAbsolute'])
console.log({original:g.index.count/3,distant:indices.length/3,error})
assert.ok(position.count<65536&&indices.length<g.index.count)
writeFileSync('public/models/courier-far.bin',new Uint16Array(indices))
