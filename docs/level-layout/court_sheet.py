"""Make the stand-alone D court drawing and two camera studies (metres, +d inward)."""
import base64
from pathlib import Path
import math
import subprocess
import draw as d
from draw import (xy,rect,poly,ln,circ,txt,arrow,R,L,dim,tag,lead,bar,layer,
                  label,key,paper,ink,white,teal,slate,wood,rust,sub,thin)
from geometry.court import scene, world
import views as render

S=20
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
    q=min(halfx,halfy)*.68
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
    if name:tag((cx,cy),name,17,ink)
def burner(x,y):
    x,y=xy(x,y)
    circ(x,y,49,None,route,3.6)
    circ(x,y,21,'#DFD1AA',gold,1.2)
    for k in (-1,1):rect(x+18*k-4,y-7,8,14,None,gold,3,2)
    circ(x,y,16,'#95734E','#745335',2)
    circ(x,y,12,'#E3CF9F','#FFFAE3',1.25)
    circ(x,y,6.5,'#AB7B49','#634934',1)
    circ(x,y,2.8,'#F7EEC8')
def sheet():
    d.frame(5,'文殊寺首院','撞门入寺与酒醒方位','D   /   寺内试排     ·     面向院内')
    d.S,d.O,d.trans,d.box=S,(605,880),1,(49,143,1049,905)
    d.clip(*d.box);rect(*d.box,'#EDF0E8')
    d.topo();d.grid()
    # Context extends past the first court. No perimeter represents a gameplay trigger.
    R(-24,-4,20.2,33,'#F6F2E6','#859D99',1.6,0,(8,5))
    R(-9,0,9,20,'#E2EEE5')
    R(-2,20,2,31,'#F9F7EE')
    R(-2,0,2,20,'#F7F4E8')
    for i in range(-8,9):
        L([(i,0),(i,20)],'#A9BCB1' if i%5==0 else '#C1D1C7',.85 if i%5==0 else .65)
    for j in range(1,20):L([(-9,j),(9,j)],'#AEC0B2' if j%5==0 else '#C1D1C7',.9 if j%5==0 else .62)
    for i in (-2,2):L([(i,-3.7),(i,30.95)],'#A59877',1.15,(7,4))
    R(-4,31,4,35,'#E5E0D2',slate,1.4)
    for j in range(10):L([(-4,31+.4*j),(4,31+.4*j)],slate,.9)
    tag((0,33.4),'通往上层',15,slate)
    for a,b in [((-9,0),(-9,2)),((9,0),(9,2)),((9,7),(9,8)),((9,17),(9,20))]:wall(a,b)
    for a,b in [((-9,31),(-4,31)),((4,31),(9,31)),((-9,27),(-9,31)),((9,27),(9,31)),((-15,2),(-9,2)),((-15,2),(-15,6)),((9,17),(15,17)),((15,13),(15,17)),((-9,0),(-7,0)),((7,0),(9,0))]:wall(a,b)
    for u,v,U,V,s in [(-18,6,-9,20,'左配殿'),(9,2,14,7,'厢房'),(9,8,14,13,'厢房'),
                        (-9,20,-2,27,'西侧房'),(2,20,9,27,'东侧房')]:
        roof(u,v,U,V,s if v<20 else '侧房')
    layer('context')
    for u,v,r in [(-21,3,1.55),(-20.8,13.8,1.6),(-13.7,24.3,1.4),(-10.8,27.8,1.7),(15.4,21.5,1.65),(16.7,16.4,1.42),(16.8,2,1.18)]:
        d.pine(u,v,r)
    layer('base')
    R(-7,-4,7,0,'#EAD8BE',wood,2)
    R(-2,-4,2,0,'#FBF9EF',brick,1.5)
    for a,b in [((-21.8,-2.45),(-7,-2.45)),((7,-2.45),(19.9,-2.45))]:wall(a,b)
    for u in (-6.72,-2.3,2.3,6.72):
        for v in (-.31,-3.69):circ(*xy(u,v),5,brick)
    for u,c,t in [(-4.5,'#B94F37','赤'),(4.5,'#356686','青')]:
        R(u-1.5,-3.75,u+1.5,-1.25,'#D3BD9E',wood,1.1)
        x,y=xy(u,-2.5);circ(x,y,19,c,paper,2);txt(x,y+6,t,16,white,'b','m')
    R(-9,0,9,20,None,jade,3.0,0,(10,5))
    tag((-.1,28.9),'后院',18,sub)
    tag((-19.2,29.3),'寺院外围示意',16,slate)
    L([(-9,1.15),(9,1.15)],slate,1.25)
    for u in (-9,9):L([(u,.85),(u,1.45)],slate,1.25)
    tag((-4.65,1.15),'18 m',15,slate)
    dim((15.65,0),(15.65,20),'20 m')
    # Gate to rear passage. Keep event arrows deliberately unequal in length.
    layer('path')
    wide_line((0,-6.6),(0,4.8),10.5)
    wide_line((.72,22.8),(.72,17.6),5.3)
    burner(-2.2,11)
    for a,b in [((-12.2,4),(-7.5,4)),((12.2,15), (7.5,15))]:
        arrow([xy(*a),xy(*b)],monk,3,(6,5),13)
    layer('base')
    tag((4.1,18.42),'长老出场',18,route)
    tag((4.4,3.6),'鲁智深入寺',18,route)
    tag((4.2,10.9),'首院',21,teal,'#E2EEE5')
    tag((4.2,9.35),'三组僧人交战区',15,teal,'#E2EEE5')
    lead((-4.1,12.55),(435,535),'香炉  ·  靠左','r',route,18)
    tag((-13.6,4),'侧巷',15,monk)
    tag((13.4,15),'侧巷',15,monk)
    tag((-12.1,-1.05),'山门',17,brick)
    tag((6.1,-5.87),'接 C  门前月台',16,sub)
    d.unclip();rect(*d.box,None,'#A0B3AB',1)
    rect(50,144,224,47,paper);txt(67,174,'1 : 200    /    1 m 方格',17,teal,'b')
    rect(50,1001,184,45,paper);bar(78,1030,S)
    d.sidehead('从山门向里看','首院地坪  +9.00')
    d.row(229,'首院试排','18 × 20 m')
    d.row(272,'中门与后院通道','各宽 4 m')
    d.row(315,'香炉中心','入院 11 m，偏左 2.2 m',teal)
    for j,data in enumerate(views()):embed(data,j)
    for j,(title,cap) in enumerate([
            ('撞开山门','香炉在左，门洞正对后院。僧人暂从侧巷冲出。'),
            ('酒醒时分','军官倒地处只剩翻倒的香炉。长老迎面走来。')]):
        y=382+348*j
        key(1170,y-6,str(j+1),route,13);txt(1199,y,title,21,ink,'b')
        txt(1157,y+294,cap,16.75,sub)
    ln([(49,1070),(1630,1070)],ink,1.6)
    arrow([(54,1104),(92,1104)],route,6,(),15);txt(107,1110,'鲁智深进寺',17)
    arrow([(275,1104),(306,1104)],route,3,(),10);txt(321,1110,'长老迎面走来',17)
    circ(520,1104,10,None,route,2.5);txt(542,1110,'香炉',17)
    arrow([(646,1104),(688,1104)],monk,2.8,(5,4),10);txt(701,1110,'僧人来向试排',17)
    rect(895,1096,32,17,'#E2EEE5',jade,1.9,0,(6,3));txt(938,1110,'首院范围',17)
    txt(1626,1110,'单位  m    /    以上山路线的酒亭地坪为 ±0.00',16.5,sub,'b','r')
    txt(50,1156,'大闹五台山    /    寺内补图    D.1',16,sub,'b')
    txt(522,1156,'按入寺视角排布。建筑、尺寸与白盒视点供走查，具体动作和人数待定。',16,sub)
    txt(1626,1156,'A3    /    01',17,ink,'s','r')
    d.svg.append('</svg>')
    path=d.out/'Court-D.svg'
    path.write_text('\n'.join(d.svg),encoding='utf-8')
    subprocess.run(['inkscape',str(path),'--export-filename='+str(path.with_suffix('.pdf'))],check=True)
def embed(data,j):
    x,y,w,h=1157,403+348*j,471,238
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
        m=scene()
        shadow(m,-3.75 if j else -2.3,11.14 if j else 11.35,.97 if j else 1.06,.83 if j else 1.28)
        if not j:
            render.monk(m,'D_RightMonk',*world(7.85,15),-1.06,1)
            render.monk(m,'D_LeftMonk',*world(-6.9,4.65),-2.3,-1)
            eye=world(0,-.86,10.8);aim=world(0,16,10.75);fov=95
            keys=('D_Censer','D_PassageL','D_PassageR','D_RightMonk')
        else:
            tip(m)
            m.colors.update(Indigo='A64B32',Leggings='855734')
            shadow(m,.68,17.92,.41,.68)
            render.monk(m,'D_Elder',*world(.68,17.8),-math.pi/2,-.5)
            eye=world(-.22,5.4,10.95);aim=world(-1.5,13.5,10.3);fov=64
            keys=('D_Censer','D_Elder','D_Pedestal')
        render.set_scene(m)
        yield render.png(render.project(eye,aim,fov,w=942,h=476,required=keys))

if __name__=='__main__':
    sheet()
