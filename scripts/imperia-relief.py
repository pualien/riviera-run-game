"""Reconstruct the sanctuary annex and bake stereo relief in photo coordinates."""
import json,sys
from pathlib import Path
import cv2 as cv
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import gaussian_filter
assets=Path('public/materials')
folder=Path('output/imperia-survey/streets')
# Scaled image coordinates (long edge 660). World origin at right foundation,
# camera axes X right, Y down, Z into the aisle. Dimensions from mapped corners.
W,D=5.374,4.243
def project(P,X):
    uv=X@P[:,:3].T+P[:,3]
    return uv[:,:2]/uv[:,2:3]
def camera(v,center):
    K=np.array([[v[0],0,center[0]],[0,v[0],center[1]],[0,0,1]])
    R=Rotation.from_rotvec(v[1:4]).as_matrix()
    return K@np.column_stack([R,v[4:7]])
# Right and rear eaves, base, plinth, ridge and left eave. The latter is
# visible only in the second view. Fit the roof and the common wall plane.
a=np.array([[167,649],[176,263],[296,585],[295,357],[166,600],[36,191]])
b=np.array([[450,510],[436,134],[579,463],[566,228],[445,468],[290,84],[191,214],[178,456],[180,432]])
def setup(v):
    h,peak,band=v[14:]
    pts=np.array([[0,0,0],[0,-h,0],[0,0,D],[0,-h,D],[0,-band,0],
                  [-W/2,-peak,0],[-W,-h,0],[-W,0,0],[-W,-band,0]])
    return camera(v,[247.5,330]),camera(v[7:],[330,247.5]),pts
def residual(v):
    P,Q,X=setup(v)
    return np.r_[(project(P,X[:6])-a).ravel(),(project(Q,X)-b).ravel(),
                  (v[0]-515)/9,(v[7]-515)/9,(v[0]-v[7])/3]
fit=least_squares(residual,[515,-.21,.93,0,-1,4,7,515,-.17,.65,0,1.8,4,8,6,7,.6],loss='soft_l1',f_scale=4)
P,Q,X=setup(fit.x)
def stereo(u,v):
    H=cv.triangulatePoints(P,Q,np.float64(u).T,np.float64(v).T).T
    xyz=H[:,:3]/H[:,3:]
    error=np.maximum(np.linalg.norm(project(P,xyz)-u,axis=1),np.linalg.norm(project(Q,xyz)-v,axis=1))
    return xyz,error
uv=np.array([[42,288,305,175],[237,367,501,240],[251,375,517,248],[237,487,509,360],[251,491,525,364]])
marks,error=stereo(uv[:,:2],uv[:,2:])
print('Fit',np.median(abs(fit.fun)),fit.x[14:],'triangulated',marks.round(2),error.round(2))
def features(uid):
    image=cv.imread(str(Path('assets/architecture')/(uid+'.jpg')),cv.IMREAD_REDUCED_GRAYSCALE_2)
    keys,desc=cv.SIFT_create(nfeatures=6500).detectAndCompute(image,None)
    return np.array([k.pt for k in keys])*660/max(image.shape),desc
u,d=features('santuario-east')
v,e=features('santuario-west')
pairs=[m for m,n in cv.BFMatcher().knnMatch(d,e,k=2) if m.distance<.74*n.distance]
cloud,err=stereo(u[[m.queryIdx for m in pairs]],v[[m.trainIdx for m in pairs]])
x,y,z=cloud.T
keep=(err<2.8)&(y<0)&(y>-9)&(((abs(z)<.45)&(x>=-W)&(x<=.2))|((abs(x)<.45)&(z>=0)&(z<D)))
print(len(pairs),keep.sum())
(folder/'montegrazie.json').write_text(json.dumps(dict(camera=[P.tolist(),Q.tolist()],controls=X.tolist(),marks=marks.tolist(),errors=error.tolist(),cloud=cloud[keep].round(4).tolist())))

# Detrend the oblique wall in metres. Residual depths are bounded because
# errors increase quickly on near-parallel views. Unsupported regions stay flat.
def relief(u,v,depth,cols,rows,limit):
    inside=(u>=0)&(u<=1)&(v>=0)&(v<=1)
    x,y,z=u[inside],v[inside],depth[inside]
    if len(z)<6:return [0]*((cols+1)*(rows+1))
    yy,xx=np.mgrid[0:1:complex(rows+1),0:1:complex(cols+1)]
    f=LinearNDInterpolator(np.c_[x,y],np.clip(z,-limit,limit),fill_value=0)(xx,yy)
    f=gaussian_filter(f,.7)
    f[:,[0,-1]]=0;f[[0,-1],:]=0
    return np.rint(f*1000).astype(int).flatten().tolist()
# Gable dimensions and landmarks derive from the fitted cameras.
gable=relief((x[keep]+W)/W,y[keep]/X[1,1],-z[keep],22,22,.087)
# Panoramax facade. Reproject first-camera points to the UV controls.
colombo=next(c for c in json.loads((folder.parent/'panoramax/clouds.json').read_text()) if c['images'][0].startswith('ee2ba5bd'))
Xc=np.array(colombo['points'])[:,:3]
x,y,z=Xc.T
u=400+512*x/z;v=300+512*y/z
t=(u-145)/93
for _ in range(6):
    f=(284+21*t-v)/(272-122*t)
    t=(u-151+15*f)/(85+14*f)
u=1.95*t/(1+.95*t)
good=(t>=0)&(t<=1)&(f>=0)&(f<=1)&(z>12)&(z<40)
A=np.c_[y[good],z[good],np.ones(good.sum())]
plane=least_squares(lambda p:A@p-x[good],[0,0,0],loss='soft_l1',f_scale=.07).x
depth=(x[good]-A@plane)/np.linalg.norm([1,*plane[:2]])
valid=abs(depth)<.4
print('Colombo inliers',valid.sum())
plaster=relief(u[good][valid],f[good][valid],depth[valid],32,32,.16)
assert np.count_nonzero(plaster)>50 and np.count_nonzero(gable)>20
result=dict(gable=gable,plaster=plaster,annex=np.round(fit.x[14:],4).tolist(),marks=marks.round(4).tolist())
(assets/'survey-relief.json').write_text(json.dumps(result,separators=(',',':')))
