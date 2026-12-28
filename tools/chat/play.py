"""One long scripted game in Chrome, written down as states: for a refactor that must not change the game (AU2-4).

  python3 tools/chat/play.py 5199 before.txt [pc port village career arena phone ipad lan]   # 157 states with all the parts
  python3 tools/chat/play.py --same before.txt after.txt                                      # what differs, and the frame errors

The page: `npx vite --port 5199` in client/. The part `lan` needs a FRESH host each time (an empty --dir):
  npm run build && npx vite build --config vite.host.config.ts && node .host/lanHost.js --port 4199 --seed 5150 --bots 25 --dir <empty>
Math.random is seeded, so two runs of the same code give the same states.
"""
import sys,time,json,re
from playwright.sync_api import sync_playwright


def short(x,y):
    import difflib
    x,y=re.split(r'(?=,")',x or '-'),re.split(r'(?=,")',y or '-')
    return [''.join(x[i:j])[:110]+'  ->  '+''.join(y[k:l])[:160] for t,i,j,k,l in difflib.SequenceMatcher(None,x,y).get_opcodes() if t!='equal']

def states(f):
    d={}
    for line in open(f):
        k,_,v=line.rstrip().partition(': ')
        while k in d: k+="'"
        d[k]=v
    return d

if sys.argv[1]=='--same':
    a,b=states(sys.argv[2]),states(sys.argv[3]); n=0
    for k in list(a)+[x for x in b if x not in a]:
        if a.get(k)!=b.get(k): n+=1; print(k,*short(a.get(k),b.get(k)))
    bad=[k for k,v in b.items() if re.search(r'PAGEERROR|SCRIPT|EVAL|"err":\[[1-9]',k+v)]
    print(n,'different of',len(a),'; errors:',len(bad),*bad[:5]); sys.exit(1 if n or bad else 0)
PORT,OUT=sys.argv[1],sys.argv[2]; ONLY=sys.argv[3:]
CHROME='/usr/bin/google-chrome'; ARGS=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-networking']
INIT="""let sd=12345;Math.random=()=>{sd=(sd+0x6D2B79F5)|0;let t=Math.imul(sd^(sd>>>15),1|sd);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296};
window.S=()=>window.naval.scene.getScene('Sea');
window.G=(n)=>{const s=S();if(n in s&&typeof s[n]!=='undefined')return s[n];for(const k of Object.keys(s)){const o=s[k];if(o&&typeof o==='object'&&'sea' in o&&n in o)return typeof o[n]==='function'?o[n].bind(o):o[n]}return undefined};
window.CALL=(n,...a)=>{const s=S();if(typeof s[n]==='function')return s[n](...a);const f=G(n);return f(...a)};
window.SET=(n,v)=>{const s=S();if(n in s){s[n]=v;return}for(const k of Object.keys(s)){const o=s[k];if(o&&typeof o==='object'&&'sea' in o&&n in o){o[n]=v;return}}throw new Error('no '+n)};
window.CMDS=[];window.HOOK=()=>{const q=S().sim;if(q.__h)return;q.__h=1;const f=q.queueCommand.bind(q);q.queueCommand=(c)=>{CMDS.push(c.type+(c.side?':'+c.side:'')+(c.on!==undefined?':'+c.on:''));f(c)}};
window.STATE=()=>{HOOK();const w=[];const t=(n,m='isOpen')=>{const o=G(n);if(o&&o[m]&&o[m]())w.push(n)};
 for(const n of ['chart','ordersWindow','boardScreen','villageScreen','portCard','tavern','shipyard','governor','captainWindow','dice','incident','targetWindow','legendCard','legendStory','jobCard','mysticCard','touchMenu','controls'])t(n);
 for(const n of ['shipConsole','banner','pauseMenu','arenaResults'])t(n,'isShown');t('messages','windowOpen');t('roster','isExpanded');
 const p={};for(const n of ['paused','ended','started','arena','soloSpeed','fireMode','clickMode','side','choiceNote','timeScale','lanternsOn'])p[n]=G(n)??null;
 const m=S().sim.world.ships.find(q=>q.id===G('myId'));const c=[...new Set(CMDS)].sort();CMDS.length=0;
 return JSON.stringify({open:w,p,ship:m&&{c:m.shipClass,sunk:m.sunk,ammo:m.ammo??null,lit:m.lanterns??null},cmds:c,err:[G('frameErrors'),[...(G('frameErrorKinds')??[])]]})};"""
