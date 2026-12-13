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
    K=lambda k: (pg.keyboard.press(k), pg.wait_for_timeout(200))
    pg.mouse.click(640,400)
    # creation
    pg.mouse.move(720,880); K("Control+Alt+KeyN"); ck("⌥⌘N plain note editing", pg.locator("section.note.plain").count()==1 and pg.locator(".plain-input").count()==1)
    pg.keyboard.type("Түргэн санаа"); pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
    ck("plain saved", "Түргэн санаа" in pg.locator("section.note.plain").inner_text())
    pg.mouse.move(720,880); K("Control+Alt+KeyT"); ck("⌥⌘T table with rename", pg.locator(".table-note").count()==1 and pg.locator(".table-note .title-input").count()==1)
    pg.keyboard.type("Төсөв"); pg.keyboard.press("Enter"); pg.wait_for_timeout(100)
    pg.mouse.move(720,880); K("Control+Shift+KeyN"); ck("⇧⌘N folder", pg.locator(".folder-card").count()==1 and pg.locator(".folder-name-input").count()==1)
    pg.keyboard.type("Төсөл"); pg.keyboard.press("Enter"); pg.wait_for_timeout(100)
    K("Control+Alt+KeyL"); ck("⌥⌘L connect mode", pg.locator(".connect-layer").count()==1)
    a=pg.locator("section.note.plain").bounding_box(); t=pg.locator(".table-note").bounding_box()
    pg.mouse.click(a["x"]+a["width"]/2, a["y"]+20); pg.wait_for_timeout(80); pg.mouse.click(t["x"]+t["width"]/2, t["y"]+20); pg.wait_for_timeout(150)
    ck("link made via keys", pg.locator(".link-line:not(.draft)").count()==1)
    K("Control+Alt+KeyF"); ck("⌥⌘F frame mode", pg.locator(".draw-layer:not(.connect-layer)").count()==1)
    K("Escape"); ck("Esc exits frame mode", pg.locator(".draw-layer").count()==0)
    K("Control+Alt+KeyL"); K("Escape"); ck("Esc exits connect", pg.locator(".connect-layer").count()==0)
    # general
    K("Control+KeyY"); ck("⌘Y history", pg.locator(".history-panel").count()==1)
    K("Control+KeyY"); ck("⌘Y toggles off", pg.locator(".history-panel").count()==0)
    K("Control+Slash"); ck("⌘/ help", pg.locator(".help").count()==1); K("Escape")
    K("Control+KeyK"); ck("⌘K search", pg.evaluate("document.activeElement.getAttribute('aria-label')")=="Board-оос хайх (⌘K)"); K("Escape"); K("Escape")
    pg.mouse.click(1000,700)
    K("Control+KeyF"); ck("⌘F search", pg.evaluate("document.activeElement.getAttribute('aria-label')")=="Board-оос хайх (⌘K)"); K("Escape"); K("Escape")
    pg.mouse.click(1000,700)
    K("Control+KeyN"); ck("⌘N chat", pg.evaluate("document.activeElement.id")=="chat-input")
    pg.keyboard.type("Талх"); pg.keyboard.press("Enter"); pg.wait_for_timeout(150)
    pg.mouse.click(1000,700)
    K("Control+Equal"); ck("⌘+ zoom", pg.locator(".zoom-pct").inner_text()=="110%")
    K("Control+Minus"); K("Control+Minus"); ck("⌘- zoom", pg.locator(".zoom-pct").inner_text()=="90%")
    K("Control+Digit0"); ck("⌘0 → 100%", pg.locator(".zoom-pct").inner_text()=="100%")
    # undo via ⌘Z after delete
    pn=pg.locator("section.note.plain"); pn.hover(); pn.locator("[aria-label$='цэс']").first.click(); pg.get_by_role("menuitem", name="Устгах").click(); pg.wait_for_timeout(150)
    pg.mouse.click(1000,700); K("Control+KeyZ"); ck("⌘Z undo", pg.locator("section.note.plain").count()==1)
    # bold in chat via ⌘B and in row edit
    K("Control+KeyN"); pg.keyboard.type("чухал үг"); pg.keyboard.press("Shift+Home"); K("Control+KeyB")
    ck("⌘B in chat", pg.locator("#chat-input").input_value()=="*чухал үг*"); pg.keyboard.press("Enter"); pg.wait_for_timeout(150)
    # folder: ⌘↑ and no ⇧⌘N inside
    pg.locator(".folder-card .folder-name").click(); pg.wait_for_timeout(300)
    pg.mouse.click(1000,700); pg.mouse.move(720,880); K("Control+Shift+KeyN"); ck("no folder inside folder", pg.locator(".folder-card").count()==0)
    pg.mouse.move(720,880); K("Control+Alt+KeyN"); ck("⌥⌘N works in folder", pg.locator("section.note.plain").count()==1); pg.keyboard.type("x"); pg.keyboard.press("Escape")
    pg.mouse.click(1000,700); K("Control+ArrowUp"); ck("⌘↑ back", pg.locator(".crumb").count()==0)
    # link delete key after moving a note (stale-board regression)
    ln=pg.locator(".link-hit").first
    hb=pg.locator(".table-note .handle").bounding_box(); pg.mouse.move(hb["x"]+40,hb["y"]+10); pg.mouse.down(); pg.mouse.move(hb["x"]+40,hb["y"]+90,steps=5); pg.mouse.up(); pg.wait_for_timeout(100)
    pt=pg.evaluate("(()=>{const r=document.querySelector('.link-hit').getBoundingClientRect(); return [r.x+r.width/2,r.y+r.height/2]})()")
    pg.mouse.click(pt[0],pt[1]); pg.wait_for_timeout(100)
    ty=pg.locator(".table-note").bounding_box()["y"]
    K("Delete"); ck("Delete removes link", pg.locator(".link-line:not(.draft)").count()==0)
    ck("note position kept after delete (no stale state)", abs(pg.locator(".table-note").bounding_box()["y"]-ty)<1)
    # menu hints
    pg.locator(".board-menu-btn").click(); pg.wait_for_timeout(100)
    ck("menu shows shortcuts", pg.locator(".board-menu .menu-kbd").count()+len([t for t in pg.locator(".board-menu .tile-kbd").all_inner_texts() if t.strip()])==11)
    pg.screenshot(path=O+"menu_keys.png", clip={"x":0,"y":40,"width":360,"height":460})
    print("\n".join(res)); print("errors", errs)
    b.close()
