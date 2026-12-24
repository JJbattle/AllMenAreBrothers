import math,random,html
from pathlib import Path
from math import sin,cos,pi,hypot
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.pagesizes import A3,landscape
from reportlab.lib.units import mm
import io, tempfile, subprocess
windows_fonts=Path('C:/Windows/Fonts/msyh.ttc').exists()
if windows_fonts:
    for n,p in zip('rbkns',['msyh.ttc','msyhbd.ttc','simkai.ttf','arial.ttf','arialbd.ttf']):
        fm.registerFont(TTFont(n,'C:/Windows/Fonts/'+p,subfontIndex=0))
else:
    # Only layout metrics here. On Linux, embed CJK fonts via the SVG export.
    from reportlab.pdfbase.cidfonts import UnicodeCIDFont
    fm.registerFont(UnicodeCIDFont('STSong-Light'))
    for n in 'rbkns':
        f=UnicodeCIDFont('STSong-Light')
        f.fontName=n
        fm.registerFont(f)
def write_book():
    """Compile the five approach sheets and the court sheet in route order."""
    pdf.save()
    import fitz
    from court_sheet import sheet as court_sheet
    court_sheet()
    path=out/'Wutai-Plans.pdf'
    with tempfile.TemporaryDirectory() as work, fitz.open() as book:
        if windows_fonts:
            with fitz.open(path) as first_five:book.insert_pdf(first_five)
        else:
            for i in range(5):
                name=f'Wutai-{i:02d}'
                tmp=Path(work)/(name+'.pdf')
                subprocess.run(['inkscape',str(out/(name+'.svg')),'--export-filename='+str(tmp)],check=True)
                with fitz.open(tmp) as single:book.insert_pdf(single)
        with fitz.open(out/'Court-D.pdf') as court:book.insert_pdf(court)
        assert len(book)==6
        toc=['上山总平面','半山酒亭','盘山石台','文殊寺山门','从山歌到闭门','文殊寺首院、前殿与大殿远景']
        book.set_toc([[1,name,i+1] for i,name in enumerate(toc)])
        book.set_metadata({'title':'醉打山门 · 关卡结构 1.0 · 首院修订','author':'AllMenAreBrothers'})
        book.save(str(path),garbage=4,deflate=True)
W,H=1680,1188
paper='#FCFBF6';white='#FFFFFF'; ink='#18383A';teal='#246D68';mint='#BBDCD1';rust='#B44129';ochre='#966129';blue='#366685';sky='#D8EAF0';sub='#466260';light='#A5B5AC';thin='#D5DBD2';slate='#59716A';wood='#855941';pale='#F3F3E9'
out=Path(__file__).resolve().parent/'sheets';out.mkdir(exist_ok=True)
pdf=canvas.Canvas(str(out/'Wutai-Plans.pdf') if windows_fonts else io.BytesIO(),pagesize=landscape(A3),pageCompression=1,invariant=1)
pdf.setTitle('醉打山门  /  山路三景 · 关卡结构图');pdf.setAuthor('AllMenAreBrothers')
fonts=dict(r='Microsoft YaHei, Noto Sans CJK SC, sans-serif',b='Microsoft YaHei, Noto Sans CJK SC, sans-serif',k='KaiTi, STKaiti, Noto Serif CJK SC, serif',n='Arial, sans-serif',s='Arial, sans-serif')
def pt(v):return str(round(v,2))
def start(i):
    global svg,layername,idx
    idx=i
    layername='base'
    pdf.scale(mm/4,mm/4);pdf.setLineJoin(1);pdf.setLineCap(1)
    svg=['<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 1680 1188" stroke-linecap="round" stroke-linejoin="round">']
    random.seed(310+i)
def layer(n):
    global layername
    layername=n
def done():
    svg.append('</svg>')
    (out/('Wutai-%02d.svg'%idx)).write_text('\n'.join(svg),encoding='utf8')
    pdf.showPage()
def style(f,c,w,d=()):
    pdf.setDash(list(d))
    if c:pdf.setStrokeColor(HexColor(c));pdf.setLineWidth(w)
    if f:pdf.setFillColor(HexColor(f))
    dash=' stroke-dasharray="'+' '.join(map(str,d))+'"' if d else ''
    return f'class="{layername}" fill="{f or "none"}" stroke="{c or "none"}" stroke-width="{w}"{dash}'
def rect(x,y,w,h,f=None,c=None,t=1,rad=0,d=()):
    if w<0:x+=w;w=-w
    if h<0:y+=h;h=-h
    s=style(f,c,t,d)
    svg.append(f'<rect x="{pt(x)}" y="{pt(y)}" width="{pt(w)}" height="{pt(h)}" rx="{rad}" {s}/>')
    pdf.roundRect(x,H-y-h,w,h,rad,fill=int(bool(f)),stroke=int(bool(c)))
def poly(l,f=None,c=None,w=1,d=(),close=True):
    s=style(f,c,w,d)
    svg.append('<'+('polygon' if close else 'polyline')+' points="'+' '.join(pt(x)+','+pt(y) for x,y in l)+'" '+s+'/>')
    p=pdf.beginPath();p.moveTo(l[0][0],H-l[0][1])
    for x,y in l[1:]:p.lineTo(x,H-y)
    if close:p.close()
    pdf.drawPath(p,fill=int(bool(f)),stroke=int(bool(c)))
def ln(l,c=ink,w=1,d=()):poly(l,None,c,w,d,False)
def circ(x,y,r,f,c=None,w=1):
    s=style(f,c,w)
    svg.append(f'<circle cx="{pt(x)}" cy="{pt(y)}" r="{pt(r)}" {s}/>')
    pdf.circle(x,H-y,r,fill=int(bool(f)),stroke=int(bool(c)))
