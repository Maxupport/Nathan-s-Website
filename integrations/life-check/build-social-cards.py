from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json
root=Path(__file__).resolve().parents[2]
data=json.loads((root/'integrations/life-check/social-card-copy.json').read_text())
font='/System/Library/Fonts/STHeiti Medium.ttc'
latin='/System/Library/Fonts/Supplemental/Arial.ttf'
dest=root/'public/life-check-social';dest.mkdir(parents=True,exist_ok=True)
for key,item in data.items():
 im=Image.new('RGB',(1200,630),'#020617');d=ImageDraw.Draw(im)
 for y in range(630):
  c=(2+int(y/630*8),6+int(y/630*9),23+int(y/630*14));d.line((0,y,1200,y),fill=c)
 d.arc((850,-230,1480,400),0,360,fill='#25344a',width=2)
 d.arc((920,-170,1420,330),0,360,fill='#7d4227',width=2)
 d.text((76,55),'Maxupport',font=ImageFont.truetype(latin,42),fill='white')
 d.text((310,67),'生涯擺渡人 Max',font=ImageFont.truetype(font,22),fill='#94a3b8')
 d.rounded_rectangle((76,150,360,190),radius=20,fill='#302019')
 d.text((94,156),'YOUR LIFE, AT YOUR PACE',font=ImageFont.truetype(latin,18),fill='#fdba74')
 d.text((690,70),'人生滿足度測驗',font=ImageFont.truetype(font,26),fill='#fdba74')
 title=item['title'];lines=[];line=''
 for ch in title:
  if d.textlength(line+ch,font=ImageFont.truetype(font,62))>1030:lines.append(line);line=''
  line+=ch
 lines.append(line)
 if key=='general':lines=['現在的生活','是你想要的嗎？']
 elif '，' in title:
  first,rest=title.split('，',1);lines=[first+'，',rest]
 for i,line in enumerate(lines):d.text((76,226+i*85),line,font=ImageFont.truetype(font,62),fill='#fff7ed')
 d.text((78,438),item['line'],font=ImageFont.truetype(font,28),fill='#cbd5e1')
 d.line((76,518,1124,518),fill='#334155',width=1)
 d.text((78,552),'3 分鐘，18 個日常情境。一起整理生活。',font=ImageFont.truetype(font,26),fill='#fdba74')
 d.text((880,557),'maxupport.space',font=ImageFont.truetype(latin,24),fill='#94a3b8')
 im.save(dest/(key+'.png'))
