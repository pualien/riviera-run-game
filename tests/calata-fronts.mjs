import {inspectFrontages} from './frontages.mjs'
await inspectFrontages('calata-fronts/'+(process.argv[2]||'local'),[
  ['port',2620,1390,0],['balconies',2623,1386,0,false,90],
  ['east',2603,1384,.89,false,75],['west',2638,1383,-.93,false,80],
  ['arcade',2621,1375,0],['dusk',2617,1387,.21,false,90]
],460,1900000)
