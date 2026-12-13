# -*- coding: utf-8 -*-
"""Sticker: самбар, дарж/чирж наах, сонгох, томруулах, эргүүлэх, тусгал, устгах/буцаах, folder руу"""
from _common import sync_playwright, launch, BASE, OUT, FIX, tool, pdf_info  # noqa: F401
import json, math
O = OUT
res=[]
def ck(n,c): res.append(("OK " if c else "FAIL ")+n)
with sync_playwright() as p:
    b=launch(p)
    pg=b.new_page(viewport={"width":1440,"height":900}, device_scale_factor=2)
    errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(400)
    def saved():
        pg.wait_for_timeout(300)  # board 200ms-ийн дараа хадгалагдана
        return json.loads(pg.evaluate("localStorage.getItem('sticky-board')"))
    def center(loc):
        bb=loc.locator(".sticker-art").bounding_box(); return (bb["x"]+bb["width"]/2, bb["y"]+bb["height"]/2)
    def S(): return pg.locator(".sticker")
    # 1. menu tile opens picker
    pg.locator(".board-menu-btn").click(); pg.wait_for_timeout(100)
    ck("menu has 8 tiles", pg.locator(".menu-tile").count()==8)
    pg.screenshot(path=O+"menu.png", clip={"x":0,"y":0,"width":360,"height":420})
    pg.get_by_role("menuitem", name="Sticker нэмэх").click(); pg.wait_for_timeout(200)
    ck("picker open", pg.locator(".sticker-picker").count()==1)
    tabs=pg.locator(".sp-tabs button").all_inner_texts()
    ck(f"pack tabs {tabs}", tabs==["Аялал","Төрсөн өдөр","Тэмдэг","Шинэ жил","Цагаан сар","Газрын зураг"])
    ck("8 travel stickers", pg.locator(".sp-item").count()==8)
    pg.locator(".sp-tabs button", has_text="Цагаан сар").click(); pg.wait_for_timeout(100)
    ck(f"Цагаан сар pack ({pg.locator('.sp-item').count()})", pg.locator(".sp-item").count()==8 and pg.get_by_label("Ул боов", exact=True).count()==1)
    pg.locator(".sp-tabs button", has_text="Төрсөн өдөр").click(); pg.wait_for_timeout(100)
    ck("Төрсөн өдөр pack has cake", pg.get_by_label("Бялуу", exact=True).count()==1)
    pg.screenshot(path=O+"picker_birthday.png", clip={"x":0,"y":40,"width":400,"height":560})
    pg.locator(".sp-tabs button", has_text="Шинэ жил").click(); pg.wait_for_timeout(100)
    pg.screenshot(path=O+"picker.png", clip={"x":0,"y":40,"width":400,"height":420})
    # 2. click → placed near center, tilted
    pg.get_by_label("Гацуур", exact=True).click(); pg.wait_for_timeout(300)
    ck("click places sticker", S().count()==1)
    st=list(saved()["stickers"].values())
    ck(f"saved kind/size ({st[0]['kind']}, {st[0]['size']}, rot {st[0]['rot']})", len(st)==1 and st[0]["kind"]=="tree" and st[0]["size"]==128 and -8<=st[0]["rot"]<=8)
    bb=S().first.bounding_box(); cx=bb["x"]+bb["width"]/2; cy=bb["y"]+bb["height"]/2
    ck(f"near view center ({cx:.0f},{cy:.0f})", abs(cx-720)<60 and abs(cy-400)<120)
    ck("outline without SVG filters (fast)", pg.locator(".sticker .st-cut").count()==1 and pg.locator("filter").count()==0)
    # 3. drag from picker to board
    src=pg.get_by_label("Цасан хүн", exact=True).bounding_box()
    pg.mouse.move(src["x"]+src["width"]/2, src["y"]+30); pg.mouse.down()
    pg.mouse.move(800, 300, steps=10)
    ck("ghost while dragging", pg.locator(".sp-ghost").count()==1)
    pg.mouse.move(1000, 250, steps=6); pg.mouse.up(); pg.wait_for_timeout(300)
    ck("drop places 2nd sticker", S().count()==2)
    c=center(pg.locator(".sticker", has=pg.get_by_label("Цасан хүн sticker")))
    ck(f"dropped centered at pointer ({c[0]:.0f},{c[1]:.0f})", abs(c[0]-1000)<3 and abs(c[1]-250)<3)
    # Esc closes picker
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
    ck("Esc closes picker", pg.locator(".sticker-picker").count()==0)
    # 4. ⌥⌘S at mouse
    pg.mouse.move(400, 600); pg.keyboard.press("Control+Alt+KeyS"); pg.wait_for_timeout(200)
    ck("⌥⌘S opens picker", pg.locator(".sticker-picker").count()==1)
    pg.locator(".sp-tabs button", has_text="Тэмдэг").click()
    pg.get_by_label("Зүрх", exact=True).click(); pg.wait_for_timeout(300)
    c=center(pg.locator(".sticker", has=pg.get_by_label("Зүрх sticker")))
    ck(f"⌥⌘S sticker at mouse ({c[0]:.0f},{c[1]:.0f})", abs(c[0]-400)<3 and abs(c[1]-600)<3)
    pg.keyboard.press("Escape")
    # 5. select heart: toolbar, grow, rotate, flip
    heart=pg.locator(".sticker", has=pg.get_by_label("Зүрх sticker"))
    heart.click(); pg.wait_for_timeout(150)
    ck("selected shows toolbar + handles", pg.locator(".sticker-tools").count()==1 and heart.locator(".st-size").count()==1 and heart.locator(".st-rot").count()==1)
    ck("toolbar name", pg.locator(".st-name").inner_text()=="Зүрх")
    pg.locator(".sticker-tools [aria-label='Томруулах']").click(); pg.wait_for_timeout(100)
    h=[s for s in saved()["stickers"].values() if s["kind"]=="heart"][0]
    c=center(heart)
    ck(f"+ grows 128→160, center kept ({h['size']}, {c[0]:.0f})", h["size"]==160 and abs(c[0]-400)<2)
    pg.locator(".sticker-tools [aria-label='Баруун тийш эргүүлэх']").click(); pg.locator(".sticker-tools [aria-label='Тусгал']").click(); pg.wait_for_timeout(100)
    h2=[s for s in saved()["stickers"].values() if s["kind"]=="heart"][0]
    ck(f"rotate +15, flip ({h2['rot']}, {h2.get('flip')})", h2["rot"]==h["rot"]+15 and h2.get("flip") is True)
    # drag corner handle → resize
    hb=heart.locator(".st-size").bounding_box(); art=heart.locator(".sticker-art").bounding_box()
    c0=(art["x"]+art["width"]/2, art["y"]+art["height"]/2)
    pg.mouse.move(hb["x"]+7, hb["y"]+7); pg.mouse.down()
    pg.mouse.move(c0[0]+150, c0[1]+150, steps=8); pg.mouse.up(); pg.wait_for_timeout(150)
    h3=[s for s in saved()["stickers"].values() if s["kind"]=="heart"][0]
    ck(f"corner drag resizes (~300 → {h3['size']})", abs(h3["size"]-300)<6 and abs(center(heart)[0]-400)<3)
    # rotate handle: drag to the right side → ~ +90°
    rb=heart.locator(".st-rot").bounding_box(); art=heart.locator(".sticker-art").bounding_box(); c0=(art["x"]+art["width"]/2, art["y"]+art["height"]/2)
    pg.mouse.move(rb["x"]+7, rb["y"]+7); pg.mouse.down()
    ang0=math.degrees(math.atan2(rb["y"]+7-c0[1], rb["x"]+7-c0[0]))
    pg.mouse.move(c0[0]+200, c0[1], steps=10); pg.mouse.up(); pg.wait_for_timeout(150)
    h4=[s for s in saved()["stickers"].values() if s["kind"]=="heart"][0]
    exp=h3["rot"]+(0-ang0)
    exp=((exp+180)%360)-180
    ck(f"rotate handle (rot {h4['rot']}, expected ~{exp:.0f})", abs(h4["rot"]-exp)<3 or abs(abs(h4["rot"]-exp)-360)<3)
    pg.screenshot(path=O+"selected.png")
    # cursors
    cur=lambda loc: loc.evaluate("e=>getComputedStyle(e).cursor")
    ck(f"cursors ({cur(heart.locator('.st-size'))}, {cur(heart.locator('.st-rot'))}, {cur(heart.locator('.sticker-art'))})", cur(heart.locator('.st-size'))=="nwse-resize" and cur(heart.locator('.st-rot'))=="grab" and cur(heart.locator('.sticker-art'))=="grab")
    # arrow keys nudge
    x0=h4["x"]; pg.keyboard.press("ArrowRight"); pg.keyboard.press("Shift+ArrowRight"); pg.wait_for_timeout(100)
    ck("arrows nudge 1 + 10", [s for s in saved()["stickers"].values() if s["kind"]=="heart"][0]["x"]==x0+11)
    # 6. click outside deselects
    pg.mouse.click(1300, 700); pg.wait_for_timeout(100)
    ck("outside click deselects", pg.locator(".sticker-tools").count()==0)
    # 7. drag moves without selecting
    t=pg.locator(".sticker", has=pg.get_by_label("Гацуур sticker")); tb=t.bounding_box()
    tr0=[s for s in saved()["stickers"].values() if s["kind"]=="tree"][0]
    pg.mouse.move(tb["x"]+tb["width"]/2, tb["y"]+tb["height"]/2); pg.mouse.down(); pg.mouse.move(tb["x"]+tb["width"]/2-200, tb["y"]+tb["height"]/2+50, steps=8); pg.mouse.up(); pg.wait_for_timeout(200)
    tr=[s for s in saved()["stickers"].values() if s["kind"]=="tree"][0]
    ck(f"drag moves ({tr['x']-tr0['x']}, {tr['y']-tr0['y']})", abs(tr["x"]-tr0["x"]+200)<3 and abs(tr["y"]-tr0["y"]-50)<3 and pg.locator(".sticker-tools").count()==0)
    # 8. Delete key + undo toast
    t.click(); pg.wait_for_timeout(100); pg.keyboard.press("Delete"); pg.wait_for_timeout(200)
    ck("Delete removes", "tree" not in [s["kind"] for s in saved()["stickers"].values()])
    ck(f"toast label ({pg.locator('.toast').inner_text()!r})", "«Гацуур» sticker устгагдлаа" in pg.locator(".toast").inner_text())
    pg.locator(".toast button").click(); pg.wait_for_timeout(200)
    ck("undo restores", "tree" in [s["kind"] for s in saved()["stickers"].values()])
    # 9. history panel
    pg.keyboard.press("Control+KeyY"); pg.wait_for_timeout(200)
    ht=pg.locator(".history-panel").inner_text()
    ck("history mentions sticker", "«Цасан хүн» sticker нэмэгдлээ" in ht)
    pg.keyboard.press("Escape")
    # 10. move into folder via toolbar
    pg.locator(".board-menu-btn").click(); pg.get_by_role("menuitem", name="Folder үүсгэх").click(); pg.keyboard.type("Аялал"); pg.keyboard.press("Enter"); pg.wait_for_timeout(200)
    sm=pg.locator(".sticker", has=pg.get_by_label("Цасан хүн sticker")); sm.click(); pg.wait_for_timeout(100)
    pg.locator(".sticker-tools [aria-label='Folder руу зөөх']").click(); pg.wait_for_timeout(150)
    pg.locator(".move-opt", has_text="Аялал").click(); pg.wait_for_timeout(400)
    fs_=json.loads(pg.evaluate("localStorage.getItem('sticky-board-folders')"))
    ck("sticker moved into folder", "snowman" not in [s["kind"] for s in saved()["stickers"].values()] and any(any(x["kind"]=="snowman" for x in v.get("stickers",{}).values()) for v in fs_.values()))
    # minimap shape
    ck(f"minimap shows stickers ({pg.locator('.mini-shape').count()} shapes)", pg.locator(".mini-shape.k-sticker").count()>=1 or pg.locator(".mini-shape").count()==0)
    # 11. reload persists, dark theme renders
    pg.wait_for_timeout(300); pg.reload(); pg.wait_for_timeout(700)
    ck("persist after reload", S().count()==2)
    pg.screenshot(path=O+"board.png")
    ck("no errors "+str(errs[:2]), not errs)
    b.close()
for r in res: print(r)
