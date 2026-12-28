"""The same game under a clock of its own: 15 pictures on a PC, a phone and an iPad that are the same to the last pixel every time (AU2-9).
For a refactor of the scenes: run it on the code before and after, then compare.

  python3 tools/chat/pictures.py before 5199        # pictures out/before_pc_00_start.png ... (the page: npx vite --port 5199 in client/)
  python3 tools/chat/pictures.py --same before after

The page gets its time, its frames and its random numbers from this script, so nothing depends on the speed of the computer.
"""
import glob,os,sys,time
from playwright.sync_api import sync_playwright
import re
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.environ.get('PICTURES','out'); os.makedirs(OUT,exist_ok=True)
if sys.argv[1]=='--same':
    from PIL import Image,ImageChops
    a,b=sys.argv[2:4]; n=bad=0
    for f in sorted(glob.glob(f'{OUT}/{a}_*.png')):
        A,B=[Image.open(q).convert('RGB') for q in (f,f.replace(f'{OUT}/{a}_',f'{OUT}/{b}_'))]; w,h=A.size; n+=1
        for i in (A,B): i.paste((0,0,0),(w//2-110,h-14,w//2+110,h))  # the version of the game
        box=ImageChops.difference(A,B).getbbox()
        if box: bad+=1; print(os.path.basename(f),box)
    print(n,'pictures,',bad,'different'); sys.exit(1 if bad or not n else 0)
NAME=sys.argv[1]; PORT=sys.argv[2] if len(sys.argv)>2 else '5199'
src=open(HERE+'/play.py').read(); INIT=re.search(r'INIT="""(.*?)"""',src,re.S).group(1); FOE=re.search(r'FOE="(.*)"\n',src).group(1)
CLOCK="""(()=>{let t=1000;const q=new Map();let id=1;window.requestAnimationFrame=f=>{q.set(id,f);return id++};window.cancelAnimationFrame=i=>q.delete(i);performance.now=()=>t;const D0=1766900000000;Date.now=()=>D0+Math.floor(t);window.SETT=x=>{t=x};window.STEP=n=>{for(let i=0;i<n;i++){t+=1000/60;const l=[...q.values()];q.clear();for(const f of l)f(t)}};window.SEED=()=>{let sd=777;Math.random=()=>{sd=(sd+0x6D2B79F5)|0;let u=Math.imul(sd^(sd>>>15),1|sd);u=(u+Math.imul(u^(u>>>7),61|u))^u;return((u^(u>>>14))>>>0)/4294967296}}})();"""
def go(b,tag,size,touch):
    c=b.new_context(viewport={'width':size[0],'height':size[1]},has_touch=touch,is_mobile=touch); c.add_init_script(INIT+CLOCK); p=c.new_page(); p.on('pageerror',lambda e:print(tag,'ERR',e))
    p.goto(f'http://localhost:{PORT}/?nosplash')
    for _ in range(400):
        time.sleep(.1); 
        if p.evaluate("()=>{try{STEP(2);const s=S();return !!(s.sim&&s.sim.world.ships.length>3&&G('villageScreen')&&G('started'))}catch(e){return false}}"): break
    time.sleep(1)
    n=[0]
    def shot(what): p.screenshot(path=f'{OUT}/{NAME}_{tag}_{n[0]:02d}_{what}.png'); n[0]+=1
    p.evaluate("()=>{STEP(20);SETT(500000);SEED();CALL('restart');STEP(5);S().boardToast=null;S().pendingToast=null;SETT(500000);SEED();CALL('restart');S().sim.world.tick;STEP(300)}"); shot('start')
    p.evaluate("()=>{"+FOE%(150,40)+"STEP(120)}"); shot('foe')
    p.evaluate("()=>{const s=S(),w=s.sim.world,m=w.ships.find(q=>q.id===G('myId'));m.gold=300;w.daylight&&0;for(const side of ['port','starboard'])s.sim.queueCommand({type:'fire',shipId:m.id,side});STEP(40)}"); shot('volley'); p.evaluate("()=>STEP(60)"); shot('smoke')
    p.evaluate("()=>{G('chart').setOpen(true);STEP(30)}"); shot('chart'); p.evaluate("()=>{G('chart').setOpen(false);CALL('toggleGoals');STEP(30)}"); shot('goals'); p.evaluate("()=>{CALL('toggleGoals');CALL('toggleMessages');STEP(30)}"); shot('messages')
    p.evaluate("()=>{CALL('toggleMessages');CALL('toggleConsole');STEP(30)}"); shot('ship'); p.evaluate("()=>{CALL('toggleConsole');CALL('setPaused',true);STEP(10)}"); shot('pause'); p.evaluate("()=>{CALL('setPaused',false);STEP(10)}")
    p.evaluate("()=>{"+FOE%(0,16)+"m.speed=1;S().sim.queueCommand({type:'board',shipId:m.id,targetId:f.id});STEP(200)}"); shot('board')
    p.evaluate("()=>{S().sim.queueCommand({type:'boardLeave',shipId:G('myId')});SET('decisionPending',true);STEP(300);G('boardScreen').close();STEP(300)}"); shot('after')
    p.evaluate("()=>{S().panel.values.debugText=true;STEP(200)}"); shot('help'); p.evaluate("()=>{S().panel.values.debugText=false;CALL('endGame');STEP(100)}"); shot('end')
    p.evaluate("()=>{SETT(9000000);SEED();CALL('enterArena');STEP(600)}"); shot('arena'); p.evaluate("()=>{CALL('endGame');STEP(60)}"); shot('results')
    print(tag,n[0],p.evaluate("()=>[S().sim.world.tick,G('frameErrors'),S().sim.world.seed]")); c.close()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-networking'])
    go(b,'pc',(1280,720),False); go(b,'ph',(844,390),True); go(b,'ipad',(1180,820),True); b.close()
