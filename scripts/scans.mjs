// Offline conversion of Poly Haven originals. cwebp (libwebp), Node and pngjs.
import {readFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {encodeWebp} from './webp.mjs'
import {PNG} from 'pngjs'
const sources=JSON.parse(readFileSync('assets/scans/sources.json'))
for(const [name,{url,size,md5}] of Object.entries(sources)){
  const path='assets/scans/'+name
  if(!existsSync(path)&&process.argv.includes('--fetch'))execFileSync('curl',['-fsSL','--retry','2',url,'-o',path])
  const data=readFileSync(path)
  if(data.length!==size||createHash('md5').update(data).digest('hex')!==md5)throw Error('Source mismatch '+name)
}
const encode=(args,out,input)=>encodeWebp('public/materials/'+out+'.webp',args,input)
for(const [id,name,size] of [
  ['asphalt_04','road',768],['plastered_wall_02','render',512],
  ['rectangular_paving','walk',512],['white_sandstone_blocks_02','stone',512],
  ['palm_tree_bark','bark',384],['blue_metal_plate','steel',512]
]){
  const base='assets/scans/'+id+'_'
  encode(['-resize',name==='bark'?'512':name==='steel'?'768':'1024','0','-q','86',base+'diff.png'],name)
  const {data:normal,width,height}=PNG.sync.read(readFileSync(base+'nor_gl.png'))
  const rough=PNG.sync.read(readFileSync(base+'rough.png'))
  if(rough.width!==width||rough.height!==height)throw Error('Channel dimensions differ')
  // Area-filter in linear space. Store signed tangent X,Y biased by 128,
  // roughness in B. Keep data out of lossy WebP YUV chroma subsampling.
  const rows=Math.round(size*height/width)
  const packed=new PNG({width:size,height:rows})
  const step=width/size
  for(let y=0;y<rows;y++)for(let x=0;x<size;x++){
    let nx=0,ny=0,r=0
    const u=x*step,v=y*step
    for(let i=Math.floor(u);i<Math.min(width,u+step);i++)for(let j=Math.floor(v);j<Math.min(height,v+step);j++){
      const weight=(Math.min(u+step,i+1)-Math.max(u,i))*(Math.min(v+step,j+1)-Math.max(v,j))/(step*step)
      const p=4*(i+j*width)
      nx+=weight*normal[p];ny+=weight*normal[p+1];r+=weight*rough.data[p]
    }
    const quantize=value=>Math.min(255,Math.round(value/4)*4)
    packed.data.set([quantize(nx),quantize(ny),Math.round(r),255],4*(x+y*size))
  }
  encode(['-lossless','-m','5'],name+'-nr',PNG.sync.write(packed))
}
// Only the upper hemisphere. No ground, architecture or actors in the sky.
encode(['-crop','0','0','8192','2048','-resize','3072','768','-q','88','assets/scans/sky.jpg'],'sky')