FOE="const s=S(),w=s.sim.world,m=w.ships.find(q=>q.id===G('myId'));w.fog=undefined;m.shipClass='brigantine';m.hull=380;m.crew=80;m.sailLevel=.3;const f=w.ships.find(q=>q.id!==m.id&&!q.sunk&&q.team!==m.team);window.F=f.id;w.bots=w.bots.filter(b=>b.shipId!==f.id);for(const q of w.ships)if(q!==m&&q!==f&&Math.hypot(q.x-m.x,q.y-m.y)<2500)q.x+=4000;Object.assign(f,{nation:'spain',shipClass:'brigantine',hull:380,crew:60,sailLevel:.3,sunk:false,struck:undefined,x:m.x+%d,y:m.y+%d,headingRad:m.headingRad,speed:1});"
log=[]
def note(tag,what,p):
    for _ in range(3):
        try: st=p.evaluate("()=>STATE()"); break
        except Exception as e: st='EVAL '+str(e)[:200]; time.sleep(1)
    log.append(f'{tag} {what}: {st}'); None
def ready(p): p.wait_for_function("()=>{try{const s=S();return s.sim&&s.sim.world.ships.length>3&&G('villageScreen')&&G('chart')}catch(e){return false}}",timeout=90000); time.sleep(3); p.evaluate("()=>{S().panel.askingCode;HOOK()}")
def run(b,tag,size,touch,url,fn):
    if ONLY and tag not in ONLY: return
    c=b.new_context(viewport={'width':size[0],'height':size[1]},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1); c.add_init_script(INIT); p=c.new_page()
    p.on('pageerror',lambda e:(log.append(f'{tag} PAGEERROR {e}'),print(log[-1])))
    p.goto(url)
    try: fn(tag,p)
    except Exception as e: log.append(f'{tag} SCRIPT {str(e)[:300]}'); print(log[-1])
    c.close()
def pc(tag,p):
    ready(p); note(tag,'start',p)
    k=lambda key,w=.7:(p.keyboard.press(key,delay=90),time.sleep(w),note(tag,'key '+key,p))
    for x in ['m','m','Tab','Tab','Shift+Tab','Shift+Tab','i','i','h','h','t','t','k','k','y','v','v','1','2','3','b','b','w','w','s','a','d','j','Escape','p','p','Escape','Escape','u','Escape','o','Escape','n','l','r','c','g']: k(x)
    p.evaluate("()=>{CALL('setPaused',true)}"); time.sleep(.5); note(tag,'pause',p); p.evaluate("()=>{CALL('setPaused',false)}")
    p.evaluate("()=>{"+FOE%(150,40)+"}"); time.sleep(3); note(tag,'foe',p)
    p.mouse.move(800,400); time.sleep(.5); p.mouse.click(800,400); time.sleep(1); note(tag,'click aim',p)
    p.mouse.dblclick(800,400); time.sleep(1); note(tag,'double click',p)
    p.mouse.click(700,300,button='right'); time.sleep(.7); note(tag,'right click',p)
    p.keyboard.down('Control'); p.mouse.click(300,200); p.keyboard.up('Control'); time.sleep(1); note(tag,'ctrl course',p)
    p.mouse.wheel(0,-300); time.sleep(.5); p.mouse.wheel(0,600); time.sleep(.5); note(tag,'wheel',p)
    for x in ['Space','q','e','f','5','6','0']: k(x)
    # boarding
    p.evaluate("()=>{SET('soloSpeed',1);SET('soloRun',1);"+FOE%(0,16)+"m.speed=1;S().sim.queueCommand({type:'board',shipId:m.id,targetId:f.id})}"); time.sleep(2.5); note(tag,'board',p)
    p.keyboard.press('1',delay=90); time.sleep(.5); p.keyboard.press('Enter',delay=90); time.sleep(9); note(tag,'wave',p)
    p.evaluate("()=>{const s=S(),w=s.sim.world;w.boardings=[];}"); time.sleep(6); note(tag,'after board',p)
