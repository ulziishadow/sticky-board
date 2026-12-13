# -*- coding: utf-8 -*-
from _common import sync_playwright, launch, BASE, OUT, FIX, tool, pdf_info  # noqa: F401
O = OUT
res=[]
with sync_playwright() as p:
    b=launch(p)
    pg=b.new_page(viewport={"width":1280,"height":800})
    pg.goto(BASE); pg.wait_for_timeout(400)
    c=pg.locator("#chat-input"); c.fill("#table Нэр | Утас"); c.press("Enter"); pg.wait_for_timeout(300)
    t=pg.locator(".table-note"); t.locator(".trow input").first.fill("Бат")
    t.hover(); g=t.locator(".table-grip"); bb=g.bounding_box()
    x=bb["x"]+7; y=bb["y"]+7
    pg.mouse.move(x,y); pg.mouse.down(); pg.mouse.move(x+230, y+70, steps=10); pg.wait_for_timeout(100)
    tb=t.bounding_box(); pg.screenshot(path=O+"grip_drag.png", clip={"x":tb["x"]-10,"y":tb["y"]-10,"width":tb["width"]+280,"height":tb["height"]+110})
    label=t.locator(".table-ghost span").inner_text()
    pg.mouse.up(); pg.wait_for_timeout(150)
    res.append(("OK " if (t.locator(".hcell").count(), t.locator(".trow").count())==(4, 3) else "FAIL ") + f"grip grows to 4×3 (preview {label})")
    tb=t.bounding_box(); pg.screenshot(path=O+"grip_after.png", clip={"x":tb["x"]-10,"y":tb["y"]-10,"width":tb["width"]+40,"height":tb["height"]+40})
    t.hover(); bb=g.bounding_box(); x=bb["x"]+7; y=bb["y"]+7
    pg.mouse.move(x,y); pg.mouse.down(); pg.mouse.move(x-600, y-400, steps=10); pg.mouse.up(); pg.wait_for_timeout(150)
    res.append(("OK " if (t.locator(".hcell").count(), t.locator(".trow").count(), t.locator(".trow input").first.input_value())==(2, 1, "Бат") else "FAIL ") + "grip shrinks to 2×1, data kept")
    print("\n".join(res))
    b.close()
