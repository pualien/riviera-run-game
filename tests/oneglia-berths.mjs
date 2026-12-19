import {inspectFrontages} from './frontages.mjs'
await inspectFrontages('berths/'+(process.argv[2]||'local'),[
  ['rail',2623,1391.6,Math.PI],['boat',2623,1388.7,Math.PI],['lines',2618,1391.7,2.49,false,-20],
  ['basin',2631,1390,-2.14],['dusk',2631,1390,-2.14]
],320,1400000)
