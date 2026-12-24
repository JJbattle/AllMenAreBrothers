"""Make the stand-alone D court drawing and two camera studies (metres, +d inward)."""
import base64
import math
import subprocess
import draw as d
from draw import (xy,rect,poly,ln,circ,txt,arrow,R,L,dim,tag,lead,bar,layer,
                  label,key,paper,ink,white,teal,slate,wood,rust,sub,thin)
from geometry.court import scene, world
import views as render

S=12.5
route='#245CA7'
monk='#B34F34'
jade='#28776F'
brick='#855642'
gold='#936129'
def wide_line(a,b,width):
    ln([xy(*a),xy(*b)],white,width+6)
    ln([xy(*a),xy(a[0],b[1]-math.copysign(width*1.5/S,b[1]-a[1]))],route,width)
    d.head(xy(*a),xy(*b),route,width*2.7)
def wall(a,b):
    pts=[xy(*a),xy(*b)]
    ln(pts,'#65594B',9)
    ln(pts,'#B8A68B',6.5)
    ln(pts,'#EFE0C3',2.5)
def roof(u,v,U,V,name):
    # Tiled eaves and ridges are plan symbols, not additional collision geometry.
    R(u+.10,v-.16,U+.12,V-.16,'#A6B3A9')
    R(u,v,U,V,'#DFD8C5',wood,1.7)
    R(u+.13,v+.13,U-.13,V-.13,'#D1D9D1',slate,1)
    halfx,halfy=(U-u)*.5,(V-v)*.5
    cx,cy=u+halfx,v+halfy
    vert=halfx<=halfy
    q=8.2 if name=='大殿' else min(halfx,halfy)*.68
    capA=(cx,v+q) if vert else (u+q,cy)
    capB=(cx,V-q) if vert else (U-q,cy)
    if vert:
        poly([xy(*p) for p in [(cx,v+q),(cx,V-q),(U-.14,V-.14),(U-.14,v+.14)]],'#B4C4BF')
    else:
        poly([xy(*p) for p in [(u+q,cy),(U-q,cy),(U-.14,v+.14),(u+.14,v+.14)]],'#B4C4BF')
    n=round((V-v if vert else U-u)*3.4)
    for i in range(1,n):
        z=i/n
        a,b=((u+.17,v+z*(V-v)),(U-.17,v+z*(V-v))) if vert else ((u+z*(U-u),v+.17),(u+z*(U-u),V-.17))
        L([a,b],'#94ACA5',.69)
    for pt in ((u,v),(u,V),(U,v),(U,V)):
        pick=min((capA,capB),key=lambda a:math.dist(a,pt))
        L([pt,pick],slate,2.6);L([pt,pick],'#E6EBDB',1.05)
    L([capA,capB],'#48625C',6);L([capA,capB],'#F3EADA',2.3)
    if name and name!='大殿':tag((cx,cy),name,17,ink)
def burner(x,y):
    x,y=xy(x,y)
    circ(x,y,28,None,route,3)
    circ(x,y,11.25,'#DFD1AA',gold,1)
    for k in (-1,1):rect(x+10*k-2,y-3.6,4,7.2,None,gold,2,1)
    circ(x,y,9,'#95734E','#745335',1.25)
    circ(x,y,6,'#E3CF9F','#FFFAE3',.75)
    circ(x,y,3.5,'#AB7B49','#634934',.7)

def upper_court():
    # Dimensions in metres. The plan shows the outline of the swept eaves
    # and a dashed line indicating the approximate hall footprint.
    layer('base')
    R(-16,43,16,64,'#E4DEC9',wood,2.3)
    R(-15.72,43.27,15.72,63.73,'#F8F5EA',slate,1)
    for s in (-1,1):
        for i in range(5):
            x=s*(4.73+i*2.73)
            circ(*xy(x,43.28),3.35,slate,paper,.7)
        for y in (31,43):circ(*xy(4.22*s,y),3.2,slate)
        L([(4.22*s,31),(4.22*s,43)],slate,5)
        L([(4.22*s,31),(4.22*s,43)],paper,2.55)
    d.stairs(-4,31,4,43,30)
    roof(-14.4,45,14.4,63,'大殿')
    R(-12,47,12,61,None,'#5A736D',1.4,0,(5,5))
    tag((0,54),'大殿  ·  七开间',20,ink)
    tag((0,51.15),'殿身 24 × 14 m',15,teal)
    tag((0,37),'30 级',16,ink)
    lead((-4.15,38),xy(-9.45,38),'后院石阶  ·  宽 8 m','r',sub,16)
    lead((12.1,43.35),xy(14.8,40.65),'高台  +13.50','l',teal,16)
    for u,v,r in [(-19.3,45.9,2.3),(-22,50,1.65),(-18.6,59.4,1.85),
                  (19,55,2.15),(21.4,51.9,1.3),(18.1,49.8,1.45),
                  (-17,34.2,1.65),(-13.4,32,2.3),(11.35,34,1.7),(9,36,1.3)]:
        d.pine(u,v,r)

