"""Estimate local facade relief from stereo points supported by footprint edges."""
import numpy as np,json,gzip,warnings
from pathlib import Path
from shapely import STRtree,LineString,Point
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import gaussian_filter
from scipy.spatial import QhullError
folder=Path('output/imperia-survey/streets')
assets=Path('public/materials')
def read(path):return json.loads(gzip.decompress(path.read_bytes()))
city=read(Path('public/imperia.bin'))
heights=read(assets/'street-map.bin')['heights']
photos=read(folder/'observations.json.gz')
pairs=read(folder/'camera-pairs.json.gz')
moves=read(folder/'baselines.json.gz')
edges=[]
refs=[]
for i,(h,color,q,tag) in enumerate(city['buildings']):
    h=heights.get(str(i),h)
    if h<6 or tag in ('church','chapel','greenhouse','industrial','garage','shed'):continue
    xy=np.reshape(q,(-1,2))
    for j,(a,b) in enumerate(zip(xy,xy[1:])):
        span=np.linalg.norm(b-a)
        if not 4<span<65:continue
        edges.append(LineString([a,b]))
        refs.append((i,j,a,(b-a)/span,span,h))
tree=STRtree(edges)
best={}
views={}
for key,points in pairs.items():
    first,last=key.split()
    p,q=[np.array(photos[k][:2]) for k in (first,last)]
    dx,dz=q-p
    tx,ty,tz=moves[key]
    if abs(ty)>.24:continue
    yaw=np.arctan2(dx,-dz)-np.arctan2(tx,tz)
    s,c=np.sin(yaw),np.cos(yaw)
    X,Y,Z=np.array(points)[:,:3].T
    # Roll and local grade are unknown. Pitch is estimated from baseline tilt.
    rise=1.65-(Y-ty*(X*tx+Z*tz))
    world=np.column_stack([X*c+Z*s,X*s-Z*c])+p
    for eid in tree.query(Point(p),predicate='dwithin',distance=40):
        i,j,a,t,L,H=refs[eid]
        proj=(world-a)@t
        normal=np.array([-t[1],t[0]])
        side=(p-a)@normal
        if abs(side)<2:continue
        delta=(world-a)@normal*np.sign(side)
        ok=(np.abs(delta)<1.25)&(proj>.12)&(proj<L-.12)&(rise>1.8)&(rise<H-.2)
        if ok.sum()<6 or np.ptp(proj[ok])<1.2 or np.ptp(rise[ok])<1.2:continue
        x,y,d=proj[ok],rise[ok],delta[ok]
        A=np.c_[x,y,np.ones(len(x))]
        plane=np.linalg.lstsq(A,d,rcond=None)[0]
        if np.linalg.norm(plane[:2])>.33:continue
        residual=d-A@plane
        if np.median(abs(residual))>.22:continue
        yy,xx=np.mgrid[0:H:21j,0:L:25j]
        try:depth=LinearNDInterpolator(np.c_[x,y],np.clip(residual,-.135,.135),fill_value=0)(xx,yy)
        except QhullError:continue
        # Register per-view residuals before fusion. Never interpolate across
        # gaps between independent convex hulls.
        supported=depth!=0
        views.setdefault((i,j),[]).append((key,np.where(supported,depth,np.nan),len(x)))
        if len(x)<7 or np.ptp(x)<1.6 or np.ptp(y)<1.6:continue
        count=np.count_nonzero(depth)
        if count<6 or count<=best.get((i,j),{}).get('support',0):continue
        grid=gaussian_filter(depth,.62)
        grid[:,[0,-1]]=0;grid[[0,-1],:]=0
        best[i,j]=dict(pair=key,support=int(count),points=int(len(x)),depth=np.rint(grid.flatten()*1000).astype(int).tolist())
for edge,samples in views.items():
    if len(samples)<2:continue
    layers=np.stack([layer for _,layer,_ in samples])
    with warnings.catch_warnings():
        warnings.simplefilter('ignore', RuntimeWarning)
        median=np.nanmedian(layers,axis=0)
        spread=np.nanmedian(abs(layers-median),axis=0)
    # Require overlapping evidence within 4 cm for newly admitted surfaces.
    overlap=(np.isfinite(layers).sum(axis=0)>=2)&(spread<.04)
    if overlap.sum()<6:continue
    fused=np.where(spread<.04,median,0)
    count=int(np.count_nonzero(fused))
    if count<best.get(edge,{}).get('support',0):continue
    grid=gaussian_filter(fused,.62)
    grid[:,[0,-1]]=0;grid[[0,-1],:]=0
    best[edge]=dict(pair=[key for key,_,_ in samples],support=count,points=sum(n for _,_,n in samples),
                    depth=np.rint(grid.flatten()*1000).astype(int).tolist())
print('Fused',sum(isinstance(v['pair'],list) for v in best.values()))
print('Registered',len(best),'surfaces',sum(v['points'] for v in best.values()),'samples')
(folder/'registered.json').write_text(json.dumps({f'{i}/{j}':v for (i,j),v in best.items()},separators=(',',':')))
data=[[i,j,v['depth']] for (i,j),v in best.items()]
(assets/'facade-relief.json').write_text(json.dumps(data,separators=(',',':')))
