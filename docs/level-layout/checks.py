from draw import *
import draw
from reportlab.lib.utils import ImageReader
from io import BytesIO
import base64
from views import panels

def sheet():
    frame(4,'转过山岩，走上月台','白盒视线复核','B → C    /    四处白盒视点')
    rect(1119,126,15,937,paper)
    frames=[
        ('石台入口','东北向看上山口','人从左前方踏上石台。树、灯靠左，下一段石阶在右侧。','7.00   /   28.70   /   4.65','99°'),
        ('同一位置提前左望','贴外侧朝左看','左图能看到檐角和石栏。右图将转角向前移 1.5 m，山门被岩壁挡住。','15.32   /   40.18   /   6.00','37.2°'),
        ('出弯后的阶下坪','朝西仰看','月台前沿挡住台面。站在这里能看清门、两尊金刚和整段长阶。','6.80   /   44.00   /   7.45','78°'),
        ('登顶第一步','朝西看门洞','走上顶阶后，门前平地展开。两侧色块为金刚占位，中央留给撞门。','−7.70   /   44.00   /   10.65','102°')]
    for j,(data,(title,caption,subt,pos,ang)) in enumerate(zip(panels(),frames)):
        x=50+810*(j%2);y=142+(j//2)*461
        key(x+13,y+14,str(j+1),rust if j==1 else teal,13)
        txt(x+41,y+22,title,23,ink,'b')
        txt(x+769,y+21,caption,17,teal,'b','r')
        Y=y+39
        pdf.drawImage(ImageReader(BytesIO(data)),x,H-Y-332,770,332)
        draw.svg.append('<image x="'+str(x)+'" y="'+str(Y)+'" width="770" height="332" preserveAspectRatio="none" href="data:image/png;base64,'+base64.b64encode(data).decode()+'"/>')
        rect(x,Y,770,332,None,thin,1)
        if j==1:
            label(x+70,Y+26,'原转角',16,paper,rust)
            label(x+478,Y+26,'延长 1.5 m',16,paper,teal)
        txt(x,y+399,subt,17.4,ink)
        txt(x,y+428,'视点   X  /  Y  /  Z     '+pos+'   m',16,sub,'b')
        txt(x+768,y+428,'水平视场   '+ang,16,sub,'b','r')
    ln([(50,1070),(1630,1070)],ink,1.5)
    txt(51,1111,'同一模型透视投影，按表面深度判断遮挡。坐标以酒亭地坪为基准，X 向东、Y 向北、Z 向上。视场随图调整，尚未实机走查。',17,ink)
    txt(51,1156,'大闹五台山    /    关卡结构试排     0.1',16,sub,'b')
    txt(550,1156,'用于检查转弯和高差。树冠、山石和塑像仅示意体量。',16,sub)
    txt(1629,1156,'05    /    05',17,ink,'s','r')
    done()

