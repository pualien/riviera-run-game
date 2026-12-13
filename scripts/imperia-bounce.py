"""Street-level diffuse irradiance from the district footprint and height survey."""
import gzip, json
from pathlib import Path
import numpy as np
from rasterio.features import rasterize
from rasterio.transform import Affine
from scipy.ndimage import maximum_filter

root = Path('public/materials')
city = json.loads(gzip.decompress(Path('public/imperia.bin').read_bytes()))
heights = json.loads(gzip.decompress((root/'street-map.bin').read_bytes()))['heights']
palette = np.array([0xf2bc84,0xe89c7f,0xf5dfb2,0xeabc9f,0xffdd97,0xe1c0ae,0xe5d6b2,0xd39872])
rgb = ((palette[:,None] >> [16,8,0] & 255)/255.)**2.2
n, step = 4096, 2.625
def footprints():
    for i,(h,tint,path,_) in enumerate(city['buildings']):
        outline = np.reshape(path,(-1,2))
        yield {'type':'Polygon','coordinates':[outline.tolist()]}, int(min(255,round(heights.get(str(i),h))))*8+tint
walls = rasterize(footprints(),out_shape=(n,n),dtype='uint16',
                  transform=Affine(step,0,-5376,0,step,-5376))
out = np.zeros((n,n,4),dtype='uint8')
# Integrate the visible vertical angle of each successive wall. A taller
# building behind the first one contributes only above its silhouette.
y,x = np.where((maximum_filter(walls,25)>0)&(walls==0))
for start in range(0,len(y),80000):
    z,u = y[start:start+80000],x[start:start+80000]
    light = np.zeros((len(z),4))
    for angle in np.arange(16)*np.pi/8:
        dx,dz = np.cos(angle),np.sin(angle)
        cosine = max(0,(.84*dx-.54*dz)/1.365)
        horizon = 0
        for r in range(1,13):
            hit = walls[(z+round(dz*r)).clip(0,n-1),(u+round(dx*r)).clip(0,n-1)]
            height = np.maximum(0,(hit>>3).astype(float)-1)
            cover = height**2/(height**2+(step*r)**2)
            weight = np.maximum(0,cover-horizon)
            light[:,:3] += rgb[hit&7]*weight[:,None]*(.23+cosine)
            horizon = np.maximum(horizon,cover)
        light[:,3] += horizon
    out[z,u] = np.rint(light.clip(0,16)*255/16)
print(len(y),'street probes')
# Box-filter for a 16 MiB resident texture. Average only open street samples.
valid = (walls==0).reshape(n//2,2,n//2,2).sum(axis=(1,3))
sums = out.reshape(n//2,2,n//2,2,4).sum(axis=(1,3),dtype=np.uint16)
out = np.rint(sums/np.maximum(valid[:,:,None],1)).astype('uint8')
(root/'imperia-bounce.bin').write_bytes(gzip.compress(out.tobytes(),compresslevel=6,mtime=0))
