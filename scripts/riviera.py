"""Generate coastal corridors from Liguria OSM and Skadi. See docs/imperia.md."""
import gzip,json,sys,pathlib,osmium,math
from shapely import LineString,Polygon,Point,box,get_parts,prepare
from shapely.ops import linemerge,substring,unary_union
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
root=pathlib.Path(sys.argv[1])
base=json.load(gzip.open('public/imperia.bin'))
pairs=lambda q:list(zip(q[::2],q[1::2]))
ring=pairs(base['boundary'])
old=Polygon(ring).buffer(0)
coasts=[]; ways=[]; trees=[]; stops=[]
def xy(n):return round((n.lon-8.01)*80340,1),round((43.9-n.lat)*111110,1)
names=['Sanremo','Arma di Taggia','Riva Ligure','Santo Stefano al Mare','San Lorenzo al Mare','Diano Marina','San Bartolomeo al Mare','Cervo','Andora','Laigueglia','Alassio']
for w in osmium.FileProcessor(str(root/'rr-liguria.pbf')).with_locations():
    if w.is_relation():continue
    node=w.is_node()
    if not node and len(w.nodes)<2:continue
    n=w if node else w.nodes[0]
    if not n.location.valid() or not (7.72<n.lon<8.23 and 43.76<n.lat<44.05):continue
    if node:
        if w.tags.get('natural')=='tree':trees.append(xy(w))
        if w.tags.get('place') and w.tags.get('name') in names:stops.append([w.tags['name'],*xy(w)])
        continue
    t=dict(w.tags)
    if not ('building' in t or 'highway' in t or t.get('natural') in ('coastline','beach') or t.get('leisure')=='park'):continue
    q=[xy(n) for n in w.nodes if n.location.valid()]
    if len(q)<2:continue
    if t.get('natural')=='coastline':coasts.append(q)
    else:ways.append((w.id,t,q))
lines=sorted(get_parts(linemerge(coasts)),key=lambda l:-l.length)
print([(int(l.length),l.coords[0],l.coords[-1]) for l in lines[:6]],stops,flush=True)
line=lines[0]
line=substring(line,line.project(Point(-20800,10600)),line.project(Point(14700,-13200))).simplify(1.3)
a,b=max(ring,key=lambda p:p[1]),max(ring)
west=substring(line,0,line.project(Point(a)))
east=substring(line,line.project(Point(b)),line.length)
shore=list(west.coords)[:-1]+ring[ring.index(a):ring.index(b)+1]+list(east.coords)[1:]
land=Polygon(shore+[(shore[-1][0],-16000),(-23000,-16000),(-23000,shore[0][1])]).buffer(0)
area=max(get_parts(land.intersection(line.buffer(1700,cap_style='flat')).union(old)),key=lambda p:p.area)
extra=area.difference(old)
prepare(extra)
def flat(coords):return [round(n,1) for p in coords for n in p]
out=dict(boundary=flat(area.exterior.coords),sea=flat([(-30000,shore[0][1])]+shore+[(30000,shore[-1][1]),(30000,20000),(-30000,20000)]),roads=[],roadInfo=[],buildings=[],trees=[p for p in trees if extra.contains(Point(p))],places=stops,land=[])
widths=dict(primary=8,secondary=7,tertiary=6,residential=5.5,unclassified=5,service=4,living_street=5)
for i,t,q in ways:
    h=t.get('highway','')
    if h and (h not in widths and h not in ('footway','pedestrian','cycleway','steps','path') or t.get('access')=='private'):continue
    if not h:
        if len(q)<4 or q[0]!=q[-1] or not extra.contains(Point(q[0])):continue
        poly=Polygon(q)
        if not poly.is_valid or poly.area<6:continue
        if 'building' in t:
            try:height=float(t.get('height',float(t.get('building:levels',2+i%4))*3.1))
            except ValueError:height=9
            if poly.area<42:height=min(height,4)
            out['buildings'].append([round(max(2,min(55,height)),1),i%8,flat(poly.simplify(.28).exterior.coords),t['building']])
        else:out['land'].append(['sand' if t.get('natural')=='beach' else 'green',flat(poly.simplify(.5).exterior.coords)])
        continue
    l=LineString(q)
    if not extra.intersects(l):continue
    for part in get_parts(l.intersection(extra)):
        if part.length<.5:continue
        out['roads'].append([int(h not in widths),widths.get(h,2),t.get('name',''),int('tunnel' in t),flat(part.coords)])
        out['roadInfo'].append([h]+[t.get(k,'') for k in ('surface','sidewalk','oneway','lanes','bridge')])
# Join nearby urban foundations into paved courtyards, leaving parks and beaches on top.
for _,a,b in stops:
    blocks=[Polygon(pairs(r)) for h,_,r,_ in out['buildings'] if abs(r[0]-a)<550 and abs(r[1]-b)<550]
    if blocks:
        pavement=unary_union([poly.buffer(10,quad_segs=2) for poly in blocks]).buffer(-4).intersection(extra)
        for part in get_parts(pavement):
            if part.area>400:out['land'].insert(0,['paved',flat(part.simplify(1.5).exterior.coords)])
# 32 metre grid, blending into Imperia at the old map edge.
z,x=np.mgrid[-16000:14001:32,-23040:17001:32]
lat,lon=43.9-z/111110,8.01+x/80340
dem=np.zeros_like(lat)
for y,u in [(43,7),(43,8),(44,8)]:
    data=np.frombuffer(gzip.open(root/f'N{y}E00{u}.hgt.gz').read(),dtype='>i2')
    n=math.isqrt(data.size)
    mask=(np.floor(lon)==u)&(np.floor(lat)==y)
    dem[mask]=map_coordinates(data.reshape(n,n),[(y+1-lat[mask])*(n-1),(lon[mask]-u)*(n-1)],order=1)
from shapely import contains_xy
prepare(land)
wet=~contains_xy(land,x,z)
dem[wet]=0
dem=gaussian_filter(np.maximum(0,dem),1)
from scipy.ndimage import distance_transform_edt
blend=np.clip((distance_transform_edt(~wet)*32-32)/120,0,1)
dem=1.2+np.maximum(0,dem-1.2)*blend*blend*(3-2*blend)
out['relief']=[x.shape[1],np.rint(dem*10).astype(int).flatten().tolist()]
print(area.bounds,[(k,len(v)) for k,v in out.items()],sum(LineString(pairs(r[4])).length for r in out['roads'] if not r[0])/1000)
pathlib.Path('public/riviera.bin').write_bytes(gzip.compress(json.dumps(out,separators=(',',':')).encode(),mtime=0))
