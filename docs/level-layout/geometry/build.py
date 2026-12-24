"""Wutai scene study. Python 3.9+, standard library. Rebuilds the adjacent OBJ/MTL.

Coordinates in metres. X east, Y north, Z up. C-frame (u,v,z) = (right, uphill, up).
Scene-blocking dimensions, not a collision mesh or a historic reconstruction.
"""
from pathlib import Path
from collections import Counter
from math import cos, sin, tau, ceil, sqrt
from random import Random

ROOT = Path(__file__).resolve().parent
rng = Random(31)
# A flat lead-in keeps the door invisible even from the outer edge of B_Out.
runout = globals().get('runout',1.5)
axis = 42.5+runout
stair_foot = 5.5
# y, path centre x, clear width measured east-west, in metres.
trail = [(10,6,3),(12,5.3,3.6),(14,4.15,3.3),(16,4.35,3),
         (18,5.15,2.75),(20,5.85,2.5),(21,6,2.5),(23,6,3)]
flare = [(-3,0,3),(0,0,8)]
colors = dict(
    Pave='e5ded1', PaveB='e3d9ca', PaveC='ddd5c8', Step='d5caba',
    PineShade='c6c8ba', DeepShade='aeb6ae',
    Ashlar='aba698', Shade='8d8e89', Granite='cbc5b8', Plinth='d6cebd',
    Rock='879697', RockSun='aeb6ac', RockShade='728486', High='92a2a0',
    Pine='436760', PineLight='648374', PineDark='345951', Wood='795841',
    Chestnut='995f47', Lacquer='904432', Eave='5f777b', Roof='56696e',
    Ridge='829398', Wall='d7b78e', Brass='c19a5e', Shadow='513b33',
    Red='b24d37', Blue='3d698b', Ochre='be8563', Lamp='d9aa5e'
)
verts, faces, floors, stairs, seals = [], [], [], [], []
solids = []
part, west = '', False


def group(name, c=False):
    global part, west
    part, west = name, c


def world(p):
    x,y,z = p
    return (stair_foot-y,axis+x,z) if west else (x,y,z)


def delta(p,q):
    return tuple(a-b for a,b in zip(p,q))


def cross(a,b):
    return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])


def dot(a,b):
    return sum(x*y for x,y in zip(a,b))


def unit(v):
    n = sqrt(dot(v,v))
    return tuple(x/n for x in v)


def solid(points, facets):
    """Append an independent solid. Verify directed edge pairing and outward normals."""
    pts = [tuple(round(n,5) for n in world(p)) for p in points]
    edges = Counter()
    offset, vol = len(verts)+1, 0.
    for mat, f in facets:
        assert mat in colors and len(set(f)) == len(f)
        for i,j in zip(f,f[1:]+f[:1]):
            edges[i,j] += 1
        a = pts[f[0]]
        for i in range(2,len(f)):
            n = cross(delta(pts[f[i-1]],a),delta(pts[f[i]],a))
            assert dot(n,n) > 1e-14, (part,f)
            vol += dot(n,a)/6
        faces.append((part,mat,[offset+i for i in f]))
    assert all(count == edges[j,i] == 1 for (i,j),count in edges.items()), part
    assert vol > 1e-9, (part,vol)
    solids.append((part,[(min(axis),max(axis)) for axis in zip(*pts)]))
    verts.extend(pts)


def loft(rings, wall, top=None, rough=False):
    n = len(rings[0])
    a = n*(len(rings)-1)
    f = [(wall,list(range(n))[::-1]),(top or wall,list(range(a,a+n)))]
    for j in range(0,a,n):
        for i in range(n):
            l,r = j+i,j+(i+1)%n
            if rough:
                m = rng.choice([wall,'Rock','RockSun','RockShade'])
                f.extend([(m,[l,r,l+n]),(wall,[l+n,r,r+n])])
            else:
                f.append((wall,[l,r,r+n,l+n]))
    solid([p for ring in rings for p in ring],f)


