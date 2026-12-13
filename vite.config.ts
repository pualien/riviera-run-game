import {defineConfig} from 'vite'

// Both ship ESM builds. Loading them directly avoids creating a second,
// very large inline source map for the embedded physics WASM in dev.
export default defineConfig({
  base:'./',
  optimizeDeps:{exclude:['three','@dimforge/rapier3d-compat']},
  server:{watch:{ignored:['**/output/**','**/docs/**']}}
})
