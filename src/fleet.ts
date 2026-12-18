import type {Visit} from './imperia'

export const categories=['Cars','Motorbikes','Boats','Bicycles','Planes','Helicopters'] as const
type Category=typeof categories[number]
type Tuning={accel?:number,brake?:number,turn?:number,grip?:number}
function group(category:Category,rows:[string,string,number,number,number,Tuning?][]){
  return rows.map(([id,name,color,speed,back,tune],slot)=>({
    id,name,color,speed,back,category,slot,
    accel:tune?.accel??(category==='Boats'?5:category==='Bicycles'?3.2:12),
    brake:tune?.brake??(category==='Bicycles'?9:15),
    turn:tune?.turn??1,
    grip:tune?.grip??1,
    air:category==='Planes'||category==='Helicopters',
    boat:category==='Boats',bike:category==='Bicycles'||category==='Motorbikes',
    pedal:category==='Bicycles'
  }))
}
export const fleet=[
  ...group('Cars',[
    ['rosso','Rosso GT',0xbc1125,42,7.3,{accel:17,brake:22,turn:1.08,grip:1.12}],
    ['mini','Sole 60',0xffda73,23,6,{accel:11,brake:16,turn:1.28,grip:1.06}],
    ['estate','Notte Touring',0x163562,35,7.8,{accel:13,brake:16,turn:.96,grip:1.02}],
    ['trail','Oliva 4×4',0x839577,27,7.6,{accel:11.5,brake:15,turn:.95,grip:1.18}]]),
  ...group('Motorbikes',[
    ['sport','Fulmine',0xe73416,44,5,{accel:18,brake:20,turn:1.2,grip:1.05}],
    ['scooter','Menta',0x82cbb5,18,4.6,{accel:9,brake:15,turn:1.35,grip:1}],
    ['cafe','Caffè Nero',0x353639,31,5,{accel:13.5,brake:17,turn:1.15,grip:1}],
    ['rally','Passo Alto',0xef7026,34,5.3,{accel:14,brake:17,turn:1.1,grip:1.2}]]),
  ...group('Boats',[
    ['speed','Mogano',0x8c391c,27,12,{accel:6.5,turn:1.1}],
    ['gozzo','Gozzo',0x142f49,9,12,{accel:3.5,turn:.85}],
    ['yacht','Bianca',0xf3efe4,19,21,{accel:3.8,turn:.7}],
    ['rib','Corallo',0xf8781d,23,11,{accel:7.2,turn:1.25}]]),
  ...group('Bicycles',[
    ['road','Corsa',0xce162c,14,4.5,{accel:4.2,brake:10,turn:1.25}],
    ['mtb','Sentiero',0xd99722,11,4.6,{accel:3.6,brake:11,turn:1.2,grip:1.2}],
    ['town','Piazza',0x8ac9dd,8,4.5,{accel:2.8,brake:9,turn:1.15}],
    ['cargo','Mercato',0x275941,9,5,{accel:2.6,brake:9,turn:1}]]),
  ...group('Planes',[
    ['biplane','Biplano',0xab2224,48,16,{accel:11,turn:1.1}],
    ['jet','Argento',0xbec5ce,95,24,{accel:20,turn:.9}],
    ['float','Canarino',0xffc124,54,21,{accel:11,turn:1}],
    ['twin','Riviera Express',0xffffff,73,37,{accel:14,turn:.82}]]),
  ...group('Helicopters',[
    ['rescue','Soccorso',0xd71923,52,18,{accel:13,turn:1.05}],
    ['lux','Onice',0x141923,60,21,{accel:14,turn:1}],
    ['trainer','Limone',0xf9bd1a,35,14,{accel:11,turn:1.2}],
    ['utility','Marino',0x1767b1,47,18,{accel:12,turn:1}]])
]
export type Vehicle=typeof fleet[number]
export const selected=(v:Visit)=>fleet.find(f=>f.id===v.vehicle)