def corners(x,X,y,Y,z):
    return [(x,y,z),(X,y,z),(X,Y,z),(x,Y,z)]


def box(x,X,y,Y,z,Z,m,top=None):
    assert x < X and y < Y and z < Z, part
    loft([corners(x,X,y,Y,h) for h in (z,Z)],m,top)


def cylinder(x,y,z,h,r,m,R=None,n=8):
    loft([[(x+b*cos(i*tau/n),y+b*sin(i*tau/n),a) for i in range(n)]
          for a,b in ((z,r),(z+h,r if R is None else R))],m)


def beam(a,b,r,m,R=None,n=6):
    t = unit(delta(b,a))
    u = unit(cross(t,(0,0,1) if abs(t[2])<.9 else (1,0,0)))
    v = cross(t,u)
    def ring(p,k):
        return [tuple(p[j]+k*(u[j]*cos(i*tau/n)+v[j]*sin(i*tau/n))
                      for j in range(3)) for i in range(n)]
    loft([ring(a,r),ring(b,r if R is None else R)],m)


def floor(name,x,X,y,Y,z,c=False):
    group(name,c)
    corners2 = [world(p) for p in corners(x,X,y,Y,z)]
    xs,ys,_ = zip(*corners2)
    floors.append((min(xs),max(xs),min(ys),max(ys),z))
    nx,ny = ceil((X-x)/1.6),ceil((Y-y)/1.15)
    pts = [(x+(X-x)*i/nx,y+(Y-y)*j/ny,z) for j in range(ny+1) for i in range(nx+1)]
    f = []
    for i in range(nx):
        for j in range(ny):
            k = j*(nx+1)+i
            f.append((rng.choice(['Pave','Pave','PaveB','PaveC']),[k,k+1,k+nx+2,k+nx+1]))
    edge = (list(range(nx)) + [j*(nx+1)+nx for j in range(ny)] +
            [ny*(nx+1)+i for i in range(nx,0,-1)] + [j*(nx+1) for j in range(ny,0,-1)])
    center = len(pts)
    pts.append(((x+X)/2,(y+Y)/2,-2.4))
    pts += [(pts[i][0],pts[i][1],-2.4) for i in edge]
    for i,t in enumerate(edge):
        j = (i+1)%len(edge)
        l,r = center+1+i,center+1+j
        f.extend([('Ashlar',[l,r,edge[j],t]),('Shade',[center,r,l])])
    solid(pts,f)


def flight(name,x,X,start,z,n,c=False):
    group(name,c)
    end = start + n*.4
    stairs.append((world(((x+X)/2,start,z)),world(((x+X)/2,end,z+n*.15)),n))
    path = [(end,-2.4),(start,-2.4),(start,z+.15)]
    for i in range(n):
        v = start+(i+1)*.4
        path.append((v,z+(i+1)*.15))
        if i < n-1:
            path.append((v,z+(i+2)*.15))
    size = len(path)
    f = []
    for i in range(size):
        j = (i+1)%size
        m = 'Ashlar' if i in (0,1,size-1) else ('Step' if i%2 else 'Pave')
        f.append((m,[i,i+size,j+size,j]))
    for i in range(1,size-1):
        f.extend([('Shade',[0,i,i+1]),('Shade',[size,size+i+1,size+i])])
    solid([(u,v,h) for u in (x,X) for v,h in path],f)


def wedge(a,b,c,d,low,upper,m,top):
    """Extrude a convex footprint. Heights can vary across the upper plane."""
    base = [a,b,c,d]
    loft([[(u,v,low) for u,v in base],
          [(u,v,h) for (u,v),h in zip(base,upper)]],m,top)


