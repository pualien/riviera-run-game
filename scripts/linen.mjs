// CC0 Rough Linen, colormass (photography), Rico Cilliers (processing).
// https://polyhaven.com/a/rough_linen
// Source URL root https://dl.polyhaven.org/file/ph-assets/Textures/png/1k/rough_linen/
// Usage: node scripts/linen.mjs <directory containing the three original PNGs>
// Requires cwebp. Run only to re-import the checked-in WebP derivatives.
import {createHash} from 'node:crypto'
import {encodeWebp} from './webp.mjs'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {PNG} from 'pngjs'

function source(name,hash){
  const filename='rough_linen_'+name+'_1k.png'
  const bytes=readFileSync(join(process.argv[2],filename))
  if(createHash('sha256').update(bytes).digest('hex')!==hash)throw Error('Check source '+filename)
  return PNG.sync.read(bytes)
}
const color=source('diff','47444b9ef76fa32e0bfd20484fa63071336eba21e2e2bcb5e3957542bafaeaee')
const normal=source('nor_gl','ebafddfe30e304f9479e1005c800c4b0b2280fd8de9eeb1a96f92f57b999ea72')
const rough=source('rough','040eeef8041e3c619e5a17a76bb5f376416ce17f1ac42a04003a67952cc206a3')

function encode(name,bytes,args){
  encodeWebp('public/models/'+name+'.webp',args,bytes)
}
encode('linen',PNG.sync.write(color),['-resize','512','513','-q','86'])
// Box filter linear data, pack OpenGL X/Y in RG and roughness in B.
// Z is reconstructed by the shader. Lossless encoding avoids chroma subsampling.
const data=new PNG({width:256,height:257})
for(let row=0;row<data.height;row++){
  const y0=Math.round(row*normal.height/data.height),y1=Math.round((row+1)*normal.height/data.height)
  for(let col=0;col<data.width;col++){
    let nx=0,ny=0,r=0
    for(let y=y0;y<y1;y++)for(let x=4*col;x<4*col+4;x++){
      const index=(y*normal.width+x)*4
      nx+=normal.data[index];ny+=normal.data[index+1];r+=rough.data[index]
    }
    const average=sum=>Math.round(sum/(4*(y1-y0)))
    data.data.set([average(nx),average(ny),average(r),255],(row*data.width+col)*4)
  }
}
encode('linen-nr',PNG.sync.write(data,{colorType:2}),['-lossless'])
