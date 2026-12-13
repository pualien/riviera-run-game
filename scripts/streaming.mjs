import {readdirSync} from 'node:fs'
import {encodeWebp} from './webp.mjs'

// Preserve the menu atlas layout. Only the WebP files enter the Vite graph.
for(const file of readdirSync('assets/vehicles').filter(name=>name.endsWith('.png'))){
  encodeWebp('assets/vehicles/'+file.replace('.png','.webp'),['-q','88','assets/vehicles/'+file])
}
for(const file of readdirSync('assets/architecture').filter(name=>name.endsWith('.jpg'))){
  const name=file.slice(0,-4)
  const args=name==='calata'?['-crop','1180','660','680','1080']:
    ['oneglia','dante'].includes(name)?['-resize','2560','1920']:
    ['santuario-west','santuario-road'].includes(name)?['-resize','1280','960']:['-resize','960','1280']
  encodeWebp('public/materials/'+name+'.webp',[...args,'-q','93','assets/architecture/'+file])
}