def ribbon(name,sections,z,c=False):
    group(name,c)
    # Record exact entry/exit segments so the join test cannot pass in the
    # empty part of the bounding box of a curved trail or a flared landing.
    for y,x,w in (sections[0],sections[-1]):
        xs,ys,_ = zip(world((x-w/2,y,z)),world((x+w/2,y,z)))
        floors.append((min(xs),max(xs),min(ys),max(ys),z))
    for (y,x,w),(Y,X,W) in zip(sections,sections[1:]):
        top = 'Pave' if c or y<12 else ('PaveB' if y<16 else 'PineShade' if y<20 else 'DeepShade')
        wedge((x-w/2,y),(x+w/2,y),(X+W/2,Y),(X-W/2,Y),-2.4,(z,)*4,'Ashlar',top)


def crag(x,X,y,Y,z,h):
    rings = []
    for dz,scale in ((0,1),(.65,.96),(1,.63)):
        ring = []
        sx,sy = (X-x)*.5*scale,(Y-y)*.5*scale
        for i in range(7):
            t = (i+rng.uniform(-.2,.2))*tau/7
            ring.append(((x+X)*.5+sx*cos(t),(y+Y)*.5+sy*sin(t),z+h*dz))
        rings.append(ring)
    loft(rings,'Rock','RockSun',True)


def pine(x,y,z,s=1):
    def pos(a,b,h):
        return (x+a*s,y+b*s,z+h*s)
    nodes = [pos(0,0,0),pos(.18,.05,1.55),pos(-.05,.16,2.45),pos(.15,.18,3.95)]
    for k in range(3):
        beam(nodes[k],nodes[k+1],s*(.24-.05*k),'Wood',s*(.19-.05*k))
    for dx,dy,h,r in ((-1.12,.15,2.9,1.16),(1.28,-.25,3.42,1.28),
                      (.22,.93,3.7,1.05),(-.48,-.61,3.96,.98),(.26,.08,4.48,1.16)):
        beam(nodes[2 if h<3.8 else 3],pos(dx,dy,h),.085*s,'Wood',.045*s)
        rings = [[pos(dx+cos(i*tau/9)*q*r,dy+sin(i*tau/9)*.75*q*r,h+dz)
                  for i in range(9)] for q,dz in ((.65,-.15),(1,0),(.44,.43))]
        loft(rings,rng.choice(['PineDark','Pine']),'PineLight')


def roof(x,X,y,Y,z,H,rx,rx2):
    mid = (y+Y)/2
    top = [corners(x,X,y,Y,z-.16),corners(x,X,y,Y,z),
           corners(.63*x+.37*rx,.63*X+.37*rx2,.63*y+.37*mid,.63*Y+.37*mid,z+.28*(H-z)),
           corners(rx,rx2,mid-.10,mid+.10,H-.18)]
    loft(top,'Roof','Ridge')
    box(x,X,y,Y,z-.24,z-.16,'Eave')
    box(rx-.12,rx2+.12,mid-.14,mid+.14,H-.18,H,'Ridge')
    for a,b in ((x,rx),(X,rx2)):
        for v in (y,Y):
            knee = (.63*a+.37*b,.63*v+.37*mid,z+.28*(H-z))
            beam((a,v,z+.01),knee,.089,'Ridge')
            beam(knee,(b,mid,H-.09),.089,'Ridge')
            beam((a,v,z),(a+.14*(1 if a==X else -1),v+.13*(1 if v==Y else -1),z+.25),.08,'Ridge',.045)


# Four landings and the approach share their plan edges exactly.
floor('A_Terrace',-7,7.5,-5,6,0)
flight('A_LowerStair',-6.5,-3.5,-9,-1.5,10)
flight('A_UpperStair',4.5,7.5,6,0,10)
ribbon('AB_SongTrail',trail,1.5)
flight('B_In',4.5,7.5,23,1.5,10)
floor('B_Terrace',2,16,27,37,3)
flight('B_Out',12.5,15.5,37,3,10)
floor('BC_Elbow',12.5,15.5,41,44+runout,4.5)
flight('BC_West',-1.5,1.5,-7,4.5,10,True)
ribbon('C_Threshold',flare,6,True)
flight('C_GrandStair',-4,4,0,6,20,True)
floor('C_UpperCourt',-7,7,8,14,9,True)
floor('C_GateFloor',-7,7,14,18,9,True)

