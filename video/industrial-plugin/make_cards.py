from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import sys
import os
ROOT=Path(__file__).resolve().parent
out=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT / 'build'
out.mkdir(parents=True, exist_ok=True)
W,H=1280,720
regular=os.environ.get('INK_VIDEO_FONT', '/usr/share/fonts/ttf-dejavu/DejaVuSans.ttf'); bold=os.environ.get('INK_VIDEO_FONT_BOLD', '/usr/share/fonts/ttf-dejavu/DejaVuSans-Bold.ttf')
def font(n,b=False): return ImageFont.truetype(bold if b else regular,n)
def text(d,xy,s,n=24,c='#e5edf0',b=False): d.text(xy,s,font=font(n,b),fill=c)
def base():
 im=Image.new('RGB',(W,H),'#101a20');d=ImageDraw.Draw(im)
 for x in range(0,W,64): d.line((x,0,x,H),fill='#14242b')
 for y in range(0,H,64): d.line((0,y,W,y),fill='#14242b')
 d.rounded_rectangle((38,34,1242,686),radius=22,outline='#32454c',width=2)
 d.line((62,662,1218,662),fill='#3a4c50')
 return im,d
def footer(d,right):
 text(d,(65,671),'INKCOMMONS  /  THE DRAWING PLUGIN',13,'#9bafb4',True)
 box=d.textbbox((0,0),right,font=font(13));text(d,(1215-(box[2]-box[0]),671),right,13,'#9bafb4')
im,d=base();text(d,(72,70),'HANDWRITING  /  REPLAY',18,'#9de2d1',True);text(d,(70,108),'Capture every stroke',39,'#f5f7f1',True)
text(d,(73,162),'Replay an example with simulated pressure',20,'#b7c9cc');footer(d,'INKCOMMONS  •  SAMPLE');im.save(out/'replay-bg.png')
im,d=base();text(d,(75,86),'ONE EDITOR  /  MULTIPLE HOSTS',18,'#9de2d1',True);text(d,(73,145),'Ink in your notes',48,'#f5f7f1',True)
d.rounded_rectangle((75,260,605,470),radius=15,fill='#1d3037',outline='#40575e',width=2);text(d,(102,295),'Obsidian',31,'#f5f7f1',True);text(d,(102,352),'Plugin available',21,'#bbd5cf');text(d,(102,389),'Mermaid and image: prototype',16,'#a9bfc2')
d.rounded_rectangle((635,260,1165,470),radius=15,fill='#1d3037',outline='#40575e',width=2);text(d,(662,295),'Ardoisix',31,'#f5f7f1',True);text(d,(662,352),'Integration in progress',21,'#bbd5cf');text(d,(662,389),'Shared InkCommons editor',16,'#a9bfc2')
footer(d,'HOST STATUS  •  DEVELOPMENT PREVIEW');im.save(out/'hosts.png')
im,d=base();text(d,(72,87),'AN INDUSTRIAL USE CASE',18,'#9de2d1',True);text(d,(70,142),'Document',43,'#f5f7f1',True);text(d,(70,198),'the process',43,'#f5f7f1',True)
text(d,(72,289),'Sketch circuits and annotate',20,'#dbe6e7');text(d,(72,324),'plant images alongside a',20,'#dbe6e7');text(d,(72,359),'simulated operator station.',20,'#dbe6e7')
hero=Image.open(ROOT / 'assets/reactor-hero.png').convert('RGB').crop((0,0,1024,450));hero.thumbnail((710,340),Image.Resampling.LANCZOS)
d.rounded_rectangle((472,125,1205,493),radius=12,fill='#eef2f0');im.paste(hero,(484+(710-hero.width)//2,137+(340-hero.height)//2));text(d,(484,511),'ANYWIDGET INSTRUMENTS INDUSTRIAL  •  STATIC VIEW',14,'#afc2c5',True)
footer(d,'SEPARATE APPLICATIONS  •  NO LIVE LINK SHOWN');im.save(out/'industrial.png')
im,d=base();text(d,(75,120),'INKCOMMONS',20,'#9de2d1',True);text(d,(72,216),'Write. Draw.',58,'#f5f7f1',True);text(d,(72,296),'Explain.',58,'#f5f7f1',True)
text(d,(75,415),'Notes, schematics and visual thinking in one editor.',23,'#c6d4d7');footer(d,'CONCEPT PREVIEW  •  NOT PUBLISHED');im.save(out/'outro.png')
