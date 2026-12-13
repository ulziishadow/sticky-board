# -*- coding: utf-8 -*-
from _common import sync_playwright, launch, BASE, OUT, FIX, tool, pdf_info  # noqa: F401
O = OUT
res=[]
def ck(n,c): res.append(("OK " if c else "FAIL ")+n)
with sync_playwright() as p:
    b=launch(p)
    pg=b.new_page(viewport={"width":1280,"height":800}, device_scale_factor=2)
    errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_timeout(400)
    c=pg.locator("#chat-input"); c.fill("#table Бараа | Тоо | Үнэ | Дүн"); c.press("Enter"); pg.wait_for_timeout(300)
    t=pg.locator(".table-note")
    def cell(ri,ci): return t.locator(f'[data-ri="{ri}"] input').nth(ci)
    cell(0,0).click(); pg.keyboard.type("Алим"); pg.keyboard.press("Tab"); pg.keyboard.type("3"); pg.keyboard.press("Tab"); pg.keyboard.type("1,200"); pg.keyboard.press("Tab")
    pg.keyboard.type("=B1*C1"); pg.wait_for_timeout(80)
    ck("tags shown while typing formula", t.locator(".col-tag").count()==4 and t.locator(".row-tag").count()==1)
    pg.screenshot(path=O+"f_typing.png", clip=t.bounding_box() | {"x":t.bounding_box()["x"]-40,"y":t.bounding_box()["y"]-30,"width":t.bounding_box()["width"]+70,"height":t.bounding_box()["height"]+70})
    pg.keyboard.press("Enter"); pg.wait_for_timeout(150)
    ck("enter on last row adds row & focuses same column", t.locator(".trow").count()==2 and pg.evaluate("document.activeElement.closest('[data-ri]').dataset.ri")=="1")
    ck("result shown", cell(0,3).input_value()=="3,600")
    ck("number right aligned", "num" in cell(0,1).get_attribute("class"))
    # row 2 using click-to-reference
    cell(1,0).click(); pg.keyboard.type("Банана"); pg.keyboard.press("Tab"); pg.keyboard.type("2"); pg.keyboard.press("Tab"); pg.keyboard.type("800"); pg.keyboard.press("Tab")
    pg.keyboard.type("="); cell(1,1).click(); pg.keyboard.type("*"); cell(1,2).click(); pg.wait_for_timeout(80)
    ck("click inserts references", cell(1,3).input_value()=="=B2*C2")
    pg.keyboard.press("Enter"); pg.wait_for_timeout(150)
    ck("row 2 result", cell(1,3).input_value()=="1,600")
    # total row
    cell(2,0).click(); pg.keyboard.type("Нийт"); cell(2,3).click(); pg.keyboard.type("=SUM(D1:D2)"); pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
    ck("sum", cell(2,3).input_value()=="5,200")
    ck("formula visible on focus", (cell(2,3).click() or True) and cell(2,3).input_value()=="=SUM(D1:D2)")
    pg.keyboard.press("Escape")
    # change a value -> live recalculation
    cell(0,1).click(); pg.keyboard.press("Control+a"); pg.keyboard.type("5"); pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
    ck("live recalc", cell(0,3).input_value()=="6,000" and cell(2,3).input_value()=="7,600")
    t.click(position={"x":20,"y":20}); pg.wait_for_timeout(100)
    pg.screenshot(path=O+"f_done.png", clip={"x":t.bounding_box()["x"]-20,"y":t.bounding_box()["y"]-20,"width":t.bounding_box()["width"]+60,"height":t.bounding_box()["height"]+60})
    # delete row 1 -> references shift
    r0=t.locator('[data-ri="0"]'); r0.hover(); r0.locator(".rdel").click(); pg.wait_for_timeout(120)
    ck("after row delete: sum shrinks", cell(1,3).input_value()=="1,600")
    cell(1,3).click(); f=cell(1,3).input_value(); pg.keyboard.press("Escape")
    ck("formula shifted to D1:D1", f=="=SUM(D1:D1)")
    pg.locator(".toast button").click(); pg.wait_for_timeout(120)
    ck("undo restores formulas", cell(2,3).input_value()=="7,600")
    # error
    cell(2,2).click(); pg.keyboard.type("=B1/0"); pg.keyboard.press("Escape"); pg.wait_for_timeout(80)
    ck("div0 error", cell(2,2).input_value()=="#DIV/0!" and "error" in cell(2,2).get_attribute("class"))
    print("\n".join(res)); print("errors", errs)
    b.close()