group('A_Timber')
for i in (.2,3.8):
    for j in (2.2,5.8):
        cylinder(i,j,0,.17,.2,'Plinth')
        cylinder(i,j,.17,2.65,.135,'Chestnut',.12)
        box(i-.22,i+.22,j-.22,j+.22,2.58,2.84,'Chestnut')
for j in (2.2,5.8):
    box(-.12,4.12,j-.1,j+.1,2.75,3.01,'Chestnut')
for i in (.2,3.8):
    box(i-.1,i+.1,2.02,5.98,2.75,3.01,'Chestnut')
group('A_Seat')
for x,X,y,Y in ((.37,.76,2.62,5.32),(.95,3.38,5.3,5.68),(3.22,3.65,2.62,5.04)):
    box(x,X,y,Y,.36,.49,'Granite')
    for a in (.18,.82):
        u,v = x+a*(X-x),y+a*(Y-y)
        box(u-.11,u+.11,v-.11,v+.11,0,.36,'Ashlar')
group('A_Roof')
roof(-.4,4.4,1.6,6.4,3.25,4.8,1.7,2.3)
group('A_Edge')
box(-7,-6.67,-4.6,6,0,.38,'Ashlar','Plinth')
for x,y,s in ((-7.7,3.8,.9),(8.5,4.8,1.33),(3.55,7.8,1.09)):
    pine(x,y,-.6,s)
for x,X,y,Y,h in ((-9,-7,1.5,6,2.2),(7.5,10,-5,4.8,4),(7.5,12,3,10,5.6),
                   (1,4.5,6,10,3.6),(-3,3,-8,-5,2.7)):
    crag(x,X,y,Y,-1.5,h)
group('AB_Edge')
for (y,x,w),(Y,X,W) in zip(trail,trail[1:]):
    a,b,A,B=x-w/2,x+w/2,X-W/2,X+W/2
    # The valley side starts low and closes in behind the passing woodcutter.
    h,H=[1.85+.4*max(0,q-13) for q in (y,Y)]
    wedge((-.5,y),(a,y),(A,Y),(-.5,Y),-2,(h,h,H,H),'RockShade','RockSun')
    wedge((b,y),(11,y),(11,Y),(B,Y),-2,(h+1.5,h+1.5,H+1.5,H+1.5),'Rock','RockSun')
    crag(-.7,min(a,A)-.04,y,Y,h-.75,1.25+.1*(y-10))
    crag(max(b,B)+.04,12,y,Y,h+.6,2.1+.1*(y-10))
for x,X in ((1,4.5),(7.5,11)):
    box(x,X,23,27,-2,5.9,'Rock','RockSun')
    crag(x,X,23,27,5.35,2.5)
# Screen the oblique view toward the roof from the lower wooded bend.
trail_seal = (-4.5,2.15,22.5,27,13.5)
box(*trail_seal[:4],-2,trail_seal[4],'RockShade','RockSun')
crag(-5,2.4,22.3,27,11.5,3.8)
# Carry the mountain above the first bend behind the far edge of the road.
# This backing hides the south elevation of the elevated court from below.
old_rng, rng = rng, Random(440)
for rock in [(-10,-3,12.5,21.4,-2,11.3),(-8.5,-1.65,17.2,24,-2,14.8),
             (-10.8,-4,19.7,27,-2,16.2)]:
    crag(*rock)
rng = old_rng

group('AB_Pines')
pine(3.58,19.25,3.9,1.31)
pine(7.95,21.8,5.9,1.29)

