"""D. First court, optional overlay for Wutai.obj. Python 3.9+, standard library.
Run beside build.py. The standalone export contains D only, in world coordinates.
Use scene() with views.set_scene for sightlines through the open gate.
"""
from math import cos, sin, tau
from pathlib import Path
from runpy import run_path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parent
main_hall = run_path(str(ROOT/'hall.py'))['main_hall']


def world(u, d, z=9):
    """u right, d forward from inner gate face. z is absolute height."""
    return -12.5-d, 44+u, z


def hall(m, name, u, U, d, D, side, eave, bays):
    """Local front faces the court. side -1 left, +1 right, 0 beyond."""
    if side == -1:
        orient = lambda x,y,z: world(U-y,d+x,z)
    elif side == 1:
        orient = lambda x,y,z: world(u+y,D-x,z)
    else:
        orient = lambda x,y,z: world(u+x,d+y,z)
    width,depth = (D-d,U-u) if side else (U-u,D-d)
    # All helper functions belong to this private build namespace.
    scope = m.world.__globals__
    scope['world'] = lambda p: orient(*p)
    m.group('D_'+name)
    m.box(0,width,0,depth,9,9.32,'Ashlar','Granite')
    m.box(.14,width-.14,1.07,depth-.09,9.32,eave-.26,'Wall')
    m.box(.1,width-.1,.1,depth-.1,eave-.55,eave-.21,'Chestnut')
    span = (width-.6)/bays
    for i in range(bays+1):
        a = .3 + span*i
        m.cylinder(a,.32,9.32,.18,.25,'Plinth')
        m.cylinder(a,.32,9.5,eave-10.05,.175,'Chestnut',.15)
        m.box(a-.25,a+.25,.07,.64,eave-.77,eave-.55,'Wood')
        if i == bays:
            continue
        sill = 9.32 if i==bays//2 else 9.98
        m.box(a+.15,a+span-.15,1,1.1,sill,eave-.76,'Shadow')
        for j in range(1,6):
            b = a+.15+(span-.3)*j/6
            m.box(b-.035,b+.035,.93,1.02,sill,eave-.76,'Chestnut')
        for h in [sill,eave-.92]:
            m.box(a+.15,a+span-.15,.93,1.02,h,h+.15,'Chestnut')
    over = .54 if side else .42
    m.roof(-over,width+over,-.86,depth+.42,eave,eave+width*.11+1.16,1.2,width-1.2)
    scope['world'] = lambda p: world(*p)


def censer(m):
    u,d = -2.2,11
    m.group('D_Pedestal')
    m.cylinder(u,d,9,.14,.9,'Granite',.9,16)
    m.cylinder(u,d,9.14,.11,.84,'Ashlar',.79,16)
    m.group('D_Censer')
    for i in range(3):
        a = (i/3-.25)*tau
        pt = lambda r,z: (u+r*cos(a),d+r*sin(a),z)
        m.cylinder(*pt(.48,9.25),.07,.115,'Patina',.085)
        m.beam(pt(.48,9.29),pt(.36,9.78),.063,'Bronze',.12,8)
    profile = [(9.63,.29),(9.7,.49),(9.93,.68),(10.15,.69),
               (10.32,.59),(10.42,.61),(10.47,.72),(10.53,.72)]
    m.loft([[(u+r*cos(tau*i/20),d+r*sin(tau*i/20),z) for i in range(20)]
            for z,r in profile],'Patina','Ash')
    for z,r in [(9.98,.705),(10.22,.67),(10.46,.73)]:
        m.cylinder(u,d,z,.04,r,'Bronze',r,20)
    for sign in (-1,1):
        pts=[(.61,10.18),(.84,10.32),(.89,10.75),(.63,10.75),(.54,10.49)]
        for (a,z),(b,Z) in zip(pts,pts[1:]):
            m.beam((u+a*sign,d,z),(u+b*sign,d,Z),.056,'Bronze',n=8)
    for k in (-.14,0,.14):
        m.cylinder(u+k,d,10.53,.27+.05*(k==0),.015,'Wood',n=5)


