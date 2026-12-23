"""Project the actual blockout faces into technical sightline panels. Requires numpy."""
import struct, zlib
import numpy as np
from geometry import build as m

def png(a):
    def pack(t,b):
        return struct.pack('>I',len(b))+t+b+struct.pack('>I',zlib.crc32(t+b))
    h,w,d = a.shape
    b = b''.join(b'\0'+row.tobytes() for row in a)
    return b'\x89PNG\r\n\x1a\n'+pack(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+pack(b'IDAT',zlib.compress(b,8))+pack(b'IEND',b'')

def unit(p):
    return p/np.linalg.norm(p)

def set_scene(m):
    global F,names,C,V,tri,N
    F = np.array([(fa[0]-1,fa[i]-1,fa[i+1]-1) for g,mat,fa in m.faces for i in range(1,len(fa)-1)])
    names = [g for g,mat,fa in m.faces for i in range(1,len(fa)-1)]
    C = np.array([list(bytes.fromhex(m.colors[mat])) for g,mat,fa in m.faces for i in range(1,len(fa)-1)],float)
    V = np.array(m.verts,float)
    tri=V[F]
    N=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    N/=np.linalg.norm(N,axis=1)[:,None]
    L=unit(np.array([.55,-.4,.91]))
    C*=np.maximum(.59,.75+.29*(N@L)+.08*N[:,2])[:,None]
    
    C[np.array([n=='C_GrandStair' for n in names]) & (N[:,2]<0.5)] *= .79
    

def project(eye,aim,fov,w=1224,h=528):
    z=unit(np.array(aim)-eye)
    x=unit(np.cross(z,[0,0,1]))
    y=np.cross(z,x)
    P=(V-eye)@np.array([x,y,z]).T
    f=w*.5/np.tan(fov*np.pi/360)
    by=np.zeros((h,w),np.float32)
    gid=np.full((h,w),-1,np.int32)
    def draw(q,i):
        r=1/q[:,2]
        U=q[:,0]*r*f+w*.5
        V=q[:,1]*r*f+h*.5
        x0,y0=max(0,int(np.ceil(min(U)))),max(0,int(np.ceil(min(V))))
        x1,y1=min(w,int(max(U))+1),min(h,int(max(V))+1)
        if x0>=x1 or y0>=y1:return
        a,b,c=U;d,e,g=V
        det=(e-g)*(a-c)+(c-b)*(d-g)
        if abs(det)<1e-7:return
        u=np.arange(x0,x1)-c;v=np.arange(y0,y1)[:,None]-g
        A=((e-g)*u+(c-b)*v)/det; B=((g-d)*u+(a-c)*v)/det
        D=r[2]+(r[0]-r[2])*A+(r[1]-r[2])*B
        sl=np.s_[y0:y1,x0:x1]
        mask=(A>=-1e-6)&(B>=-1e-6)&(A+B<=1.000001)&(D>by[sl])
        by[sl][mask]=D[mask]
        gid[sl][mask]=i
    # Cull outside the view pyramid; clip triangles which cross the near plane.
    t=P[F];u,v,d=t[:,:,0],t[:,:,1],t[:,:,2]
    mask=(((eye-tri[:,0])*N).sum(1)>0)&(d.max(1)>.08)
    for vec in (w*.5*d+u*f,w*.5*d-u*f,h*.5*d+v*f,h*.5*d-v*f):
        mask &= vec.max(1)>=0
    for i in np.where(mask)[0]:
        q=t[i]
        if q[:,2].min()>.08:draw(q,i);continue
        out=[]
        for j in range(3):
            a,b=q[j-1],q[j]
            if (a[2]>.08)!=(b[2]>.08):out.append(a+(b-a)*((.08-a[2])/(b[2]-a[2])))
            if b[2]>.08:out.append(b)
        for j in range(2,len(out)):draw(np.array([out[0],out[j-1],out[j]]),i)
    dep=1/np.clip(by,1e-5,1e5)
    haze=np.minimum((dep/85)**1.45,.28)[:,:,None]
    sky=np.linspace((198,219,222),(249,247,231),h)[:,None]
    rgb=(1-haze)*C[gid]+sky*haze
    rgb=np.where((gid<0)[:,:,None],sky,rgb)
    # Pen lines at depth breaks make individual treads and posts legible.
    edge=np.zeros_like(by,dtype=bool)
    edge[:,1:]|=(dep[:,1:]-dep[:,:-1])>.03*dep[:,1:]
    edge[:,:-1]|=(dep[:,:-1]-dep[:,1:])>.03*dep[:,:-1]
    edge[1:,:]|=(dep[1:,:]-dep[:-1,:])>.04*dep[1:,:]
    edge[:-1,:]|=(dep[:-1,:]-dep[1:,:])>.04*dep[:-1,:]
    rgb[edge]*=.76
    count={k:0 for k in ['C_Roof','C_Door','C_Guard_Red','C_Guard_Blue','C_UpperCourt']}
    for j,n in zip(*np.unique(gid,return_counts=True)):
        if j>=0 and names[j] in count:count[names[j]]+=int(n)
    print(eye,count)
    return np.clip(rgb+.5,0,255).astype('uint8')

def panels():
    from runpy import run_path
    from types import SimpleNamespace
    set_scene(m)
    yield png(project((7,28.7,4.65),(9.3,36,4.8),99))
    camera = ((15.32,40.18,6),(0,46.5,10.15),37.2,610,528)
    set_scene(SimpleNamespace(**run_path(m.__file__,init_globals={'runout':0.})))
    old = project(*camera)
    set_scene(m)
    new = project(*camera)
    yield png(np.concatenate((old,np.full((528,4,3),250,np.uint8),new),axis=1))
    yield png(project((6.8,44,7.45),(-13.5,44,9.25),78))
    yield png(project((-7.7,44,10.65),(-14.9,44,10.15),102))
