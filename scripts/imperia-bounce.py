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
out = np.zeros((n,n,8),dtype='uint8')
# Integrate the visible vertical angle of each successive wall. A taller
# building behind the first one contributes only above its silhouette.
y,x = np.where((maximum_filter(walls,25)>0)&(walls==0))
for start in range(0,len(y),80000):
    z,u = y[start:start+80000],x[start:start+80000]
    light = np.zeros((len(z),8))
    for angle in np.arange(32)*np.pi/16:
        dx,dz = np.cos(angle),np.sin(angle)
        west = max(0,.84*dx-.54*dz)
        east = max(0,-.84*dx-.54*dz)
        horizon = 0
        for r in range(1,13):
            hit = walls[(z+round(dz*r)).clip(0,n-1),(u+round(dx*r)).clip(0,n-1)]
            height = np.maximum(0,(hit>>3).astype(float)-1)
            cover = height**2/(height**2+(step*r)**2)
            weight = np.maximum(0,cover-horizon)
            energy = rgb[hit&7]*weight[:,None]
            light[:,:3] += energy*(.23+west)
            light[:,4:7] += energy*(.23+east)
            horizon = np.maximum(horizon,cover)
        light[:,3] += horizon
    light[:,7] = light[:,3]
    out[z,u] = np.rint(light.clip(0,32)*255/32)
print(len(y),'street probes')
# Box-filter for a 16 MiB resident texture. Average only open street samples.
valid = (walls==0).reshape(n//2,2,n//2,2).sum(axis=(1,3))
sums = out.reshape(n//2,2,n//2,2,8).sum(axis=(1,3),dtype=np.uint16)
out = np.rint(sums/np.maximum(valid[:,:,None],1)).astype('uint8')
out = np.concatenate((out[:,:,:4],out[:,:,4:]),axis=0)
(root/'imperia-bounce.bin').write_bytes(gzip.compress(out.tobytes(),compresslevel=6,mtime=0))
