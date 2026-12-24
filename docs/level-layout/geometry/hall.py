"""Upper hall seen from the first court. Uses the court's local (u, d, Z) frame."""


def main_hall(m):
    m.colors.update(HallRed='a34f38', HallWood='7c4031', HallDark='493835',
                    HallTile='59767c', HallCap='83989a', HallLintel='c19057')
    m.flight('D_BackSteps',-4,4,31,9,30)
    m.floor('D_HallBase',-16,16,43,64,13.5)
    # Stone cheek walls following the rise of the last flight.
    for sign in (-1,1):
        a,b=sorted((4*sign,4.44*sign))
        m.wedge((a,31),(b,31),(b,43),(a,43),-2.4,
                (9.22,9.22,13.72,13.72),'Ashlar','Plinth')
        x,X=sorted((4.44*sign,16*sign))
        m.box(x,X,42.84,43.07,13.19,13.5,'Granite','Plinth')
        for j in range(5):
            x=sign*(4.73+2.73*j)
            m.box(x-.14,x+.14,43.14,43.42,13.5,14.39,'Granite','Plinth')
            m.cylinder(x,43.28,14.39,.18,.19,'Plinth',.1)
        x,X=sorted((4.73*sign,15.65*sign))
        for z in (13.78,14.13):
            m.box(x,X,43.19,43.37,z,z+.13,'Plinth')

    m.group('D_HallFront')
    m.box(-12,12,48.43,61,13.5,19.63,'Wall')
    m.box(-12.23,12.23,46.85,61.1,17.93,18.32,'HallWood')
    m.box(-12.56,12.56,46.04,61.74,19.34,19.74,'HallRed')
    m.box(-12.59,12.59,45.97,46.27,19.32,19.43,'HallLintel')
    axes=(-11.7,-8.5,-5.2,-1.9,1.9,5.2,8.5,11.7)
    for i,(a,b) in enumerate(zip(axes,axes[1:])):
        sill=13.5 if 2<=i<=4 else 14.78
        m.box(a,b,48.19,48.51,sill,18.04,'HallDark')
        m.box(a,b,48.07,48.33,sill,sill+.15,'HallRed')
        if 2<=i<=4:
            for j in range(4):
                x=a+.09+(b-a)*j/4
                m.box(x,x+(b-a)/4-.18,48.08,48.2,13.66,17.64,'HallWood')
                m.box(x+.08,x+(b-a)/4-.26,48.03,48.1,15.2,17.34,'HallDark')
            for z in (14.08,14.97,17.3):
                m.box(a,b,47.98,48.14,z,z+.12,'HallRed')
        else:
            for j in range(1,8):
                x=a+(b-a)*j/8
                m.box(x-.055,x+.055,48.05,48.22,sill+.15,17.93,'HallWood')
    # Columns, capitals, two bracket courses and projecting cantilever arms.
    for x in axes:
        m.cylinder(x,47.29,13.5,.27,.43,'Granite',.36)
        m.cylinder(x,47.29,13.77,4.53,.305,'HallRed',.266,10)
        m.box(x-.41,x+.41,46.84,47.73,18.19,18.54,'HallLintel')
        m.box(x-.32,x+.32,45.99,47.65,18.54,18.87,'HallRed')
        m.box(x-.85,x+.85,46.16,46.64,18.87,19.09,'HallWood')
        for k in (-.61,.61):
            m.box(x+k-.19,x+k+.19,45.72,46.88,19.08,19.38,'HallRed')
        m.box(x-.19,x+.19,45.49,46.7,19.08,19.54,'HallLintel')
    m.box(-1.32,1.32,46.56,46.83,17.39,18.52,'HallLintel')
    m.box(-1.21,1.21,46.51,46.6,17.49,18.42,'Patina')
    hip_roof(m)


def hip_roof(m):
    """Build a closed hip roof from rectangular sections with swept corners."""
    m.group('D_HallRoof')
    # A shared ring keeps the hip seams closed. Edges are sampled more densely
    # at each corner to vary the lift without bending the eaves at mid-span.
    levels=(0,.23,.47,.72,1)
    def corner(t,sx,sy):
        return sx*(14.4-8.2*t),54+sy*(9-8.87*t)
    def height(t,k):
        return 20+4.58*(.46*t+.54*t*t)+.87*(1-t)**2*abs(k)**6
    def ring(t,offset):
        row=[]
        for sx,sy in ((-1,-1),(1,-1),(1,1),(-1,1)):
            x,d=corner(t,sx,sy)
            for k in (1,.9,.73,.46,0,-.46,-.73,-.9):
                u,v=(x*k,d) if sx==sy else (x,54+(d-54)*k)
                row.append((u,v,height(t,k)+offset))
        return row
    rows=[ring(0,-.34)]+[ring(t,0) for t in levels]
    pts=sum(rows,[])
    n=len(rows[0])
    first=len(pts)
    pts.extend([(0,54,19.66),(0,54,24.58)])
    f=[]
    for i in range(n):
        j=(i+1)%n
        f.append(('HallWood',[first,j,i]))
        a=first-n
        f.append(('HallTile',[first+1,a+i,a+j]))
        for q in range(0,a,n):
            mat='HallTile' if q else 'HallCap'
            f.extend([(mat,[q+i,q+j,q+j+n]),(mat,[q+i,q+j+n,q+i+n])])
    m.solid(pts,f)
    for sx in (-1,1):
        for sy in (-1,1):
            pts=[(*corner(t,sx,sy),height(t,1)+.06) for t in levels]
            for a,b in zip(pts,pts[1:]):
                m.beam(a,b,.17,'HallCap')
            m.beam(pts[0],(14.76*sx,54+9.32*sy,21.28),.15,'HallCap',.065)
        # Upturned ridge tails.
        m.loft([m.corners(sx*u-r,sx*u+r,54-w,54+w,z) for u,r,w,z in
                [(6.08,.52,.35,24.37),(6.29,.46,.3,25.05),
                 (6.37,.33,.24,25.49),(5.99,.16,.14,25.98),
                 (5.66,.065,.075,26.09)]],'HallCap')
    m.box(-6.22,6.22,53.76,54.24,24.51,24.97,'HallCap')
