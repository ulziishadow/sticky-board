# -*- coding: utf-8 -*-
from _common import sync_playwright, launch, BASE, OUT, FIX, tool, pdf_info  # noqa: F401
import json
O = OUT
res=[]
def ck(n,c): res.append(("OK " if c else "FAIL ")+n)
with sync_playwright() as p:
    b=launch(p)
    pg=b.new_page(viewport={"width":1440,"height":900}, device_scale_factor=2)
    errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(400)
    pg.mouse.click(700,500)
    pg.keyboard.press("Control+Alt+KeyP"); pg.wait_for_timeout(500)
    page=pg.locator("section.doc-page")
    ck("page created", page.count()==1)
    bb=page.bounding_box(); ratio=bb["height"]/bb["width"]
    ck(f"A4 ratio {ratio:.3f}", abs(ratio-297/210)<0.01)
    ck("editing + toolbar", pg.locator(".doc-toolbar").count()==1 and pg.evaluate("document.activeElement.classList.contains('doc-body')"))
    # write heading via style popup
    pg.locator(".doc-toolbar [aria-label='Хэв маяг']").click(); pg.locator(".tb-opt.opt-h1").click()
    pg.keyboard.type("Төслийн танилцуулга"); pg.keyboard.press("Enter")
    pg.locator(".doc-toolbar [aria-label='Хэв маяг']").click(); pg.locator(".tb-opt.opt-p").click()
    pg.keyboard.type("Энэ бол ")
    pg.keyboard.press("Control+KeyB"); pg.keyboard.type("чухал"); pg.keyboard.press("Control+KeyB")
    pg.keyboard.type(" өгүүлбэр."); pg.keyboard.press("Enter")
    pg.locator(".doc-toolbar [aria-label='Цэгтэй жагсаалт']").click()
    pg.keyboard.type("Нэгдүгээр"); pg.keyboard.press("Enter"); pg.keyboard.type("Хоёрдугаар"); pg.keyboard.press("Enter"); pg.keyboard.press("Enter")
    pg.keyboard.type("Голлуулсан мөр")
    pg.locator(".doc-toolbar [aria-label='Голлуулах']").click()
    ck("align button active", "on" in (pg.locator(".doc-toolbar [aria-label='Голлуулах']").get_attribute("class") or ""))
    # color
    pg.keyboard.press("Shift+Home")
    pg.locator(".doc-toolbar [aria-label='Бичгийн өнгө']").click(); pg.locator(".tb-pop .swatch").nth(5).click()
    pg.keyboard.press("End")
    body=page.locator(".doc-body")
    ck("h1", body.locator("h1").inner_text()=="Төслийн танилцуулга")
    ck("bold", body.locator("b, strong, span[style*='bold']").first.inner_text()=="чухал")
    ck("bullets", body.locator("ul li").count()==2)
    ck("still editing after toolbar clicks", pg.locator(".doc-toolbar").count()==1)
    ck("word count", "үг" in pg.locator(".tb-words").inner_text() and int(pg.locator(".tb-words").inner_text().split()[0])>=8)
    pg.screenshot(path=O+"doc_edit.png")
    pg.locator(".doc-toolbar .tb-done").click(); pg.wait_for_timeout(700)
    ck("done hides toolbar", pg.locator(".doc-toolbar").count()==0)
    html=pg.evaluate("Object.values(JSON.parse(localStorage.getItem('sticky-board')).docs)[0].html")
    ck("saved html", "<h1>" in html and "<ul>" in html and "script" not in html)
    # paste sanitization
    body.click(); pg.keyboard.press("Control+End")
    pg.evaluate("""() => { const el=document.activeElement; const dt=new DataTransfer(); dt.setData('text/html', '<p onclick="alert(1)">Хуулсан <a href="javascript:x">холбоос</a><img src=x onerror=alert(2)><script>alert(3)</script></p>');
      el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true})); }""")
    pg.wait_for_timeout(100)
    inner=body.inner_html()
    ck("paste sanitized", "Хуулсан" in inner and "холбоос" in inner and "onclick" not in inner and "<img" not in inner and "<script" not in inner and "<a " not in inner)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(600)
    # overflow indicator
    body.click(); pg.keyboard.press("Control+End")
    for i in range(45): pg.keyboard.press("Enter")
    pg.wait_for_timeout(100)
    ck("over one page adds 2nd sheet", page.locator(".doc-sheet").count()==2)
    for i in range(45): pg.keyboard.press("Backspace")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(600)
    ck("back to one sheet", page.locator(".doc-sheet").count()==1)
    # search finds doc, history, reload persists
    pg.keyboard.press("Control+KeyK"); pg.keyboard.type("танилцуулга"); pg.wait_for_timeout(150)
    ck("search finds doc", pg.locator(".search-hit").count()>=1); pg.keyboard.press("Escape"); pg.keyboard.press("Escape")
    pg.wait_for_timeout(500); pg.reload(); pg.wait_for_timeout(600)
    ck("persisted render", pg.locator("section.doc-page h1").inner_text()=="Төслийн танилцуулга")
    # drag by top margin
    hb=pg.locator(".doc-handle").bounding_box(); x0=pg.locator("section.doc-page").bounding_box()["x"]
    pg.mouse.move(hb["x"]+200,hb["y"]+20); pg.mouse.down(); pg.mouse.move(hb["x"]+320,hb["y"]+20,steps=5); pg.mouse.up(); pg.wait_for_timeout(100)
    ck("drag moves page", abs(pg.locator("section.doc-page").bounding_box()["x"]-x0-120)<3)
    # chat #doc
    c=pg.locator("#chat-input"); c.fill("#doc Гэрээний төсөл"); c.press("Enter"); pg.wait_for_timeout(500)
    ck("#doc creates titled page", pg.locator("section.doc-page").count()==2 and pg.locator("section.doc-page h1").nth(1).inner_text()=="Гэрээний төсөл")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    # hide & delete via menu → Done panel / undo
    p2=pg.locator("section.doc-page").nth(1); p2.hover(); p2.locator(".doc-handle [aria-label$='цэс']").click(); pg.get_by_role("menuitem", name="Устгах").click(); pg.wait_for_timeout(150)
    ck("delete page", pg.locator("section.doc-page").count()==1 and "Word хуудас устгагдлаа" in pg.locator(".toast").inner_text())
    pg.locator(".toast button").click(); pg.wait_for_timeout(200)
    ck("undo page", pg.locator("section.doc-page").count()==2)
    pg.keyboard.press("Control+Digit0"); pg.mouse.move(5,800); pg.wait_for_timeout(200)
    pg.evaluate("document.documentElement.dataset.theme='dark'"); pg.wait_for_timeout(200)
    pg.screenshot(path=O+"doc_dark.png")
    print("\n".join(res)); print("errors", errs)
    b.close()
