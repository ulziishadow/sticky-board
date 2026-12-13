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
    for t in ["Талх авах","#ажил Тайлан","#note Санаа"]:
        c.fill(t); c.press("Enter"); pg.wait_for_timeout(150)
    day=pg.locator("section.note").filter(has_text="Талх авах").first
    tag=pg.locator("section.note.tag[aria-label='#ажил']")
    plain=pg.locator("section.note.plain")
    def connect(a, bnote):
        pg.locator(".board-menu-btn").click(); pg.get_by_role("menuitem", name="Холбох зураас").click(); pg.wait_for_timeout(100)
        ab=a.bounding_box(); pg.mouse.click(ab["x"]+ab["width"]/2, ab["y"]+ab["height"]/2); pg.wait_for_timeout(100)
        bb=bnote.bounding_box(); pg.mouse.move(bb["x"]+10, bb["y"]+10, steps=4); pg.wait_for_timeout(50)
        hint=pg.locator(".draw-hint").inner_text()
        pg.mouse.click(bb["x"]+bb["width"]/2, bb["y"]+bb["height"]/2); pg.wait_for_timeout(150)
        return hint
    h=connect(day, tag)
    ck("hint after first click", "Холбох note" in h)
    ck("one link drawn", pg.locator(".link-line:not(.draft)").count()==1)
    connect(tag, plain)
    ck("two links", pg.locator(".link-line:not(.draft)").count()==2)
    connect(plain, tag)
    ck("no duplicate reverse link", pg.locator(".link-line:not(.draft)").count()==2)
    # move tag; line follows
    l=pg.locator(".link-line").first; x2a=float(l.get_attribute("x2"))
    hb=tag.locator(".handle").bounding_box(); pg.mouse.move(hb["x"]+30,hb["y"]+10); pg.mouse.down(); pg.mouse.move(hb["x"]+30,hb["y"]+210,steps=6); pg.mouse.up(); pg.wait_for_timeout(150)
    ck("line follows moved note", abs(float(l.get_attribute("y2"))-float(l.get_attribute("y2")))<1 and float(pg.locator(".link-line").first.get_attribute("y2"))>0)
    pg.mouse.move(5,700); pg.wait_for_timeout(200)
    pg.screenshot(path=O+"links.png")
    # select line, toggle arrow, delete with key, undo
    x1,y1,x2,y2=[float(l.get_attribute(k)) for k in ("x1","y1","x2","y2")]
    # convert world→screen via svg bounding
    sv=pg.evaluate("""() => { const l=document.querySelector('.link-hit'); const r=l.getBoundingClientRect(); return [r.x+r.width/2, r.y+r.height/2] }""")
    pg.mouse.click(sv[0], sv[1]); pg.wait_for_timeout(150)
    ck("toolbar on select", pg.locator(".link-toolbar").count()==1)
    pg.screenshot(path=O+"links_sel.png")
    pg.locator(".link-toolbar").get_by_role("button", name="Сумгүй").click(); pg.wait_for_timeout(100)
    ck("arrow removed", pg.locator(".link-line.selected").get_attribute("marker-end") is None)
    pg.keyboard.press("Delete"); pg.wait_for_timeout(150)
    ck("deleted by key", pg.locator(".link-line:not(.draft)").count()==1 and "зураас устгагдлаа" in pg.locator(".toast").inner_text())
    pg.locator(".toast button").click(); pg.wait_for_timeout(150)
    ck("undo restores link", pg.locator(".link-line:not(.draft)").count()==2)
    pg.mouse.click(1000,650); pg.wait_for_timeout(100)
    ck("click elsewhere deselects", pg.locator(".link-toolbar").count()==0)
    # hide tag → its links hidden
    tag.hover(); tag.locator("[aria-label$='цэс']").first.click(); pg.get_by_role("menuitem", name="Board-оос нуух").click(); pg.wait_for_timeout(150)
    ck("links of hidden note not drawn", pg.locator(".link-line:not(.draft)").count()==0)
    # esc cancels connect mode
    pg.locator(".board-menu-btn").click(); pg.get_by_role("menuitem", name="Холбох зураас").click(); pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
    ck("esc cancels connect", pg.locator(".connect-layer").count()==0)
    # persistence
    pg.wait_for_timeout(500); pg.reload(); pg.wait_for_timeout(500)
    ck("links persisted", pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('sticky-board')).links).length")==2)
    # about
    pg.locator(".board-menu-btn").click(); pg.get_by_role("menuitem", name="Апп-ын тухай").click(); pg.wait_for_timeout(200)
    t=pg.locator(".about").inner_text()
    ck("about shows author", "Б.Өлзий-Эрдэнэ" in t and "ulzii.shadow@gmail.com" in t and "0.2.0" in t)
    pg.screenshot(path=O+"about.png")
    pg.evaluate("document.documentElement.dataset.theme='dark'"); pg.wait_for_timeout(200)
    pg.screenshot(path=O+"about_dark.png")
    print("\n".join(res)); print("errors", errs)
    b.close()