def front_hall():
    # One continuous roof. Superimpose the front column row and open leaves
    # to mark the elder's threshold without drawing a path into the rear court.
    roof(-9.42,19.14,9.42,27.42,'')
    R(-9,20,9,27,None,'#5A736D',1.4,0,(5,5))
    tag((0,24.1),'前殿  ·  五开间',18,ink)
    for s in (-1,1):
        L([(s*8.7,21),(s*1.6,21),(s*1.6,22.6)],brick,3.2)
        for u in (2,5.4,8.7):
            circ(*xy(s*u,20.35),3.75,brick,paper,.7)

def sheet():
    d.frame(5,'文殊寺首院','从山门望向前殿','D   /   寺内平面与白盒视角     ·     西向在上')
    rect(1117,125,18,933,paper)
    d.S,d.O,d.trans,d.box=S,(412,956),1,(49,143,716,905)
    d.clip(*d.box);rect(*d.box,'#EDF0E8')
    d.topo();d.grid()
    R(-23,-4,22,43,'#F6F2E6','#859D99',1.35,0,(7,4))
    R(-9,0,9,20,'#E2EEE5')
    R(-2,0,2,20,'#F7F4E8')
    for i in range(-8,9):
        L([(i,0),(i,20)],'#A9BCB1' if i%5==0 else '#C1D1C7',.85 if i%5==0 else .65)
    for j in range(1,20):L([(-9,j),(9,j)],'#AEC0B2' if j%5==0 else '#C1D1C7',.9 if j%5==0 else .62)
    for i in (-2,2):L([(i,-3.7),(i,20)],'#A59877',1.15,(7,4))
    upper_court()
    for a,b in [((-9,0),(-9,2)),((9,0),(9,2)),((9,7),(9,8)),((9,17),(9,20))]:wall(a,b)
    for a,b in [((-9,31),(-4,31)),((4,31),(9,31)),((-9,27),(-9,31)),((9,27),(9,31)),((-15,2),(-9,2)),((-15,2),(-15,6)),((9,17),(15,17)),((15,13),(15,17)),((-9,0),(-7,0)),((7,0),(9,0))]:wall(a,b)
    for u,v,U,V,s in [(-18,6,-9,20,'左配殿'),(9,2,14,7,'厢房'),(9,8,14,13,'厢房')]:
        roof(u,v,U,V,s)
    layer('context')
    for u,v,r in [(-21,3,1.55),(-20.8,13.8,1.6),(-13.7,24.3,1.4),(-10.8,27.8,1.7),(15.4,21.5,1.65),(19.6,19,1.42),(19.5,2,1.18)]:
        d.pine(u,v,r)
    layer('base')
    R(-7,-4,7,0,'#EAD8BE',wood,2)
    R(-2,-4,2,0,'#FBF9EF',brick,1.5)
    for a,b in [((-21.8,-2.45),(-7,-2.45)),((7,-2.45),(19.9,-2.45))]:wall(a,b)
    for u in (-6.72,-2.3,2.3,6.72):
        for v in (-.31,-3.69):circ(*xy(u,v),5,brick)
    for u,c,t in [(-4.5,'#B94F37','赤'),(4.5,'#356686','青')]:
        R(u-1.5,-3.75,u+1.5,-1.25,'#D3BD9E',wood,1.1)
        x,y=xy(u,-2.5);circ(x,y,14,c,paper,1.55);txt(x,y+5,t,14,white,'b','m')
    R(-9,0,9,20,None,jade,3.0,0,(10,5))
    front_hall()
    tag((-.1,28.9),'后院',18,sub)
    tag((15.1,28.9),'地坪  +9.00',16,teal)
    L([(-9,1.15),(9,1.15)],slate,1.25)
    for u in (-9,9):L([(u,.85),(u,1.45)],slate,1.25)
    tag((-4.65,1.15),'18 m',15,slate)
    dim((17,0),(17,20),'20 m')
    # The short arrow starts just inside the front hall's central doors.
    layer('path')
    wide_line((0,-6.1),(0,5.5),8.6)
    wide_line((0,21.8),(0,15.9),4.5)
    burner(-2.2,11)
    for a,b in [((-12.2,4),(-7.5,4)),((12.2,15), (7.5,15))]:
        arrow([xy(*a),xy(*b)],monk,3,(6,5),13)
    layer('base')
    tag((4.8,17.6),'智真出殿',16,route)
    tag((4.8,3.45),'鲁智深入寺',16,route)
    tag((4.8,11.2),'首院',19,teal,'#E2EEE5')
    tag((4.8,9.25),'三组僧人',14,teal,'#E2EEE5')
    lead((-4.03,12.3),xy(-9.5,17.4),'香炉  ·  偏左','r',route,16)
    tag((-13.5,4),'侧巷',14,monk)
    tag((13.15,15),'侧巷',14,monk)
    tag((-11.4,-.95),'山门',16,brick)
    tag((8.6,-5.65),'接 C  门前月台',16,sub)
    d.unclip();rect(*d.box,None,'#A0B3AB',1)
    rect(50,144,151,44,paper);txt(66,172,'1 : 320   /   1 m 格',15.5,teal,'b')
    rect(50,1002,132,45,paper);bar(78,1030,S)
    for j,(data,title,detail,cap) in enumerate(zip(views(),
            ['撞开山门','酒醒时分'],
            ['首院  18 × 20 m    /    山门净宽 4 m','前殿  18 × 7 m    /    殿门净宽 3.2 m'],
            ['山门正对五开间前殿，殿门紧闭。往前 11 米，香炉在中线左侧 2.2 米。僧人从侧巷冲出。',
             '第二声“智深”响起，智真长老从前殿正门走出。军官倒下的地方，只剩翻倒的香炉。'])):
        y=163+462*j
        key(811,y-6,str(j+1),route,13);txt(840,y,title,23,ink,'b')
        txt(1629,y-1,detail,17,teal,'b','r')
        embed(data,798,y+17,832,366)
        txt(799,y+414,cap,17,sub)
    ln([(49,1070),(1630,1070)],ink,1.6)
    arrow([(54,1104),(92,1104)],route,6,(),15);txt(107,1110,'鲁智深进寺',17)
    arrow([(275,1104),(306,1104)],route,3,(),10);txt(321,1110,'智真长老出殿',17)
    circ(520,1104,10,None,route,2.5);txt(542,1110,'香炉',17)
    arrow([(646,1104),(688,1104)],monk,2.8,(5,4),10);txt(701,1110,'僧人来向',17)
    rect(895,1096,32,17,'#E2EEE5',jade,1.9,0,(6,3));txt(938,1110,'首院范围',17)
    txt(1626,1110,'单位  m    /    以上山路线的酒亭地坪为 ±0.00',16.5,sub,'b','r')
    txt(50,1156,'大闹五台山    /    结构 1.0 · 首院修订',16,sub,'b')
    txt(522,1156,'交战止于首院。前殿遮住后院石阶，越过屋脊能望见高台大殿的檐口和屋顶。',16,sub)
    txt(1626,1156,'06    /    06',17,ink,'s','r')
    d.svg.append('</svg>')
    path=d.out/'Court-D.svg'
    path.write_text('\n'.join(d.svg),encoding='utf-8')
    subprocess.run(['inkscape',str(path),'--export-filename='+str(path.with_suffix('.pdf'))],check=True)
