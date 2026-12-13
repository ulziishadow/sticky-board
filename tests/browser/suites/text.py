# -*- coding: utf-8 -*-
from _common import sync_playwright, launch, BASE, OUT, FIX, tool, pdf_info  # noqa: F401
import json
O = OUT
res=[]
def ck(n,c): res.append(("OK " if c else "FAIL ")+n)
with sync_playwright() as p:
    b=launch(p)
    pg=b.new_page(viewport={"width":1440,"height":900}, device_scale_factor=2)
    errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(400)
    def saved(): return json.loads(pg.evaluate("localStorage.getItem('sticky-board')"))
    def T(): return pg.locator(".text-item").first
    # create at mouse
    pg.mouse.move(500,300); pg.keyboard.press("Control+Alt+KeyX"); pg.wait_for_timeout(300)
    ck("⌥⌘X creates text in edit mode", pg.locator(".text-item textarea").count()==1 and pg.evaluate("document.activeElement.tagName")=="TEXTAREA")
    bb=T().bounding_box(); ck(f"at mouse ({bb['x']:.0f},{bb['y']:.0f})", abs(bb["x"]-486)<4 and abs(bb["y"]-286)<4)
    ck("toolbar visible", pg.locator(".text-tools").count()==1)
    pg.keyboard.type("Төслийн зорилго"); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    t=list(saved()["texts"].values())
    ck("saved text", len(t)==1 and t[0]["text"]=="Төслийн зорилго" and t[0]["size"]==24)
    ck("display mode, no card background", pg.locator(".text-item .text-show").count()==1 and pg.evaluate("getComputedStyle(document.querySelector('.text-show')).backgroundColor") in ("rgba(0, 0, 0, 0)","transparent"))
    # style
    T().click(); pg.wait_for_timeout(200)
    pg.locator(".tt-swatch[aria-label='Улаан']").click()
    pg.locator(".tt-btn[aria-label^='Томруулах']").click(); pg.locator(".tt-btn[aria-label^='Томруулах']").click()
    pg.locator(".tt-btn[aria-label^='Тод']").click(); pg.wait_for_timeout(150)
    ck("still editing after toolbar clicks", pg.evaluate("document.activeElement.tagName")=="TEXTAREA")
    fs=pg.evaluate("getComputedStyle(document.querySelector('.text-item')).fontSize"); col=pg.evaluate("getComputedStyle(document.querySelector('.text-item')).color"); fw=pg.evaluate("getComputedStyle(document.querySelector('.text-item')).fontWeight")
    ck(f"size 32, red, bold ({fs}, {col}, {fw})", fs=="32px" and col=="rgb(192, 57, 43)" and fw=="700")
    ck("size label", pg.locator(".tt-size").inner_text()=="32")
    pg.keyboard.press("Control+Shift+Period"); pg.wait_for_timeout(100)
    ck("⇧⌘. grows to 40", pg.evaluate("getComputedStyle(document.querySelector('.text-item')).fontSize")=="40px")
    pg.keyboard.press("End"); pg.keyboard.press("Enter"); pg.keyboard.type("2026 он")
    h1=T().bounding_box()["height"]
    ck(f"grows with lines ({h1:.0f})", 90<h1<140)
    pg.screenshot(path=O+"text_edit.png")
    tw=pg.evaluate("(()=>{const g=document.querySelector('.text-grow'); const r=document.createRange(); r.selectNodeContents(document.querySelector('.text-grow')); return [g.getBoundingClientRect().width]})()")[0]
    ck(f"edit box fits text ({tw:.0f}px)", tw < 420)
    pg.mouse.click(1100,700); pg.wait_for_timeout(300)
    t=list(saved()["texts"].values())[0]
    ck("multi-line + style saved", t["text"]=="Төслийн зорилго\n2026 он" and t["color"]==1 and t["size"]==40 and t.get("bold") is True)
    # drag
    bb=T().bounding_box(); pg.mouse.move(bb["x"]+30,bb["y"]+20); pg.mouse.down(); pg.mouse.move(bb["x"]+130,bb["y"]+80,steps=6); pg.mouse.up(); pg.wait_for_timeout(200)
    nb=T().bounding_box(); ck("drag moves, not edit", abs(nb["x"]-bb["x"]-100)<3 and pg.locator(".text-item textarea").count()==0)
    # toolbar constant size when zoomed out
    T().click(); pg.wait_for_timeout(150); th1=pg.locator(".text-tools").bounding_box()["height"]; pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    pg.keyboard.press("Control+Minus"); pg.keyboard.press("Control+Minus"); pg.keyboard.press("Control+Minus"); pg.wait_for_timeout(300)
    T().click(); pg.wait_for_timeout(150); th2=pg.locator(".text-tools").bounding_box()["height"]
    gap=T().bounding_box()["y"]-(pg.locator(".text-tools").bounding_box()["y"]+th2)
    ck(f"toolbar same size when zoomed ({th1:.0f} vs {th2:.0f}, gap {gap:.0f})", abs(th1-th2)<2 and 5<gap<11)
    pg.keyboard.press("Escape"); pg.keyboard.press("Control+Digit0"); pg.wait_for_timeout(300)
    # empty new text dropped
    pg.mouse.move(900,200); pg.keyboard.press("Control+Alt+KeyX"); pg.wait_for_timeout(200); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    ck("empty new text dropped silently", len(saved()["texts"])==1 and pg.locator(".toast:not(.notice)").count()==0)
    # chat
    c=pg.locator("#chat-input"); c.fill("#текст Гарчиг"); c.press("Enter"); pg.wait_for_timeout(300)
    ck("#текст creates text", any(x["text"]=="Гарчиг" for x in saved()["texts"].values()))
    # delete + undo
    g=pg.locator(".text-item", has_text="Гарчиг"); g.click(); pg.wait_for_timeout(150)
    pg.locator(".tt-btn[aria-label='Устгах']").click(); pg.wait_for_timeout(200)
    ck("delete with undo toast", pg.locator(".text-item", has_text="Гарчиг").count()==0 and "бичвэр устгагдлаа" in pg.locator(".toast").inner_text())
    pg.locator(".toast button").click(); pg.wait_for_timeout(200)
    ck("undo restores", pg.locator(".text-item", has_text="Гарчиг").count()==1)
    # menu
    pg.locator(".board-menu-btn").click()
    mi=pg.get_by_role("menuitem", name="Дан бичвэр")
    ck("menu item with ⌥⌘X", mi.count()==1 and "⌥⌘X" in mi.inner_text())
    mi.click(); pg.wait_for_timeout(200); pg.keyboard.type("Цэснээс"); pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    ck("menu creates text", any(x["text"]=="Цэснээс" for x in saved()["texts"].values()))
    # search
    pg.keyboard.press("Control+KeyK"); pg.keyboard.type("зорилго"); pg.wait_for_timeout(300)
    ck("search finds text", pg.locator(".search-hit").count()>=1); pg.keyboard.press("Escape"); pg.keyboard.press("Escape")
    # link text → note
    c.fill("#note Холбох note"); c.press("Enter"); pg.wait_for_timeout(300); pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    pg.keyboard.press("Control+Alt+KeyL"); pg.wait_for_timeout(100)
    tb=pg.locator(".text-item", has_text="зорилго").bounding_box(); nb=pg.locator("[data-key^='notes:']").bounding_box()
    pg.mouse.click(tb["x"]+20,tb["y"]+20); pg.wait_for_timeout(100); pg.mouse.click(nb["x"]+60,nb["y"]+40); pg.wait_for_timeout(300)
    lk=list(saved()["links"].values())
    ck("link from text to note", len(lk)==1 and lk[0]["from"]["kind"]=="texts")
    pg.keyboard.press("Escape")
    # dark
    pg.evaluate("document.documentElement.dataset.theme='dark'"); pg.wait_for_timeout(200)
    ck("dark red brighter", pg.evaluate("getComputedStyle(document.querySelector('.text-item.tc-1')).color")=="rgb(240, 113, 103)")
    pg.locator(".text-item", has_text="зорилго").click(); pg.wait_for_timeout(150)
    pg.screenshot(path=O+"text_dark.png")
    pg.keyboard.press("Escape"); pg.evaluate("document.documentElement.dataset.theme='light'"); pg.wait_for_timeout(200)
    pg.screenshot(path=O+"text_light.png")
    # move to folder via toolbar
    pg.locator(".board-menu-btn").click(); pg.get_by_role("menuitem", name="Folder үүсгэх").click(); pg.keyboard.type("Ф"); pg.keyboard.press("Enter"); pg.wait_for_timeout(200)
    pg.locator(".text-item", has_text="Цэснээс").click(); pg.wait_for_timeout(150)
    pg.locator(".tt-btn[aria-label='Folder руу зөөх']").click(); pg.wait_for_timeout(150)
    pg.locator(".move-opt", has_text="Ф").click(); pg.wait_for_timeout(400)
    fs_=json.loads(pg.evaluate("localStorage.getItem('sticky-board-folders')"))
    ck("text moved into folder", pg.locator(".text-item", has_text="Цэснээс").count()==0 and any(any(x["text"]=="Цэснээс" for x in v["texts"].values()) for v in fs_.values()))
    pg.wait_for_timeout(300); pg.reload(); pg.wait_for_timeout(700)
    ck("persists after reload", pg.locator(".text-item").count()==2)
    ck("no errors "+str(errs[:2]), not errs)
    b.close()
for r in res: print(r)
