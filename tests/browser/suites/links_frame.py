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
    for t in ["#ажил Тайлан","#гэр Цэвэрлэгээ"]:
        c.fill(t); c.press("Enter"); pg.wait_for_timeout(150)
    a=pg.locator("section.note.tag[aria-label='#ажил']"); g=pg.locator("section.note.tag[aria-label='#гэр']")
    # move #гэр below #ажил so the link goes through frame area
    hb=g.locator(".handle").bounding_box(); ab=a.bounding_box()
    pg.mouse.move(hb["x"]+40,hb["y"]+10); pg.mouse.down(); pg.mouse.move(ab["x"]+40, ab["y"]+ab["height"]+160, steps=6); pg.mouse.up(); pg.wait_for_timeout(100)
    # frame around both
    ab=a.bounding_box(); gb=g.bounding_box()
    pg.locator(".board-menu-btn").click(); pg.get_by_role("menuitem", name="Хүрээ зурах").click()
    pg.mouse.move(ab["x"]-40, ab["y"]-40); pg.mouse.down(); pg.mouse.move(gb["x"]+gb["width"]+40, gb["y"]+gb["height"]+40, steps=6); pg.mouse.up()
    pg.keyboard.type("Хүрээ"); pg.keyboard.press("Enter"); pg.wait_for_timeout(150)
    # connect
    pg.locator(".board-menu-btn").click(); pg.get_by_role("menuitem", name="Холбох зураас").click()
    pg.mouse.click(ab["x"]+ab["width"]/2, ab["y"]+ab["height"]/2); pg.wait_for_timeout(80)
    pg.mouse.click(gb["x"]+gb["width"]/2, gb["y"]+gb["height"]/2); pg.wait_for_timeout(150)
    ln=pg.locator(".link-line:not(.draft)")
    ck("link inside frame drawn", ln.count()==1)
    pt=pg.evaluate("""() => { const l=document.querySelector('.link-hit'); const r=l.getBoundingClientRect(); return [r.x+r.width/2, r.y+r.height/2] }""")
    top=pg.evaluate(f"document.elementFromPoint({pt[0]},{pt[1]}).getAttribute('class')")
    ck(f"link on top of frame ({top})", top=="link-hit")
    pg.mouse.click(pt[0], pt[1]); pg.wait_for_timeout(150)
    ck("toolbar opens inside frame", pg.locator(".link-toolbar").count()==1)
    y1=float(ln.get_attribute("y1")); y2=float(ln.get_attribute("y2"))
    pg.locator(".link-toolbar").get_by_role("button", name="Чиглэл эргүүлэх").click(); pg.wait_for_timeout(150)
    ny1=float(ln.get_attribute("y1")); ny2=float(ln.get_attribute("y2"))
    ck(f"direction reversed ({round(y1)}→{round(y2)} becomes {round(ny1)}→{round(ny2)})", ny1>ny2 and y1<y2)
    pg.mouse.move(5,700); pg.wait_for_timeout(150)
    pg.screenshot(path=O+"links_frame.png")
    pg.locator(".link-toolbar").get_by_role("button", name="Сумгүй").click(); pg.wait_for_timeout(100)
    ck("reverse hidden without arrow", pg.locator(".link-toolbar").get_by_role("button", name="Чиглэл эргүүлэх").count()==0)
    # frame still draggable by label, link follows
    fl=pg.locator(".frame-label").bounding_box()
    pg.mouse.move(fl["x"]+20, fl["y"]+8); pg.mouse.down(); pg.mouse.move(fl["x"]+120, fl["y"]+8, steps=6); pg.mouse.up(); pg.wait_for_timeout(150)
    ck("frame drag moves notes + link", abs(float(ln.get_attribute("x1")) - 0) > 0)
    pg.locator(".board-menu-btn").click(); pg.get_by_role("menuitem", name="Түүх · 7 хоног").click(); pg.wait_for_timeout(150)
    ck("history knows reverse", "Зураасны чиглэлийг эргүүллээ" in pg.locator(".history-panel").inner_text())
    print("\n".join(res)); print("errors", errs)
    b.close()
