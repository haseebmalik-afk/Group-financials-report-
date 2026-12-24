#!/usr/bin/env python3
"""Serves the repo on localhost:8765 and screenshots each page in fixture mode (Chrome via Playwright)."""
import subprocess,sys,time,os,json
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv=subprocess.Popen([sys.executable,"-m","http.server","8765","--bind","127.0.0.1"],cwd=R,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(0.8)
try:
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        pg=b.new_page(viewport={"width":1440,"height":1000})
        errs=[];pg.on("console",lambda m: errs.append(m.text) if m.type=="error" else None);pg.on("pageerror",lambda e: errs.append("PAGEERROR "+str(e)))
        pg.goto("http://127.0.0.1:8765/index.html?fixture=1",wait_until="networkidle");pg.wait_for_timeout(1500)
        os.makedirs(f"{R}/test/shots",exist_ok=True)
        for h in ["key","pnl","cash","sc","vc","loans","fin"]:
            pg.evaluate(f"document.querySelector('.nav a[href=\"#{h}\"]').click()");pg.wait_for_timeout(600)
            pg.screenshot(path=f"{R}/test/shots/{h}.png",full_page=True)
        print("console errors:",errs)
        pg.evaluate("document.querySelector('.nav a[href=\"#pnl\"]').click()");pg.wait_for_timeout(300)
        pg.select_option("select[data-year]","2027");pg.wait_for_timeout(600);pg.screenshot(path=f"{R}/test/shots/pnl2027.png",full_page=True)
        pg.select_option("select[data-year]","2026");pg.evaluate("document.querySelector('[data-pview=\"target\"]').click()");pg.wait_for_timeout(600);pg.screenshot(path=f"{R}/test/shots/pnlvar.png",full_page=True)
        pg.evaluate("document.querySelector('.nav a[href=\"#cash\"]').click()");pg.evaluate("document.querySelector('[data-cent=\"moon\"]').click()");pg.wait_for_timeout(600);pg.screenshot(path=f"{R}/test/shots/cash_moon.png",full_page=True)
        pg.select_option("select[data-year]","2027");pg.wait_for_timeout(600);pg.screenshot(path=f"{R}/test/shots/cash2027.png",full_page=True)
        pg.evaluate("document.querySelector('.nav a[href=\"#key\"]').click()");pg.wait_for_timeout(600);pg.screenshot(path=f"{R}/test/shots/key2027.png",full_page=True);pg.select_option("select[data-year]","2026");pg.wait_for_timeout(400)
        state=pg.evaluate("({checks:window.CHECKS&&window.CHECKS.checks.map(c=>[c.name,c.pass]),m:['group','cpx','moon'].map(k=>{const m=window.R.entities[k].m2026;return [k,m.cash,m.burn,m.burnMonths,m.runwayText,m.financingRemoved,m.decClose]})})")
        print(json.dumps(state,indent=1));print("console errors:",errs)
        b.close()
finally:
    srv.terminate()
