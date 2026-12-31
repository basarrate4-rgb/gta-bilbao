"""LiDAR 2017 del Gobierno Vasco -> altura sobre el suelo (nDSM) a 1 m en la rejilla del juego.
Salida: data/lidar.png  (R,G = altura en cm, byte alto y bajo; B = 255 si hay puntos de edificio)"""
import glob, json, numpy as np, laspy
from pyproj import Transformer
from PIL import Image
lon0,lat0,kx,ky=-2.9463081,43.257836,283797,386890
D=json.load(open('data/ametzola.json'));W,H,S=D['W'],D['H'],D.get('S',3.5)
GX,GY=int(W/S)+1,int(H/S)+1
xs=(np.arange(GX)+.5)*S; ys=(np.arange(GY)+.5)*S
X,Y=np.meshgrid(xs,ys)
lon=lon0+X/kx; lat=lat0-Y/ky
E_,N_=Transformer.from_crs(4258,25830,always_xy=True).transform(lon,lat)
e0,n0=E_.min()-2,N_.min()-2; R=0.5
nx,ny=int((E_.max()+2-e0)/R)+1,int((N_.max()+2-n0)/R)+1
dsm=np.full((ny,nx),-1e9,np.float32); dtm=np.full((ny,nx),1e9,np.float32); bld=np.zeros((ny,nx),np.uint8)
for f in sorted(glob.glob('/tmp/laz/*.laz')):
    L=laspy.read(f); x=np.asarray(L.x); y=np.asarray(L.y); z=np.asarray(L.z,np.float32); c=np.asarray(L.classification)
    i=((x-e0)/R).astype(int); j=((y-n0)/R).astype(int); m=(i>=0)&(i<nx)&(j>=0)&(j<ny)&(c!=7)&(c<18)
    if not m.any(): print('fuera',f); continue
    print(f,m.sum())
    np.maximum.at(dsm,(j[m],i[m]),z[m])
    g=m&(c==2); np.minimum.at(dtm,(j[g],i[g]),z[g])
    b=m&(c==6); bld[j[b],i[b]]=1
# rellenar suelo bajo edificios: difusión iterativa
from scipy import ndimage
hole=dtm>1e8
if hole.any():
    idx=ndimage.distance_transform_edt(hole,return_distances=False,return_indices=True)
    dtm=dtm[tuple(idx)]
    dtm=ndimage.uniform_filter(dtm,25)  # suelo suave
emp=dsm<-1e8
if emp.any():
    idx=ndimage.distance_transform_edt(emp,return_distances=False,return_indices=True); dsm=dsm[tuple(idx)]
nd=np.clip(dsm-dtm,0,600)
# muestreo en la rejilla del juego (máximo en la celda de 1 m)
ii=((E_-e0)/R).astype(int); jj=((N_-n0)/R).astype(int)
ndm=ndimage.maximum_filter(nd,3); bm=ndimage.maximum_filter(bld,3)
v=ndm[jj,ii]; b=bm[jj,ii]
cm=np.round(v*100).astype(np.uint16)
img=np.dstack([(cm>>8).astype(np.uint8),(cm&255).astype(np.uint8),(b*255).astype(np.uint8)])
Image.fromarray(img,'RGB').save('data/lidar.png',optimize=True)
json.dump({'GX':GX,'GY':GY,'cell':S,'src':'LiDAR 2017, Eusko Jaurlaritza / Gobierno Vasco (geoEuskadi)'},open('data/lidar.json','w'))
print('ok',GX,GY,float(v.max()))
