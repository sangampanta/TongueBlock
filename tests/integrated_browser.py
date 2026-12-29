"""© 2026 Sangam Panta · CC BY-NC-SA 4.0. Disposable Chromium, loopback only."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import threading,tempfile,shutil,json,sys
web=Path(__file__).resolve().parents[1]/'Webpage'
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args): super().__init__(*args,directory=str(web))
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:%d/'%server.server_port
errors=[]
def page(width,offline=False):
 p=b.new_page(viewport=dict(width=width,height=850),service_workers='block',offline=offline)
 p.context.route('**/*',lambda r:r.continue_() if r.request.url.startswith((url,'file:','blob:','data:')) else r.abort())
 p.add_init_script("Object.defineProperty(window,'speechSynthesis',{value:undefined})")
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_default_timeout(45000)
 return p
def load(p,src):
 if src.startswith("file:"):
  # Managed Chromium may block file navigation. Replay only the downloaded bytes.
  path=Path(src[7:])
  src=url+'isolated/'+path.name
  p.route(src,lambda r:r.fulfill(path=path,content_type='text/html; charset=utf-8'))
  assert not p.evaluate('navigator.onLine')
 p.goto(src)
def ready(p,n):
 p.wait_for_function('window.COURSE_DATA?.languages.length === '+str(n))
def lesson(p,k,n):
 ready(p,n)
 if n>1:
  p.click('.speaker-toggle')
  p.click('[data-speaker-lang="'+k[:2]+'"]')
  assert p.evaluate("s=>COURSE_DATA.languages.filter(c=>c.from===s).length",k[:2])==5
 p.click('[data-course-id="'+k+'"]')
 p.click('[data-journey-action="browse"]')
 p.click('[data-level-id="foundation_blocks"]')
 if p.locator('#tabRoadmap:visible').count():p.click('#tabRoadmap')
 d=p.evaluate("k=>COURSE_DATA.languages.find(o=>o.id===k).levels[0].days.find(d=>d.prompts.length)",k)
 panel=p.locator('.stage-accordion').first
 if 'open' not in panel.get_attribute('class').split():panel.locator('.stage-header').click()
 panel.locator('.dt').filter(has_text=d['title']).first.click()
 p.locator('.building-block').filter(has_text=d['prompts'][0]['ans']).first.wait_for()
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 state="JSON.parse(localStorage['tongueblock.v2']).lastActiveByLang['"+k+"']"
 assert p.evaluate(state)['day']==1
 if n==30:
  p.eval_on_selector('#homeBtn','b=>b.click()')
 else:
  p.reload();ready(p,n)
  assert p.evaluate(state)['day']==1
def save(p,selector,visible=True):
 with p.expect_download() as event:
  if visible:p.click(selector)
  else:p.eval_on_selector(selector,'b=>b.click()')
 dl=event.value
 dest=Path(tmp)/dl.suggested_filename
 dl.save_as(dest);dl.delete()
 return dest
with sync_playwright() as pw,tempfile.TemporaryDirectory() as tmp:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
 home=page(1280);home.goto(url);ready(home,30)
 pairs=home.evaluate('COURSE_DATA.languages.map(l=>l.id)')
 assert len(set(pairs))==30
 home.click('#downloadLandingBtn')
 full=save(home,'#dlFullBtn')
 assert full.read_bytes()==(web/full.name).read_bytes()
 online=page(390);online.goto(url)
 offline=page(1280,True);load(offline,full.as_uri())
 for i,k in enumerate(sys.argv[1:] or pairs):
  print(k,flush=True)
  if not home.is_visible('#downloadModal'):home.click('#downloadLandingBtn')
  f=save(home,'[data-dl-file][data-course="'+k+'"]')
  assert f.read_bytes()==(web/'standalone'/f.name).read_bytes()
  p=page(390 if i%2 else 1280,True)
  load(p,f.as_uri());lesson(p,k,1);p.context.close()
  lesson(offline if i%2 else online,k,30)
 for p in [online,offline]:
  p.reload();ready(p,30)
  assert p.evaluate("Object.keys(JSON.parse(localStorage['tongueblock.v2']).lastActiveByLang).length")>=len(sys.argv[1:] or pairs)//2
  p.context.close()
 home.context.close()
 p=page(390,True);load(p,full.as_uri());lesson(p,'ne-et',30)
 backup=save(p,'#downloadProgressBtn',False)
 assert json.loads(backup.read_text())['state']['lastActiveByLang']['ne-et']['day']==1
 p.set_input_files('#progressFileInput',backup)
 p.wait_for_function("document.getElementById('restoreDataArea').value.length>0")
 p.eval_on_selector('#applyRestoreBtn','b=>b.click()')
 assert p.evaluate("JSON.parse(localStorage['tongueblock.v2']).lastActiveByLang['ne-et'].day")==1
 assert p.evaluate("MilestoneCards.open({kind:'lesson',title:'Offline test'})")
 assert save(p,'#milestoneDownloadBtn').read_bytes().startswith(b'\x89PNG')
 for selector,n in [('#dlFullBtn',30),('[data-dl-file][data-course="ne-et"]',1)]:
  f=save(p,selector,False)
  q=page(390,True);load(q,f.as_uri());ready(q,n)
  assert q.evaluate("COURSE_DATA.languages.some(c=>c.id==='ne-et')")
  q.context.close()
 assert not errors, errors[:3]
 print('PASS',flush=True)
 b.close()
