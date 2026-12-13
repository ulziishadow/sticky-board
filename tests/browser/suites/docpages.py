# -*- coding: utf-8 -*-
from _common import sync_playwright, launch, BASE, OUT, FIX, tool, pdf_info  # noqa: F401
import json, base64, subprocess, os
O = OUT
res=[]
def ck(n,c): res.append(("OK " if c else "FAIL ")+n)
def saved():
    return json.loads(pg.evaluate("localStorage.getItem('sticky-board')"))
with sync_playwright() as p:
    b=launch(p)
    ctx=b.new_context(viewport={"width":1440,"height":900}, device_scale_factor=2, accept_downloads=True)
    pg=ctx.new_page()
    errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(400)
    pg.mouse.click(700,500)
    pg.mouse.move(720,880); pg.keyboard.press("Control+Alt+KeyP"); pg.wait_for_timeout(500)
    page=pg.locator("section.doc-page"); body=page.locator(".doc-body")
    ck("template chips on empty page (3 + Загварууд…)", page.locator(".doc-templates button").count()==4 and page.locator(".doc-templates button.tpl-more").count()==1)
    pg.screenshot(path=O+"empty.png")
    page.locator(".doc-templates button", has_text="Тайлан").click(); pg.wait_for_timeout(200)
    ck("report template applied", body.locator("h1").inner_text()=="Тайлангийн гарчиг" and body.locator("table tr").count()==4)
    ck("chips gone", page.locator(".doc-templates").count()==0)
    ck("still editing", pg.locator(".doc-toolbar").count()==1)
    pg.set_viewport_size({"width":1280,"height":800}); pg.wait_for_timeout(100)
    ck(f"toolbar one row at 1280 (h={pg.locator('.doc-toolbar').bounding_box()['height']:.0f})", pg.locator(".doc-toolbar").bounding_box()["height"]<48)
    pg.set_viewport_size({"width":1440,"height":900}); pg.wait_for_timeout(100)
    tb=pg.locator(".doc-toolbar").bounding_box()
    ck(f"toolbar one row (h={tb['height']:.0f}, w={tb['width']:.0f})", tb["height"]<48)
    # --- table ops ---
    body.locator("table td").first.click()
    pg.keyboard.type("Шинжилгээ")
    pg.keyboard.press("Tab"); pg.keyboard.type("Дууссан")
    ck("tab moves to next cell", body.locator("table tr").nth(1).locator("td").nth(1).inner_text().strip()=="Дууссан")
    tbtn=pg.locator(".doc-toolbar [aria-label='Хүснэгт засах']")
    ck("table button knows cell", tbtn.count()==1)
    tbtn.click(); pg.locator(".tb-opt", has_text="Доор мөр нэмэх").click()
    ck("row added", body.locator("table").first.locator("tr").count()==5)
    pg.locator(".doc-toolbar [aria-label='Хүснэгт засах']").click(); pg.locator(".tb-opt", has_text="Баруун талд багана").click()
    ck("col added", body.locator("table").first.locator("tr").first.locator("th,td").count()==4)
    pg.locator(".doc-toolbar [aria-label='Хүснэгт засах']").click(); pg.locator(".tb-opt", has_text="Багана устгах").click()
    ck("col deleted", body.locator("table").first.locator("tr").first.locator("th,td").count()==3)
    # new table via grid picker at end
    body.locator("ol li").last.click(); pg.keyboard.press("End"); pg.keyboard.press("Enter"); pg.keyboard.press("Enter")
    pg.locator(".doc-toolbar [aria-label='Хүснэгт оруулах']").click()
    pg.locator(".grid-pick .gc[aria-label='2 × 3']").hover()
    ck("grid label", "2 мөр × 3 багана" in pg.locator(".grid-label").inner_text())
    pg.locator(".grid-pick .gc[aria-label='2 × 3']").click(); pg.wait_for_timeout(100)
    t2=body.locator("table").nth(1)
    ck("grid inserts 2x3 table", t2.locator("tr").count()==2 and t2.locator("tr").first.locator("td").count()==3)
    pg.screenshot(path=O+"tables.png")
    # --- image paste ---
    png=base64.b64encode(open(FIX+"logo.png","rb").read()).decode()
    t2.locator("td").first.click()
    pg.evaluate("""async (b64) => { const bin=atob(b64); const u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
      const f=new File([u],'logo.png',{type:'image/png'}); const dt=new DataTransfer(); dt.items.add(f);
      document.activeElement.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true})); }""", png)
    pg.wait_for_timeout(500)
    ck("pasted image in cell", t2.locator("img[data-asset]").count()==1 and (t2.locator("img").get_attribute("src") or "").startswith("blob:"))
    # --- image via button (file chooser) ---
    pg.keyboard.press("Control+End")
    with pg.expect_file_chooser() as fc:
        pg.locator(".doc-toolbar [aria-label='Зураг оруулах']").click()
    fc.value.set_files(FIX+"photo.jpg"); pg.wait_for_timeout(700)
    ck("image button inserts", body.locator("img").count()==2 and (body.locator("img").nth(1).get_attribute("src") or "").startswith("blob:"))
    ck("editing restored after picker", pg.locator(".doc-toolbar").count()==1)
    pg.evaluate("document.querySelectorAll('.doc-body img')[1].dispatchEvent(new MouseEvent('click',{bubbles:true}))"); pg.wait_for_timeout(100)
    ck("image group shown", pg.locator(".img-group").count()==1 and "sel" in (body.locator("img").nth(1).get_attribute("class") or ""))
    pg.locator(".img-group button", has_text="50%").click(); pg.wait_for_timeout(100)
    ck("image resized", body.locator("img").nth(1).get_attribute("style")=="width: 50%;")
    ck(f"toolbar one row with image group (h={pg.locator('.doc-toolbar').bounding_box()['height']:.0f})", pg.locator(".doc-toolbar").bounding_box()["height"]<48)
    pg.set_viewport_size({"width":1280,"height":800}); pg.wait_for_timeout(100)
    ck(f"toolbar one row at 1280 w/ image (h={pg.locator('.doc-toolbar').bounding_box()['height']:.0f})", pg.locator(".doc-toolbar").bounding_box()["height"]<48)
    pg.screenshot(path=O+"image.png")
    pg.set_viewport_size({"width":1440,"height":900}); pg.wait_for_timeout(100)
    # --- multi pages ---
    pg.keyboard.press("Control+End"); pg.keyboard.press("Enter")
    for i in range(40):
        pg.keyboard.type(f"Мөр {i+1}: урт өгүүлбэр хуудаслалтыг шалгах зорилготой."); pg.keyboard.press("Enter")
    pg.wait_for_timeout(200)
    n=page.locator(".doc-sheet").count()
    ck(f"multi sheets ({n})", n>=2)
    ck("page numbers", page.locator(".doc-pno").first.inner_text()==f"1 / {n}")
    # no block straddles a page boundary
    bad=pg.evaluate("""() => { const body=document.querySelector('.doc-body'); const sec=body.closest('section'); const H=842, G=24, M=72;
       const out=[]; const units=[]; const walk=el=>{for(const c of el.children){ if(c.tagName==='UL'||c.tagName==='OL') walk(c); else units.push(c);}}; walk(body);
       const sr=sec.getBoundingClientRect(); const z=sr.width/sec.offsetWidth;
       for(const u of units){ const r=u.getBoundingClientRect(); const top=(r.top-sr.top)/z, bot=(r.bottom-sr.top)/z; const p=Math.floor(top/(H+G));
         if (top < p*(H+G)+M-1 || bot > p*(H+G)+H-M+1) out.push(u.tagName+':'+u.textContent.slice(0,20)+':'+top.toFixed(0)+'-'+bot.toFixed(0)); }
       return out; }""")
    ck(f"no straddling blocks {bad[:3]}", not bad)
    sec=page.bounding_box()
    pg.keyboard.press("Escape"); pg.wait_for_timeout(700)
    pg.keyboard.press("Control+Digit0"); pg.wait_for_timeout(300)
    page.scroll_into_view_if_needed()
    pg.screenshot(path=O+"pages.png")
    d=list(saved()["docs"].values())[0]
    ck("saved html has asset refs, no src, no margin push", 'data-asset="' in d["html"] and "src=" not in d["html"] and "margin-top" not in d["html"])
    assets=json.loads(pg.evaluate("localStorage.getItem('sticky-board-assets')") or "{}")
    ck(f"assets stored ({len(assets)})", len(assets)==2)
    # --- export PDF (portrait, multi page) ---
    page.hover(); page.locator(".doc-handle [aria-label$='цэс']").click()
    with pg.expect_download(timeout=60000) as dl:
        pg.get_by_role("menuitem", name="PDF болгох…").click()
    path=O+"out.pdf"; dl.value.save_as(path)
    ck("pdf filename", dl.value.suggested_filename=="Тайлангийн гарчиг.pdf")
    info=pdf_info(path); pages=info["pages"]
    ck(f"pdf pages == sheets ({pages} vs {n})", pages==n)
    ck("pdf A4 portrait", round(info["w"])==595 and round(info["h"])==842)
    if tool("pdftoppm"): subprocess.run(["pdftoppm","-r","60","-png",path,O+"pdf"])
    pg.wait_for_timeout(500)
    ck("notice shown after save", "Хадгаллаа" in (pg.locator(".toast.notice").inner_text() if pg.locator(".toast.notice").count() else ""))
    # --- export DOCX ---
    page.hover(); page.locator(".doc-handle [aria-label$='цэс']").click()
    with pg.expect_download(timeout=60000) as dl:
        pg.get_by_role("menuitem", name="Word болгох…").click()
    dpath=O+"out.docx"; dl.value.save_as(dpath)
    ck("docx is zip", open(dpath,"rb").read(2)==b"PK")
    # --- landscape via toolbar ---
    body.click(); pg.wait_for_timeout(100)
    pg.locator(".doc-toolbar [aria-label='Файл']").click(); pg.locator(".tb-opt", has_text="Хэвтээ").click(); pg.wait_for_timeout(300)
    bb=page.bounding_box(); sheet=page.locator(".doc-sheet").first.bounding_box()
    ck(f"landscape sheet ratio {sheet['width']/sheet['height']:.3f}", abs(sheet["width"]/sheet["height"]-842/595)<0.01)
    ck("still editing after orient", pg.locator(".doc-toolbar").count()==1)
    pg.locator(".doc-toolbar [aria-label='Файл']").click()
    ck("landscape checked", "on" in pg.locator(".tb-opt.check", has_text="Хэвтээ").get_attribute("class"))
    with pg.expect_download(timeout=60000) as dl:
        pg.locator(".tb-opt", has_text="PDF болгож").click()
    lpath=O+"land.pdf"; dl.value.save_as(lpath)
    info=pdf_info(lpath)
    ck("landscape pdf 842x595", round(info["w"])==842 and round(info["h"])==595)
    lpages=info["pages"]
    ck(f"landscape pdf pages == sheets ({lpages} vs {page.locator('.doc-sheet').count()})", lpages==page.locator(".doc-sheet").count())
    if tool("pdftoppm"): subprocess.run(["pdftoppm","-r","60","-f","1","-l","1","-png",lpath,O+"land"])
    body.click(); pg.locator(".doc-toolbar [aria-label='Файл']").click()
    with pg.expect_download(timeout=60000) as dl:
        pg.locator(".tb-opt", has_text="Word (.docx)").click()
    ldpath=O+"land.docx"; dl.value.save_as(ldpath)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(700)
    ck("orient saved", list(saved()["docs"].values())[0].get("orient")=="landscape")
    # --- reload persists images, tables ---
    pg.evaluate("""() => { const a=JSON.parse(localStorage.getItem('sticky-board-assets')); a['img-orphan1']=Object.values(a)[0]; localStorage.setItem('sticky-board-assets', JSON.stringify(a)); }""")
    pg.reload(); pg.wait_for_timeout(1200)
    imgs=pg.evaluate("Array.from(document.querySelectorAll('.doc-body img')).map(i=>[i.complete && i.naturalWidth>0, (i.getAttribute('src')||'').slice(0,15)])")
    ck(f"images render after reload {imgs}", len(imgs)==2 and all(x[0] for x in imgs) and all(x[1].startswith('blob:') for x in imgs))
    ck("landscape after reload", abs(pg.locator(".doc-sheet").first.bounding_box()["width"]/pg.locator(".doc-sheet").first.bounding_box()["height"]-842/595)<0.01)
    pg.wait_for_timeout(800)
    a2=json.loads(pg.evaluate("localStorage.getItem('sticky-board-assets')"))
    ck(f"orphan asset pruned ({list(a2)})", "img-orphan1" not in a2 and len(a2)==2)
    # dark theme look
    pg.evaluate("document.documentElement.dataset.theme='dark'"); pg.wait_for_timeout(200)
    pg.screenshot(path=O+"dark.png")
    ck("no page errors "+str(errs[:2]), not errs)
    b.close()
for r in res: print(r)
