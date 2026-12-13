# -*- coding: utf-8 -*-
"""Word загвар: цонх, ашиглах, хуудсыг загвар болгох, засах, шинэ загвар, нэр, хуулбар, нуух/сэргээх"""
from _common import sync_playwright, launch, BASE, OUT, FIX, tool, pdf_info  # noqa: F401
import json, datetime
O = OUT
res=[]
def ck(n,c): res.append(("OK " if c else "FAIL ")+n)
today=datetime.date.today()
dot=f"{today.year}.{today.month:02d}.{today.day:02d}"
with sync_playwright() as p:
    b=launch(p)
    pg=b.new_page(viewport={"width":1440,"height":900}, device_scale_factor=2)
    errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(400)
    def saved():
        pg.wait_for_timeout(600)
        return json.loads(pg.evaluate("localStorage.getItem('sticky-board')"))
    def tpls():
        pg.wait_for_timeout(500)
        return json.loads(pg.evaluate("localStorage.getItem('sticky-board-templates')") or "{}")
    # 1. open from menu tile
    pg.locator(".board-menu-btn").click(); pg.get_by_role("menuitem", name="Word загвараас").click(); pg.wait_for_timeout(300)
    dlg=pg.get_by_role("dialog", name="Word загварууд")
    ck("panel open", dlg.count()==1)
    names=dlg.locator(".tpl-name").all_inner_texts()
    ck(f"builtins listed {names}", names==["Албан бичиг","Тайлан","Хурлын тэмдэглэл"])
    ck("thumbnails rendered", dlg.locator(".tpl-thumb .doc-body h1").count()>=2)
    pg.screenshot(path=O+"panel.png")
    # 2. use template → new page with today's date
    dlg.locator(".tpl-card", has_text="Хурлын тэмдэглэл").get_by_role("button", name="Ашиглах").click(); pg.wait_for_timeout(500)
    ck("panel closed", dlg.count()==0)
    docs=list(saved()["docs"].values())
    ck(f"page created with date {dot}", len(docs)==1 and dot in docs[0]["html"] and "{{" not in docs[0]["html"])
    # 3. write own content, save as template from Файл menu
    body=pg.locator(".doc-body").first
    body.click(); pg.keyboard.press("Control+KeyA"); pg.keyboard.press("Delete")
    pg.keyboard.type("Аяллын төлөвлөгөө"); pg.keyboard.press("Enter"); pg.keyboard.type("Огноо: {{огноо}}"); pg.wait_for_timeout(200)
    pg.get_by_role("button", name="Файл").click(); pg.get_by_role("button", name="Энэ хуудсыг загвар болгох").click(); pg.wait_for_timeout(400)
    ck("panel reopened with rename", dlg.count()==1 and dlg.locator(".tpl-name-input").count()==1)
    ck(f"suggested name ({dlg.locator('.tpl-name-input').input_value()})", dlg.locator(".tpl-name-input").input_value()=="Аяллын төлөвлөгөө")
    pg.keyboard.type("Аялал"); pg.keyboard.press("Enter"); pg.wait_for_timeout(200)
    t=tpls(); own=[v for v in t.values() if v["name"]=="Аялал"]
    ck("saved own template", len(own)==1 and "{{огноо}}" in own[0]["html"])
    ck("badge Миний", dlg.locator(".tpl-card", has_text="Аялал").locator(".tpl-badge").inner_text().startswith("Миний"))
    pg.screenshot(path=O+"panel_own.png")
    # 4. edit built-in Тайлан → page with banner
    dlg.locator(".tpl-card", has_text="Тайлан").get_by_role("button", name="Засах").click(); pg.wait_for_timeout(500)
    bar=pg.locator(".tpl-bar")
    ck("edit page with banner", bar.count()==1 and bar.locator(".tpl-bar-name").input_value()=="Тайлан")
    ed=pg.locator(".doc-page.tpl-editing .doc-body")
    ck("source keeps date token", "{{огноо}}" in ed.inner_text())
    ed.locator("h1").click(); pg.keyboard.press("End"); pg.keyboard.type(" (сар)")
    bar.locator(".tpl-bar-name").fill("Сарын тайлан")
    pg.screenshot(path=O+"editing.png")
    bar.get_by_role("button", name="Загварт хадгалах").click(); pg.wait_for_timeout(500)
    ck("page removed after save", pg.locator(".doc-page.tpl-editing").count()==0 and len(saved()["docs"])==1)
    ck("panel shows edited", dlg.locator(".tpl-card[data-tpl='report'] .tpl-name").inner_text()=="Сарын тайлан" and "Засварласан" in dlg.locator(".tpl-card[data-tpl='report'] .tpl-badge").inner_text())
    ck("template stored", "(сар)" in tpls()["report"]["html"])
    # 5. new template + cancel
    dlg.get_by_role("button", name="Шинэ загвар").click(); pg.wait_for_timeout(400)
    ck("blank template page", pg.locator(".doc-page.tpl-editing").count()==1 and pg.locator(".tpl-bar-name").input_value()=="Шинэ загвар")
    pg.locator(".tpl-bar").get_by_role("button", name="Болих").click(); pg.wait_for_timeout(400)
    ck("cancel removes page, back to panel", pg.locator(".doc-page.tpl-editing").count()==0 and dlg.count()==1 and len(tpls())==2)
    # 6. duplicate, hide builtin, undo, restore
    card=dlg.locator(".tpl-card", has_text="Албан бичиг")
    card.get_by_label("Албан бичиг загварын цэс").click(); pg.get_by_role("menuitem", name="Хуулбарлах").click(); pg.wait_for_timeout(200)
    ck("duplicate added", dlg.locator(".tpl-name", has_text="Албан бичиг (хуулбар)").count()==1)
    card.get_by_label("Албан бичиг загварын цэс").click(); pg.get_by_role("menuitem", name="Жагсаалтаас нуух").click(); pg.wait_for_timeout(200)
    ck("builtin hidden", dlg.locator(".tpl-card[data-tpl='letter']").count()==0 and dlg.locator(".tpl-restore").count()==1)
    dlg.locator(".tpl-undo button").click(); pg.wait_for_timeout(200)
    ck("undo brings back", dlg.locator(".tpl-card[data-tpl='letter']").count()==1)
    # reset edited builtin
    dlg.locator(".tpl-card[data-tpl='report']").get_by_label("Сарын тайлан загварын цэс").click(); pg.get_by_role("menuitem", name="Анхны загвар руу буцаах").click(); pg.wait_for_timeout(200)
    ck("reset builtin", dlg.locator(".tpl-card[data-tpl='report'] .tpl-name").inner_text()=="Тайлан")
    # 7. Esc closes; empty page chips include own template + more
    pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    ck("Esc closes", dlg.count()==0)
    pg.mouse.move(900,300); pg.keyboard.press("Control+Alt+KeyP"); pg.wait_for_timeout(400)
    chips=pg.locator(".doc-templates button").all_inner_texts()
    ck(f"chips {chips}", chips[:4]==["Албан бичиг","Тайлан","Хурлын тэмдэглэл","Аялал"] and chips[-1].startswith("Бүгд"))
    pg.locator(".doc-templates button", has_text="Аялал").click(); pg.wait_for_timeout(600)
    ck("chip inserts own template with date", any(("Огноо: "+dot) in d["html"] for d in saved()["docs"].values()))
    # 8. persists
    pg.reload(); pg.wait_for_timeout(700)
    pg.locator(".board-menu-btn").click(); pg.get_by_role("menuitem", name="Word загвараас").click(); pg.wait_for_timeout(300)
    ck("templates persist", dlg.locator(".tpl-name", has_text="Аялал").count()==1)
    ck("no errors "+str(errs[:2]), not errs)
    b.close()
for r in res: print(r)
