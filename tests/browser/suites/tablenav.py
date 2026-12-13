# -*- coding: utf-8 -*-
"""Хүснэгт: сумаар нүд шилжих, Tab, F2, ⌘A, хулганы заагч"""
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
    pg.evaluate(CLIP, ["paste", "10\t20\t=A1+B1\n30\t40\t=A2+B2\nабв\tгде\tёжз"]); pg.wait_for_timeout(200)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(80)
    act=lambda: pg.evaluate("(()=>{const a=document.activeElement; const tr=a.closest('[data-ri]'); return tr? [Number(tr.dataset.ri), [...tr.querySelectorAll('input')].indexOf(a)] : a.classList.contains('head') ? [-1, [...document.querySelectorAll('.table-head input')].indexOf(a)] : null})()")
    # 1. click A1 (edit mode, caret at click) → End → Right moves to B1
    cell(0,0).click(); pg.keyboard.press("End"); pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(60)
    ck(f"→ at text end moves to B1 {act()}", act()==[0,1])
    ck("arrived cell is in nav mode", t.locator("input.cell.nav").count()==1)
    sel=pg.evaluate("[document.activeElement.selectionStart, document.activeElement.selectionEnd, document.activeElement.value.length]")
    ck(f"nav selects whole text {sel}", sel[0]==0 and sel[1]==sel[2])
    # 2. arrows in nav move immediately
    pg.keyboard.press("ArrowDown"); pg.keyboard.press("ArrowDown"); pg.keyboard.press("ArrowLeft")
    ck(f"↓↓← → A3 {act()}", act()==[2,0])
    pg.keyboard.press("ArrowLeft"); ck("← at left edge stays", act()==[2,0])
    pg.keyboard.press("ArrowDown"); ck("↓ at bottom stays", act()==[2,0])
    pg.keyboard.press("ArrowUp"); pg.keyboard.press("ArrowUp"); pg.keyboard.press("ArrowUp")
    ck(f"↑ from row 1 goes to header {act()}", act()==[-1,0])
    pg.keyboard.press("ArrowRight"); ck(f"→ in header {act()}", act()==[-1,1])
    pg.keyboard.press("ArrowDown"); ck(f"↓ from header to B1 {act()}", act()==[0,1])
    # 3. typing in nav replaces cell
    pg.keyboard.type("99"); pg.wait_for_timeout(80)
    ck(f"typing replaces ({cell(0,1).input_value()})", cell(0,1).input_value()=="99")
    ck("typing leaves nav mode", t.locator("input.cell.nav").count()==0)
    pg.keyboard.press("ArrowLeft"); pg.wait_for_timeout(40)
    ck("← while editing moves caret, not cell", act()==[0,1])
    pg.keyboard.press("Enter"); pg.wait_for_timeout(80)
    ck(f"Enter → B2 nav {act()}", act()==[1,1] and t.locator("input.cell.nav").count()==1)
    ck(f"formula recalculated ({cell(0,2).input_value()})", cell(0,2).input_value()=="109")
    # 4. F2 enters edit mode, caret at end
    pg.keyboard.press("F2"); pg.wait_for_timeout(40)
    sel=pg.evaluate("[document.activeElement.selectionStart, document.activeElement.selectionEnd]")
    ck(f"F2 → caret at end {sel}", sel==[2,2] and t.locator("input.cell.nav").count()==0)
    # 5. Tab / Shift+Tab
    pg.keyboard.press("Tab"); ck(f"Tab → C2 {act()}", act()==[1,2])
    pg.keyboard.press("Tab"); ck(f"Tab at row end → A3 {act()}", act()==[2,0])
    pg.keyboard.press("Shift+Tab"); ck(f"⇧Tab → C2 {act()}", act()==[1,2])
    # 6. Shift+arrows in nav extend
    cell(0,0).click(); pg.keyboard.press("Escape"); cell(0,0).click(); pg.keyboard.press("ArrowRight"); pg.keyboard.press("ArrowLeft")
    pg.keyboard.press("Shift+ArrowRight"); pg.keyboard.press("Shift+ArrowDown"); pg.wait_for_timeout(80)
    st=t.locator(".sel-stats").inner_text() if t.locator(".sel-stats").count() else ""
    ck(f"⇧→⇧↓ in nav selects A1:B2 ({st!r})", "Тоо 4" in st)
    pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(60)
    ck(f"plain arrow collapses selection & moves {act()}", act()==[0,1] and t.locator(".sel-stats").count()==0)
    # 7. ⌘A: in nav → whole table
    pg.keyboard.press("Control+KeyA"); pg.wait_for_timeout(80)
    st=t.locator(".sel-stats").inner_text() if t.locator(".sel-stats").count() else ""
    ck(f"⌘A selects all 9 cells ({st!r})", "Тоо 9" in st)
    bb=t.locator(".range-box.sel").bounding_box(); a=cell(0,0).bounding_box(); z=cell(2,2).bounding_box()
    ck("selection box covers whole table", bb and abs(bb["x"]-a["x"])<2 and abs(bb["y"]-a["y"])<2 and abs(bb["x"]+bb["width"]-(z["x"]+z["width"]))<2 and abs(bb["y"]+bb["height"]-(z["y"]+z["height"]))<2)
    r=pg.evaluate(CLIP, ["copy", None])
    ck(f"⌘C after ⌘A copies all ({r['text']!r})", r["text"].count("\n")==2 and r["text"].startswith("10\t99\t109"))
    tb=t.bounding_box(); pg.mouse.move(10,700)
    pg.screenshot(path=O+"tablenav_all.png", clip={"x":tb["x"]-30,"y":tb["y"]-20,"width":tb["width"]+60,"height":tb["height"]+70})
    # ⌘A while editing text: first selects text, second the table
    pg.keyboard.press("Escape"); cell(2,1).click(); pg.wait_for_timeout(40)
    pg.keyboard.press("Control+KeyA"); pg.wait_for_timeout(40)
    sel=pg.evaluate("[document.activeElement.selectionStart, document.activeElement.selectionEnd]")
    ck(f"⌘A in edit → selects cell text {sel}", sel==[0,3] and t.locator(".sel-stats").count()==0)
    pg.keyboard.press("Control+KeyA"); pg.wait_for_timeout(60)
    ck("second ⌘A → whole table", t.locator(".sel-stats").count()==1 and "Тоо 9" in t.locator(".sel-stats").inner_text())
    pg.keyboard.press("Delete"); pg.wait_for_timeout(100)
    ck("Delete clears all", all(cell(r_,c_).input_value()=="" for r_ in range(3) for c_ in range(3)))
    pg.keyboard.press("Control+KeyZ"); pg.wait_for_timeout(200)
    ck(f"⌘Z restores ({cell(0,0).input_value()})", cell(0,0).input_value()=="10")
    # 8. cursors
    pg.keyboard.press("Escape"); pg.mouse.click(900,650); pg.wait_for_timeout(100)
    cur=lambda loc: loc.evaluate("e=>getComputedStyle(e).cursor")
    ck(f"idle cell cursor = cell ({cur(cell(1,1))})", cur(cell(1,1))=="cell")
    cell(1,1).click(); pg.wait_for_timeout(40)
    ck(f"editing cell cursor = text ({cur(cell(1,1))})", cur(cell(1,1))=="text")
    ck(f"header cursor = text ({cur(t.locator('.table-head input').first)})", cur(t.locator('.table-head input').first)=="text")
    ck(f"col edge = col-resize", cur(t.locator(".col-resize").first)=="col-resize")
    ck(f"grip = nwse-resize", cur(t.locator(".table-grip"))=="nwse-resize")
    ck(f"title bar = grab ({cur(t.locator('.handle'))})", cur(t.locator('.handle'))=="grab")
    pg.keyboard.press("Control+KeyA"); pg.keyboard.press("Escape"); pg.wait_for_timeout(40)
    cell(0,0).click(); pg.keyboard.press("Control+KeyA"); pg.keyboard.type("=")
    ck(f"formula mode: other cells = copy ({cur(cell(2,2))})", cur(cell(2,2))=="copy")
    ck("no errors", not errs)
    b.close()
for r in res: print(r)
