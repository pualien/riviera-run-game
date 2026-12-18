import {resolve} from 'node:path'
import {unlink} from 'node:fs/promises'
import {defineConfig} from 'vite'

// Both ship ESM builds. Loading them directly avoids creating a second,
// very large inline source map for the embedded physics WASM in dev.
export default defineConfig({
  base:'./',
  build:{rollupOptions:{output:{manualChunks(id){
    if(id.includes('/node_modules/three/'))return 'three'
  }}}},
  // Keep archived mission assets out of the Pages release and offline pack.
  plugins:[{
    name:'imperia-assets',
    async writeBundle({dir}){
      if(dir!=='dist'&&dir!==resolve('dist'))return
      for(const file of ['materials/fork.bin',...['board','case','handcart','mooring','quay-far','quay','van'].map(name=>'models/'+name+'.glb')]){
        await unlink(resolve(dir,file)).catch(e=>{if(e.code!=='ENOENT')throw e})
      }
    },
  }],
  optimizeDeps:{exclude:['three','@dimforge/rapier3d-compat']},
  server:{watch:{ignored:['**/output/**','**/docs/**']}}
})
