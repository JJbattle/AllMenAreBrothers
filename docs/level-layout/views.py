"""Project the actual blockout faces into technical sightline panels. Requires numpy."""
import struct, zlib
import numpy as np
from geometry.court import scene as full_scene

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
    
    C[np.array([n=='D_BackSteps' for n in names]) & (N[:,2]<0.5)] *= .88
    C[np.array([n=='C_GrandStair' for n in names]) & (N[:,2]<0.5)] *= .79
    

def project(eye,aim,fov,w=1224,h=528,shade=False,required=(),hidden=()):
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
    # In the court studies the distant hall needs a separate value from the
    # front roof directly beneath it. Keep the approach studies unchanged.
    haze=np.minimum((dep/85)**1.45,.57 if 'D_HallRoof' in required else .28)[:,:,None]
    sky=np.linspace((198,219,222),(249,247,231),h)[:,None]
    rgb=(1-haze)*C[gid]+sky*haze
    rgb=np.where((gid<0)[:,:,None],sky,rgb)
    if 'D_HallRoof' in required:
        # Use a consistent skyline for both perspectives. Atmospheric background
        # only, outside the modeled footprint, with the low saddle behind the roof.
        ix = ((np.arange(w)-w*.5)/f)[None,:]
        iy = ((np.arange(h)-h*.5)/f)[:,None]
        X,Y,Z = (ix*x[k]+iy*y[k]+z[k] for k in range(3))
        ray,alt = Y/(-X),Z/(-X)
        for i,rgb0 in enumerate(((196,213,217),(182,201,207),(168,192,198))):
            y0=ray+i*.48
            crest=(.158-.053*i+.160*np.minimum(1,abs(ray)*1.8)+.048*np.sin(10*y0)+
                   .016*np.sin(28*y0)+.011*np.sin(55*y0)+.004*np.sin(99*y0)+
                   .003*np.sin(208*y0)+.0019*np.sin(491*y0))
            k=np.clip((crest-alt)*4.2,0,.9)
            tone=np.array(rgb0)+(np.array([246,243,233])-rgb0)*k[...,None]
            visible=(gid<0)&(alt<crest)
            rgb[visible]=tone[visible]
        ground=np.isin(gid,np.flatnonzero([k in ('D_Court','D_FrontFloor') for k in names]))
        U=eye[1]+dep*Y-44
        D=-12.5-eye[0]-dep*X
        paving=(np.minimum(D%1.,1.-D%1.)<.009)|(np.abs((U+(np.floor(D)%2)*.5)%2.-1.)<.012)
        rgb[ground & paving]*=.95
        # The five-bay roof now shades the entire end of the first court.
        shade_ground=ground&(((U<-8.12)&(D>6))|((U>8.)&(D<13))|(D>18.8))
        rgb[shade_ground]*=np.array([.8,.84,.86])
        rgb[ground & (D>21)]*=np.array([.59,.54,.53])
    # A tonal study of a receding band of daylight under pine boughs.
    # Reconstruct each sample in world coordinates, not a painted overlay.
    if shade:
        ix = ((np.arange(w)-w*.5)/f)[None,:]
        iy = ((np.arange(h)-h*.5)/f)[:,None]
        X,Y,Z = (eye[k] + dep*(ix*x[k]+iy*y[k]+z[k]) for k in range(3))
        field=(np.sin(X*3.7+Y*1.9+Z*1.7+1.4*np.sin(Y*3.1+Z*1.9))+
               .7*np.cos(Y*5.5-X*3.1+Z*1.5)+.43*np.sin(X*10+Y*9))
        shade_amt = np.clip((Y-12)/10,0,1)
        shadow = np.clip((field+.38)/.95,0,1)*(.09+.20*shade_amt)
        shadow = np.where(gid<0,0, .02+.31*shade_amt+shadow)
        if eye[1] > 22:
            shadow *= .72
            shadow *= np.where(np.isin(gid,np.flatnonzero([k.startswith('Patrol') for k in names])),.55,1)
        rgb *= 1-shadow[:,:,None]*[.86,.73,.58]
    # Pen lines at depth breaks make individual treads and posts legible.
    edge=np.zeros_like(by,dtype=bool)
    edge[:,1:]|=(dep[:,1:]-dep[:,:-1])>.03*dep[:,1:]
    edge[:,:-1]|=(dep[:,:-1]-dep[:,1:])>.03*dep[:,:-1]
    edge[1:,:]|=(dep[1:,:]-dep[:-1,:])>.04*dep[1:,:]
    edge[:-1,:]|=(dep[:-1,:]-dep[1:,:])>.04*dep[:-1,:]
    rgb[edge]*=.76
    count={k:0 for k in ['C_Roof','C_Door','C_Guard_Red','C_Guard_Blue','C_UpperCourt','Patrol1','Patrol2','Monk1','Monk2','Monk3','D_HallFront','D_HallRoof','D_Censer','D_Court']}
    if required:count={k:0 for k in required}
    else:count.update({k:0 for k in names if k.startswith('D_') and eye[1]<35})
    count.update({k:0 for k in hidden})
    for j,n in zip(*np.unique(gid,return_counts=True)):
        if j>=0 and names[j] in count:count[names[j]]+=int(n)
    if not required and eye[1]<35:
        assert not any(n for k,n in count.items() if k.startswith('D_')),count
    assert not any(count[k] for k in hidden),count
    if required:
        assert all(count[k] for k in required),count
    elif eye[1]<22:
        assert count['Patrol1']==count['Patrol2']==count['C_Roof']==0
    elif eye[1]<35:
        assert min(count['Patrol1'],count['Patrol2'])>0 and count['C_Roof']==0
    else:
        assert min(count['C_Guard_Red'],count['C_Guard_Blue'])>0
        assert count['C_UpperCourt']==0
        if count['C_Door']==0:
            assert min(count['Monk1'],count['Monk2'],count['Monk3'])>0
            assert min(count['D_HallRoof'],count['D_HallFront'])>0
        else:
            assert count['D_HallRoof']==count['D_HallFront']==0
    print(eye,count)
    return np.clip(rgb+.5,0,255).astype('uint8')