def txt(x,y,s,size=18,c=ink,font='r',a='l',angle=0):
    s=str(s)
    pdf.setFont(font if windows_fonts else 'STSong-Light',size);pdf.setFillColor(HexColor(c))
    dx={'l':0,'m':-.5,'r':-1}[a]*fm.stringWidth(s,font,size)
    pdf.saveState();pdf.translate(x,H-y);pdf.rotate(-angle);pdf.drawString(dx,0,s);pdf.restoreState()
    weight=700 if font in ('s','b') else 400
    anchor=dict(m='middle',r='end',l='start')[a]
    svg.append(f'<text class="{layername}" transform="translate({pt(x)} {pt(y)}) rotate({angle})" font-family="{fonts[font]}" text-anchor="{anchor}" fill="{c}" font-size="{size}" font-weight="{weight}">{html.escape(s)}</text>')
def label(x,y,s,sz=16,c=ink,bg=paper,font='b',edge=None,pad=6):
    wid=fm.stringWidth(s,font,sz)+pad*2
    rect(x-wid/2,y-sz*.5-4,wid,sz+8,bg,edge,1,3)
    txt(x,y+sz*.36,s,sz,c,font,'m')
def clip(x,y,w,h):
    pdf.saveState();p=pdf.beginPath();p.rect(x,H-y-h,w,h);pdf.clipPath(p,fill=0,stroke=0)
    svg.append(f'<defs><clipPath id="crop{idx}"><rect x="{x}" y="{y}" width="{w}" height="{h}"/></clipPath></defs><g clip-path="url(#crop{idx})">')
def unclip():pdf.restoreState();svg.append('</g>')
def head(p,q,c,sz=10):
    x,y=q;dx,dy=x-p[0],y-p[1];dist=hypot(dx,dy) or 1;dx*=sz/dist;dy*=sz/dist
    poly([(x,y),(x-dx+.46*dy,y-dy-.46*dx),(x-dx-.46*dy,y-dy+.46*dx)],c,c,1)
def arrow(l,c=rust,w=3,d=(),sz=12):
    ln(l,c,w,d);head(l[-2],l[-1],c,sz)
def key(x,y,s,c=rust,r=13):
    circ(x,y,r+2,white);circ(x,y,r,c)
    txt(x,y+5,s,14,white,'s','m')
def dimxy(p,q,s,c=slate,off=0):
    x,y=p;u,v=q;vert=abs(x-u)<.01
    if vert:
        for yy in [y,v]:ln([(x-6,yy),(x+6,yy)],c,1.3)
    else:
        for xx in [x,u]:ln([(xx,y-6),(xx,y+6)],c,1.3)
    ln([p,q],c,1.1)
    label((x+u)/2+off,(y+v)/2,s,15,c,paper,'b',None,4)
def nArrow(x,y,d):
    dx,dy=d
    poly([(x+dx*20,y+dy*20),(x-dx*13-dy*8,y-dy*13+dx*8),(x-dx*6,y-dy*6)],ink,ink)
    poly([(x+dx*20,y+dy*20),(x-dx*13+dy*8,y-dy*13-dx*8),(x-dx*6,y-dy*6)],paper,ink,1.2)
    txt(x+dx*32,y+dy*32+5,'N',16,ink,'s','m')
def bar(x,y,sc):
    for j in range(5):rect(x+j*sc,y,sc,6,ink if j%2==0 else paper,ink,.8)
    for j in [0,1,5]:txt(x+j*sc,y-6,str(j)+(' m' if j==5 else ''),14,ink,'s','m')
def frame(i,heading,subtitle,caption):
    start(i);rect(0,0,W,H,paper)
    rect(49,37,63,65,rust,None,1,3)
    for j,a in enumerate(['醉打','山门']):txt(80,64+j*28,a,26,white,'k','m')
    txt(136,84,heading,42,ink,'b')
    txt(136+fm.stringWidth(heading,'b',42)+31,82,subtitle,22,teal,'r')
    txt(1626,55,'ALL MEN ARE BROTHERS     /     WUTAI     +     LD–0'+str(i),16,teal,'s','r')
    txt(1626,91,caption,18,ink,'b','r')
    ln([(49,119),(1630,119)],ink,2)
    ln([(1125,145),(1125,1048)],thin,1.5)
def legend(i):
    layer('base')
    ln([(50,1070),(1630,1070)],ink,1.5)
    arrow([(55,1105),(94,1105)],rust,4);txt(106,1111,'玩家路线',17)
    rect(235,1096,33,19,'#D5EAE0',teal,1.5,0,(5,3));txt(280,1111,'活动净区',17)
    circ(424,1105,8,paper,rust,2.5);circ(424,1105,3,rust);txt(445,1111,'对手位置',17)
    poly([(579,1105),(611,1093),(611,1117)],sky,blue,1);txt(622,1111,'镜头方向',17)
    rect(768,1096,32,19,'#9DAFA5',slate,1);txt(811,1111,'遮挡岩体',17)
    rect(949,1096,30,19,'#EDE1CC',wood,1);txt(992,1111,'构筑物',17)
    txt(1627,1111,'单位  m    /    标高以亭前地坪为 ±0.00',17,sub,'b','r')
    txt(51,1156,'大闹五台山    /    关卡结构定稿     1.0',16,sub,'b')
    txt(550,1156,'尺寸用于场景搭建与视线复核。打印按 A3 横向、原尺寸。',16,sub)
    txt(1629,1156,'0'+str(i+1)+'    /    06',17,ink,'s','r')
    done()
def note(y,i,title,lst):
    layer('base');key(1172,y-7,str(i),rust,13);txt(1200,y,title,21,ink,'b')
    for j,s in enumerate(lst):txt(1157,y+34+26*j,s,17.2,sub)
