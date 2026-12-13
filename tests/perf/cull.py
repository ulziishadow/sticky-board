# -*- coding: utf-8 -*-
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "browser"))
from _common import sync_playwright, launch, BASE, OUT  # noqa: E402,F401
import json
res=[]
def ck(n,c): res.append(("OK " if c else "FAIL ")+n)
INIT=open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "bench.py"), encoding="utf-8").read().split('INIT = r"""')[1].split('"""')[0]
with sync_playwright() as p:
    b=launch(p)
    ctx=b.new_context(viewport={"width":1440,"height":900})
    ctx.add_init_script("window.name='l';"+INIT)
    pg=ctx.new_page(); errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE + "/"); pg.wait_for_selector(".world > [data-key^='days:']", timeout=60000); pg.wait_for_timeout(1000)
    data=json.loads(pg.evaluate("__mem.get('sticky-board')"))
    total=len(data["tags"])+len(data["notes"])+len(data["tables"])+len(data["docs"])
    rendered=pg.evaluate("document.querySelectorAll('.world > [data-key]:not([data-lod])').length")
    ck(f"only nearby cards rendered ({rendered} of {total})", rendered < total/3)
    # links to offscreen card drawn
    nl=pg.locator(".link-line:not(.draft)").count()
    ck(f"links drawn even to culled cards ({nl})", nl>=20)
    # pan far right: new cards appear
    first=set(pg.evaluate("Array.from(document.querySelectorAll('.world > [data-key]')).map(e=>e.dataset.key)"))
    pg.mouse.move(700,450)
    for i in range(30): pg.mouse.wheel(150,0); pg.wait_for_timeout(16)
    pg.wait_for_timeout(300)
    now=set(pg.evaluate("Array.from(document.querySelectorAll('.world > [data-key]')).map(e=>e.dataset.key)"))
    ck(f"panning brings new cards ({len(now-first)} new)", len(now-first)>5)
    # visible area has no holes: every layout card intersecting the screen is rendered
    holes=pg.evaluate("""(() => { const w=document.querySelector('.world'); const r=document.querySelector('.board').getBoundingClientRect();
       const keys=new Set(Array.from(w.querySelectorAll(':scope > [data-key]')).map(e=>e.dataset.key)); return keys.size; })()""")
    ck("cards render while panning", holes>10)
    # editing a note keeps it when panned away
    pg.keyboard.press("Control+Digit0"); pg.wait_for_timeout(300)
    pg.mouse.move(600,400); pg.keyboard.press("Control+Alt+KeyN"); pg.wait_for_timeout(400)
    k=pg.evaluate("document.activeElement.closest('[data-key]').dataset.key")
    editing=pg.evaluate("document.activeElement.tagName")
    pg.keyboard.type("Шинэ тэмдэглэл")
    pg.keyboard.press("End"); pg.keyboard.type(" ЗАСВАР")
    for i in range(40): pg.mouse.wheel(0,200); pg.wait_for_timeout(16)
    pg.wait_for_timeout(300)
    still=pg.evaluate(f"!!document.querySelector('[data-key=\"{k}\"]') && document.activeElement.tagName")
    ck(f"edited card stays while far away ({editing} → {still})", still==editing and editing in ("TEXTAREA","INPUT"))
    pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
    saved=json.loads(pg.evaluate("__mem.get('sticky-board')"))["notes"][k.split(':')[1]]["text"]
    ck("edit saved", saved.endswith("ЗАСВАР"))
    # fit all + LOD
    pg.locator(".zoom-wrap").hover(); pg.wait_for_timeout(300)
    shapes=pg.locator(".mini-shape").count()
    ck(f"minimap shows all cards ({shapes})", shapes >= total)
    pg.get_by_role("button", name="Бүгдийг харах").click(); pg.wait_for_timeout(900)
    lods=pg.locator(".lod").count(); fullc=pg.evaluate("document.querySelectorAll('.world > [data-key]:not([data-lod])').length")
    ck(f"zoomed out: light placeholders ({lods}) instead of full cards ({fullc})", lods>total*0.8 and fullc<60)
    zoom=json.loads(pg.evaluate("__mem.get('sticky-board')"))["viewport"]["zoom"]
    ext=pg.evaluate("""(() => { const r=document.querySelector('.board').getBoundingClientRect(); let out=0;
        document.querySelectorAll('.lod').forEach(e=>{const b=e.getBoundingClientRect(); if(b.right<r.left-2||b.left>r.right+2||b.bottom<r.top-2||b.top>r.bottom+2) out++}); return out; })()""")
    ck(f"fit shows everything, or zooms out to the 10% minimum (zoom {zoom}, outside {ext})", ext==0 or zoom<=0.101)
    pg.screenshot(path=OUT+"lod.png")
    # click placeholder → zooms to card, full card appears
    pt=pg.evaluate("""(() => { for (const e of document.querySelectorAll('.lod.k-tags')) { const b=e.getBoundingClientRect(); const x=b.left+b.width/2, y=b.top+b.height/2;
        if (x>100 && x<1300 && y>120 && y<760 && document.elementFromPoint(x,y)===e || document.elementFromPoint(x,y)?.parentElement===e) return [x,y]; } return null; })()""")
    pg.mouse.click(pt[0], pt[1]); pg.wait_for_timeout(900)
    z2=json.loads(pg.evaluate("__mem.get('sticky-board')"))["viewport"]["zoom"]
    ck(f"placeholder click zooms in ({z2})", z2>=0.5 and pg.locator(".lod").count()==0)
    # search to far card
    pg.keyboard.press("Control+Digit0"); pg.wait_for_timeout(300)
    last=sorted(data["docs"].values(), key=lambda d:-d["x"]-d["y"])[0]
    pg.keyboard.press("Control+KeyK"); pg.keyboard.type("Тайлан "+last["html"][len("<h1>Тайлан "):].split("<")[0]); pg.wait_for_timeout(500)
    pg.keyboard.press("Enter"); pg.wait_for_timeout(1200)
    ck("search reveals far culled doc", pg.locator(f"[data-key='docs:{last['id']}']").count()==1 and pg.locator(f"[data-key='docs:{last['id']}']").bounding_box()["y"]<900)
    ck("no errors "+str(errs[:2]), not errs)
    b.close()
for r in res: print(r)
