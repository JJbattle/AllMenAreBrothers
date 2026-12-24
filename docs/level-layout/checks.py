from draw import *
import draw
from reportlab.lib.utils import ImageReader
from io import BytesIO
import base64
from views import panels,views

def sheet():
    frame(4,'从山歌到闭门','山路明暗与门前视线','A → C    /    白盒分镜')
    rect(1119,126,15,937,paper)
    frames=[
        ('山路渐窄，松阴渐深','节点 ②　／　山歌渐远','樵夫已经走过。近处仍见暖光，前路渐入松阴，给歌声留出余韵。'),
        ('两僧拦路','节点 ③　／　第一次交手','登上石台才遇双僧。增援也在此结阵，右侧石阶仍藏着山门。'),
        ('抬头，僧人往回跑','节点 ⑤　／　门开','鲁智深转出弯道，镜头落后一步。台沿遮住僧人的腿，仍看得见他们转身入寺。'),
        ('最后一人入内，落闩','节点 ⑤　／　门闭','门扇合拢，门闩落下。鲁智深继续登阶，走到月台上再骂金刚。')]
    for j,(data,(title,caption,subt)) in enumerate(zip(panels(),frames)):
        eye,_,fov,_ = views[j]
        pos='   /   '.join('%.2f'%v for v in eye)
        ang='%g°'%fov
        x=50+810*(j%2);y=142+(j//2)*461
        key(x+13,y+14,str(j+1),rust if j>=2 else teal,13)
        txt(x+41,y+22,title,23,ink,'b')
        txt(x+769,y+21,caption,17,teal,'b','r')
        Y=y+39
        pdf.drawImage(ImageReader(BytesIO(data)),x,H-Y-332,770,332)
        draw.svg.append('<image x="'+str(x)+'" y="'+str(Y)+'" width="770" height="332" preserveAspectRatio="none" xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="data:image/png;base64,'+base64.b64encode(data).decode()+'"/>')
        rect(x,Y,770,332,None,thin,1)
        txt(x,y+399,subt,17.4,ink)
        txt(x,y+428,'视点   X  /  Y  /  Z     '+pos+'   m',16,sub,'b')
        txt(x+768,y+428,'水平视场   '+ang,16,sub,'b','r')
    ln([(50,1070),(1630,1070)],ink,1.5)
    txt(51,1111,'四幅均为白盒透视投影。下排固定机位对照门扇开合。坐标原点在酒亭地坪，X 向东、Y 向北、Z 向上。',17,ink)
    txt(51,1156,'大闹五台山    /    关卡结构定稿     1.0',16,sub,'b')
    txt(550,1156,'光影、僧人数量与姿势仅作示意。镜头和动作衔接待实机验证。',16,sub)
    txt(1629,1156,'05    /    06',17,ink,'s','r')
    done()
