import {inspectFrontages} from './frontages.mjs'
await inspectFrontages('paving',[
  ['lane',380,2922,1.22],['edge',389,2919.8,1.19],['curb',399,2897.4,1.19],
  ['threshold',401,2896,-.46],['steps',411,2889,1.08],
  ['rain',380,2922,1.22,true],['gutter',399,2897.4,1.19,true],
  ['plinth',401,2896,-.46,true],['dusk',401,2896,-.46,true],['away',2355,1159,-1.34],['arcades',2355,1159,-1.34,true],['return',380,2922,1.22]
],380,1650000)
