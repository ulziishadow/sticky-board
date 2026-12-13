# -*- coding: utf-8 -*-
from _common import sync_playwright, launch, BASE, OUT, FIX, tool, pdf_info  # noqa: F401
import json
O = OUT
res=[]
def ck(n,c): res.append(("OK " if c else "FAIL ")+n)
with sync_playwright() as p:
    b=launch(p)
    pg=b.new_page(viewport={"width":1280,"height":800}, device_scale_factor=2)
    errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(400)
    c=pg.locator("#chat-input")
    for txt in ["Талх авах", "Сүү авах", "#ажил Тайлан бичих", "#table Төсөв | Үнэ"]:
        c.fill(txt); c.press("Enter"); pg.wait_for_timeout(200)
    t=pg.locator(".table-note").first
    cell=t.locator('[data-ri="0"] input')
    cell.nth(0).click(); pg.keyboard.type("Түрээс"); cell.nth(1).click(); pg.keyboard.type("500000"); pg.keyboard.press("Escape")
    # check one item
    pg.locator(".note").filter(has_text="Талх авах").get_by_role("checkbox").first.click(); pg.wait_for_timeout(150)
    # drag table (should not be recorded)
    hb=t.locator(".handle").bounding_box(); pg.mouse.move(hb["x"]+20,hb["y"]+10); pg.mouse.down(); pg.mouse.move(hb["x"]+120,hb["y"]+90,steps=6); pg.mouse.up(); pg.wait_for_timeout(100)
    # delete table via its ⋯ menu
    t.hover(); t.locator(".note-menu-btn, [aria-label$='цэс']").first.click(); pg.get_by_role("menuitem", name="Устгах").click(); pg.wait_for_timeout(200)
    ck("table deleted", pg.locator(".table-note").count()==0)
    pg.wait_for_timeout(5200)  # undo toast expires
    # open history
    pg.get_by_label("Цэс", exact=True).click(); pg.get_by_role("menuitem", name="Түүх · 7 хоног").click(); pg.wait_for_timeout(200)
    panel=pg.locator(".history-panel")
    ck("panel open", panel.count()==1)
    labels=panel.locator(".history-text p").all_inner_texts()
    print(labels)
    ck("deleted table on top", labels[0]=="«Хүснэгт» хүснэгт устгагдлаа")
    ck("cell typing merged", sum(1 for l in labels if "нүд" in l)<=2)
    ck("move not recorded", not any("зөө" in l for l in labels))
    ck("check recorded", "«Талх авах» хийгдлээ" in labels)
    ck("day group header", "Өнөөдөр" in panel.locator(".history-day-head").first.inner_text())
    pg.screenshot(path=O+"hist_panel.png", clip={"x":0,"y":0,"width":420,"height":620})
    # restore deleted table
    row=panel.locator(".history-row").first; row.hover(); row.locator(".history-undo").click(); pg.wait_for_timeout(400)
    print("restored", pg.locator(".table-note").count(), pg.locator(".table-note [data-ri='0'] input").evaluate_all("els => els.map(e => e.value)") if pg.locator(".table-note").count() else None)
    ck("table back with data", pg.locator(".table-note").count()==1 and pg.locator(".table-note [data-ri='0'] input").nth(1).input_value()=="500,000")
    labels=panel.locator(".history-text p").all_inner_texts()
    ck(f"restore entry ({labels[0]})", labels[0].startswith("Буцаалаа: «Хүснэгт» хүснэгт устгагдлаа") and panel.locator(".history-row").first.evaluate("e=>e.classList.contains('is-restore')"))
    # restore "Талх авах" check -> needs confirm? No later touches on that day besides? none
    r=panel.locator(".history-row").filter(has_text="«Талх авах» хийгдлээ"); r.hover(); r.locator(".history-undo").click(); pg.wait_for_timeout(200)
    ck("uncheck restored", pg.locator(".note").filter(has_text="Талх авах").get_by_role("checkbox").first.get_attribute("aria-checked") in ("false", None) )
    # restore first add of Талх → later touches exist → confirm
    r=panel.locator(".history-row").filter(has_text="«Талх авах» нэмэгдлээ"); r.hover(); r.locator(".history-undo").click(); pg.wait_for_timeout(150)
    ck("confirm shown", panel.locator(".history-confirm").count()==1 and "өөрчлөлт мөн буцна" in panel.locator(".history-confirm").inner_text())
    pg.screenshot(path=O+"hist_confirm.png", clip={"x":0,"y":0,"width":420,"height":620})
    panel.locator(".history-confirm").get_by_role("button", name="Болих").click()
    ck("cancel confirm", panel.locator(".history-confirm").count()==0)
    # persistence
    pg.wait_for_timeout(1200)
    stored=json.loads(pg.evaluate("localStorage.getItem('sticky-board-history')"))
    ck(f"history saved ({len(stored['entries'])} entries, {len(stored['objects'])} objects)", len(stored["entries"])>=8)
    pg.reload(); pg.wait_for_timeout(500)
    pg.get_by_label("Цэс", exact=True).click(); pg.get_by_role("menuitem", name="Түүх · 7 хоног").click(); pg.wait_for_timeout(200)
    ck("history after reload", pg.locator(".history-row").count()==len(stored["entries"]))
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
    ck("Esc closes", pg.locator(".history-panel").count()==0)
    # toast undo is still there and recorded
    c.fill("Устгах мөр"); c.press("Enter"); pg.wait_for_timeout(200)
    row=pg.locator(".note").filter(has_text="Устгах мөр").locator(".item", has_text="Устгах мөр").first
    print("toast-before", pg.locator(".toast").count())
    pg.evaluate("document.documentElement.dataset.theme='dark'")
    pg.get_by_label("Цэс", exact=True).click(); pg.get_by_role("menuitem", name="Түүх · 7 хоног").click(); pg.wait_for_timeout(200)
    pg.screenshot(path=O+"hist_dark.png", clip={"x":0,"y":0,"width":420,"height":620})
    print("\n".join(res)); print("errors", errs)
    b.close()