# Solid sightline blockers. Extra facets are bounded by the same footprints.
for name,x,X,y,Y in (('West',.5,2,27,38+runout),('North',2,8.5,37,38+runout),('Corner',8.5,12.5,37,41+runout)):
    group('B_Shield_'+name)
    box(x,X,y,Y,-2,12.5,'High','RockSun')
    seals.append((x,X,y,Y,12.5))
    for k in range(3):
        u,v = (k/4,0) if X-x>=Y-y else (0,k/4)
        w,h = (.5,1) if X-x>=Y-y else (1,.5)
        crag(x+u*(X-x),x+(u+w)*(X-x),y+v*(Y-y),y+(v+h)*(Y-y),10.6,rng.uniform(2.6,3.6))
group('B_Rock')
box(16,17.6,27,44+runout,-2,10,'Rock','RockSun')
box(8.5,16,44+runout,45+runout,-2,9.2,'Rock','RockSun')
for i in range(5):
    crag(16,21,26+3.6*i,31+3.6*i,-2,rng.uniform(12,16.5))
crag(-4,.5,32,36.9,-2,15.3)
for a in ((2,4,34.3,37),(6.8,11.8,35.4,37),(14.9,16,30.6,35.5),(2,3.8,27,32)):
    crag(*a,3,rng.uniform(2.7,4.8))
group('B_Pines')
pine(4.5,35.1,3,1.4)
pine(11.8,36.4,3,1.08)
pine(15.55,35.6,3,1.15)
group('B_Lamp')
cylinder(6,35.5,3,.23,.33,'Granite',.26,6)
cylinder(6,35.5,3.23,.78,.14,'Ashlar',.115,6)
cylinder(6,35.5,4.01,.12,.33,'Granite',n=6)
cylinder(6,35.5,4.13,.39,.22,'Lamp',n=6)
cylinder(6,35.5,4.52,.24,.44,'Shade',.09,6)
cylinder(6,35.5,4.76,.11,.08,'Granite')

group('C_StairRails',True)
for sign in (-1,1):
    p = sign*4.18
    low = corners(p-.18,p+.18,0,8,-2.4)
    loft([low,[(u,v,6.13+v*.375) for u,v,_ in low]],'Ashlar','Step')
    beam((p,0,6.16),(p,8,9.16),.158,'Ashlar')
    beam((p,0,6.8),(p,8,9.8),.07,'Granite')
    for k in range(6):
        v,z = k*1.6,6+k*.6
        box(p-.115,p+.115,v-.115,v+.115,z,z+.88,'Granite')
        cylinder(p,v,z+.88,.14,.15,'Plinth',.06)
    p = sign*6.85
    box(p-.12,p+.12,8,14,9,9.58,'Ashlar','Granite')
    for v in (8.2,10,12,13.8):
        box(p-.15,p+.15,v-.15,v+.15,9,9.77,'Granite')
group('C_Timber',True)
for i in (-6.72,-2.3,2.3,6.72):
    for j in (14.31,17.69):
        cylinder(i,j,9,.24,.30,'Plinth')
        cylinder(i,j,9.24,4.62,.23,'Chestnut',.20,12)
        for k in range(3):
            w = .32+.14*k
            box(i-w,i+w,j-w*.85,j+w*.85,13.29+k*.24,13.53+k*.24,'Chestnut')
for v in (14.31,17.69):
    box(-7,7,v-.19,v+.19,13.97,14.26,'Chestnut')
for a,b in ((-7,-2),(2,7)):
    box(a,b,17.7,18,9,14.24,'Wall')
    for u in (a,b-.16):
        box(u,u+.16,14.33,17.7,9,14.23,'Shadow')
for a,b in ((-11,-7),(7,11)):
    box(a,b,15.26,16.08,-2.4,7.4,'Ashlar')
    box(a,b,15.4,15.94,7.4,12.76,'Wall')
    box(a-.07,b+.07,15.24,16.10,12.76,12.96,'Roof')
group('C_Roof',True)
roof(-8.15,8.15,12.9,19.1,14.5,17,-5.6,5.6)
group('C_Door',True)
for a,b in ((-2,-.02),(.02,2)):
    box(a,b,14,14.21,9,13.2,'Lacquer')
    for u in (a+.25,(a+b)/2,b-.25):
        for z in (9.45,10.24,11.03,11.82,12.61):
            beam((u,14,z),(u,13.94,z),.059,'Brass')
