# -*- coding: utf-8 -*-
from _common import sync_playwright, launch, BASE, OUT, FIX, tool, pdf_info  # noqa: F401
res=[]
def ck(n,c): res.append(("OK " if c else "FAIL ")+n)
with sync_playwright() as p:
    b=launch(p)
    pg=b.new_page(viewport={"width":1280,"height":800})
    errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(400)
    c=pg.locator("#chat-input")
    for t in ["#a 1","#b 2","#c 3"]:
        c.fill(t); c.press("Enter"); pg.wait_for_timeout(120)
    for _ in range(3): pg.keyboard.press("Control+Minus")
    pg.mouse.click(1000,700); pg.wait_for_timeout(150)
    notes=pg.locator("section.note.tag")
    boxes=[notes.nth(i).bounding_box() for i in range(3)]
    x0=min(bb["x"] for bb in boxes)-30; y0=min(bb["y"] for bb in boxes)-30
    x1=max(bb["x"]+bb["width"] for bb in boxes)+30; y1=max(bb["y"]+bb["height"] for bb in boxes)+30
    pg.keyboard.press("Control+Alt+KeyF"); pg.mouse.move(x0,y0); pg.mouse.down(); pg.mouse.move(x1,y1,steps=5); pg.mouse.up()
    pg.keyboard.type("Хүрээ"); pg.keyboard.press("Enter"); pg.wait_for_timeout(150)
    cols=lambda: pg.evaluate("Object.values(JSON.parse(localStorage.getItem('sticky-board')).tags).map(t=>t.color)")
    pg.wait_for_timeout(400); before=cols(); print("before", before)
    for i in range(6):
        n=pg.locator("section.note.tag[aria-label='#a']"); n.hover(); n.locator("[aria-label$='цэс']").first.click(); pg.get_by_role("menuitem", name="Өнгө солих").click(); pg.wait_for_timeout(450)
        cs=cols()
        ck(f"step {i}: colors distinct {cs}", len(set(cs))==3)
    print("\n".join(res)); print("errors", errs)
    b.close()
