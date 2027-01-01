"""Screens of the game for the assistant (needs `playwright` and Chrome). First: cd client && npx vite --port 5199 --strictPort

  from shots import run, FOE
  run(['pc', 'ph', 'ipad'], lambda tag, page, js: (js(FOE % (120, 60)), page.screenshot(path=f'/tmp/{tag}.png')))

`js` runs a function body in the page: s = the Sea scene, w = the world, m = your ship.
Never use botOf(...)! for a captain's ship: a captain has no bot.
"""
import time

from playwright.sync_api import sync_playwright

CHROME = '/usr/bin/google-chrome'
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
SEA = "window.naval.scene.getScene('Sea')"
READY = '()=>{const s=window.naval&&' + SEA + ';return s&&s.sim&&s.sim.world&&s.sim.world.ships.length>3&&s.villageScreen}'
VIEWS = {'pc': ((1280, 720), False), 'ph': ((844, 390), True), 'ipad': ((1180, 820), True)}

# Puts a Spanish brigantine at (dx, dy) metres from you, both ready to fight.
FOE = ("w.fog=undefined;m.nation='england';m.shipClass='brigantine';m.hull=380;m.crew=80;m.sailLevel=.6;"
       "const f=w.ships.find(q=>q.id!==m.id&&!q.sunk&&q.team!==m.team)||w.ships.find(q=>q.id!==m.id);window.F=f.id;"
       "w.bots=w.bots.filter(b=>b.shipId!==f.id);"
       "Object.assign(f,{nation:'spain',shipClass:'brigantine',hull:380,crew:60,sailLevel:.6,sunk:false,struck:false,"
       "x:m.x+%d,y:m.y+%d,headingRad:m.headingRad,speed:5});")


def career(tag, fn, lang='ru', letters='1', url='http://localhost:5199/'):
    """A new career by the captain's rules, in a language (en, ru, fr) and a letter size (1, 2 = LARGE). fn(page, js); here js takes an EXPRESSION.
    Put the world right by js, wait a second or two, take the picture: a career saves itself, so every call is a new browser."""
    title = 'window.naval.scene.getScenes(true).find(x=>x.setState)'
    (w, h), touch = VIEWS[tag]
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=ARGS)
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=2 if touch else 1)
        c.add_init_script("localStorage.setItem('csg.lang','%s');localStorage.setItem('csg.letters','%s')" % (lang, letters))
        p = c.new_page()
        p.on('pageerror', lambda e: print('ERR', tag, e))
        p.goto(url)
        p.wait_for_function('()=>window.naval&&' + title, timeout=120000)
        time.sleep(2)
        p.evaluate("()=>{const t=%s;t.pending={career:'new'};t.begin('captain')}" % title)
        p.wait_for_function('()=>{try{return %s.sim.world.career?.upkeep}catch(e){return false}}' % SEA, timeout=120000)
        time.sleep(2)
        fn(p, lambda x: p.evaluate('()=>{const s=%s,w=s.sim.world,m=w.ships.find(q=>q.id===s.myId);return %s}' % (SEA, x)))
        b.close()


def run(tags, fn, init='', url='http://localhost:5199/?nosplash'):
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=ARGS)
        for tag in tags:
            (w, h), touch = VIEWS[tag]
            c = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=2 if touch else 1)
            if init:
                c.add_init_script(init)
            p = c.new_page()
            p.on('pageerror', lambda e, t=tag: print('ERR', t, e))
            p.goto(url)
            p.wait_for_function(READY, timeout=120000)
            time.sleep(3)
            fn(tag, p, lambda x, q=p: q.evaluate('()=>{const s=%s,w=s.sim.world,m=w.ships.find(q=>q.id===s.myId);%s}' % (SEA, x)))
            c.close()
        b.close()
