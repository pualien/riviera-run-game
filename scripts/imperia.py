"""Build the Imperia district. See docs/imperia.md for data sources."""
import sys, pathlib, gzip, json, math, collections
import osmium as osm
import numpy as np
from shapely import Polygon, Point, LineString, box, prepare, get_parts
from shapely.ops import linemerge
from scipy.ndimage import map_coordinates, gaussian_filter, distance_transform_edt
from shapely import contains_xy
root=pathlib.Path(sys.argv[1])
pbf=str(root/'imp-liguria.osm.pbf')
def project(lon,lat):
    return round((lon-8.01)*80340,1),round((43.9-lat)*111110,1)
def read():
    for r in osm.FileProcessor(pbf,osm.osm.RELATION):
        if r.id==42708:
            border={m.ref for m in r.members if m.type=='w'}
            break
    outlines=[]; ways=[]; points=[]
    for w in osm.FileProcessor(pbf).with_locations().with_filter(osm.filter.EntityFilter(osm.osm.WAY)):
        if len(w.nodes)<2 or not w.nodes[0].location.valid():continue
        n=w.nodes[0]
        if not (7.89<n.lon<8.14 and 43.81<n.lat<44):continue
        coords=[project(n.lon,n.lat) for n in w.nodes if n.location.valid()]
        if w.id in border:outlines.append(coords)
        ways.append((w.id,dict(w.tags),coords))
    area=Polygon(linemerge(outlines).coords)
    assert area.is_valid and 44000000<area.area<49000000
    prepare(area)
    for n in osm.FileProcessor(pbf,osm.osm.NODE).with_filter(osm.filter.TagFilter(('natural','tree'),('highway','street_lamp'),('highway','crossing'),('highway','bus_stop'),('highway','traffic_signals'),('amenity','bench'),('amenity','drinking_water'),('amenity','waste_basket'),('amenity','bicycle_parking'),('place','village'),('place','hamlet'),('place','suburb'),('place','neighbourhood'),('place','town'),('place','quarter'),('place','locality'))):
        if 7.94<n.lon<8.08 and 43.86<n.lat<43.95:
            p=project(n.lon,n.lat)
            if area.contains(Point(p)):points.append((dict(n.tags),p))
    return area,ways,points
area,ways,points=read()
prepare(area)
print('Municipality',area.area/1e6,area.bounds,len(ways),len(points))
def flat(coords):
    return [round(v,1) for p in coords for v in p]
def height(t,i,shape):
    try:
        if 'height' in t:return max(2,min(75,float(t['height'].split()[0])))
        if 'building:levels'in t:return max(3,min(54,3.2*float(t['building:levels'])))
    except ValueError:pass
    if t['building']=='cathedral':return 22
    if t['building'] in ('church','chapel'):return 13
    if t['building'] in ('roof','garage','garages','greenhouse','shed') or shape.area<55:return 3
    if t['building']=='industrial':return 8
    x,z=shape.centroid.coords[0]
    urban=math.hypot(x-2430,z-1100)<820 or math.hypot(x-360,z-2670)<620
    return (3+i%4 if urban and shape.area>110 else 1+i%3)*3.2
eligible=[]
roadInfo=[]; edges=[]
furniture=[]
for t,(x,z) in points:
    kind=t.get('highway',t.get('amenity'))
    if kind in ('street_lamp','crossing','bus_stop','traffic_signals','bench','drinking_water','waste_basket','bicycle_parking'):
        furniture.append([kind,x,z])
roads=[]; buildings=[]; land=[]; trees=[p for t,p in points if t.get('natural')=='tree']
places=[[t['name'],*p] for t,p in points if t.get('place') not in (None,'locality') and 'name'in t]
widths=dict(motorway=9,primary=9,secondary=8,tertiary=7,residential=6,unclassified=5,service=4,track=3,living_street=5)
types=collections.Counter()
def addland(k,poly):
    if not poly.is_valid:poly=poly.buffer(0)
    for part in get_parts(poly.intersection(area)):
        if part.geom_type=='Polygon' and part.area>4:land.append([k,flat(part.simplify(.35).exterior.coords)])