def sidehead(a,b):
    txt(1157,175,a,24,teal,'b');txt(1628,175,b,16,slate,'b','r');ln([(1157,193),(1629,193)],thin,1.6)
def row(y,a,b,c=ink):
    txt(1158,y,a,17,sub);txt(1627,y,b,18,c,'b','r');ln([(1157,y+14),(1627,y+14)],thin,1)
def verdict(y,title,lines):
    rect(1153,y,478,104,'#E3EEE8',None,1,4)
    rect(1153,y,5,104,teal)
    txt(1173,y+28,title,18,teal,'b')
    for j,t in enumerate(lines):txt(1173,y+58+25*j,t,16.5,ink)
def plane(i):
    global S,O,trans,box
    S=16 if i==0 else 32
    O=[(254,494),(512,633),(251,1710),(570,746)][i]
    trans=i;box=[(49,143,1049,651),(49,143,1049,905),(49,143,1049,905),(49,143,1049,905)][i]
    clip(*box);rect(*box,'#EFF1E9')
def xy(x,y):
    if trans==0:return (O[0]+S*y,O[1]+S*x)
    if trans==3:x,y=y-44.0,5.5-x
    return O[0]+S*x,O[1]-S*y
def loc(x,y):return (O[0]+S*x,O[1]-S*y)
def R(x1,y1,x2,y2,*args):
    x,y=xy(x1,y1);u,v=xy(x2,y2);rect(min(x,u),min(y,v),abs(u-x),abs(v-y),*args)
def L(ps,*a):ln([xy(*p) for p in ps],*a)
def endplane(i):
    layer('base');unclip();rect(*box,None,'#A0B3AB',1)
    x0,y0,w,h=box;rect(x0+1,y0+1,218,46,paper);txt(x0+16,y0+30,'1 : '+('250' if i==0 else '125')+'    /    '+('总平面' if i==0 else '1 m 方格'),17,teal,'b')
    nx=1037 if i else 483
    circ(nx,202,46,paper,thin,1)
    nArrow(nx,202,(1,0) if i in [0,3] else (0,-1))
    rect(50,y0+h-45,S*5+72,44,paper);bar(75,y0+h-18,S)
def grid():
    layer('grid')
    x0,y0,w,h=box
    for j in range(-70,75):
        x=O[0]+S*j;y=O[1]+S*j;c='#D9DED4' if j%5 else '#C0CFC5'
        if x0<x<x0+w:ln([(x,y0),(x,y0+h)],c,.6)
        if y0<y<y0+h:ln([(x0,y),(x0+w,y)],c,.6)
    layer('base')
def topo():
    x,y,w,h=box
    for ax,ay in [(x-55,y-45),(x+w+35,y+h+100),(x-120,y+h+80),(x+w+30,y-130)]:
        for n in range(10):
            r=170+17*n
            l=[]
            for j in range(96):
                a=j*pi/48;u=r*(1+.05*sin(4*a)+.06*cos(7*a+.05*n))
                l.append((ax+u*1.5*cos(a),ay+u*sin(a)))
            ln(l,'#D5DFD3',.9)
def pine(x,y,r):
    x,y=xy(x,y);r*=S
    for j,col in enumerate(['#7D9482','#ABC0A9','#C2D0AE']):
        points=[]
        for k in range(32):
            q=k*math.pi/16;rr=r*(1-.24*j)*random.uniform(.74,1.04)
            points.append((x+rr*cos(q)-j*r*.08,y+rr*sin(q)-j*r*.08))
        poly(points,col,'#647F72',.6)
    for a in range(7):
        q=a*2*pi/7;ln([(x,y),(x+.65*r*cos(q),y+.65*r*sin(q))],'#6C8F7B',.8)
    circ(x,y,.14*S,wood,white,1.1)
def rock(x1,y1,x2,y2,dark=False):
    x,y=xy(x1,y1);u,v=xy(x2,y2);x,u=sorted([x,u]);y,v=sorted([y,v])
    rect(x,y,u-x,v-y,'#9DAFA5' if dark else '#D0DAD0',slate,1.4)
    cols=['#738D85','#889F94','#B4C3B6','#A6B9AF'] if dark else ['#BDCAC0','#DCE2D8','#B2C1BA','#C4D1C8']
    m=max(1,round((u-x)/S/1.9));n=max(1,round((v-y)/S/1.9))
    sx=(u-x)/m;sy=(v-y)/n
    for a in range(m):
        for b in range(n):
            cx=x+(a+.5)*sx;cy=y+(b+.5)*sy
            pts=[(cx+random.uniform(.36,.58)*sx*cos(t*pi/4),cy+random.uniform(.38,.57)*sy*sin(t*pi/4)) for t in range(8)]
            pts=[(max(x,min(X,u)),max(y,min(Y,v))) for X,Y in pts]
            poly(pts,random.choice(cols),slate,.58)
            ln([pts[7],(cx-.12*sx,cy-.12*sy),pts[3]],'#81978D',.65)
            ln([pts[5],(cx-.12*sx,cy-.12*sy)],'#E0E5DA',1.4)
def pad(x,y,u,v,detail=True):
    R(x,y,u,v,'#FAF6E9',slate,1.6)
    if detail and S>16:
        for k in range(1,math.ceil(v-y)):L([(x,y+k),(u,y+k)],'#DBD7C8',.7)
        for k in range(1,math.ceil(u-x)):L([(x+k,y),(x+k,v)],'#DBD7C8',.7)
def stairs(x,y,u,v,n,west=False):
    R(x,y,u,v,'#E2DFD1',slate,1.25)
    for i in range(n):
        if west:
            q=x+(u-x)*i/n;L([(q,y),(q,v)],slate,1)
        else:
            q=y+(v-y)*i/n;L([(x,q),(u,q)],slate,1)
    if west:
        for yy in (y,v):L([(x,yy),(u,yy)],ink,2.6)
    else:
        for xx in (x,u):L([(xx,y),(xx,v)],ink,2.6)