def monk(m,name,x,y,z,heading,step=0,elder=False):
    """Temporary reference figure. +Y = forward at heading zero, height 1.75 m."""
    m.group(name)
    c,s = np.cos(heading),np.sin(heading)
    def pt(u,v,h):
        return (x+c*u-s*v,y+s*u+c*v,z+h)
    def limb(a,b,r,material,r2):
        m.beam(pt(*a),pt(*b),r,material,r2,9)
    def rings(rows,mat):
        m.loft([[pt(w*np.cos(a),f+d*np.sin(a),h) for a in np.arange(12)*np.pi/6]
                for h,w,d,f in rows],mat)
    if not step:
        # Contact shadow under the waiting figures.
        rings([(.001,.38,.22,0),(.003,.38,.22,0)],'ShadowStone')
    lean = .065 if elder else (.21 if step else 0)
    robe = 'Indigo'
    rings([(.16 if elder else .44,.34,.27,-lean*.4),(.89,.224,.154,0),
           (1.13,.19,.12,.4*lean),(1.405,.258,.15,lean),(1.465,.15,.112,lean)],robe)
    rings([(.943,.231,.168,0),(1.024,.222,.158,.18*lean)],'PineDark')
    rings([(1.38,.18,.155,lean),(1.468,.135,.12,lean)],'Ochre')
    rings([(1.41,.063,.07,lean),(1.52,.077,.079,lean),(1.57,.114,.12,lean),
           (1.67,.118,.126,lean),(1.735,.087,.093,lean),(1.76,.03,.04,lean)],'Skin')
    if elder:
        rings([(1.31,.017,.03,lean+.158),(1.47,.079,.057,lean+.1),
               (1.55,.096,.04,lean+.079)],'Beard')
    for k in (-1,1):
        l = k*step
        arm = (k*(.32 if step else .305),-.19*l+lean,1.117)
        hand = (k*(.30 if step else .19),-.27*l+lean+.224,1.115-.19*l)
        if not step:hand=(k*.06,.24,1.0)
        if elder:arm,hand=(k*.29,.055,1.025),(k*.04,.29,1.1)
        limb((k*.192,lean,1.36),arm,.121,robe,.109)
        limb(arm,hand,.124,robe,.096)
        limb(hand,(hand[0],hand[1]+.08,hand[2]),.067,'Skin',.054)
        knee=(k*.126,.065+.167*l,.432)
        toe=(k*(.15 if step else .215),.32*l,.068+.18*(l<0))
        if elder:
            knee=(k*.105,.039+.07*l,.432)
            toe=(k*.116,.24*l,.068+.055*(l<0))
        limb((k*.126,0,.69),knee,.119,robe,.10)
        limb(knee,toe,.086,'Leggings',.063)
        limb(toe,(toe[0],toe[1]+.18,toe[2]),.075,'Ink',.056)


def scene(opened,patrol=True):
    # Isolated namespace keeps temporary figures and door positions out of the OBJ.
    m=full_scene(door=not opened,front_open=False)
    m.colors.update(Indigo='37566b',Skin='ecb68b',Leggings='93978f',Ink='213331',ShadowStone='aba594')
    if patrol:
        monk(m,'Patrol1',7.4,32.5,3,2.95)
        monk(m,'Patrol2',10,33.4,3,2.55)
    if opened:
        m.group('FoldedLeaves',True)
        for a in (-2,1.81):
            m.box(a,a+.19,14,16,9,13.2,'Lacquer')
        for k,(u,v) in enumerate(((-1.24,10.8),(0,12.25),(1.24,11.6))):
            monk(m,'Monk%d'%(k+1),5.5-v,44+u,9,np.pi/2+u*.28,(-1)**k)
    set_scene(m)


# Eye, aim, horizontal angle, tonal study switch. Shared with checks.py.
views=[
    ((5.3,12,3.10),(4.2,16.98,2.65),94,True),
    ((6.1,27.75,4.65),(8.7,33.45,4.15),96,True),
    ((9,44,7.6),(-8.5,44,10.6),74,False),
    ((9,44,7.6),(-8.5,44,10.6),74,False)
]


def panels():
    scene(True,patrol=False)
    for i,(eye,aim,fov,shade) in enumerate(views):
        if i==1:scene(True)
        if i==3:scene(False,patrol=False)
        yield png(project(eye,aim,fov,shade=shade))
