# -*- coding: utf-8 -*-
from _common import sync_playwright, launch, BASE, OUT, FIX, tool, pdf_info  # noqa: F401
O = OUT
res=[]
def ck(n,c): res.append(("OK " if c else "FAIL ")+n)
CLIP="""(([type, text]) => { const el=document.activeElement; const dt=new DataTransfer(); if (text!==null) dt.setData('text/plain', text);
  const ev=new ClipboardEvent(type,{clipboardData:dt,bubbles:true,cancelable:true}); el.dispatchEvent(ev);
  return {prevented: ev.defaultPrevented, text: dt.getData('text/plain')}; })"""
with sync_playwright() as p:
    b=launch(p)
    pg=b.new_page(viewport={"width":1280,"height":800}, device_scale_factor=2)
    errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(400)
    c=pg.locator("#chat-input"); c.fill("#table A | B | C"); c.press("Enter"); pg.wait_for_timeout(300)
    t=pg.locator(".table-note").first
    cell=lambda r,ci: t.locator(f'[data-ri="{r}"] input').nth(ci)
    cell(0,0).click()
    pg.evaluate(CLIP, ["paste", "1\t2\t=A1+B1\n3\t4\t=A2+B2\n5\t6\t=A3+B3"]); pg.wait_for_timeout(200)
    ck("grid ready", cell(2,2).input_value()=="11")
    pg.keyboard.press("Escape"); cell(0,0).click(); pg.wait_for_timeout(100)

    def drag(a,z):
        ba=a.bounding_box(); bz=z.bounding_box()
        pg.mouse.move(ba["x"]+ba["width"]/2, ba["y"]+ba["height"]/2); pg.mouse.down()
        pg.mouse.move(bz["x"]+bz["width"]/2, bz["y"]+bz["height"]/2, steps=8); pg.mouse.up(); pg.wait_for_timeout(120)
    # 1. drag select A1:B3
    drag(cell(0,0), cell(2,1))
    box=t.locator(".range-box.sel")
    ck("selection box shown", box.count()==1)
    bb=box.bounding_box(); a=cell(0,0).bounding_box(); z=cell(2,1).bounding_box()
    ck("box covers A1:B3", abs(bb["x"]-a["x"])<2 and abs(bb["y"]-a["y"])<2 and abs(bb["x"]+bb["width"]-(z["x"]+z["width"]))<2 and abs(bb["y"]+bb["height"]-(z["y"]+z["height"]))<2)
    st=t.locator(".sel-stats").inner_text()
    ck(f"stats ({st!r})", "Нийлбэр 21" in st and "Дундаж 3.5" in st and "Тоо 6" in st)
    ck("fill handle hidden while multi", t.locator(".fill-handle").count()==0)
    pg.mouse.move(10,700)
    tb=t.bounding_box(); pg.screenshot(path=O+"sel_drag.png", clip={"x":tb["x"]-30,"y":tb["y"]-20,"width":tb["width"]+60,"height":tb["height"]+70})
    # 2. copy
    r=pg.evaluate(CLIP, ["copy", None])
    ck(f"copy TSV ({r['text']!r})", r["prevented"] and r["text"]=="1\t2\n3\t4\n5\t6")
    ck("copied ants", t.locator(".range-box.copy").count()==1)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(80)
    ck("Esc clears selection + ants", t.locator(".range-box").count()==0)
    # 3. copy row with formula, paste into new row → formula shifts
    drag(cell(0,0), cell(0,2))
    r=pg.evaluate(CLIP, ["copy", None])
    ck(f"copy shows values ({r['text']!r})", r["text"]=="1\t2\t3")
    t.locator(".table-wrap").hover(); t.get_by_label("Мөр нэмэх").click(); pg.wait_for_timeout(150)
    pg.evaluate(CLIP, ["paste", r["text"]]); pg.wait_for_timeout(150)
    raw=pg.evaluate("""() => { const s=JSON.parse(localStorage.getItem('sticky-board')||'null'); return s }""")
    cell(3,2).click(); pg.wait_for_timeout(80)
    ck(f"formula offset on paste ({cell(3,2).input_value()})", cell(3,2).input_value()=="=A4+B4")
    pg.keyboard.press("Escape")
    # 4. formula ref highlight on existing formula
    cell(1,2).click(); pg.wait_for_timeout(100)
    refs=t.locator(".range-box.ref")
    ck("two ref boxes", refs.count()==2)
    rb=refs.nth(0).bounding_box(); a=cell(1,0).bounding_box()
    ck("first ref on A2", abs(rb["x"]-a["x"])<2 and abs(rb["y"]-a["y"])<2)
    cols=[refs.nth(i).evaluate("e => getComputedStyle(e).borderTopColor") for i in range(2)]
    ck(f"distinct colors {cols}", cols[0]!=cols[1])
    chips=t.locator(".ref-chip").all_inner_texts()
    ck(f"colored formula chips {chips}", chips==["A2","B2"])
    pg.screenshot(path=O+"sel_refs.png", clip={"x":tb["x"]-30,"y":tb["y"]-20,"width":tb["width"]+60,"height":tb["height"]+110})
    # 5. new formula: =SUM( then drag A1..A3 → range inserted
    t.locator(".table-wrap").hover(); t.get_by_label("Багана нэмэх").click(); pg.wait_for_timeout(120)
    cell(0,3).click(); pg.keyboard.type("=SUM("); pg.wait_for_timeout(80)
    drag(cell(0,0), cell(2,0))
    ck(f"drag inserts range ({cell(0,3).input_value()})", cell(0,3).input_value()=="=SUM(A1:A3")
    ck("range ref box spans 3 rows", t.locator(".range-box.ref").count()==1 and abs(t.locator(".range-box.ref").bounding_box()["height"]-(cell(2,0).bounding_box()["y"]+cell(2,0).bounding_box()["height"]-cell(0,0).bounding_box()["y"]))<2)
    pg.screenshot(path=O+"sel_sum.png", clip={"x":tb["x"]-30,"y":tb["y"]-20,"width":tb["width"]+200,"height":tb["height"]+120})
    pg.keyboard.type(")"); pg.keyboard.press("Enter"); pg.wait_for_timeout(100)
    ck(f"sum result ({cell(0,3).input_value()})", cell(0,3).input_value()=="9")
    pg.keyboard.press("Escape")
    # 6. shift+click and delete, undo
    cell(0,0).click(); cell(1,1).click(modifiers=["Shift"]); pg.wait_for_timeout(80)
    ck("shift-click selects", t.locator(".range-box.sel").count()==1 and "Тоо 4" in t.locator(".sel-stats").inner_text())
    pg.keyboard.press("Backspace"); pg.wait_for_timeout(120)
    ck("delete clears 4", [cell(0,0).input_value(), cell(1,1).input_value()]==["", ""] and "4 нүд цэвэрлэлээ" in pg.locator(".toast").inner_text())
    pg.locator(".toast button").click(); pg.wait_for_timeout(120)
    ck("undo restores", cell(1,1).input_value()=="4")
    # 7. shift+arrow extends
    cell(0,1).click(); pg.keyboard.press("End"); pg.keyboard.press("Shift+ArrowDown"); pg.keyboard.press("Shift+ArrowDown"); pg.wait_for_timeout(80)
    ck("shift+down extends", "Тоо 3" in t.locator(".sel-stats").inner_text() and "Нийлбэр 12" in t.locator(".sel-stats").inner_text())
    # 8. external single value into range fills it
    pg.evaluate(CLIP, ["paste", "7"]); pg.wait_for_timeout(120)
    ck("single value fills range", [cell(i,1).input_value() for i in range(3)]==["7","7","7"])
    pg.locator(".toast button").click(); pg.wait_for_timeout(100)
    pg.keyboard.press("Escape")
    # 9. cut keeps formula refs unchanged
    cell(2,2).click(); pg.wait_for_timeout(50)
    r=pg.evaluate(CLIP, ["cut", None])
    ck("cut clears", r["prevented"] and r["text"]=="11" and "хайчиллаа" in pg.locator(".toast").inner_text())
    cell(3,3).click(); pg.evaluate(CLIP, ["paste", r["text"]]); pg.wait_for_timeout(120)
    ck(f"cut-paste moves formula as is ({cell(3,3).input_value()})", cell(3,3).input_value()=="=A3+B3")
    # 10. text selection inside cell → native copy
    cell(0,0).click(); pg.keyboard.press("Control+a")
    r=pg.evaluate(CLIP, ["copy", None])
    ck("partial text copy is native", not r["prevented"])
    # 11. 1x1 formula copy pasted into range → each offset
    cell(0,2).click(); r=pg.evaluate(CLIP, ["copy", None])
    cell(1,2).click(); cell(2,2).click(modifiers=["Shift"]); pg.evaluate(CLIP, ["paste", r["text"]]); pg.wait_for_timeout(120)
    pg.keyboard.press("Escape"); cell(2,2).click()
    ck(f"formula fills range w/ offsets ({cell(2,2).input_value()})", cell(2,2).input_value()=="=A3+B3")
    # 12. blur out clears selection
    cell(0,0).click(); cell(2,1).click(modifiers=["Shift"]); pg.mouse.click(900,150); pg.wait_for_timeout(100)
    ck("click outside clears", t.locator(".range-box").count()==0)
    # 13. typing with range selected replaces anchor (Excel)
    cell(1,0).click(); cell(2,1).click(modifiers=["Shift"]); pg.wait_for_timeout(60)
    ck("anchor shows like others", cell(1,0).evaluate("e => e.classList.contains('num')"))
    pg.keyboard.type("42"); pg.wait_for_timeout(80)
    ck(f"typing replaces anchor ({cell(1,0).input_value()})", cell(1,0).input_value()=="42" and t.locator(".range-box.sel").count()==0)
    pg.keyboard.press("Escape")
    # dark theme screenshot of selection
    pg.evaluate("document.documentElement.dataset.theme='dark'")
    cell(0,0).click(); cell(2,1).click(modifiers=["Shift"]); pg.mouse.move(10,700); pg.wait_for_timeout(100)
    tb=t.bounding_box(); pg.screenshot(path=O+"sel_dark.png", clip={"x":tb["x"]-30,"y":tb["y"]-20,"width":tb["width"]+60,"height":tb["height"]+70})
    print("\n".join(res)); print("errors", errs)
    b.close()
