// Match the diagonal used by PlaneGeometry after rotating onto the XZ plane.
// The source elevation field is bilinear, but a rendered triangle is planar.
export const terrainStep=8
export function pavementHeight(city:{height:(x:number,z:number)=>number},x:number,z:number){
  const step=terrainStep,a=Math.floor(x/step)*step,b=Math.floor(z/step)*step
  const u=(x-a)/step,v=(z-b)/step
  const east=city.height(a+step,b),south=city.height(a,b+step)
  return u+v<=1?city.height(a,b)*(1-u-v)+east*u+south*v:
    city.height(a+step,b+step)*(u+v-1)+east*(1-v)+south*(1-u)
}

// Plan coordinates are metres. The pedestrian lane follows the garden walls.
// Road stations come from Via Parasio, with the channels just inside the
// surveyed curb lines. Grate spacing and the stone courses are art direction.
export const lane={x:392,z:2917.2,yaw:.36,wall:2.85,halfLength:17.05}
export const via=[[389.3,2901.4],[409.1,2891.5],[433.2,2882],[456.7,2881.1]]
const point=([x,z]:number[])=>'vec2('+x.toFixed(2)+','+z.toFixed(2)+')'

// Use the existing terrain map's alpha channel for distance falloff at the
// foot of buildings. Destination-out leaves the unpremultiplied RGB intact.
export function foundation(g:CanvasRenderingContext2D){
  g.globalCompositeOperation='destination-out'
  g.lineWidth=2.1;g.strokeStyle='rgba(0,0,0,.17)';g.stroke()
  g.lineWidth=.85;g.strokeStyle='rgba(0,0,0,.51)';g.stroke()
}

