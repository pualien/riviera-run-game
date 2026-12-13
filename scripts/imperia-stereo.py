"""Sparse two-view architectural survey. Inputs and attribution in imperia-credits.txt.
Image coordinates use a 620 pixel reference width. Camera poses, focal lengths
and scale are estimates. X is image right, Y down, Z into the building.
"""
import cv2 as cv
import sys,json
import numpy as np
from pathlib import Path
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

# Same cornice ends, clock centres and gallery ledges in both photographs.
anchors=np.array([
 [-20.6,11.4,75,319,9,282],[20.6,11.4,568,319,606,357],
 [-16.1,18.55,138,238,126,189],[16.1,18.55,505,237,525,270],
 [-20.3,21.6,92,204,62,122],[-11.9,21.6,183,204,201,156],
 [11.9,21.6,457,200,490,224],[20.3,21.6,557,200,560,241],
 [-20.1,30.1,103,114,92,29],[-12.1,30.1,190,114,207,64],
 [12.1,30.1,455,106,466,144],[20.1,30.1,548,106,531,165]])
# Independent tie points for depth. No depth priors on these landmarks.
ties={
 'apex':[322,176,327,181],'leftGable':[214,215,208,198],'rightGable':[432,215,440,246],
 'rose':[322,199,332,205],'windowTL':[309,255,318,262],'windowTR':[337,255,346,267],
 'windowBL':[308,304,322,321],'windowBR':[337,304,351,325],
 'capital1':[211,351,233,362],'capital2':[250,351,289,366],'capital3':[289,351,340,371],
 'capital4':[343,351,403,377],'capital5':[383,351,446,381],'capital6':[425,351,485,384],
 'statueL':[230,183,224,166],'statueR':[416,183,413,207],'statueTop':[323,146,328,153]}
def camera(v,h):
    f=v[0]
    K=np.array([[f,0,310],[0,f,h/2],[0,0,1]])
    R=Rotation.from_rotvec(v[1:4]).as_matrix()
    return K@np.column_stack([R,-R@v[4:]])
def project(P,X):
    uv=X@P[:,:3].T+P[:,3]
    return uv[:,:2]/uv[:,2:3]
def residual(v):
    X=np.column_stack([anchors[:,0],-v[14:][[0,0,1,1,2,2,2,2,3,3,3,3]],np.zeros(len(anchors))])
    return np.r_[*( (project(camera(v[7*i:7*i+7],h),X)-anchors[:,2+i*2:4+i*2]).ravel()
        for i,h in enumerate([488,465])),(v[14:]-[11.4,18.55,21.6,30.1])*3,
        (v[[5,12]]+1.6)*3]
fit=least_squares(residual,[500,-.36,0,0,0,-1.6,-40,470,-.55,-.4,0,-13,-1.6,-25,11.4,18.55,21.6,30.1])
P=camera(fit.x[:7],488)
Q=camera(fit.x[7:14],465)
def triangulate(u,v):
    x=cv.triangulatePoints(P,Q,u.T,v.T).T
    X=x[:,:3]/x[:,3:]
    error=np.maximum(np.linalg.norm(project(P,X)-u,axis=1),np.linalg.norm(project(Q,X)-v,axis=1))
    return X,error
points=np.array(list(ties.values()),dtype=float)
X,error=triangulate(points[:,:2],points[:,2:])
print('Camera fit',fit.x.round(2),'RMS',np.mean(fit.fun**2)**.5)
print('Tie points',np.column_stack((X,error)).round(2))
def features(path):
    frame=cv.imread(str(path),cv.IMREAD_GRAYSCALE)
    keys,desc=cv.SIFT_create(nfeatures=17000,contrastThreshold=.015).detectAndCompute(frame,None)
    return np.array([k.pt for k in keys])*620/frame.shape[1],desc
a,da=features(sys.argv[1])
b,db=features(sys.argv[2])
matches=cv.BFMatcher().knnMatch(da,db,k=2)
pairs=[m for m,n in matches if m.distance<.79*n.distance]
u=np.array([a[m.queryIdx] for m in pairs])
v=np.array([b[m.trainIdx] for m in pairs])
cloud,e=triangulate(u,v)
keep=(e<2.5)&(np.abs(cloud[:,0])<21)&(np.abs(cloud[:,2])<5)&(cloud[:,1]<-9)&(cloud[:,1]>-33)
print('Matched',len(pairs),'retained',keep.sum())
Path('public/materials/maurizio-survey.json').write_text(json.dumps(dict(
    camera=[P.round(5).tolist(),Q.round(5).tolist()],levels=fit.x[14:].round(3).tolist(),
    marks=dict(zip(ties,X.round(3).tolist())),error=error.round(3).tolist(),cloud=cloud[keep].round(3).tolist())))
