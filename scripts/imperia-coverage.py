"""Measure proximity to photos separately from surface or 3D coverage."""
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
import json,gzip,sys,csv,collections,math
root=Path(sys.argv[1])
out=Path('output/imperia-survey/streets')
out.mkdir(exist_ok=True,parents=True)
sources=json.loads((root/'index.json').read_text())
photos={uid:p for uid,p in sources.items() if (root/(uid+'.jpg')).exists()}
karta={uid:p for uid,p in json.loads((root/'karta/index.json').read_text()).items() if (root/'karta'/(uid+'.jpg')).exists()}
roads=json.loads(gzip.decompress(Path('public/imperia.bin').read_bytes()))['roads']
def tree(db):return cKDTree([[r['x'],r['z']] for r in db.values()])
index=tree(sources)
available=tree(photos)
mp=root/'mapillary'/'index.json'
extra={uid:p for uid,p in json.loads(mp.read_text()).items() if (mp.parent/(uid+'.jpg')).exists()} if mp.exists() else {}
combined=tree({**photos,**karta,**extra})
byname=collections.defaultdict(lambda:np.zeros(4))
totals=np.zeros((2,4))
for kind,width,name,tunnel,q in roads:
    if kind>1:continue
    a=np.reshape(q,(-1,2))
    parts=[]
    for p,r in zip(a,a[1:]):
        length=np.linalg.norm(r-p)
        if length<.01:continue
        n=math.ceil(length/4)
        parts.extend([*(p+(r-p)*(i+.5)/n),length/n] for i in range(n))
    if not parts:continue
    pts=np.array(parts)
    d=index.query(pts[:,:2])[0]
    seen=available.query(pts[:,:2])[0]
    near=combined.query(pts[:,:2])[0]
    lengths=np.array([pts[:,2].sum(),pts[d<=12,2].sum(),pts[seen<=12,2].sum(),pts[near<=12,2].sum()])
    totals[kind]+=lengths
    byname[kind,name]+=lengths
with (out/'coverage.csv').open('w') as f:
    w=csv.writer(f)
    w.writerow(['type','name','metres','within_12m_of_catalogue','near_panoramax_preview_m','near_any_preview_m'])
    for (kind,name),lengths in sorted(byname.items()):w.writerow([['road','path'][kind],name,*lengths.round(1)])
print('catalogue, cached Panoramax, cached KartaView, cached Mapillary',len(sources),len(photos),len(karta),len(extra),'road/path metres [all, nearby record, nearby Panoramax preview, any preview]',totals.round())
for i in [0,1]:
    rows=[v for (k,name),v in byname.items() if k==i and name]
    print('named',len(rows),'near catalogue',sum(v[1]>0 for v in rows),'near cache',sum(v[3]>0 for v in rows))

# Offline evidence map. A point denotes a camera, never an assertion of visibility.
boundary=json.loads(gzip.decompress(Path('public/imperia.bin').read_bytes()))['boundary']
def path(q):
    return 'M'+' '.join(str(round(i)) for i in q)
with (out/'coverage.svg').open('w') as f:
    def emit(s):print(s,file=f)
    emit('''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1280" viewBox="0 0 1200 1280">
    <title>Imperia street survey · camera positions</title>
    <rect width="1200" height="1280" fill="#101f2a"/>
    <g font-family="Helvetica,Arial,sans-serif" fill="#f3f0e5">
    <text x="54" y="71" font-size="46" font-weight="700">Imperia</text>
    <text x="54" y="108" font-size="22" fill="#bbccd3">Street survey  /  Camera positions</text>''')
    emit(f'<text x="1140" y="68" text-anchor="end" font-size="34" font-weight="bold">{totals[0,3]/1000:.1f} of {totals[0,0]/1000:.1f} km</text>')
    emit('<text x="1140" y="107" text-anchor="end" font-size="20" fill="#bbccd3">Road length within 12 m of a processed image</text>')
    emit('<g transform="translate(602 678) scale(.101)" stroke-linejoin="round" stroke-linecap="round">')
    emit(f'<path d="{path(boundary)}Z" fill="#1b3441" stroke="#69808a" stroke-width="9"/>')
    for kind in [1,0]:
        emit(f'<path d="{"".join(path(r[4]) for r in roads if r[0]==kind)}" stroke="{["#96a9b0","#567481"][kind]}" stroke-width="{[10,7][kind]}" fill="none"/>')
    for db,color in [({k:v for k,v in sources.items() if k not in photos},'#ce8691'),(karta,'#ffb34e'),(photos,'#57ebc2'),(extra,'#b099ff')]:
        emit(f'<g fill="{color}">')
        for s in db.values():emit(f'<circle cx="{s["x"]}" cy="{s["z"]}" r="19"/>')
        emit('</g>')
    emit('</g>')
    for x,y,label in [(614,1002,'Porto Maurizio'),(835,888,'Oneglia'),(381,439,'Montegrazie'),(213,430,'Moltedo'),(333,1044,'Poggi')]:
        emit(f'<text x="{x}" y="{y}" font-size="19" font-weight="600" paint-order="stroke" stroke="#101f2a" stroke-width="5">{label}</text>')
    emit('<path d="M56 1102h101m-101 0v-7m101 7v-7" fill="none" stroke="#f3f0e5" stroke-width="2"/><text x="56" y="1085" font-size="17">1 km</text>')
    if extra:emit(f'<text x="865" y="1104" font-size="21" fill="#b099ff">Mapillary · {len(extra):,}</text>')
    for x,label,color in [(54,f'Panoramax · {len(photos):,}','#57ebc2'),(329,f'KartaView · {len(karta):,}','#ffb34e'),(578,f'Unavailable · {len(sources)-len(photos):,}','#ce8691'),(868,'Roads and paths','#96a9b0')]:
        emit(f'<circle cx="{x+7}" cy="1160" r="7" fill="{color}"/><text x="{x+25}" y="1167" font-size="21">{label}</text>')
    emit('''<text x="54" y="1210" font-size="19" fill="#bbccd3">Proximity does not establish visibility or 3D coverage. Overlapping cameras appear as one point.</text>
    <text x="54" y="1245" font-size="16" fill="#bbccd3">© OpenStreetMap contributors · ODbL 1.0   /   Street imagery contributors · CC BY-SA 4.0</text></g></svg>''')
