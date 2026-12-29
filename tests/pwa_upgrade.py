"""© 2026 Sangam Panta · CC BY-NC-SA 4.0. Pass a pristine release Webpage directory."""
import threading,sys,shutil
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
current=Path(__file__).resolve().parents[1]/'Webpage'
folder=Path(sys.argv[1]).resolve()
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args):super().__init__(*args,directory=str(folder))
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:%d/'%server.server_port
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
 p=b.new_page()
 p.set_default_timeout(90000)
 p.add_init_script("Object.defineProperty(window,'speechSynthesis',{value:undefined})")
 p.context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
 p.goto(url)
 p.wait_for_function("navigator.serviceWorker.controller && window.COURSE_DATA?.languages.length===11")
 p.wait_for_timeout(1800)
 print('release',p.evaluate('caches.keys()'),flush=True)
 p.evaluate("""() => {
  let done={},positions={};
  for(let c of COURSE_DATA.languages){
    let key=(c.id==='en-fi'?'fi':c.id)+'|foundation_blocks|1';
    done[key]={p:true,last:1};positions[key]=2
  }
  localStorage['tongueblock.v2']=JSON.stringify({lang:'fi',level:'foundation_blocks',day:1,done,positions,mode:'lego'})
 }""")
 folder=current
 p.evaluate('async()=>{await (await navigator.serviceWorker.ready).update()}')
 p.click('#updateNowBtn')
 p.wait_for_function('window.COURSE_DATA?.languages.length===30')
 p.wait_for_timeout(1500)
 keys=p.evaluate('caches.keys()')
 print('upgraded',keys,flush=True)
 assert len(keys)==1 and keys[0]!='tongueblock-v2026.12.0904'
 p.context.set_offline(True);p.context.unroute('**/*')
 p.reload();p.wait_for_function('window.COURSE_DATA?.languages.length===30')
 p.locator(".course-row").first.wait_for()
 with p.expect_download() as dl:p.eval_on_selector('#downloadProgressBtn','b=>b.click()')
 import json
 saved=json.loads(dl.value.path().read_text())['state']
 assert saved['mode']=='block'
 ids=p.evaluate('COURSE_DATA.languages.slice(0,11).map(c=>c.id)')
 for k in ids:
  key=k+'|foundation_blocks|1'
  assert saved['done'][key]['p'] and saved['positions'][key]==2,k
 print('PASS legacy migration and 11 saved courses offline')
 b.close()