def zone(x,y,u,v):
    layer('zones');R(x,y,u,v,'#D5EAE0',teal,1.85,0,(7,4))
    for j in range(1,math.ceil(u-x)):L([(x+j,y),(x+j,v)],'#B8D5C9',.7)
    for j in range(1,math.ceil(v-y)):L([(x,y+j),(u,y+j)],'#B8D5C9',.7)
    layer('base')
def route(l,w=3.4):
    layer('path');pts=[xy(*p) for p in l]
    ln(pts,paper,w+3);arrow(pts,rust,w,(),11 if S>16 else 9);layer('base')
def target(x,y,c=rust,r=8):
    layer('zones');x,y=xy(x,y);circ(x,y,r,paper,c,2);circ(x,y,r*.43,c);layer('base')
def cam(p,l,r):
    layer('sight');x,y=xy(*p);P=xy(*l);Q=xy(*r)
    ln([P,(x,y),Q],blue,1.9,(7,4));circ(x,y,6,blue,white,1.5)
    mid=((P[0]+Q[0])/2,(P[1]+Q[1])/2);arrow([(x,y),((x+mid[0])/2,(y+mid[1])/2)],blue,2,(),10);layer('base')

def trail():
    # Survey stations use (northing, centre easting, clear width).
    stations=[(10,6,3),(12,5.3,3.6),(14,4.15,3.3),(16,4.35,3),(18,5.15,2.75),
              (20,5.85,2.5),(21,6,2.5),(23,6,3)]
    colors=['#F9EFD1','#F4E7BF','#EBE1C4','#E0DBC1','#CCD1BB','#B8C6B7','#A4B9B4']
    def ends(t):
        y,x,w=t
        return [(x-w/2,y),(x+w/2,y)]
    for j,(t,u) in enumerate(zip(stations,stations[1:])):
        a,b=ends(t);c,d=ends(u)
        poly([xy(*r) for r in (a,b,d,c)],colors[j])
        L([a,c],slate,1.9);L([b,d],slate,1.9)
        L([c,d],slate,.5)
    for pt in [(3.58,19.25,1.08),(7.95,21.8,1.13)]:
        pine(*pt)

def scenery():
    random.seed(86)
    topo();grid()
    # sightline breaks & cliffs
    for a in [(7.5,-4,9.2,9),(1.1,7,4.5,10),(.6,12,2.48,18),(1.6,18,3.65,20),(2.1,20,4.5,23),(7.66,10,10,14),(6.55,14,9.8,17),(7.31,17,10.1,23),(2.5,23,4.5,27),(7.5,23,10.5,27),(16,26,18,40),(15.5,37,16,41),(15.5,41,17.5,47.5),(8.5,45.5,15.5,47.5),(5.5,48,8.5,52.5),(-2.5,48.36,5.5,51.5),(-2.5,35.5,5.5,39.64),(-9,34.5,-2.5,37),(-9,51,-2.5,53.5)]:
        if visible(*a):rock(*a)
    for a in [(-4.5,22.5,2.15,27),(.5,27,2,39.5),(2,37,8.5,39.5),(8.5,37,12.5,42.5)]:
        if visible(*a):rock(*a,True)
    if trans in (0,1):
        pad(-7,-5,7.5,6)
        stairs(-6.5,-9,-3.5,-5,10)
        stairs(4.5,6,7.5,10,10)
        L([(-7,-5),(-7,6),(4.5,6)],slate,3)
        for n in range(13):
            t=-5+.86*n;L([(-7,t),(-7.38,t+.15)],slate,1.1)
        R(0,2,4,6,'#EDE1CC',wood,2.2)
        for a in [(.95,5.3,3.38,5.68),(.37,2.62,.76,5.32),(3.22,2.62,3.65,5.04)]:
            R(*a,'#C1AC8A',wood,1)
        for x in [.2,3.8]:
            for y in [2.2,5.8]:circ(*xy(x,y),S*.16,wood)
        R(-.4,1.6,4.4,6.4,None,wood,1.15,0,(5,4))
        zone(-4.5,-4,3.5,2)
        for a in [(-7.7,3.8,1.05),(8.5,4.8,1.5),(3.55,7.8,1.1)]:
            pine(*a)
    if trans in (0,1,2):
        trail()
    if trans in (0,2):
        stairs(4.5,23,7.5,27,10)
        pad(2,27,16,37)
        stairs(12.5,37,15.5,41,10);pad(12.5,41,15.5,45.5);L([(12.5,42.5),(15.5,42.5)],teal,1.7,(5,4));stairs(8.5,42.5,12.5,45.5,10,True)
        zone(5,28.5,13,34.5)
        for a in [(2,34.3,4,37),(6.8,35.4,11.8,37),(14.9,30.6,16,35.5),(2,27,3.8,32)]:rock(*a)
        for a in [(4.5,35.1,1.7),(11.8,36.4,1.15),(15.55,35.6,1.2)]:
            pine(*a)
        R(5.72,35.22,6.28,35.78,wood,ink,1);circ(*xy(6,35.5),3,white)
    if trans in (0,2,3):
        # A 3 m long, splayed approach joins the last path to the 8 m stair.
        for pts in [[(5.5,39.5),(8.5,39.5),(8.5,42.5),(5.5,40)],[(5.5,48),(8.5,45.5),(8.5,48)]]:
            poly([xy(*q) for q in pts],'#B1C1B6',slate,1.3)
        poly([xy(*q) for q in [(8.5,42.5),(8.5,45.5),(5.5,48),(5.5,40)]],'#F3E8D4',slate,1.6)
        stairs(-2.5,40,5.5,48,20,True);pad(-8.5,37,-2.5,51)
        for y in (39.82,48.18):
            L([(-2.5,y),(5.5,y)],slate,3)
            for j in range(6):circ(*xy(5.5-j*1.6,y),.155*S,paper,ink,1)
        for y in (37,51):L([(-8.5,y),(-2.5,y)],ink,3)
        for a,b in [(37,39.75),(48.25,51)]:L([(-2.5,a),(-2.5,b)],ink,3)
        R(-12.5,37,-8.5,51,'#EDE1CC',wood,2)
        R(-12.5,42,-8.5,46,'#FBF6E9',wood,1.2)
        for y in (37.28,41.7,46.3,50.72):
            L([(-12.5,y),(-8.5,y)],wood,2)
            for x in (-12.19,-8.81):circ(*xy(x,y),S*.23,wood)
        L([(-8.5,42),(-8.5,46)],rust,5)
        for u,c in [(-4.5,rust),(4.5,blue)]:
            R(-11.25,u+42.5,-8.75,u+45.5,'#D5C2A7',wood,1.5)
            circ(*xy(-10,u+44.0),S*.96,c,paper,1.8)
        for a in [(.9,37.5,1.45),(2.2,50.4,1.55),(-4,52.5,1.3),(-6.2,35.8,1.35),(7,50.8,1.2)]:
            pine(*a)
        zone(-8,40,-3,48)
    layer('base')
