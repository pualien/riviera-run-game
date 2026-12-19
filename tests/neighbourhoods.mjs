import {inspectFrontages} from './frontages.mjs'
await inspectFrontages('neighbourhoods/'+(process.argv[2]||'local'),[
  ['marina',808,2595,1.15],['berths',812,2592,-.18],
  ['dante',2354,1153,1.25],['arcade',2346,1161,-.77],
  ['cascione',367,2594,-2.28],['theatre',345.25,2613.45,2.43],
  ['rain',355,2604,-.92,true],['dusk',2346,1161,-.77],['away',812,2592,-.18]
],350,1400000)
