# -*- coding: utf-8 -*-
from _common import sync_playwright, launch, BASE, OUT, FIX, tool, pdf_info  # noqa: F401
O = OUT
res=[]
def ck(n,c): res.append(("OK " if c else "FAIL ")+n)
PASTE="""(([sel, text]) => { const el=document.querySelector(sel); el.focus(); const dt=new DataTransfer(); dt.setData('text/plain', text);
  el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true})); })"""
with sync_playwright() as p:
    b=launch(p)
    pg=b.new_page(viewport={"width":1280,"height":800}, device_scale_factor=2)
    errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_timeout(400)
    pg.evaluate(PASTE, ['#chat-input', 'Бараа\tТоо\tҮнэ\tДүн\nАлим\t3\t1200\t\nБанана\t2\t800\t\nУсан үзэм\t5\t1500\t\nНийт\t\t\t'])
    pg.wait_for_timeout(400)
    t=pg.locator(".table-note")
    def cell(ri,ci): return t.locator(f'[data-ri="{ri}"] input').nth(ci)
    cell(0,3).click(); pg.keyboard.type("=B1*C1"); pg.wait_for_timeout(80)
    h=t.locator(".fill-handle"); ck("fill handle on focused cell", h.count()==1)
    hb=h.bounding_box(); cb=cell(0,3).bounding_box()
    ck("handle at cell corner", abs((hb["x"]+hb["width"]/2)-(cb["x"]+cb["width"]))<6 and abs((hb["y"]+hb["height"]/2)-(cb["y"]+cb["height"]))<6)
    x=hb["x"]+hb["width"]/2; y=hb["y"]+hb["height"]/2; rowH=cb["height"]
    pg.mouse.move(x,y); pg.mouse.down(); pg.mouse.move(x, y+rowH*2+4, steps=8); pg.wait_for_timeout(100)
    ck("preview +2", t.locator(".fill-preview span").inner_text()=="+2")
    tb=t.bounding_box(); pg.screenshot(path=O+"fill_drag.png", clip={"x":tb["x"]-10,"y":tb["y"]-10,"width":tb["width"]+40,"height":tb["height"]+70})
    pg.mouse.up(); pg.wait_for_timeout(150)
    ck("source cell keeps focus after fill", pg.evaluate("document.activeElement.className").startswith("cell"))
    pg.keyboard.press("Escape"); pg.wait_for_timeout(80)
    vals=[cell(i,3).input_value() for i in range(3)]
    ck(f"filled results {vals}", vals==["3,600","1,600","7,500"])
    cell(2,3).click(); f=cell(2,3).input_value(); pg.keyboard.press("Escape")
    ck(f"relative formula {f}", f=="=B3*C3")
    ck("undo toast", "2 нүдэнд хууллаа" in pg.locator(".toast").inner_text())
    # sum + Tab
    cell(3,3).click(); pg.keyboard.type("sum"); pg.wait_for_timeout(80)
    ck("hint shows suggestion", "=SUM(D1:D3)" in t.locator(".formula-hint").inner_text())
    pg.screenshot(path=O+"sum_hint.png", clip={"x":tb["x"]-10,"y":tb["y"]-10,"width":tb["width"]+40,"height":tb["height"]+70})
    pg.keyboard.press("Tab"); pg.wait_for_timeout(80)
    ck("tab writes formula", cell(3,3).input_value()=="=SUM(D1:D3)")
    pg.keyboard.press("Enter"); pg.wait_for_timeout(150)
    ck("sum result", cell(3,3).input_value()=="12,700")
    # sum in qty column
    cell(3,1).click(); pg.keyboard.type("sum"); pg.keyboard.press("Tab"); pg.keyboard.press("Escape"); pg.wait_for_timeout(80)
    ck("qty sum", cell(3,1).input_value()=="10")
    # fill right a text cell
    rows_before=t.locator(".trow").count()
    cell(3,0).click(); hb=t.locator(".fill-handle").bounding_box(); x=hb["x"]+4; y=hb["y"]+4
    pg.mouse.move(x,y); pg.mouse.down(); pg.mouse.move(x+5, y+120, steps=6); pg.mouse.up(); pg.wait_for_timeout(150)
    ck("fill down beyond table adds rows", t.locator(".trow").count()>=6)
    pg.locator(".toast button").click(); pg.wait_for_timeout(120)
    ck("undo fill", t.locator(".trow").count()==rows_before)
    pg.mouse.click(20,700); pg.wait_for_timeout(100)
    tb=t.bounding_box(); pg.screenshot(path=O+"fill_done.png", clip={"x":tb["x"]-10,"y":tb["y"]-10,"width":tb["width"]+40,"height":tb["height"]+30})
    print("\n".join(res)); print("errors", errs)
    b.close()