def visible(x,y,u,v):
    a,b=xy(x,y);j,k=xy(u,v);l,t,w,h=box
    return min(a,j)<l+w and max(a,j)>l and min(b,k)<t+h and max(b,k)>t
def pin(pt,n):
    layer('path');key(*xy(*pt),str(n));layer('base')
def tag(p,s,sz=16,c=ink,bg=paper):
    layer('tags');label(*xy(*p),s,sz,c,bg);layer('base')
def lead(p,q,s,a='l',c=ink,z=16):
    layer('tags')
    x,y=xy(*p);u,v=q
    sign=1 if a=='l' else -1
    ln([(x,y),(u-sign*17,v),(u,v)],c,1.25);circ(x,y,3,c)
    w=fm.stringWidth(s,'b',z)
    rect(min(u,u+sign*(w+14)),v-z*.5-5,w+14,z+10,paper,None,1,2)
    txt(u+sign*7,v+z*.36,s,z,c,'b',a);layer('base')
def dim(p,q,s):
    layer('measure');dimxy(xy(*p),xy(*q),s);layer('base')
def miniTop(y,title,extra):
    ln([(1156,y),(1629,y)],thin,1.5)
    txt(1157,y+35,title,21,teal,'b');txt(1628,y+35,extra,15,slate,'b','r')
def status(y,s):
    label(1391,y,s,16,teal,'#E4ECE5')
def flow(ps,w=3.25):
    # Round the travelled line inside the landing, keeping the treads straight.
    for _ in range(3):
        ps=[ps[0]]+[(a*k+b*(1-k),c*k+d*(1-k)) for (a,c),(b,d) in zip(ps,ps[1:]) for k in (.75,.25)]+[ps[-1]]
    # Retain one sufficiently long terminal segment for the arrow tip.
    route(ps,w)