# Inside overlap hides the bright hairline between the two shut leaves.
box(-.065,.065,14.205,14.26,9,13.21,'Shadow')
group('C_Lintel',True)
box(-2,2,14,14.5,13.2,14.21,'Chestnut')
box(-1.4,1.4,13.72,14,13.16,14.09,'Brass')
box(-1.32,1.32,13.69,13.72,13.23,14.02,'Shadow')

# Colour-coded proxy volumes for the clay sculptures, not animated actors.
for u,m in ((-4.5,'Red'),(4.5,'Blue')):
    group('C_Base_'+m,True)
    box(u-1.5,u+1.5,14.25,16.75,9,9.4,'Ashlar','Plinth')
    cylinder(u,15.5,9.4,.32,1.17,'Granite',1.04,12)
    group('C_Guard_'+m,True)
    for z,h,r,R,mat in ((9.72,1.2,.83,.54,m),(10.92,.18,.64,.67,'Brass'),
                         (11.1,1.08,.56,.9,m),(12.18,.23,.9,.45,'Brass'),
                         (12.41,.64,.4,.37,'Ochre'),(13.05,.38,.48,.12,'Brass')):
        cylinder(u,15.5,z,h,r,mat,R,10)
    shaft = u+(-1.07 if u<0 else 1.07)
    cylinder(shaft,15.26,9.72,3.19,.065,'Brass')
    cylinder(shaft,15.26,12.91,.27,.16,'Brass',.03)

# Side stones support both edges as the 3 m path opens into the 8 m stair.
group('C_Flanks',True)
wedge((-5,-3),(-1.5,-3),(-4,0),(-5,0),-2,(8.3,)*4,'RockShade','RockSun')
wedge((1.5,-3),(5,-3),(5,0),(4,0),-2,(8.3,)*4,'Rock','RockSun')
# Side slopes frame the gate without covering the stair axis.
group('C_Slopes')
for x,X,y,Y,H in ((.5,3.5,47.5,51,9),(-7.5,.5,46.86,50,11.3),
                  (-7.5,.5,34,38.14,11.25),(-14, -7.5,33,35.5,12.5),
                  (-14,-7.5,49.5,52,12.3)):
    x,X = x+5,X+5
    y,Y = y+runout,Y+runout
    box(x,X,y,Y,-2,6.5,'Rock')
    for i in range(4):
        a=x+(X-x)*i/5
        crag(a,a+2*(X-x)/5,y,Y,6.3,rng.uniform(H-7.3,H-5.6))
group('C_Pines')
for x,y,h,r in ((-4.1,36,8.1,1.2),(-2.8,48.9,8.3,1.15),
                (-9,51,9.2,1.1),(-11.2,34.3,9.1,1.08),(2,49.3,7.2,1.22)):
    pine(x+5,y+runout,h,r)


def fmt(n):
    return ('%.5f' % n).rstrip('0').rstrip('.') if n else '0'


def emit():
    with (ROOT/'Wutai.obj').open('w',encoding='ascii',newline='\n') as out:
        out.write('# Wutai / layout 1.0 / +Z up, +X east, +Y north / metres\nmtllib Wutai.mtl\n')
        for xyz in verts:
            out.write('v '+' '.join(map(fmt,xyz))+'\n')
        current = mat = None
        for group_id,m,indices in faces:
            if group_id != current:
                out.write('o '+group_id+'\ns off\n')
                current,mat = group_id,None
            if m != mat:
                out.write('usemtl '+m+'\n')
                mat = m
            out.write('f '+' '.join(str(i) for i in indices)+'\n')
    with (ROOT/'Wutai.mtl').open('w',encoding='ascii',newline='\n') as out:
        for name,code in colors.items():
            rgb = [(int(code[i:i+2],16)/255.)**2.2 for i in (0,2,4)]
            out.write('newmtl '+name+'\nKd '+' '.join(map(fmt,rgb))+'\nKs 0 0 0\nillum 1\n\n')


