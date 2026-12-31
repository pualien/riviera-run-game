import {diveView} from './coastDive'
import {limeStream} from './limeStream'
import {danteRoom} from './danteRooms'
import {diningRoom} from './quayDining'
import type {Venue} from './quayMenu'
import type {CoastalWeather} from './coastalRain'
import {cascadeChunk} from './daylight'
import {officina} from './officina'
import {imperiaView} from './imperiaView'
import * as T from 'three'
import {finish} from './finish'
import {loadPeople} from './models'
import {paint,surfaces} from './surfaces'
import type {State} from './types'

export const viewAssets=()=>Promise.all([loadPeople(),surfaces()])
export async function makeView(canvas:HTMLCanvasElement,assets:Awaited<ReturnType<typeof viewAssets>>){
  let dive:ReturnType<typeof diveView>|undefined
  const original=T.ShaderChunk.lights_fragment_begin
  T.ShaderChunk.lights_fragment_begin=cascadeChunk(original)
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.05
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const camera=new T.PerspectiveCamera(55,1,.085,840)
  const lowTier=new URLSearchParams(location.search).get('low')==='1'
  const [m,tex]=assets
  const small=lowTier||navigator.maxTouchPoints>0&&!matchMedia('(any-pointer: fine)').matches
  const ultraAvailable=!small&&renderer.capabilities.maxTextureSize>=4096&&renderer.extensions.has('EXT_color_buffer_float')
  let ultra=false
  const map=paint(512,256,c=>{
    // The photograph covers the upper hemisphere. Use neutral diffuse
    // ground return below it for vehicle reflections.
    c.drawImage(tex.clouds.image,0,0,512,128)
    c.fillStyle='#504f48';c.fillRect(0,128,512,128)
  })
  map.mapping=T.EquirectangularReflectionMapping
  const blob=paint(96,96,c=>{
    const g=c.createRadialGradient(48,48,1,48,48,48)
    g.addColorStop(0,'rgba(24,16,13,.83)')
    g.addColorStop(.57,'rgba(24,16,13,.51)')
    g.addColorStop(1,'rgba(24,16,13,0)')
    c.fillStyle=g;c.fillRect(0,0,96,96)
  })
  const contactMat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:blob})
  const riviera=imperiaView(camera,m,tex,contactMat,renderer,small)
  const lime=limeStream(tex.wall,renderer.capabilities.maxTextureSize,new URLSearchParams(location.search).get('textures')==='8k')
  const post=finish(renderer,camera,riviera)
  riviera.scene.environment=map
  const dining=new Map<Venue,ReturnType<typeof diningRoom>>()
  let garage:ReturnType<typeof officina>|undefined
  let scale=1,yaw=0,first=true
  function resize(level=scale){
    scale=level
    const aspect=innerWidth/innerHeight
    camera.aspect=aspect
    camera.updateProjectionMatrix()
    // Supersample standard displays, bounding the multisampled HDR buffer at UHD.
    const ratio=ultra?Math.min(Math.max(1.5,devicePixelRatio),2,
      Math.sqrt(3840*2160/(innerWidth*innerHeight)),renderer.capabilities.maxTextureSize/Math.max(innerWidth,innerHeight)):
      Math.min(window.devicePixelRatio,aspect<1?1.56:1.35)*scale
    renderer.setPixelRatio(ratio)
    renderer.setSize(innerWidth,innerHeight,false)
  }
  resize()
  return {renderer,resize,ultraAvailable,get ultra(){return ultra},
    setUltra(enabled:boolean){
      const next=enabled&&ultraAvailable
      if(next===ultra)return
      ultra=next
      lime.set(next)
      resize(1)
    },
    get yaw(){return yaw},get scale(){return scale},
    render(s:State,dt:number,look:{x:number,y:number,center:boolean,cinema?:boolean,cockpit?:boolean},weather:CoastalWeather,reduced=false,night=0,cycle=false){
      const visit=s.imperia
      if(visit?.swimming&&(visit.town?.depth??0)>.35){
        dive??=diveView(m)
        yaw=look.center?visit.foot.heading:yaw+look.x
        dive.update(visit,dt,yaw,camera.aspect,reduced)
        renderer.render(dive.scene,dive.camera);first=true
        return
      }
      const shop=s.imperia?.career?.room?.shop
      if(shop){
        if(!dining.has(shop))dining.set(shop,shop==='home'||shop==='books'?danteRoom(shop==='home',m,map,contactMat):diningRoom(shop,m,map,contactMat,tex.quayWood))
        const room=dining.get(shop)!
        room.update(s,dt,camera.aspect,reduced)
        renderer.render(room.scene,room.camera)
        yaw=0;first=true
        return
      }
      if(s.imperia?.career?.room){
        garage??=officina(m,riviera.footprint,map)
        garage.update(s.imperia,dt,camera.aspect)
        renderer.render(garage.scene,garage.camera)
        yaw=0;first=true
        return
      }
      yaw=riviera.view(s,dt,look,small||scale<.88,first,ultra,weather,reduced,night,cycle)
      if(first)post.reset()
      first=false
      post.render(riviera.scene,tex.wet.value>0,scale>.76&&!lowTier,s.imperia!.tick/60,riviera.warmth,ultra,dt,Math.max(weather.cloud,night),reduced,!!look.cinema,!!look.cockpit&&!!s.imperia?.driving)
    },
    dispose(){dive?.dispose();lime.dispose();T.ShaderChunk.lights_fragment_begin=original;garage?.dispose();dining.forEach(room=>room.dispose());riviera.dispose();map.dispose();blob.dispose();contactMat.dispose();post.dispose();renderer.dispose()}
  }
}