def port(tag,p):
    ready(p)
    p.evaluate("()=>{const e=S().sim.world;const m=e.ships.find(q=>q.id===G('myId'));const P=G('portCard');window.PT=null}"); p.evaluate("async()=>{const {PORTS}=await import('/src/sim/port.ts').catch(()=>({}));window.PT=PORTS}")
    p.evaluate("()=>{const m=S().sim.world.ships.find(q=>q.id===G('myId'));if(PT){m.x=PT[0].x;m.y=PT[0].y}}"); time.sleep(2); note(tag,'in port',p)
    for what in ["openPortCard,0","openTavern,0","openShipyard,0","openCaptain","openDice","toggleGoals","toggleMessages","toggleConsole"]:
        n,*a=what.split(','); p.evaluate("([n,a])=>{const s=S(),w=s.sim.world,m=w.ships.find(q=>q.id===G('myId'));m.speed=0;CALL(n,...a.map(Number))}",[n,a]); time.sleep(1); note(tag,what,p)
        for _ in range(3): p.keyboard.press('Escape',delay=90); time.sleep(.5)
        note(tag,what+' esc',p); p.evaluate("()=>CALL('setPaused',false)")
def village(tag,p):
    ready(p)
    p.evaluate("()=>{const s=S(),w=s.sim.world,m=w.ships.find(q=>q.id===G('myId'));const v=w.villages.find(v=>v.owner==='locals')||w.villages[0];for(const q of w.ships)if(q.id!==m.id&&Math.hypot(q.x-v.pierX,q.y-v.pierY)<1500)q.x+=3000;m.shipClass='frigate';m.hull=600;Object.assign(m,{x:v.pierX,y:v.pierY,speed:0,sailLevel:0,crew:180});s.sim.queueCommand({type:'villageLand',shipId:m.id,villageId:v.id})}"); time.sleep(3); note(tag,'landed',p)
    p.evaluate("()=>{S().sim.queueCommand({type:'villageSiege',shipId:G('myId'),on:true});SET('decisionPending',true)}"); time.sleep(3); note(tag,'siege',p)
    for v in ('hidden','visible'): p.evaluate("(v)=>{Object.defineProperty(document,'visibilityState',{value:v,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}",v); time.sleep(.6)
    note(tag,'slept',p); p.reload(); ready(p); note(tag,'reloaded',p)
    p.evaluate("()=>CALL('endGame')"); time.sleep(2); note(tag,'ended',p)
def career(tag,p):
    p.wait_for_function("()=>window.naval&&window.naval.scene.getScenes(true).find(x=>x.setState)",timeout=60000); time.sleep(4)
    p.evaluate("()=>window.naval.scene.getScenes(true).find(x=>x.setState).sailCareer('new')"); ready(p); note(tag,'career',p)
    p.evaluate("()=>{S().sim.world.ships.find(q=>q.id===G('myId')).gold=777}"); time.sleep(5); p.evaluate("()=>CALL('endGame')"); time.sleep(6)
    log.append(f"{tag} kept: "+str(p.evaluate("()=>{const c=JSON.parse(localStorage.getItem('naval.career'));return [c.v,c.world.ships[0].gold,!!c.world.career]}"))); print(log[-1])
    p.wait_for_function("()=>window.naval&&window.naval.scene.getScenes(true).find(x=>x.setState)",timeout=60000); time.sleep(4)
    p.evaluate("()=>window.naval.scene.getScenes(true).find(x=>x.setState).sailCareer('go')"); ready(p); note(tag,'goes on',p); p.evaluate("()=>CALL('setPaused',false)"); time.sleep(1)
    p.evaluate("()=>{const w=S().sim.world,m=w.ships.find(q=>q.id===G('myId'));m.hull=0.001;m.wounds={leak:1};}"); time.sleep(3); note(tag,'sunk',p); p.keyboard.press('Enter',delay=90); time.sleep(3); note(tag,'enter',p)
