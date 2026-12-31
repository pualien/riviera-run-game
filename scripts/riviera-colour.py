"""Resample the June 2025 Sentinel-2 visible bands for regional surface shading."""
import numpy as np, rasterio, gzip
from rasterio.windows import Window
from pyproj import Transformer
from scipy.ndimage import map_coordinates
from pathlib import Path
url='https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/32/T/MP/2025/6/S2B_32TMP_20250619_0_L2A/TCI.tif'
x,z=np.meshgrid(-23040+(np.arange(1600)+.5)*25,-16000+(np.arange(1200)+.5)*25)
east,north=Transformer.from_crs(4326,32632,always_xy=True).transform(8.01+x/80340,43.9-z/111110)
with rasterio.open(url) as ds:
    col,row=(~ds.transform)*(east,north)
    i,j=int(col.min())-2,int(row.min())-2
    print(ds.bounds,i,j,flush=True)
    pixels=ds.read(window=Window(i,j,int(col.max())-i+3,int(row.max())-j+3),boundless=True)
    rgb=np.stack([map_coordinates(c,[row-j-.5,col-i-.5],order=1) for c in pixels],axis=-1)
    print(rgb.mean(),(rgb.max(axis=2)==0).mean())
    assert rgb.mean()>20
    Path('public/materials/riviera-colour.bin').write_bytes(gzip.compress(rgb.tobytes(),mtime=0))