def overview():
    frame(0,'从半山亭到文殊寺','三景总平面与上山标高','总图  1 : 250     /     北向在右')
    plane(0);scenery()
    flow([(1.2,3.4),(1.2,1.1),(-1.5,-1),(2.7,-1),(6,1.5),(6,6),(6,10),(5.3,12)],3.4)
    flow([(5.3,12),(4.15,14),(4.35,16),(5.15,18),(5.85,20),(6,21),(6,26.5)],3.4)
    flow([(6,26.5),(6,28.15),(8.6,31),(12.8,34),(14,35.6),(14,40.8),(14,43.9),(12.5,44),(8,44)],3.4)
    route([(8,44),(-3.9,44)],3.4)
    route([(-4.5,44),(-12,44)],3.4)
    for p in [(7.4,32.5),(10,33.4)]:target(*p,r=6)
    for p,n in [((5.3,12),1),((5.55,19),2),((9,31.5),3),((14,43.6),4),((8,44),5),((-5.5,44),6)]:pin(p,n)
    tag((-4.8,0),'A   半山酒亭',17)
    tag((-2.65,.2),'±0.00',14,sub)
    tag((4.3,31.65),'B   盘山石台',16)
    tag((11.95,29.1),'+3.00',14,sub)
    tag((-10.6,44),'门',16,wood)
    lead((7.5,44.6),(997,579),'深 3 m','l',teal,15)
    lead((-10,39.5),(768,246),'C   文殊寺山门','r',ink,19)
    lead((-6.8,38.5),(768,303),'月台  +9.00','r',teal,16)
    lead((4.7,38.2),(650,447),'连续遮挡岩脊','r',slate,17)
    lead((6,8),(350,701),'亭右上行','r',teal)
    lead((4.25,13.7),(399,476),'樵夫下山','r',teal)
    lead((5.7,20.4),(565,689),'窄处 2.5 m','l',teal)
    lead((9.98,33.45),(759,763),'两僧拦路','r',rust)
    tag((14,17.6),'顺山路向北  →',15,teal)
    tag((-9.4,1.8),'山下河谷',18,blue,'#E4EFF0')
    tag((11.4,47.3),'+4.50',14,sub)
    tag((-5.3,-7.6),'来路',14,sub)
    tag((.6,18.1),'+1.50',14,sub)
    tag((7.8,39.1),'+6.00',14,sub)
    # Companion strip: light and sound along the path, in reading order.
    xx=72
    for i,(title,below,color) in enumerate([('酒亭晴光','河谷人声','#F8E8C6'),('松间漏光','樵夫迎面','#E9DFC5'),('山岩合拢','歌声在后','#C6D1BF'),('深檐背光','门闩落下','#49665F')]):
        x=xx+140*i
        rect(x,271,139,32,color)
        txt(x+69,293,title,16,paper if i==3 else ink,'b','m')
        txt(x+69,327,below,15,sub,'r','m')
    endplane(0)
    txt(51,834,'上山标高展开',22,ink,'b')
    txt(1093,834,'按路段展开  /  横向示意，竖向 1 m 一格',16,sub,'r','r')
    for j in range(10):ln([(118,1010-j*15),(1088,1010-j*15)],thin,.7)
    for j in (0,3,6,9):txt(104,1016-j*15,'%+.1f'%j,14,sub,'s','r')
    a=[(120,1010),(251,1010),(310,987.5),(452,987.5),(509,965),(653,965),(711,942.5),(764,942.5),(817,920),(860,920),(1000,875),(1086,875)]
    poly(a+[(1086,1020),(120,1020)],'#D5E5DB')
    ln(a,teal,3)
    for x,y,c in [(166,1010,'酒亭'),(365,987.5,'山歌渐远'),(564,965,'石台'),(736,942.5,'左转'),(838,920,'抬头'),(1040,875,'门前')]:
        circ(x,y,4.7,rust,white,1);txt(x,y-14,c,16,ink,'b','m')
    for x,y,c in [(280,1039,'10 级'),(480,1039,'10 级'),(684,1039,'10 级'),(788,1039,'10 级'),(931,1039,'20 级')]:txt(x,y,c,15,slate,'b','m')
    sidehead('沿路发生什么','由 A 走至 C')
    note(234,1,'先闻山歌，再见樵夫',['离亭上阶，身后仍有村镇的人声。','樵夫唱着山歌迎面下山。'])
    note(350,2,'路收窄，歌声落到身后',['松枝和山岩逐步挡住河谷。暖光变成','树影，再入山阴。途中不交战。'])
    note(466,3,'两僧在石台拦路',['踏上青石平地，山歌收尾。两僧出手，','打退后增援在同一处结阵。'])
    note(582,4,'绕岩左转',['沿右侧石阶上行，走过 1.5 m 平路，','贴内弯转向西。山门藏在岩后。'])
    note(698,5,'一抬头，僧人跑回寺里',['阶下只留 3 m 接道。抬头时门还开着，','众僧奔入门内，合上门扇，落闩。'])
    note(814,6,'门关了，金刚还在看他',['登上长阶，鲁智深仰头骂阵。醉眼一眨，','两尊泥塑在月台落地。'])
    verdict(940,'撞门后进入首院',['长阶下只留 3 m 接道，阶上月台 14 × 6 m。','寺内首院、香炉与大殿远景见第 6 页。'])
    legend(0)

def sceneA():
    frame(1,'半山酒亭','看见山下人家，留出亭前拳场','A   /   平面  1 : 125      ·      北向在上')
    plane(1);scenery()
    layer('sight')
    poly([xy(1.2,3.4),xy(-15,2.5),xy(-15,-5.9)],'#DCEBED',blue,1.1,(6,5))
    L([(-7,-4.6),(-7,6)],slate,3)
    cam((1.2,3.4),(-15,2.5),(-15,-5.9))
    for xx,yy in [(-12,1.65),(-13,-2.85),(-11.8,-3.15),(-14,-2.8)]:
        x,y=xy(xx,yy)
        for k in range(3):ln([(x-23,y+k*6),(x-10,y+k*6-3),(x+5,y+k*6),(x+20,y+k*6-1)],'#82AABB',1.1)
    layer('base')
    route([(1.2,3.4),(1.25,1.1),(-1.5,-1)],3.7)
    route([(-1.15,-1),(3,-1),(6,1),(6,6.4),(6,10),(5.4,11.8)],3.7)
    for pt,k in [((1.2,3.4),1),((-1.5,-1),2),((6,4),3)]:pin(pt,k)
    tag((-11.4,-.32),'谷口与村镇',18,blue)
    tag((-10.7,-1.63),'向西偏南俯看',15,blue)
    tag((-1,-2.85),'练拳净区  8 × 6',17,teal)
    tag((-3.1,4.35),'临崖侧',15,sub)
    tag((4.95,12.85),'接山歌段',16,teal)
    tag((-5,-9.86),'下山来路',16,sub)
    tag((-1.2,-8.2),'−1.50',15,sub)
    tag((-1.8,2.91),'±0.00',15,teal)
    lead((1.92,5.55),(488,324),'亭内三面坐凳','r',wood,17)
    lead((.05,1.6),(377,408),'虚线为挑檐','r',wood)
    lead((6.25,8.6),(865,300),'10 级　升至 +1.50','l',ink)
    lead((6,3.15),(872,489),'亭东留 3 m 净路')
    lead((-6.67,-3.45),(229,809),'低石坎','r',slate)
    lead((-5.05,-6.6),(247,893),'宽 3 m','r',slate)
    lead((2.6,-3.65),(829,829),'柱、凳均退到净区外')
    dim((-7,-5.55),(7.5,-5.55),'14.5 m')
    dim((10.8,-5),(10.8,6),'11 m')
    dim((0,7.52),(4,7.52),'4 m')
    dim((4.5,10.75),(7.5,10.75),'3 m')
    endplane(1)
    sidehead('A  /  起点与教学','地坪  ±0.00')
    row(228,'平台外包','14.5 × 11 m');row(274,'亭身占地','4 × 4 m');row(320,'拳场净空','8 × 6 m',teal)
    note(380,1,'开场就在亭中',['人物从西侧坐凳起身。透过亭柱看向','西南，桥、河、炊烟留在同一视线里。'])
    note(490,2,'下亭，耍两套拳',['从南侧出亭，走入净区。西侧低坎后','是落差，练拳范围距西缘至少 2.5 m。'])
    note(600,3,'沿亭右上山',['走到东侧再上阶。来路和去路分置','两角，避免从教学区一眼望穿山道。'])
    miniTop(695,'西侧视线剖面','通过坐凳，沿视线展开')
    # section looking out over the low western parapet
    poly([(1168,891),(1168,852),(1230,847),(1288,828),(1310,809),(1607,809),(1607,891)],'#DEDCCB',slate)
    rect(1307,797,11,13,slate);rect(1510,795,22,14,wood)
    rect(1538,752,6,57,wood)
    poly([(1477,753),(1540,732),(1600,753)],slate)
    circ(1518,777,6,rust);arrow([(1518,777),(1321,793),(1182,805)],blue,2,(6,4))
    txt(1174,785,'河谷',16,blue,'b');txt(1320,835,'矮坎 0.38 m',16,sub)
    txt(1517,835,'坐凳',16,wood,'b','m')
    txt(1171,877,'看向西南，避开近处松冠和西北山岩。',16,ink)
    verdict(940,'白盒检查',['检查从亭内到拳场的转身是否碰柱。','远景仅需覆盖开场镜头，近景保留实体。'])
    legend(1)