def embed(data,x,y,w,h):
    d.svg.append(f'<image x="{x}" y="{y}" width="{w}" height="{h}" preserveAspectRatio="none" xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="data:image/png;base64,'+base64.b64encode(data).decode()+'"/>')
    rect(x,y,w,h,None,slate,.7)

def tip(m):
    """Preview only. Rigidly tip the vessel left from its original support."""
    pts={i-1 for g,mat,face in m.faces if g=='D_Censer' for i in face}
    a=math.radians(84)
    tx,ty,tz=world(-2.2,11,9.25)
    c,s=math.cos(a),math.sin(a)
    moved={}
    for i in pts:
        x,y,z=m.verts[i]
        moved[i]=x,ty-.55+c*(y-ty)-s*(z-tz),s*(y-ty)+c*(z-tz)
    dz=9.008-min(z for x,y,z in moved.values())
    for i,(x,y,z) in moved.items():m.verts[i]=(x,y,z+dz)

def shadow(m,u,v,a,b):
    m.group('D_Shade')
    m.colors.update(CastShade='B6AD99')
    m.loft([[(x+a*math.cos(k*math.pi/16),y+b*math.sin(k*math.pi/16),z) for k in range(32)] for x,y,z in [world(u,v,9.002),world(u,v,9.008)]],'CastShade')

def views():
    for j in (0,1):
        m=scene(front_open=bool(j))
        shadow(m,-3.75 if j else -2.3,11.14 if j else 11.35,.97 if j else 1.06,.83 if j else 1.28)
        if not j:
            shadow(m,7.53,15.08,.52,.34)
            render.monk(m,'D_RightMonk',*world(7.5,15),-2.35,1)
            render.monk(m,'D_LeftMonk',*world(-6.9,4.65),-.9,-1)
            eye=world(0,-.86,10.8);aim=world(0,16,11.85);fov=77
            keys=('D_RightMonk',)
        else:
            tip(m)
            m.colors.update(Indigo='AD4F32',Leggings='855734',Beard='F1E9D9')
            shadow(m,0,19.72,.41,.68)
            render.monk(m,'D_Elder',*world(0,19.6),-math.pi/2,-.5,elder=True)
            eye=world(-.9,3.05,10.87);aim=world(-1.63,17.5,11.51);fov=73
            keys=('D_Elder',)
        render.set_scene(m)
        common=('D_Censer','D_Pedestal','D_FrontHall','D_FrontDoor','D_FrontRoof','D_HallRoof','D_HallFront')
        yield render.png(render.project(eye,aim,fov,w=1664,h=732,required=common+keys,
                                        hidden=('D_BackSteps','D_SecondCourt')))

if __name__=='__main__':
    sheet()