export const pavingGLSL=`
  // Continuous chainage through both turns. Project onto the closest
  // segment so opposite sides of the street share one cross section.
  void streetSection(vec2 p,vec2 a,vec2 b,inout float start,inout vec3 best,inout vec2 direction){
    vec2 d=b-a;
    float len=length(d);
    vec2 axis=d/len;
    float t=clamp(dot(p-a,axis),0.,len);
    vec2 delta=p-(a+axis*t);
    float gap=dot(delta,delta);
    if(gap<best.z){
      best=vec3(start+t,dot(delta,vec2(-axis.y,axis.x)),gap);
      direction=axis;
    }
    start+=len;
  }

  void streetPaving(vec2 site,float aa,float distanceFade,float grain,float contact,float paved,
      inout vec3 albedo,inout float rough,inout vec3 n,inout float retention,
      inout float outlet,inout float mask){
    float grime=contact*(.68+.32*grain);
    albedo*=1.-grime*vec3(.62,.60,.57);
    retention+=.08*grime;
    if(distanceFade<=.0||abs(site.x-412.)>48.||abs(site.y-2904.)>32.)return;

    vec2 axis=vec2(${Math.cos(lane.yaw)},${-Math.sin(lane.yaw)});
    vec2 side=vec2(-axis.y,axis.x);
    vec2 local=site-${point([lane.x,lane.z])};
    vec2 st=vec2(dot(local,axis),dot(local,side));
    bool garden=abs(st.y)<3.4&&abs(st.x)<18.;
    float extent=1.;
    if(garden){
      extent=1.-smoothstep(${lane.halfLength-.35},${lane.halfLength+.85},abs(st.x));
    }else{
      vec3 nearest=vec3(0.,0.,10000.);
      float offset=0.;
      ${via.slice(1).map((b,i)=>'streetSection(site,'+point(via[i])+','+point(b)+',offset,nearest,axis);').join('\n      ')}
      st=nearest.xy;
      side=vec2(-axis.y,axis.x);
      extent=smoothstep(.0,1.3,st.x)*(1.-smoothstep(offset-1.3,offset,st.x));
    }

    float across=abs(st.y);
    float reach=garden?2.72:mix(5.7,8.35,paved);
    float width=garden?2.18:2.73;
    float edge=across-width;
    if(!garden&&edge<-.32)return;
    float influence=distanceFade*extent*(1.-smoothstep(reach,reach+.64,across));
    if(influence<=.0)return;
    float grit=rvNoise(site*3.1);
    float soil=rvNoise(site*.74);
    float contactBand=garden?smoothstep(2.12,2.61,across):1.-smoothstep(.0,.48,abs(edge-.36));
    float path=garden?1.-smoothstep(1.69,2.05,across):smoothstep(.38,.57,edge);
    float channel=1.-smoothstep(.13,.21+aa,abs(edge));
    float kerb=smoothstep(-.31,-.27+aa,edge)*(1.-smoothstep(.26,.35+aa,edge));
    float flags=garden?smoothstep(1.73,1.8+aa,across):smoothstep(.39,.46+aa,edge);

    // Stagger the joints, then erode the lip at irregular intervals.
    vec2 size=vec2(.77,.39);
    vec2 slab=st/size;
    slab.x+=.5*mod(floor(slab.y),2.);
    float shade=rvHash(floor(slab));
    vec2 q=fract(slab)-.5;
    vec2 rim=(.5-abs(q))*size;
    float chip=max(.0,shade-.68)*.22;
    float joint=min(min(rim.x,rim.y),rim.x+rim.y-chip)+.018*(grit-.5)+.007*(grain-.5);
    float seam=(1.-smoothstep(.005,.017+aa,joint))*(1.-smoothstep(.028,.12,aa));
    float bevel=(1.-smoothstep(.009,.032+aa,joint))*(1.-smoothstep(.02,.09,aa));
    vec2 slope=rim.x<rim.y?axis*sign(q.x):side*sign(q.y);
    float wear=clamp(.19*soil+.28*grit+.08*grain+.45*shade,0.,1.);
    vec3 stone=vec3(.29,.259,.214)*(.61+.75*wear);
    stone*=1.-.49*seam;
    stone*=mix(vec3(1.),vec3(.76,.81,.87),smoothstep(.88,.96,shade));
    float crossJoint=abs(fract(st.x/.58)-.5)*.58;
    vec3 sill=vec3(.22,.205,.18)*(.68+.38*grit+.17*grain);
    sill*=.66+.34*smoothstep(.004,.02+aa,crossJoint);
    vec3 finish=mix(albedo,stone,flags);
    finish=mix(finish,sill,kerb);
    finish*=1.-contactBand*(.28+.36*soil)-.09*path*(1.-grit);
    finish*=1.-.32*channel;
    finish*=1.-.23*contactBand*smoothstep(.35,.68,grit)*vec3(.86,.76,1.);
    float hollow=clamp(edge*6.,-1.,1.)*channel*sign(st.y);
    slope=slope*(.24*flags*bevel)-.13*hollow*side;
    finish*=1.-grime*flags*.42;
    albedo=mix(albedo,finish,influence);
    n=normalize(n+mat3(viewMatrix)*vec3(slope.x,0.,slope.y)*influence);
    rough=mix(rough,.68+.23*wear,flags*influence);

    // Twin runs of iron inlets. Keep a solid outer rim around the slots.
    float spacing=garden?10.:16.;
    float run=mod(st.x+spacing*.5+(garden?0.:3.)+step(0.,st.y)*spacing*.5,spacing)-spacing*.5;
    float box=max(abs(run)-.32,abs(edge)-.159);
    float iron=influence*(1.-smoothstep(-aa,aa,box));
    float slot=abs(mod(run+.032,.064)-.032);
    float bars=smoothstep(.010,.022+aa,slot);
    bars=mix(bars,.45,smoothstep(.014,.049,aa));
    float holes=(1.-bars)*(1.-smoothstep(-.048,-.029+aa,box));
    albedo=mix(albedo,vec3(.094,.083,.069)*(.72+.45*grit)*(1.-.92*holes),iron);
    float lip=1.-smoothstep(.004,.016+aa,abs(box+.018));
    albedo+=vec3(.125,.107,.079)*iron*lip*(1.-smoothstep(.016,.06,aa));
    rough=mix(rough,.43+.31*holes,iron);
    outlet=max(outlet,iron);
    float runoff=1.-smoothstep(.27,1.05,abs(run));
    float joints=flags*seam;
    float low=.19*channel+.085*joints+.1*contactBand-.09*path-.22*runoff*kerb;
    retention+=influence*low;
    mask=mix(mask,1.-.31*flags*(1.-seam),influence*max(flags,kerb));
  }
`