for i,t,q in ways:
    if len(q)<2:continue
    h=t.get('highway','')
    nature=t.get('natural','');use=t.get('landuse','')
    if not (h or nature or use or set(t)&{'barrier','building','leisure','amenity','railway','waterway','man_made'}):continue
    line=LineString(q)
    if not area.intersects(line):continue
    if t.get('barrier') in ('retaining_wall','wall','guard_rail','hedge','fence'):
        for part in get_parts(line.intersection(area)):
            if part.geom_type=='LineString' and part.length>1:edges.append([t['barrier'],flat(part.simplify(.25).coords)])
    if q[0]==q[-1] and len(q)>3:
        poly=Polygon(q)
        if 'building'in t and t['building']!='no' and poly.area>3 and poly.is_valid:
            if not {"height","building:levels"} & t.keys():eligible.append(len(buildings))
            buildings.append([round(height(t,i,poly),1),i%8,flat(poly.simplify(.22).exterior.coords),t['building']])
            continue
        if nature=='water':addland('water',poly)
        elif nature=='beach':addland('sand',poly)
        elif t.get('leisure') in ('park','garden','pitch') or use in ('grass','forest','orchard','meadow','vineyard') or nature in ('wood','scrub'):addland('green',poly)
        elif use in ('residential','industrial','retail','commercial') or t.get('amenity')=='parking' or t.get('man_made') in ('pier','breakwater') or t.get('area')=='yes':addland('paved',poly)
        if t.get('area')=='yes':continue
    if t.get('railway')=='rail':h='rail'
    if t.get('waterway') in ('river','stream') and not t.get('tunnel'):h='river'
    if not h or h in ('construction','proposed','elevator','rest_area','corridor'):continue
    width=widths.get(h,5 if h.endswith('_link') else 1.8)
    if h in ('primary','secondary','tertiary') and t.get('oneway')=='yes':width=5.5
    if h=='pedestrian':width=3.6
    if h=='river':width=12 if t['waterway']=='river' else 2
    if h=='rail':width=2.5
    kind=0 if h in widths or h.endswith('_link') else 2 if h=='river' else 3 if h=='rail' else 1
    for seg in get_parts(line.intersection(area)):
        if seg.geom_type!='LineString' or seg.length<.05:continue
        roadInfo.append([h,t.get('surface',''),t.get('sidewalk',''),t.get('oneway',''),t.get('lanes',''),t.get('bridge','')])
        types[kind]+=seg.length
        roads.append([kind,width,t.get('name',''),int(t.get('tunnel','no')!='no'),flat(seg.coords)])
# Include mapped water and vegetation represented as multipolygons.
for a in osm.FileProcessor(pbf).with_locations().with_areas().with_filter(osm.filter.EntityFilter(osm.osm.AREA)):
    if a.from_way() or a.tags.get('natural') not in ('water','wood') and 'building' not in a.tags:continue
    for ring in a.outer_rings():
        n=ring[0]
        if not (7.92<n.lon<8.09 and 43.84<n.lat<43.97):continue
        poly=Polygon([project(n.lon,n.lat) for n in ring])
        if not area.intersects(poly):continue
        if 'building'in a.tags:
            if not {"height","building:levels"} & dict(a.tags).keys():eligible.append(len(buildings))
            buildings.append([height(dict(a.tags),a.id,poly),a.id%8,flat(poly.simplify(.22).exterior.coords),a.tags['building']])
        else:addland('water' if a.tags.get('natural')=='water' else 'green',poly)
tiles=[np.frombuffer(gzip.open(root/f'N43E00{i}.hgt.gz').read(),dtype='>i2').reshape(3601,3601) for i in [7,8]]
elev=np.hstack([tiles[0][:,:3600],tiles[1]]).astype(float)
axis=np.arange(-5376,5377,16)
x,z=np.meshgrid(axis,axis)
dem=map_coordinates(elev,[(.1+z/111110)*3600,(1.01+x/80340)*3600],order=1)
dem=gaussian_filter(np.maximum(0,dem),1.25)
# The source DEM averages roofs, piers and water in the same coastal pixels.
# Pin the waterfront to quay level and ease back to the measured hills inland.
ring=list(area.exterior.coords)[:-1]
south=max(range(len(ring)),key=lambda i:ring[i][1])
east=max(range(len(ring)),key=lambda i:ring[i][0])
def arc(i,j):return (ring+ring)[i:(j if j>i else j+len(ring))+1]
coast=arc(south,east)
if min(v for u,v in coast)<0:coast=arc(east,south)[::-1]
sea=Polygon([(-9000,ring[south][1]),*coast,(9000,ring[east][1]),(9000,9000),(-9000,9000)])
distance=distance_transform_edt(~contains_xy(sea,x,z))*16
blend=np.clip((distance-32)/92,0,1)
dem=1.2+np.maximum(0,dem-1.2)*blend*blend*(3-2*blend)
print('Elevation',dem.min(),dem.max())
data=dict(boundary=flat(area.exterior.coords),roads=roads,land=land,buildings=buildings,trees=trees,places=places,dem=np.round(dem*10).astype(int).ravel().tolist())
print('Counts',[(k,len(v)) for k,v in data.items()],types,len(set(r[2] for r in roads if r[2])))
with open('public/imperia.bin','wb') as out:out.write(gzip.compress(json.dumps(data,separators=(',',':'),ensure_ascii=False).encode(),mtime=0))

assert len(roadInfo)==len(roads)
print('Fixtures',collections.Counter(f[0] for f in furniture),'Edges',collections.Counter(f[0] for f in edges))
for i in range(3):print(collections.Counter(f[i] for f in roadInfo).most_common(18))
from imperia_heights import match
from imperia_curbs import margins
curbs=margins(roads,roadInfo)
heights=match(root/'ITC3.parquet',buildings,eligible)
pathlib.Path('public/materials/street-map.bin').write_bytes(gzip.compress(json.dumps(dict(curbs=curbs,heights=heights,roadInfo=roadInfo,edges=edges,furniture=furniture),separators=(',',':')).encode(),mtime=0))