def check():
    def on_floor(pt):
        x,y,z = pt
        return any(a<=x<=b and c<=y<=d and abs(z-h)<.0001 for a,b,c,d,h in floors)
    for i,(bottom,top,n) in enumerate(stairs):
        assert (i==0 or on_floor(bottom)) and on_floor(top)
        assert abs(top[2]-bottom[2]-.15*n)<.0001
    # Both side edges of every approach must meet the landing, too.
    for a,b,n in stairs[1:]:
        for x,y,z in (a,b):
            dx,dy = (1.5,0) if a[0]==b[0] else (0,4 if n==20 else 1.5)
            assert all(on_floor((x+j*dx,y+j*dy,z)) for j in (-1,1))
    assert stairs[-2][:2] == ((12.5,axis,4.5),(8.5,axis,6))
    assert stairs[-1][:2] == ((5.5,axis,6),(-2.5,axis,9))
    assert min(w for _,_,w in trail)==2.5
    assert flare[0]==(-3,0,3) and flare[-1]==(0,0,8)
    assert sum(s[2] for s in stairs)==70
    assert len(seals)==3 and all(seal[-1]>=12.5 for seal in seals)
    net = [((-4.5,3.5),(-4,2),(0,2.3)), ((5,13),(28.5,34.5),(3,5.3)),
           ((-8,-3),(axis-4,axis+4),(9,13))]
    for g,bounds in solids:
        for zone in net:
            assert any(max(a,c)>=min(b,d) for (a,b),(c,d) in zip(bounds,zone)), (g,bounds)
    def visible(p,q,blockers=seals):
        for a,b,c,d,H in blockers:
            t,u = 0.,1.
            for start,end,low,high in zip(p,q,[a,c,-2],[b,d,H]):
                if start==end:
                    if not low<=start<=high:
                        u = -1.
                    continue
                r,s = sorted(((low-start)/(end-start),(high-start)/(end-start)))
                t,u = max(r,t),min(s,u)
            if t<=u:
                return False
        return True
    # A conservative front rectangle encloses the roof. This test covers
    # the high ridge of B only, not full engine visibility or camera framing.
    roof_bounds = [bounds for g,bounds in solids if g=='C_Roof']
    assert all(x[1] <= -7.22 and y[0] >= axis-8.34 and y[1] <= axis+8.34
               and z[1] <= 17 for x,y,z in roof_bounds)
    roof_verts = {verts[i-1] for g,m,f in faces if g=='C_Roof' for i in f}
    for y,x,w in trail:
        for dx in (-w/2,0,w/2):
            assert not any(visible((x+dx,y,3.15),q,seals+[trail_seal]) for q in roof_verts)
    print('24 AB trail stations: all roof vertices screened')
    targets = [(-7.22,axis-8.34+i*16.68/68,z) for i in range(69) for z in (9,17)]
    for x in range(5,32,2):
        for y in range(55,74,2):
            assert not any(visible((x*.5,y*.5,4.65),t) for t in targets)
    # Sample 13 lateral positions across all 10 treads at their uphill edges.
    # Test both a pedestrian sight height and an elevated follow camera.
    for i in range(13):
        for j in range(1,11):
            for h in (1.65,3.2):
                eye = (12.5+i*.25,37+.4*j,3+.15*j+h)
                assert not any(visible(eye,t) for t in targets), eye
    assert all(visible((8.5,axis,7.65),t) for t in targets)
    print('130 B_Out stations x 2 camera heights: no gate through last step')
    print('3 clear zones OK / B terrace sightline samples OK / C axial reveal OK')
    print(len(verts), 'vertices /',len(faces),'faces /',len(set(f[0] for f in faces)),'objects')
    print('6 stair runs / 70 steps / landing elevations OK / oriented solid checks OK')


if __name__=='__main__':
    check()
    emit()
