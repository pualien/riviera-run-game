"""Sample Sentinel-2 L2A geospatial bands in the same local coordinates as imperia.py."""
from pathlib import Path
import numpy as np
from pyproj import Transformer
import rasterio
from rasterio.windows import Window
from scipy.ndimage import map_coordinates

url='https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/32/T/MP/2025/6/S2B_32TMP_20250619_0_L2A/'
axis=(np.arange(1024)+.5-512)*10.5
x,z=np.meshgrid(axis,axis)
east,north=Transformer.from_crs(4326,32632,always_xy=True).transform(8.01+x/80340,43.9-z/111110)
def band(name):
    with rasterio.open(url+name+'.tif') as ds:
        col,row=(~ds.transform)*(east,north)
        i,j=int(col.min())-2,int(row.min())-2
        w=Window(i,j,int(col.max())-i+3,int(row.max())-j+3)
        samples=ds.read(window=w)
        print(name, samples.min(), samples.max(), (samples==0).mean(),flush=True)
        if name!='TCI':
            from scipy.ndimage import distance_transform_edt
            gaps=samples[0]==0
            assert gaps.mean()<.001, 'Incomplete scene'
            if gaps.any():
                idx=distance_transform_edt(gaps,return_distances=False,return_indices=True)
                samples[0]=samples[0][tuple(idx)]
        return [map_coordinates(a.astype(float),[row-j-.5,col-i-.5],order=1) for a in samples]
rgb=band('TCI')
red,=band('B04')
nir,=band('B08')
ndvi=(nir-red)/np.maximum(1,nir+red)
out=np.stack([*rgb,127.5*(1+ndvi)],axis=-1).clip(0,255).round().astype('uint8')
print('Channel ranges',np.percentile(out,[5,50,95],axis=(0,1)))
Path('public/materials/imperia-sentinel.bin').write_bytes(out.tobytes())
