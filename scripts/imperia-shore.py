"""Distance from the mapped shoreline and exposure to waves arriving from sea."""
import gzip,json
from pathlib import Path
import numpy as np
from scipy.ndimage import distance_transform_edt,gaussian_filter
from shapely import Polygon,contains_xy
ring=np.array(json.loads(gzip.decompress(Path('public/imperia.bin').read_bytes()))['boundary']).reshape(-1,2)[:-1]
a=ring[:,1].argmax()
b=ring[:,0].argmax()
def arc(i,j):return np.concatenate([ring,ring])[i:j if j>i else j+len(ring)]
q=arc(a,b)
if q[:,1].min()<0:q=arc(b,a)[::-1]
sea=Polygon([(-9000,ring[a,1]),*q,(9000,ring[b,1]),(9000,9000),(-9000,9000)])
# One sample every two metres. 0..127.5 m of water in half metre increments.
mask=contains_xy(sea,np.arange(-3456+1.0625,5248,2.125)[None,:],np.arange(769,4864,2)[:,None])
dist=distance_transform_edt(mask,sampling=(1,1.0625))
openwater=np.zeros(mask.shape,dtype=float)
for slope in [-.8,-.4,0,.4,.8]:
    clear=np.ones_like(mask)
    for dz in range(5,146,5):
        clear[:-dz]&=np.roll(mask[dz:],round(slope*dz/1.0625),axis=1)
    openwater+=clear*.2
out=np.stack([np.minimum(dist*4,255),gaussian_filter(openwater,4)*255],axis=-1).round().astype('uint8')
print(out.shape)
Path('public/materials/imperia-shore.bin').write_bytes(gzip.compress(out.tobytes(),mtime=0))
