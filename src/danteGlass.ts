import * as T from 'three'
import {photoMap} from './imperiaPhotos'

// Project a virtual facade across the street. Both windows in a room and
// every pane in a row share local coordinates, so the view crosses mullions.
export function danteGlass(late:{value:number},inside=false){
  return new T.ShaderMaterial({
    uniforms:{photo:{value:photoMap('dante')},late},
    defines:inside?{ROOM:1}:{},
    transparent:!inside,depthWrite:inside,
    vertexShader:`
      varying vec3 ray;
      varying vec2 pane;
      void main(){
        #ifdef USE_INSTANCING
        mat4 frame=modelMatrix*instanceMatrix;
        vec4 world=frame*vec4(position,1.);
        ray=(world.xyz-cameraPosition)*mat3(normalize(frame[0].xyz),normalize(frame[1].xyz),normalize(frame[2].xyz));
        pane=vec2(dot(world.xyz,normalize(frame[0].xyz)),world.y);
        #else
        vec4 world=modelMatrix*vec4(position,1.);
        ray=(world.xyz-cameraPosition)*mat3(modelMatrix);
        pane=position.xy;
        #endif
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      varying vec3 ray;
      varying vec2 pane;
      uniform sampler2D photo;
      uniform float late;
      void main(){
        vec3 dir=normalize(ray);
        vec2 slope=dir.xy/max(.08,-dir.z);
        #ifdef ROOM
          vec2 wall=pane+13.*slope;
          vec2 st=vec2(.5+wall.x/32.,.56+wall.y/16.);
          float alpha=1.;
        #else
          vec2 wall=pane+8.*slope;
          vec2 st=vec2(-wall.x/25.,.12+(wall.y-cameraPosition.y)/14.);
          st.x+=.0018*sin(pane.x*5.+pane.y*2.);
          float alpha=.073+.19*pow(1.-abs(dir.z),4.);
        #endif
        float u=1.-abs(mod(st.x,2.)-1.);
        float v=clamp(st.y,0.,1.);
        // Perspective control points on the facade above the portico.
        vec2 lower=mix(vec2(196.,309.),vec2(502.,329.),u);
        vec2 upper=mix(vec2(198.,123.),vec2(502.,196.),u);
        vec2 coord=mix(lower,upper,v)/vec2(850.,637.5);
        vec3 facade=texture2D(photo,vec2(coord.x,1.-coord.y)).rgb;
        facade=mix(facade,vec3(.17,.18,.17),1.-smoothstep(-.32,.0,st.y));
        facade=mix(facade,vec3(.72,.86,1.),smoothstep(1.,1.09,st.y));
        vec3 tint=mix(vec3(.94,1.,1.03),vec3(.19,.28,.44),late);
        gl_FragColor=vec4((facade+.028)*tint,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
}

export function panes(rects:number[][],material:T.ShaderMaterial){
  const vertices:number[]=[]
  for(const [x,y,z,w,h] of rects){
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]])
      vertices.push(x+u*w/2,y+v*h/2,z)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  return new T.Mesh(geo,material)
}
