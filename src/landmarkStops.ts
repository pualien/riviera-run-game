// Walking viewpoints are separate from the pin and the car's legal road arrival.
// Headings are clockwise from north. The last values set tilt and optional extra field of view.
export const walks:Record<string,[number,number,number,number,number?]>={
  'Piazza San Giovanni':[2602,1275,1.41,.29,19],
  'Collegiata di San Giovanni Battista':[2604,1270,1.72,.29,19],
  'Via San Giovanni':[2605,1300,-.17,.12],
  'Via Felice Cascione':[367,2594,-2.28,.09],
  'Via Fanny Roncati Carli':[2754,666,.48,.06],
  'Teatro Cavour':[345.25,2613.45,2.43,.29,26],
  'Oratorio di San Pietro':[294.5,2935,1.1,.29,23],
  'Logge di Santa Chiara':[332,2980.65,2.1,.07],
  'Convento di Santa Chiara':[355,2992.2,-1.23,.06],
  'Piazza Chiesa Vecchia':[485,2871.5,1.66,.015],
  'Borgo Parasio':[380,2922,1.22,.09],
  'Via Parasio':[399,2897.4,1.19,.13],
  'Villa Grock':[2785,660,.072,.22],
  'MACI · Villa Faravelli':[1294,1771,-.72,.29,19],
  'Museo dell’Olivo Carlo Carli':[2266,742,-1.23,.29,14],
  'Passeggiata degli Innamorati':[315,3088.5,1.55,.02],
  'Spianata Borgo Peri':[2852,1365.5,1.55,.05],
  'Porto Turistico':[1037,2429,-.85,.02],
}

export const portWalk=[[2600,1271],[2604,1288],[2607,1308],[2607,1332],[2605,1351],[2606,1369]] as const

// Follow the covered Via del Monastero through two otherwise solid footprints.
export const gallery=[[326.9,2978.1],[358.2,2993.8],[361.6,2995],[384.9,3003]] as const
export const passage=[...gallery,[395.3,2999.8]] as const
export function galleryDistance(x:number,z:number){
  let nearest=Infinity
  for(let i=1;i<passage.length;i++){
    const [a,b]=passage[i-1],dx=passage[i][0]-a,dz=passage[i][1]-b
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
    nearest=Math.min(nearest,Math.hypot(x-a-dx*t,z-b-dz*t))
  }
  return nearest
}
export function galleryWing(path:number[]){
  return path[0]===329.5&&path[1]===2972.7||path[0]===363.8&&path[1]===2990.3
}