def sceneB():
    frame(2,'盘山石台','双僧与援僧先后上场','B   /   平面  1 : 125      ·      北向在上')
    plane(2);scenery()
    # ramp connections at both interfaces
    flow([(6,22.3),(6,27.8),(7.6,30),(9,31.25)])
    flow([(9.3,31.4),(12.9,34),(14,35.6),(14,40.4)])
    flow([(14,40.8),(14,44.0),(12.6,44.0),(8.5,44.0),(6,44.0)])
    cam((14,40.4),(13.05,45.2),(14.95,45.3))
    for p in [(7.4,32.5),(10,33.4)]:target(*p)
    layer('zones')
    for a,b in [((13.68,36.9),(11.4,33.4)),((14.23,36.8),(12.5,31.1))]:
        arrow([xy(*a),xy(*b)],teal,2.2,(5,4),9)
    layer('base')
    tag((8.5,34.95),'双僧',15,rust)
    tag((14.6,30.4),'增援方向',15,teal)
    for pt,k in [((6,27.5),1),((9,31.25),2),((14,44.0),3)]:pin(pt,k)
    tag((8.95,29.5),'群战净区  8 × 6',17,teal)
    tag((4.55,44.0),'往山门',16,teal)
    tag((3.48,30.95),'+3.00',14,sub)
    tag((6,46.3),'接长阶  +6.00',15,sub)
    tag((6,21.95),'来自山歌段',15,sub)
    tag((10.5,39.65),'弯内岩',15,paper,slate)
    lead((4.5,35.1),(244,530),'老松根盘','r',teal)
    lead((6,35.5),(331,454),'石灯','r',ochre)
    lead((1.1,32.55),(208,630),'封住西侧','r',slate)
    lead((14,44.0),(837,274),'转角 3 × 3 m  /  +4.50')
    lead((14.5,41.7),(842,332),'先走平路 1.5 m','l',teal)
    lead((14.6,39.55),(864,425),'向北上 10 级')
    lead((10,44.05),(613,181),'向西再上 10 级','l',slate)
    lead((7.45,25),(741,937),'入口  10 级  /  宽 3 m')
    lead((13.95,37.12),(895,530),'援僧由上方下阶')
    lead((5.8,37.45),(338,324),'挡住门楼','r',slate)
    dim((2,26.15),(16,26.15),'14 m')
    dim((19.1,27),(19.1,37),'10 m')
    dim((4.5,23.55),(7.5,23.55),'3 m')
    endplane(2)
    sidehead('B  /  包围与转向','地坪  +3.00')
    row(228,'平台外包','14 × 10 m');row(274,'群战净空','8 × 6 m',teal);row(320,'连续遮挡体顶标高','≥ +12.50')
    note(380,1,'两僧走到石台中央',['两僧从岩后走出。鲁智深踏上平地，','他们才拦住去路。山歌在身后收尾。'])
    note(490,2,'增援从右后方赶到',['两僧败退，援僧从上方下阶，在原地','合围。绿虚线只示来向，人数待定。'])
    note(600,3,'走上平地再转镜头',['登阶后直行 1.5 m。走上转角再左转，','沿下一段台阶向西，逐渐露出门楼。'])
    miniTop(694,'弯道视线复核','北向在上  /  局部放大')
    rect(1157,748,470,162,'#F0F2EA')
    rect(1188,768,389,50,'#F9F5E9',slate);rect(1527,818,50,80,'#F9F5E9',slate)
    rect(1413,818,114,80,'#9AABA2',slate)
    txt(1469,864,'弯内岩',16,ink,'b','m')
    arrow([(1552,890),(1552,793),(1469,793),(1210,793)],teal,3)
    arrow([(1568,842),(1527,828)],rust,2.3,(4,3))
    circ(1568,842,4,rust);txt(1367,786,'左转后向西',15,teal,'b','m')
    txt(1173,851,'内侧岩壁延长 1.5 m',16,rust,'b')
    txt(1173,879,'提前左看也挡住右檐',16,sub)
    verdict(940,'白盒检查',['两种视高下，阶梯 130 处采样均挡住了门楼。','末级外缘余量小，跟拍镜头先沿中线走。'])
    legend(2)
