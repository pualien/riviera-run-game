"""Fit the surveyed Torrazza tower to its circular OSM footprint."""
import json,gzip,numpy as np
from pathlib import Path
from scipy.optimize import least_squares
folder=Path('output/imperia-survey/streets')
clouds=json.loads(gzip.decompress((folder/'camera-pairs.json.gz').read_bytes()))
pair='mapillary-1713316426890035 mapillary-1846887726635440'
x,y,z=np.array(clouds[pair])[:,:3].T
# Fit a vertical axis with weak constraints for lens tilt, GPS scale and roll.
def residual(q):
    cx,cz,r,roll,pitch=q
    return np.r_[np.hypot(x-cx-roll*y,z-cz-pitch*y)-r,(r-3.1)*.7,(roll+.1)*4,pitch*4]
fit=least_squares(residual,[np.median(x),np.median(z)+3,3,-.1,0],loss='soft_l1',f_scale=.2)
cx,cz,r,roll,pitch=fit.x
offset=fit.fun[:len(x)]
good=np.abs(offset)<.48
assert good.sum()>=20 and 2<r<5
# Calibrate radius against the 6 m footprint. Transfer the resulting camera
# distance to the elevation of the visible parapet in the second view.
radius=3.0
scale=radius/r
angle=np.arctan2(x-cx-roll*y,cz+pitch*y-z)
axial=(x*roll+y+z*pitch)/np.sqrt(1+roll**2+pitch**2)
# In the second image (370 px wide), the foot meets the stair at row 165
# and the parapet edge reaches row 4. Use the fitted tangent distance.
height=(165-4)*scale*(np.hypot(cx,cz)-r)/(.6856134*370)
assert 7<height<12
relative=1-(axial-np.percentile(axial[good],1))*scale/height-.11
samples=np.c_[angle[good],relative[good],np.clip(offset[good]*scale,-.11,.11)]
result=dict(pair=pair,radius=radius,height=round(height,3),samples=samples.round(4).tolist())
print('Torrazza height',height,'points',len(samples))
Path('public/materials/torrazza.json').write_text(json.dumps(result,separators=(',',':')))
