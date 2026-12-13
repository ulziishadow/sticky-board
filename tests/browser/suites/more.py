# -*- coding: utf-8 -*-
from _common import sync_playwright, launch, BASE, OUT, FIX, tool, pdf_info  # noqa: F401
O = OUT
res=[]
with sync_playwright() as p:
    b=launch(p)
    pg=b.new_page(viewport={"width":1280,"height":800}, device_scale_factor=2)
    pg.goto(BASE); pg.wait_for_timeout(400)
    c=pg.locator("#chat-input")
    for i in range(6): c.fill(f"Өнөөдрийн ажил {i+1}"); c.press("Enter"); pg.wait_for_timeout(50)
    for i in range(10): c.fill(f"#ажил Төсөл {i+1}"); c.press("Enter"); pg.wait_for_timeout(50)
    card=pg.locator("section.card"); r=card.locator(".card-resize").bounding_box()
    x=r["x"]+11; y=r["y"]+11; pg.mouse.move(x,y); pg.mouse.down(); pg.mouse.move(x, y-260, steps=6); pg.mouse.up(); pg.wait_for_timeout(200)
    pill=card.locator(".card-more").inner_text() if card.locator(".card-more").count() else ""
    res.append(("OK " if pill.startswith("Доор") else "FAIL ") + f"'more below' pill ({pill})")
    bb=card.bounding_box(); clip={"x":bb["x"]-6,"y":bb["y"]-6,"width":bb["width"]+12,"height":bb["height"]+12}
    pg.screenshot(path=O+"more1.png", clip=clip)
    card.locator(".card-more").click(); pg.wait_for_timeout(600)
    pill2=card.locator(".card-more").inner_text() if card.locator(".card-more").count() else ""
    res.append(("OK " if pill2 != pill and card.locator(".card-fade.top").count()==1 else "FAIL ") + f"click scrolls down ({pill2}), top fade shown")
    pg.screenshot(path=O+"more2.png", clip=clip)
    pg.locator(".card-body").evaluate("e=>e.scrollTop=e.scrollHeight"); pg.wait_for_timeout(200)
    res.append(("OK " if card.locator(".card-more").count()==0 else "FAIL ") + "pill hidden at end")
    print("\n".join(res))
    b.close()
