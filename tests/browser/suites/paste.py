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
    c=pg.locator("#chat-input"); c.fill("#table Нэр | Утас"); c.press("Enter"); pg.wait_for_timeout(300)
    t=pg.locator(".table-note").first
    pg.evaluate(PASTE, ['.table-note [data-ri="0"] input', 'Бат\t9911 2233\r\nСараа\t8800 1122\tНягтлан\r\nДорж\t9900 4455\t"Ах, ""том"""\r\n'])
    pg.wait_for_timeout(200)
    ck("paste fills & expands", t.locator(".trow").count()==3 and t.locator(".hcell").count()==3)
    ck("quoted cell", t.locator('[data-ri="2"] input').nth(2).input_value()=='Ах, "том"')
    ck("undo toast", "3 мөр × 3 багана" in pg.locator(".toast").inner_text())
    pg.locator(".toast button").click(); pg.wait_for_timeout(150)
    ck("undo paste", t.locator(".trow").count()==1 and t.locator(".hcell").count()==2)
    pg.evaluate(PASTE, ['.table-note [data-ri="0"] input', 'Бат\t9911 2233\nСараа\t8800 1122\tНягтлан'])
    pg.wait_for_timeout(150)
    # header paste
    pg.evaluate(PASTE, ['.table-note .cell.head', 'Нэр\tУтас\tТайлбар'])
    pg.wait_for_timeout(150)
    ck("header paste", [t.locator(".cell.head").nth(i).input_value() for i in range(3)]==["Нэр","Утас","Тайлбар"])
    # single value paste behaves normally
    t.locator('[data-ri="1"] input').nth(0).click(); pg.keyboard.press("Control+a")
    pg.evaluate(PASTE, ['.table-note [data-ri="1"] input', 'ганц'])
    ck("single paste not intercepted", t.locator(".trow").count()==2)
    # column resize
    h=t.locator(".col-resize").nth(1); t.locator(".hcell").nth(1).hover(); bb=h.bounding_box()
    w0=t.locator(".hcell").nth(1).bounding_box()["width"]
    pg.mouse.move(bb["x"]+4, bb["y"]+bb["height"]/2); pg.mouse.down(); pg.mouse.move(bb["x"]+104, bb["y"]+bb["height"]/2, steps=6); pg.mouse.up(); pg.wait_for_timeout(120)
    w1=t.locator(".hcell").nth(1).bounding_box()["width"]
    ck(f"drag widens column ({round(w0)}→{round(w1)})", abs((w1-w0)-100)<=3)
    ck("cells follow header width", abs(t.locator('[data-ri="0"] input').nth(1).bounding_box()["width"]-w1)<=2)
    # auto-fit col 2 (Тайлбар) via dblclick
    h2=t.locator(".col-resize").nth(2); b2=h2.bounding_box(); pg.mouse.dblclick(b2["x"]+4, b2["y"]+b2["height"]/2); pg.wait_for_timeout(120)
    w2=t.locator(".hcell").nth(2).bounding_box()["width"]
    ck(f"auto-fit ({round(w2)})", 60 < w2 < 108)
    pg.mouse.move(10,700)
    tb=t.bounding_box(); pg.screenshot(path=O+"paste_table.png", clip={"x":tb["x"]-20,"y":tb["y"]-20,"width":tb["width"]+60,"height":tb["height"]+50})
    # chat paste -> new table
    pg.evaluate(PASTE, ['#chat-input', 'Бараа\tТоо\tҮнэ\nАлим\t3\t1200\nБанана\t2\t800\n'])
    pg.wait_for_timeout(300)
    ck("chat paste creates table", pg.locator(".table-note").count()==2)
    t2=pg.locator(".table-note").nth(1)
    ck("first row → headers", [t2.locator(".cell.head").nth(i).input_value() for i in range(3)]==["Бараа","Тоо","Үнэ"] and t2.locator(".trow").count()==2)
    ck("chat stays empty", pg.locator("#chat-input").input_value()=="")
    # persistence of widths
    pg.wait_for_timeout(400); pg.reload(); pg.wait_for_timeout(500)
    ck("width persisted", abs(pg.locator(".table-note").first.locator(".hcell").nth(1).bounding_box()["width"]-w1)<=2)
    print("\n".join(res)); print("errors", errs)
    b.close()
