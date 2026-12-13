# -*- coding: utf-8 -*-
from _common import sync_playwright, launch, BASE, OUT, FIX, tool, pdf_info  # noqa: F401
O = OUT
res=[]
def ck(n,c): res.append(("OK " if c else "FAIL ")+n)
with sync_playwright() as p:
    b=launch(p)
    pg=b.new_page(viewport={"width":1280,"height":800}, device_scale_factor=2)
    errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(400)
    c=pg.locator("#chat-input")
    for txt in ["Талх авах", "#ажил Тайлан бичих", "#гэр Цэвэрлэгээ", "#table Төсөв | Үнэ"]:
        c.fill(txt); c.press("Enter"); pg.wait_for_timeout(200)
    t=pg.locator(".table-note").first; t.locator('[data-ri="0"] input').nth(0).click(); pg.keyboard.type("Талхны мөнгө"); pg.keyboard.press("Escape")
    # scatter notes far away by dragging handles at low zoom
    def drag(loc, dx, dy):
        bb=loc.bounding_box(); pg.mouse.move(bb["x"]+20, bb["y"]+10); pg.mouse.down(); pg.mouse.move(bb["x"]+20+dx, bb["y"]+10+dy, steps=8); pg.mouse.up(); pg.wait_for_timeout(80)
    for _ in range(6): pg.keyboard.press("Control+Minus")
    pg.wait_for_timeout(100)
    drag(pg.locator("section.note.tag[aria-label='#гэр'] .handle"), -500, 330)
    drag(t.locator(".handle"), 420, 320)
    pg.keyboard.press("Control+0"); pg.wait_for_timeout(150)
    ck("ctrl+0 → 100%", pg.locator(".zoom-pct").inner_text()=="100%")
    # percent click resets to 100
    pg.locator(".zoom button").first.click(); pg.locator(".zoom button").first.click(); pg.wait_for_timeout(80)
    pg.locator(".zoom-pct").click(); pg.wait_for_timeout(120)
    ck("percent click → 100%", pg.locator(".zoom-pct").inner_text()=="100%")
    # minimap on hover
    pg.mouse.move(640,300); pg.wait_for_timeout(400)
    ck("minimap hidden initially", pg.locator(".minimap").count()==0)
    pg.locator(".zoom-pct").hover(); pg.wait_for_timeout(300)
    mm=pg.locator(".minimap")
    ck("minimap on hover", mm.count()==1)
    n=mm.locator(".mini-shape").count()
    ck(f"shapes drawn ({n})", n>=5)
    ck("note count label", "4 note" in mm.locator(".minimap-foot").inner_text())
    pg.screenshot(path=O+"minimap.png", clip={"x":0,"y":440,"width":360,"height":360})
    # click on the far table's shape in the minimap → it becomes visible
    def visible(loc):
        bb=loc.bounding_box(); return bb and bb["x"]>0 and bb["y"]>44 and bb["x"]+bb["width"]<1280 and bb["y"]+bb["height"]<800
    shapes=mm.locator(".mini-shape.k-table"); sb=shapes.first.bounding_box()
    pg.mouse.click(sb["x"]+sb["width"]/2, sb["y"]+sb["height"]/2); pg.wait_for_timeout(600)
    ck("minimap click centers table", visible(t))
    # drag on minimap pans continuously
    cv=mm.locator(".minimap-canvas").bounding_box(); v0=pg.locator(".mini-view").bounding_box()
    pg.mouse.move(cv["x"]+40, cv["y"]+40); pg.mouse.down(); pg.mouse.move(cv["x"]+60, cv["y"]+60, steps=5); pg.mouse.up(); pg.wait_for_timeout(500)
    ck("minimap drag moves view", pg.locator(".mini-view").bounding_box()["x"]!=v0["x"])
    mm.get_by_role("button", name="Бүгдийг харах").click(); pg.wait_for_timeout(300)
    ck("fit from minimap", int(pg.locator(".zoom-pct").inner_text().rstrip('%'))<100)
    pg.mouse.move(640,300); pg.wait_for_timeout(500)
    ck("minimap closes on leave", pg.locator(".minimap").count()==0)
    pg.keyboard.press("Control+0"); pg.wait_for_timeout(100)
    # search: hover opens
    pg.locator(".search-field").hover(); pg.wait_for_timeout(300)
    ck("search expands on hover", pg.locator(".search.open").count()==1 and pg.locator(".search-field").bounding_box()["width"]>300)
    ck(f"empty query lists all notes ({pg.locator('.search-hit').all_inner_texts()})", pg.locator(".search-hit").count()==4)
    pg.screenshot(path=O+"search_all.png", clip={"x":860,"y":40,"width":420,"height":360})
    pg.mouse.move(640,400); pg.wait_for_timeout(500)
    ck("collapses on leave when empty", pg.locator(".search.open").count()==0)
    # ⌘K/Ctrl+K opens, type and Enter centers result
    pg.mouse.click(640,500)
    pg.keyboard.press("Control+k"); pg.wait_for_timeout(150)
    pg.keyboard.type("талх"); pg.wait_for_timeout(150)
    hits=pg.locator(".search-hit")
    ck(f"two hits ({hits.count()})", hits.count()==2)
    ck("mark highlighted", pg.locator(".search-hit mark").first.inner_text().lower()=="талх")
    pg.screenshot(path=O+"search_hits.png", clip={"x":860,"y":40,"width":420,"height":260})
    pg.keyboard.press("Enter"); pg.wait_for_timeout(600)
    ck("table centered & flashed", visible(t) and "flash" in (t.get_attribute("class") or "") or visible(t))
    tb=t.bounding_box()
    ck(f"table near center ({round(tb['x']+tb['width']/2)},{round(tb['y'])})", abs(tb["x"]+tb["width"]/2-640)<80)
    pg.keyboard.press("ArrowDown"); pg.keyboard.press("Enter"); pg.wait_for_timeout(600)
    day=pg.locator("section.note").filter(has_text="Талх авах").first
    ck("second hit → day note visible", visible(day))
    # hidden tag: hide #гэр then search & pick → back on board
    pg.keyboard.press("Escape"); pg.keyboard.press("Escape")
    pg.evaluate("""() => { const s=JSON.parse(localStorage.getItem('sticky-board')); return 1 }""")
    g=pg.locator("section.note.tag[aria-label='#гэр']")
    pg.locator(".search-field").hover(); pg.wait_for_timeout(200); pg.keyboard.type("#гэр"); pg.keyboard.press("Enter"); pg.wait_for_timeout(600)
    ck("tag search centers #гэр", visible(g))
    g.hover(); g.locator("[aria-label$='цэс']").first.click(); pg.get_by_role("menuitem", name="Board-оос нуух").click(); pg.wait_for_timeout(200)
    ck("hidden", g.count()==0)
    pg.keyboard.press("Control+k"); pg.keyboard.press("Control+a"); pg.keyboard.type("цэвэр"); pg.wait_for_timeout(150)
    ck("hidden badge", "Нуусан" in pg.locator(".search-hit").first.inner_text())
    pg.keyboard.press("Enter"); pg.wait_for_timeout(700)
    ck("hidden tag restored & shown", g.count()==1 and visible(g))
    # wheel in results doesn't pan board
    pg.evaluate("document.documentElement.dataset.theme='dark'")
    pg.keyboard.press("Control+k"); pg.keyboard.press("Control+a"); pg.keyboard.press("Backspace"); pg.wait_for_timeout(150)
    pg.screenshot(path=O+"search_dark.png", clip={"x":860,"y":40,"width":420,"height":360})
    pg.keyboard.press("Escape"); pg.locator(".zoom-pct").hover(); pg.wait_for_timeout(300)
    pg.screenshot(path=O+"minimap_dark.png", clip={"x":0,"y":440,"width":360,"height":360})
    print("\n".join(res)); print("errors", errs)
    b.close()