def sceneC():
    frame(3,'文殊寺山门','阶下见人关门，登顶才见战场','C   /   平面  1 : 125      ·      北向在右')
    plane(3);scenery()
    def g(u,v):return (5.5-v,44.0+u)
    def lab(u,v,s,*a):tag(g(u,v),s,*a)
    def d(u,v,U,V,s):dim(g(u,v),g(U,V),s)
    def ld(u,v,x,y,s,a='l',c=ink):lead(g(u,v),(x,y),s,a,c)
    R(-10.5,33,-10,37,'#DBCAA9',wood)
    R(-10.5,51,-10,55,'#DBCAA9',wood)
    R(-13.6,35.85,-7.4,52.15,None,wood,1.2,0,(6,4))
    stairs(8.5,42.5,12.5,45.5,10,True)
    pad(12.5,41,15.5,45.5)
    cam(g(0,-3.5),g(-6.9,14),g(6.9,14))
    flow([g(0,-8.9),g(0,-5),g(0,-2.5),g(0,1.35)])
    route([g(0,1.55),g(0,7.95),g(0,9.45)])
    route([g(0,9.9),g(0,14.65),g(0,17.8)])
    for u,col in [(-4.5,rust),(4.5,blue)]:
        x,y=loc(u,15.5)
        txt(x,y+6,'赤' if u<0 else '青',17,white,'b','m')
        layer('zones');a,b=loc(u,14.36),loc(u*.56,11.7)
        arrow([a,b],col,2.5,(5,4),10);target(*g(u*.56,11.7),col,11)
    for p,k in [((0,-2.5),1),((0,9.6),2),((0,14),3)]:pin(g(*p),k)
    lab(-2.8,-1.65,'+6.00',15,sub);lab(4.6,9.35,'+9.00',14,sub)
    lab(0,16.43,'入寺',15,wood)
    lab(0,-7.85,'从 B 左转',14,teal)
    # Early event, before the red/blue guardian positions become active.
    for u,v in [(-1.24,10.8),(0,12.25),(1.24,11.6)]:
        a=loc(u,v);b=loc(u*.65,14.95)
        arrow([a,b],ochre,2.3,(4,4),8)
        circ(*a,6,ochre,paper,1.7)
    ld(-1.24,10.8,285,443,'僧人退入门内','r',ochre)
    ld(-4.5,15.5,313,232,'闭口举拳 · 赭红','r',rust)
    ld(4.5,15.5,827,232,'石青 · 张口伸掌','l',blue)
    ld(-2.52,11.7,296,362,'左金刚落点','r',rust)
    ld(2.52,11.7,852,362,'右金刚落点','l',blue)
    ld(-4.17,4.4,252,620,'栏杆设在净宽外','r',slate)
    ld(-.2,-3.5,272,900,'抬头机位','r',blue)
    ld(1.6,14.02,855,287,'中门净宽 4 m')
    ld(1.68,-2.2,829,868,'阶前接道  深 3 m')
    ld(4.05,5.5,876,536,'20 级  /  升高 3 m')
    d(-7,7.25,7,7.25,'月台宽 14 m')
    d(-8.8,8,-8.8,14,'深 6 m')
    d(-4,-.48,4,-.48,'长阶净宽 8 m')
    d(8.6,0,8.6,8,'进深 8 m')
    endplane(3)
    sidehead('C  /  金刚战','月台  +9.00')
    row(228,'台面与门槛同高','14 × 6 m');row(274,'门前交手净空','8 × 5 m',teal);row(320,'净区距顶阶、门槛','各 0.5 m')
    note(380,1,'仰头，看见僧人跑回寺里',['门开着。褐点是长阶上方的僧人。','三人奔入，最后一人过槛再合门落闩。'])
    note(490,2,'登顶后，泥塑才动',['到达月台再骂阵。眨眼失焦后，两尊','金刚由两侧落下，中间留给鲁智深。'])
    note(600,3,'留出撞门中线',['金刚台座退在门槛之后。战斗结束，','从中门直入。门洞不放碰撞柱。'])
    miniTop(694,'沿中门轴线剖面','抬头机位  /  面向西')
    xx=lambda v:1265+v*13.3
    zz=lambda h:983-h*13.3
    pts=[(xx(-7),zz(4.5))]
    for j in range(10):pts.extend([(xx(-7+j*.4),zz(4.65+.15*j)),(xx(-7+(j+1)*.4),zz(4.65+.15*j))])
    pts.append((xx(0),zz(6)))
    for j in range(20):pts.extend([(xx(j*.4),zz(6+.15*(j+1))),(xx((j+1)*.4),zz(6+.15*(j+1)))])
    pts.extend([(xx(14),zz(9)),(xx(18),zz(9))])
    poly(pts+[(xx(18),931),(xx(-7),931)],'#D9DDCC',slate)
    rect(xx(14),zz(14.5),4,5.5*13.3,wood)
    rect(xx(17.75),zz(14.5),4,5.5*13.3,wood)
    poly([(xx(12.9),zz(14.5)),(xx(16),zz(17)),(xx(19.1),zz(14.5))],slate,ink)
    p=(xx(-3.5),zz(7.6));circ(*p,4,blue)
    ln([p,(xx(-3.5),zz(5.85))],blue,2.5)
    arrow([p,(xx(8),zz(9)),(xx(14),zz(9.73))],blue,1.6,(5,3),7)
    ln([p,(xx(16),zz(17))],blue,1.25,(5,3))
    txt(1168,819,'机位 +7.60',15,blue,'b')
    txt(1538,771,'脊 +17',15,ink,'b');txt(1538,799,'檐 +14.5',15,sub)
    for x,y,s in [(1160,870,'+6.00'),(1290,909,'长阶 8 m'),(1375,889,'月台 6 m'),(1492,886,'+9.00')]:txt(x,y,s,15,ink,'b')
    verdict(940,'白盒检查',['同一机位先看门内，再看关上的门。实机检查','全速上阶时，僧人能否在玩家赶到前落闩。'])
    legend(3)
if __name__=='__main__':
    import sys
    sys.modules['draw']=sys.modules[__name__]
    from checks import sheet
    overview();sceneA();sceneB();sceneC();sheet();write_book()