def arena(tag,p):
    ready(p); p.evaluate("()=>CALL('enterArena')"); time.sleep(4); note(tag,'arena',p)
    k=lambda key,w=.7:(p.keyboard.press(key,delay=90),time.sleep(w),note(tag,'key '+key,p))
    for x in ['t','t','n','v','m','m','Escape','Escape']: k(x)
    p.mouse.move(400,300); p.mouse.down(); p.mouse.move(500,350,steps=5); p.mouse.up(); time.sleep(.5); note(tag,'drag',p)
    p.evaluate("()=>CALL('endGame')"); time.sleep(1); note(tag,'results',p); p.evaluate("()=>CALL('leaveArena')"); time.sleep(2); note(tag,'left',p)
def phone(tag,p):
    ready(p); note(tag,'start',p); t=lambda x,y,what,w=.9:(p.touchscreen.tap(x,y),time.sleep(w),note(tag,'tap '+what,p))
    W,H=p.viewport_size['width'],p.viewport_size['height']
    t(W*.6,H*.35,'sea'); t(W-110 if W>1000 else W-185,45,'menu'); t(W*.5,H*.5,'middle'); p.evaluate("()=>{for(const n of ['touchMenu'])G(n)?.close?.();G('chart').setOpen(false);CALL('setPaused',false)}"); time.sleep(.5)
    for n in ['map','goals','messages','port','ship','captain','pause','helm','log','orders','settings','dice','end']:
        if n=='end': continue
        p.evaluate("(n)=>{try{CALL('pickMenu',n)}catch(e){}}",n); time.sleep(.8); note(tag,'menu '+n,p)
        p.evaluate("()=>{for(let i=0;i<4;i++){const o=()=>JSON.parse(STATE()).open.length;if(o())CALL('onPauseKey')}CALL('setPaused',false)}"); time.sleep(.4)
    p.evaluate("()=>G('dice').close()"); p.evaluate("()=>{"+FOE%(130,30)+"}"); time.sleep(4); note(tag,'foe',p)
    for y in (.55,.7,.85): t(W*.9,H*y,f'right {y}')
    t(W*.12,H*.8,'left'); p.evaluate("()=>CALL('fireStick',true)"); time.sleep(1); note(tag,'stick volley',p); p.evaluate("()=>CALL('pressAction')"); time.sleep(1); note(tag,'action',p)
def lan(tag,p):
    p.wait_for_function("()=>{try{return document.body.innerText.includes('START')||G('lanReady')}catch(e){return false}}",timeout=60000); time.sleep(2)
    p.evaluate("()=>{const b=[...document.querySelectorAll('button')].find(b=>/START|SAIL/.test(b.textContent));b&&b.click()}"); time.sleep(6); note(tag,'joined',p)
    for x in ['m','m','w','k','p','p','Tab','Tab']: p.keyboard.press(x,delay=90); time.sleep(.7); note(tag,'key '+x,p)
    log.append(f'{tag} '+str(p.evaluate("()=>[!!G('lanReady'),G('lanClient')?.status,S().sim.world.tick>30]"))); print(log[-1])
    p.evaluate("()=>{G('lanClient').socket?.close?.();G('lanClient').ws?.close?.()}"); time.sleep(6); note(tag,'line lost',p); log.append(f'{tag} '+str(p.evaluate("()=>[!!G('lanReady'),G('lanClient')?.status]"))); print(log[-1])
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=CHROME,args=ARGS); u=f'http://localhost:{PORT}/'
    PC=(1280,720)
    run(b,'pc',PC,False,u+'?nosplash',pc); run(b,'port',PC,False,u+'?nosplash',port); run(b,'village',PC,False,u+'?nosplash',village); run(b,'career',PC,False,u,career); run(b,'arena',PC,False,u+'?nosplash',arena)
    run(b,'phone',(844,390),True,u+'?nosplash',phone); run(b,'ipad',(1180,820),True,u+'?nosplash',phone)
    if 'lan' in ONLY or not ONLY: run(b,'lan',PC,False,u+'?join=localhost:4199&name=ANNA',lan)
    b.close()
open(OUT,'w').write('\n'.join(log)+'\n')
