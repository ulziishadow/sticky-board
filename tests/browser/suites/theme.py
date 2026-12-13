# -*- coding: utf-8 -*-
from _common import sync_playwright, launch, BASE, OUT, FIX, tool, pdf_info  # noqa: F401
O = OUT
res=[]
def ck(n,c): res.append(("OK " if c else "FAIL ")+n)
PASTE="""(([sel, text]) => { const el=document.querySelector(sel); el.focus(); const dt=new DataTransfer(); dt.setData('text/plain', text);
  el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true})); })"""
with sync_playwright() as p:
    b=launch(p)
    ctx=b.new_context(viewport={"width":1280,"height":800}, device_scale_factor=1, color_scheme="light")
    pg=ctx.new_page(); errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_timeout(400)
    c=pg.locator("#chat-input")
    for t in ["Кофе авах","Банк руу *заавал* залгах","#ажил Тайлан бичих","#ажил Багтай уулзах","#төсөл Дизайн батлуулах","#гэр Талх авах"]:
        c.fill(t); c.press("Enter"); pg.wait_for_timeout(80)
    pg.get_by_role("checkbox", name="Хийсэн: Кофе авах").first.click()
    tt="section.note.tag[aria-label='#төсөл']"; pg.locator(tt).hover(); pg.locator(f"{tt} .more").click(); pg.get_by_role("menuitem", name="Done").click()
    pg.evaluate(PASTE, ['#chat-input', 'Бараа\tТоо\tҮнэ\tДүн\nАлим\t3\t1200\t=B1*C1\nБанана\t2\t800\t=B2*C2\n'])
    pg.wait_for_timeout(300)
    # frame around #ажил
    pg.locator(".board-menu-btn").click(); pg.get_by_role("menuitem", name="Хүрээ зурах").click()
    a=pg.locator("section.note.tag[aria-label='#ажил']").bounding_box()
    pg.mouse.move(a["x"]-24,a["y"]-20); pg.mouse.down(); pg.mouse.move(a["x"]+a["width"]+24, a["y"]+a["height"]+24, steps=6); pg.mouse.up()
    pg.keyboard.type("Ажил"); pg.keyboard.press("Enter"); pg.wait_for_timeout(100)
    pg.locator(".zoom-pct").hover(); pg.wait_for_timeout(300); pg.get_by_role("button", name="Бүгдийг харах").click(); pg.mouse.move(640,300); pg.wait_for_timeout(300)
    ck("default theme follows system (light)", pg.evaluate("document.documentElement.dataset.theme")=="light")
    pg.screenshot(path=O+"theme_light.png")
    pg.locator(".board-menu-btn").click(); pg.wait_for_timeout(100)
    pg.screenshot(path=O+"theme_menu.png", clip={"x":0,"y":40,"width":320,"height":220})
    pg.get_by_role("radio", name="Шөнө").click(); pg.wait_for_timeout(400)
    ck("dark applied", pg.evaluate("document.documentElement.dataset.theme")=="dark")
    pg.mouse.click(640, 690); pg.wait_for_timeout(300)
    pg.locator(".done-btn").click(); pg.wait_for_timeout(200)
    pg.screenshot(path=O+"theme_dark.png")
    # persistence
    pg.wait_for_timeout(400); pg.reload(); pg.wait_for_timeout(500)
    ck("dark persisted", pg.evaluate("document.documentElement.dataset.theme")=="dark")
    # system mode follows OS
    pg.locator(".board-menu-btn").click(); pg.get_by_role("radio", name="Систем").click(); pg.wait_for_timeout(200)
    ck("system=light", pg.evaluate("document.documentElement.dataset.theme")=="light")
    pg.emulate_media(color_scheme="dark"); pg.wait_for_timeout(200)
    ck("system follows OS change to dark", pg.evaluate("document.documentElement.dataset.theme")=="dark")
    print("\n".join(res)); print("errors", errs)
    b.close()
