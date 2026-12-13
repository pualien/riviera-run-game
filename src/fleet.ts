import type {Visit} from './imperia'

export const categories=['Cars','Motorbikes','Boats','Bicycles','Planes','Helicopters'] as const
type Category=typeof categories[number]
function group(category:Category,rows:[string,string,number,number,number][]){
  return rows.map(([id,name,color,speed,back],slot)=>({
    id,name,color,speed,back,category,slot,
    air:category==='Planes'||category==='Helicopters',
    boat:category==='Boats',bike:category==='Bicycles'||category==='Motorbikes',
    pedal:category==='Bicycles'
  }))
}
export const fleet=[
  ...group('Cars',[
    ['rosso','Rosso GT',0xbc1125,42,7.3],['mini','Sole 60',0xffda73,23,6],
    ['estate','Notte Touring',0x163562,35,7.8],['trail','Oliva 4×4',0x839577,27,7.6]]),
  ...group('Motorbikes',[
    ['sport','Fulmine',0xe73416,44,5],['scooter','Menta',0x82cbb5,18,4.6],
    ['cafe','Caffè Nero',0x353639,31,5],['rally','Passo Alto',0xef7026,34,5.3]]),
  ...group('Boats',[
    ['speed','Mogano',0x8c391c,27,12],['gozzo','Gozzo',0x142f49,9,12],
    ['yacht','Bianca',0xf3efe4,19,21],['rib','Corallo',0xf8781d,23,11]]),
  ...group('Bicycles',[
    ['road','Corsa',0xce162c,14,4.5],['mtb','Sentiero',0xd99722,11,4.6],
    ['town','Piazza',0x8ac9dd,8,4.5],['cargo','Mercato',0x275941,9,5]]),
  ...group('Planes',[
    ['biplane','Biplano',0xab2224,48,16],['jet','Argento',0xbec5ce,95,24],
    ['float','Canarino',0xffc124,54,21],['twin','Riviera Express',0xffffff,73,37]]),
  ...group('Helicopters',[
    ['rescue','Soccorso',0xd71923,52,18],['lux','Onice',0x141923,60,21],
    ['trainer','Limone',0xf9bd1a,35,14],['utility','Marino',0x1767b1,47,18]])
]
export type Vehicle=typeof fleet[number]
export const selected=(v:Visit)=>fleet.find(f=>f.id===v.vehicle)
