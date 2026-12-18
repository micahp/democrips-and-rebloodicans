"""Optional browser smoke test; requires Python Playwright and installed Chromium.
Run from repo root: CHROMIUM=/path/to/chromium python tools/check-texas-browser.py
Uses a temporary database, controlled server clock and an ephemeral TCP port.
"""
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time
import urllib.request
from playwright.sync_api import sync_playwright

START=1797552000000
with tempfile.TemporaryDirectory() as tmp:
    clockpath=Path(tmp)/'clock'
    def clock(ms):
        clockpath.write_text(str(START+ms))
    clock(0)
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port=sock.getsockname()[1]
    base=f'http://127.0.0.1:{port}'
    code="""const fs=require('node:fs'),{createServer}=require('./server/http');
const [db,clock,port]=process.argv.slice(1);
createServer({dbFile:db,origin:'http://127.0.0.1:'+port,clock:()=>Number(fs.readFileSync(clock,'utf8')),electionTiming:{filing:1000,voting:1000,term:1000}}).listen(Number(port),'127.0.0.1');"""
    proc=subprocess.Popen(['node','-e',code,str(Path(tmp)/'account.db'),str(clockpath),str(port)])
    try:
        for _ in range(100):
            try:
                with urllib.request.urlopen(base+'/texas.html',timeout=1) as r:
                    if r.status==200: break
            except OSError: time.sleep(.05)
        else: raise RuntimeError('Server failed to start')
        with sync_playwright() as p:
            opts={'args':['--no-sandbox']}
            if os.environ.get('CHROMIUM'):opts['executable_path']=os.environ['CHROMIUM']
            browser=p.chromium.launch(**opts)
            pages=[]
            for name,party,portrait in [('Andre Brooks','Democrips','art1-111'),('Wade Ellis','Rebloodicans','art2-327'),('Elena Cruz','Independent','art2-416')]:
                context=browser.new_context(viewport={'width':393,'height':844},device_scale_factor=2)
                t=context.new_page();pages.append(t)
                t.goto(base+'/account.html#c='+portrait)
                t.locator('#name').fill(name);t.locator('#party').select_option(party)
                t.locator('#join').click();t.locator('#dismiss').click()
                t.goto(base+'/texas.html');t.get_by_role('heading',name='Texas governor').wait_for()
            for t,project in zip(pages,['night-bus','roads','shops']):
                t.locator('select').select_option(project)
                t.get_by_role('button',name='Register candidacy').click()
                t.get_by_text('Your candidacy is registered.').wait_for()
            clock(1000)
            for t in pages:
                t.get_by_role('button',name='Refresh').click()
                t.get_by_role('button',name='Select candidate').first.wait_for()
            for t,name in zip(pages,['Andre Brooks','Wade Ellis','Andre Brooks']):
                t.locator('article').filter(has_text=name).get_by_role('button',name='Select candidate').click()
                t.get_by_role('button',name='Cast ballot').click()
                t.get_by_text('Your ballot recorded ✓').wait_for()
            clock(2000)
            for t in pages:
                t.get_by_role('button',name='Refresh').click()
                t.get_by_role('heading',name='Andre Brooks wins Texas.').wait_for()
            pages[0].get_by_role('button',name='Fund Houston night buses').click()
            pages[0].get_by_text('$60,000',exact=True).wait_for()
            pages[1].get_by_role('button',name='Refresh').click()
            pages[1].get_by_role('button',name='Night bus shift · +$125').click()
            pages[1].get_by_text('$125 · 2/3 energy').wait_for()
            if os.environ.get('DR_SCREENSHOT_DIR'):
                out=Path(os.environ['DR_SCREENSHOT_DIR']);out.mkdir(parents=True,exist_ok=True)
                pages[0].screenshot(path=out/'texas-live-governor.png',full_page=True)
                pages[1].screenshot(path=out/'texas-live-citizen.png',full_page=True)
            browser.close()
            print('Three independent browser contexts passed: accounts, candidacies, ballots, result, treasury, unlocked job.')
    finally:
        proc.terminate()
        proc.wait(timeout=5)
