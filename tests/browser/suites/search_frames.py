# -*- coding: utf-8 -*-
from _common import sync_playwright, launch, BASE, OUT, FIX, tool, pdf_info  # noqa: F401
res=[]
def ck(n,c): res.append(("OK " if c else "FAIL ")+n)
with sync_playwright() as p:
    b=launch(p)
    pg=b.new_page(viewport={"width":1280,"height":800}, device_scale_factor=2)
    errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(400)
    pg.evaluate("document.documentElement.dataset.theme='dark'")
    c=pg.locator("#chat-input")
    for t in ["#feature a","#todo b","#урдаас-захиалах c","#үнийн-санал d","#schneider e","#x1 f","#x2 g","#x3 h"]:
        c.fill(t); c.press("Enter"); pg.wait_for_timeout(80)
    # frames
    for i,name in enumerate(["Миний төсөлүүд","Хоёр дахь хүрээ","Гурав"]):
        pg.locator(".board-menu-btn").click(); pg.get_by_role("menuitem", name="Хүрээ зурах").click()
        pg.mouse.move(100+i*150, 500); pg.mouse.down(); pg.mouse.move(220+i*150, 600, steps=4); pg.mouse.up()
        pg.keyboard.type(name); pg.keyboard.press("Enter"); pg.wait_for_timeout(100)
    pg.locator(".board-menu-btn").click(); pg.get_by_role("menuitem", name="Folder үүсгэх").click(); pg.wait_for_timeout(150)
    pg.keyboard.type("ESP32-S3-mmwave sensor урт нэртэй folder"); pg.keyboard.press("Enter"); pg.wait_for_timeout(150)
    pg.locator(".folder-card .folder-name").click(); pg.wait_for_timeout(300)
    c.fill("#мэдээлэл-оруулах-маш-урт-нэртэй 1"); c.press("Enter"); pg.wait_for_timeout(150)
    pg.locator(".crumb-back").click(); pg.wait_for_timeout(300)
    pg.keyboard.press("Control+k"); pg.wait_for_timeout(300)
    # stray dashed dots outside results?
    stray=pg.evaluate("""() => { const box=document.querySelector('.search-results').getBoundingClientRect();
      return Array.from(document.querySelectorAll('.search .hit-dot')).filter(d=>{const r=d.getBoundingClientRect(); return r.bottom>box.bottom+1 && r.height>0 && getComputedStyle(d).position==='absolute';}).length }""")
    ck(f"no stray dots ({stray})", stray==0)
    ck("frame dot in flow", pg.evaluate("getComputedStyle(document.querySelector('.hit-dot.dashed')).position")=="static")
    pg.screenshot(path="search_frames.png", clip={"x":860,"y":44,"width":420,"height":756})
    print("\n".join(res)); print("errors", errs)
    b.close()
