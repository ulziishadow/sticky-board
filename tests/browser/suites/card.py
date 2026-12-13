# -*- coding: utf-8 -*-
from _common import sync_playwright, launch, BASE, OUT, FIX, tool, pdf_info  # noqa: F401
import json
O = OUT
res=[]
with sync_playwright() as p:
    b=launch(p)
    pg=b.new_page(viewport={"width":1280,"height":800})
    pg.goto(BASE); pg.wait_for_timeout(400)
    c=pg.locator("#chat-input")
    for i in range(12):
        c.fill(f"#ажил Ажил {i+1} — урт тайлбартай мөр"); c.press("Enter"); pg.wait_for_timeout(60)
    card=pg.locator("section.card"); b0=card.bounding_box()
    r=card.locator(".card-resize"); rb=r.bounding_box(); x=rb["x"]+11; y=rb["y"]+11
    pg.mouse.move(x,y); pg.mouse.down(); pg.mouse.move(x-0+120, y-200, steps=8); pg.mouse.up(); pg.wait_for_timeout(150)
    b1=card.bounding_box()
    scroll=pg.evaluate("(()=>{const e=document.querySelector('.card-body');return [e.scrollHeight>e.clientHeight]})()")
    res.append(("OK " if round(b1["width"])-round(b0["width"])==120 and round(b1["height"]) < round(b0["height"]) and scroll==[True] else "FAIL ") + f"card resized {round(b0['width'])}×{round(b0['height'])} → {round(b1['width'])}×{round(b1['height'])}, body scrolls")
    pg.screenshot(path=O+"card.png", clip={"x":b1["x"]-150,"y":b1["y"]-10,"width":b1["width"]+170,"height":b1["height"]+30})
    pg.wait_for_timeout(300); pg.reload(); pg.wait_for_timeout(500)
    b2=pg.locator("section.card").bounding_box()
    res.append(("OK " if (round(b2["width"]), round(b2["height"]))==(round(b1["width"]), round(b1["height"])) and abs(b2["x"]-b1["x"])<2 else "FAIL ") + "card size kept after reload")
    print("\n".join(res))
    b.close()
