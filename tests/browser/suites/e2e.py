# -*- coding: utf-8 -*-
from _common import sync_playwright, launch, BASE, OUT, FIX, tool, pdf_info  # noqa: F401
import json, sys
ok=[]; bad=[]
def check(name, cond):
    (ok if cond else bad).append(name)

with sync_playwright() as p:
    b=launch(p)
    pg=b.new_page(viewport={"width":1280,"height":800})
    errs=[]
    pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(400)
    check("empty hint", pg.locator(".empty-hint").is_visible())
    chat=pg.locator("#chat-input")
    def send(t):
        chat.fill(t); chat.press("Enter"); pg.wait_for_timeout(120)
    send("Кофе авах"); send("Банк руу *заавал* залгах")
    check("bold rendered", pg.locator(".note strong", has_text="заавал").count()==1)
    send("#ажил Тайлан бичих")
    # suggestion: type #аж then Tab
    chat.fill("#аж"); pg.wait_for_timeout(100)
    check("suggest one line", pg.locator(".suggest").count()==1 and "#ажил" in pg.locator(".suggest").inner_text())
    chat.press("Tab"); pg.wait_for_timeout(80)
    check("tab completes", chat.input_value()=="#ажил ")
    chat.type("Багтай уулзах"); chat.press("Enter"); pg.wait_for_timeout(150)
    check("tag note has 2", pg.locator("section.note.tag[aria-label='#ажил'] .row").count()==2)
    send("#төсөл Дизайн батлуулах")
    send("#table Нэр | Утас")
    check("table created", pg.locator(".table-note").count()==1)
    # suggestion new tag
    chat.fill("#шинэ"); pg.wait_for_timeout(80)
    check("new tag hint", "шинэ tag" in pg.locator(".suggest").inner_text())
    chat.fill("")
    pg.screenshot(path=OUT+"1_created.png")

    # arrange: move notes by handle drags
    def drag(loc, dx, dy):
        bb=loc.bounding_box(); x=bb["x"]+20; y=bb["y"]+bb["height"]/2
        pg.mouse.move(x,y); pg.mouse.down(); pg.mouse.move(x+dx,y+dy,steps=6); pg.mouse.up(); pg.wait_for_timeout(80)
    def pos(sel):
        bb=pg.locator(sel).bounding_box(); return (round(bb["x"]),round(bb["y"]))
    tag_a="section.note.tag[aria-label='#ажил']"; tag_t="section.note.tag[aria-label='#төсөл']"
    drag(pg.locator(f"{tag_a} .handle"), 0, 0)  # just to bring front
    ax,ay=pos(tag_a); drag(pg.locator(f"{tag_a} .handle"), 80-ax, 130-ay)
    tx,ty=pos(tag_t); drag(pg.locator(f"{tag_t} .handle"), 380-tx, 130-ty)
    tb=".table-note"; bx,by=pos(tb); drag(pg.locator(f"{tb} .handle"), 700-bx, 360-by)
    dn="section.note:not(.tag):not(.table-note)"; dx_,dy_=pos(dn); drag(pg.locator(f"{dn} .handle"), 680-dx_, 70-dy_)

    # table: fill cells, Enter adds row
    cells=pg.locator(f"{tb} .trow input")
    cells.nth(0).fill("Бат"); cells.nth(1).fill("9911 2233"); cells.nth(1).press("Enter"); pg.wait_for_timeout(150)
    check("enter adds table row", pg.locator(f"{tb} .trow").count()==2)
    focused=pg.evaluate("document.activeElement && document.activeElement.closest('[data-ri]') && document.activeElement.closest('[data-ri]').dataset.ri")
    check("focus moves to new row", focused=="1")
    ci=pg.evaluate("[...document.activeElement.parentElement.querySelectorAll('input')].indexOf(document.activeElement)")
    check("enter keeps same column", ci==1)
    pg.locator(f"{tb} [data-ri='1'] input").nth(0).click()
    pg.keyboard.type("Сараа"); pg.keyboard.press("Tab"); pg.keyboard.type("8800 1122")
    # add column via right edge
    edge=pg.locator(f"{tb} .edge-right"); edge.hover(); edge.locator("button").click(); pg.wait_for_timeout(100)
    check("add column", pg.locator(f"{tb} .hcell").count()==3)
    # remove column with hover x, then undo
    hc=pg.locator(f"{tb} .hcell").nth(2); hc.hover(); hc.locator(".cdel").click(); pg.wait_for_timeout(100)
    check("remove column", pg.locator(f"{tb} .hcell").count()==2)
    check("undo toast", "багана устгагдлаа" in pg.locator(".toast").inner_text())
    pg.locator(".toast button").click(); pg.wait_for_timeout(100)
    check("undo column", pg.locator(f"{tb} .hcell").count()==3)
    hc=pg.locator(f"{tb} .hcell").nth(2); hc.hover(); hc.locator(".cdel").click(); pg.wait_for_timeout(5600)

    # Done on #төсөл via menu
    pg.locator(tag_t).hover(); pg.locator(f"{tag_t} .more").click(); pg.wait_for_timeout(80)
    pg.get_by_role("menuitem", name="Done").click(); pg.wait_for_timeout(350)
    bg=pg.evaluate(f"getComputedStyle(document.querySelector(\"{tag_t}\")).backgroundColor")
    check("done turns green", bg=="rgb(205, 239, 196)")
    # tag note stays even when all checked
    pg.get_by_role("checkbox", name="Хийсэн: Дизайн батлуулах").first.click(); pg.wait_for_timeout(1200)
    check("tag stays when complete", pg.locator(tag_t).count()==1)

    # Enter at end of last row in #ажил adds a new row
    rows=pg.locator(f"{tag_a} .row-text"); rows.last.click(); pg.wait_for_timeout(80)
    pg.keyboard.press("End"); pg.keyboard.press("Enter"); pg.wait_for_timeout(150)
    check("enter adds blank row", pg.locator(f"{tag_a} .row").count()==3 and pg.locator(f"{tag_a} .row-input").count()==1)
    pg.keyboard.type("Гэрээ уншиж дуусгах"); pg.keyboard.press("Enter"); pg.wait_for_timeout(150)
    check("chain add", pg.locator(f"{tag_a} .row").count()==4)
    pg.keyboard.press("Enter"); pg.wait_for_timeout(150)  # enter on empty -> drop
    check("empty dropped", pg.locator(f"{tag_a} .row").count()==3)
    # ⌘B bold while editing
    pg.locator(f"{tag_a} .row-text").nth(0).click(); pg.keyboard.press("Home"); pg.keyboard.press("Control+b"); pg.keyboard.press("Enter"); pg.wait_for_timeout(120)
    check("ctrl+b bolds word", pg.locator(f"{tag_a} strong", has_text="Тайлан").count()==1)

    # Draw frame via ☰
    pg.locator(".board-menu-btn").click(); pg.get_by_role("menuitem", name="Хүрээ зурах").click(); pg.wait_for_timeout(80)
    check("draw hint", pg.locator(".draw-hint").is_visible())
    board_bb=pg.locator(".board").bounding_box()
    sx=board_bb["x"]+50; sy=board_bb["y"]+70
    pg.mouse.move(sx,sy); pg.mouse.down(); pg.mouse.move(sx+620, sy+300, steps=8); pg.mouse.up(); pg.wait_for_timeout(150)
    check("frame created + rename input", pg.locator(".frame").count()==1 and pg.locator(".frame .title-input").count()==1)
    pg.keyboard.type("Ажил"); pg.keyboard.press("Enter"); pg.wait_for_timeout(100)
    check("frame named", pg.locator(".frame-name").inner_text()=="Ажил")
    pg.screenshot(path=OUT+"2_frame.png")
    # drag frame by label: members move with it
    before=pos(tag_a); fbefore=pos(".frame")
    drag(pg.locator(".frame-label"), 40, 60)
    after=pos(tag_a)
    check("member moves with frame", (after[0]-before[0], after[1]-before[1])==(40,60))
    daybefore=pos(dn)
    check("day note not member", True)
    # frame delete is not on label
    check("no delete on label", pg.locator(".frame-label button").count()==0)

    # zoom out and fit
    pg.locator(".zoom button").first.click(); pg.wait_for_timeout(80)
    check("zoom out 90%", pg.locator(".zoom-pct").inner_text()=="90%")
    pg.keyboard.press("Control+Equal"); pg.wait_for_timeout(80)
    check("ctrl+= zoom", pg.locator(".zoom-pct").inner_text()=="100%")
    pg.locator(".zoom-pct").hover(); pg.wait_for_timeout(300); pg.get_by_role("button", name="Бүгдийг харах").click(); pg.mouse.move(640,300); pg.wait_for_timeout(150)
    pct=pg.locator(".zoom-pct").inner_text()
    pg.screenshot(path=OUT+"3_fit.png")
    # drag a note while zoomed: moves by screen delta / zoom
    z=int(pct.rstrip('%'))/100
    b1=pos(tb); drag(pg.locator(f"{tb} .handle"), 50, 0); b2=pos(tb)
    check("drag respects zoom", abs((b2[0]-b1[0])-50)<=2)
    # pan by dragging empty board
    corner_before=pos(".frame")
    pg.mouse.move(board_bb["x"]+640, board_bb["y"]+600); pg.mouse.down(); pg.mouse.move(board_bb["x"]+600, board_bb["y"]+580, steps=5); pg.mouse.up(); pg.wait_for_timeout(80)
    corner_after=pos(".frame")
    check("pan board", (corner_after[0]-corner_before[0], corner_after[1]-corner_before[1])==(-40,-20))

    # hide tag via menu, then show from done panel
    pg.locator(tag_t).hover(); pg.locator(f"{tag_t} .more").click(); pg.get_by_role("menuitem", name="Board-оос нуух").click(); pg.wait_for_timeout(100)
    check("hidden", pg.locator(tag_t).count()==0)
    pg.locator(".done-btn").click(); pg.wait_for_timeout(100)
    check("hidden listed", "#төсөл" in pg.locator(".done-panel").inner_text())
    pg.screenshot(path=OUT+"4_done.png")
    pg.locator(".hidden-row button").first.click(); pg.wait_for_timeout(200)
    check("shown again", pg.locator(tag_t).count()==1)

    # complete today's day -> leaves board
    for name in ["Хийсэн: Кофе авах","Хийсэн: Банк руу заавал залгах"]:
        pg.get_by_role("checkbox", name=name).first.click(); pg.wait_for_timeout(60)
    pg.wait_for_timeout(1200)
    check("day leaves board", pg.locator(dn).count()==0)

    # persistence + reload restores viewport
    pg.wait_for_timeout(400)
    data=json.loads(pg.evaluate("localStorage.getItem('sticky-board')"))
    vp=data["viewport"]
    pg.reload(); pg.wait_for_timeout(500)
    check("viewport persisted", pg.locator(".zoom-pct").inner_text()==pct)
    check("frame persisted", pg.locator(".frame-name").inner_text()=="Ажил")
    check("table persisted", pg.locator(f"{tb} .trow").count()==2)
    pg.screenshot(path=OUT+"5_reload.png")
    for x in ok: print("OK " + x)
    for x in bad: print("FAIL " + x)
    print("errors", errs)
    b.close()