def scene(door=False, only_court=False):
    # Isolate builder state. Importing this module never edits the original files.
    m = SimpleNamespace(**run_path(str(ROOT/'build.py')))
    scope = m.world.__globals__
    assert (-12.5,-8.5,37,51,9) in m.floors
    if only_court:
        for collection in (m.verts,m.faces,m.solids,m.floors,m.stairs,m.seals):
            collection.clear()
    elif not door:
        m.faces[:] = [f for f in m.faces if f[0]!='C_Door']
    m.colors.update(Patina='385b54',Bronze='91673d',Ash='676659',
                    Indigo='37566b',Skin='ecb68b',Leggings='93978f',Ink='213331',ShadowStone='aba594')
    scope['world'] = lambda p: world(*p)
    m.floor('D_Court',-9,9,0,20,9)
    m.floor('D_LeftEntry',-15,-9,2,6,9)
    m.floor('D_RightEntry',9,15,13,17,9)
    m.floor('D_Passage',-2,2,20,27,9)
    m.floor('D_SecondCourt',-9,9,27,31,9)
    main_hall(m)
    m.group('D_Boundary')
    for a,b,c,e in [(-9,-7,0,.3),(7,9,0,.3),(-9.35,-9,0,2),(9,9.35,0,2),
                    (9,9.35,7,8),(9,9.35,17,20),(-15,-9,1.68,2),(9,15,17,17.32),
                    (-15.32,-15,2,6),(15,15.32,13,17),(-9,-4,31,31.32),(4,9,31,31.32),
                    (-9.32,-9,27,31.32),(9,9.32,27,31.32)]:
        m.box(a,b,c,e,-2.4,9.37,'Ashlar')
        m.box(a,b,c,e,9.37,11.54,'Wall')
        m.box(a-.045,b+.045,max(0,c-.045),e+.045,11.54,11.73,'Roof')
    hall(m,'LeftHall',-18,-9,6,20,-1,13.9,5)
    hall(m,'RightNear',9,14,2,7,1,12.7,1)
    hall(m,'RightFar',9,14,8,13,1,12.7,1)
    hall(m,'PassageL',-9,-2,20,27,0,13,3)
    hall(m,'PassageR',2,9,20,27,0,13,3)
    censer(m)
    scope['world'] = m.world
    m.group('D_End')
    return m


def check(m):
    assert (-32.5,-12.5,35,53,9) in m.floors
    assert (-39.5,-32.5,42,46,9) in m.floors
    assert (-43.5,-39.5,35,53,9) in m.floors
    assert m.stairs == [((-43.5,44,9),(-55.5,44,13.5),30)]
    assert (-76.5,-55.5,28,60,13.5) in m.floors
    assert {'D_HallBase','D_HallFront','D_HallRoof'} <= {g for g,_,_ in m.faces}
    assert all(g.startswith('D_') for g,_,_ in m.faces)
    boxes = [((-43.5,-32.5),(42,46),(9,11.4)),
             ((-32.5,-12.5),(43,45),(9,11.4)),
             ((-18.5,-14.5),(29,35),(9,11.4)),
             ((-29.5,-25.5),(53,58),(9,11.4))]
    for g,bounds in m.solids:
        for corridor in boxes:
            assert any(max(a,c)>=min(b,d) for (a,b),(c,d) in zip(bounds,corridor)),g
    assert min(p[0] for p in m.verts)==-76.5 and max(p[0] for p in m.verts)==-12.5
    print(len(m.verts),'vertices /',len(m.faces),'faces /',len(set(g for g,_,_ in m.faces)),'objects')
    print('Gate abutment / 4 m rear passage / 2 m free axis / side entrances / 30 stair rise to hall OK')


def export(m):
    with (ROOT/'Court.obj').open('w',encoding='ascii',newline='\n') as out:
        out.write('# Wutai D / shared origin, +Z up / metres\nmtllib Court.mtl\n')
        for xyz in m.verts:
            out.write('v '+' '.join(map(m.fmt,xyz))+'\n')
        current = mat = None
        for group_id,material,indices in m.faces:
            if group_id != current:
                out.write('o '+group_id+'\ns off\n')
                current,mat = group_id,None
            if material != mat:
                out.write('usemtl D_'+material+'\n')
                mat = material
            out.write('f '+' '.join(map(str,indices))+'\n')
    with (ROOT/'Court.mtl').open('w',encoding='ascii',newline='\n') as out:
        for name in sorted({mat for _,mat,_ in m.faces}):
            code = m.colors[name]
            rgb = [(int(code[i:i+2],16)/255.)**2.2 for i in (0,2,4)]
            out.write('newmtl D_'+name+'\nKd '+' '.join(map(m.fmt,rgb))+'\nKs 0 0 0\nillum 1\n\n')


if __name__=='__main__':
    model = scene(only_court=True)
    check(model)
    export(model)
