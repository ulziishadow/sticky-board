# -*- coding: utf-8 -*-
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "browser"))
from _common import sync_playwright, launch, BASE, OUT  # noqa: E402,F401
import json, sys, time, statistics
tiers = sys.argv[1:] or ["s","m","l","xl"]
INIT = r"""
(() => {
  const x = new XMLHttpRequest(); x.open('GET', '/perf/' + window.name + '.json', false); x.send();
  const d = JSON.parse(x.responseText);
  const mem = new Map([['sticky-board', d.board], ['sticky-board-folders', d.folders], ['sticky-board-history', d.history]]);
  window.__mem = mem; window.__saves = [];
  const ls = { getItem: k => mem.has(k) ? mem.get(k) : null,
    setItem: (k, v) => { mem.set(k, String(v)); window.__saves.push([k, String(v).length]); },
    removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i], get length() { return mem.size } };
  Object.defineProperty(window, 'localStorage', { value: ls, configurable: true });
  window.__ev = [];
  new PerformanceObserver(l => l.getEntries().forEach(e => { if (!/input/.test(e.name)) window.__ev.push([e.name, e.duration]); })).observe({ type: 'event', buffered: true, durationThreshold: 16 });
  window.__lt = [];
  new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push(e.duration))).observe({ type: 'longtask', buffered: true });
  window.__fr = []; window.__run = false;
  window.__fstart = () => { window.__fr = []; window.__ev = []; window.__lt = []; window.__run = true; let last = performance.now();
    const tick = t => { window.__fr.push(t - last); last = t; if (window.__run) requestAnimationFrame(tick); }; requestAnimationFrame(tick); };
  window.__fstop = () => { window.__run = false; const f = window.__fr.slice(1).sort((a,b)=>a-b);
    const p = q => f.length ? f[Math.min(f.length-1, Math.floor(q*f.length))] : 0;
    const total = f.reduce((a,b)=>a+b,0);
    return { fps: f.length ? Math.round(1000*f.length/total) : 0, p50: Math.round(p(.5)), p95: Math.round(p(.95)), max: Math.round(f.length? f[f.length-1]:0),
      janky: f.filter(x=>x>50).length, longtask: Math.round(window.__lt.reduce((a,b)=>a+b,0)),
      events: window.__ev.length ? Math.round(Math.max(...window.__ev.map(e=>e[1]))) : 0, top: window.__ev.slice().sort((a,b)=>b[1]-a[1]).slice(0,3).map(e=>e[0]+':'+Math.round(e[1])) }; };
})();
"""
out = {}
with sync_playwright() as p:
    b = launch(p, args=["--enable-precise-memory-info"])
    for tier in tiers:
        r = {}
        ctx = b.new_context(viewport={"width":1440,"height":900}, device_scale_factor=2)
        ctx.add_init_script(f"window.name={json.dumps(tier)};" + INIT)
        pg = ctx.new_page()
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
        t0 = time.time()
        pg.goto(BASE + "/", wait_until="commit")
        pg.wait_for_function("!!document.querySelector('.world [data-key=\"card:pending\"]') && document.querySelectorAll('.world > [data-key]').length > 3", timeout=300000, polling=50)
        r["load_ms"] = round(pg.evaluate("performance.now()"))
        pg.wait_for_timeout(1500)
        r["dom_nodes"] = pg.evaluate("document.getElementsByTagName('*').length")
        r["heap_mb"] = round(pg.evaluate("performance.memory.usedJSHeapSize")/1e6)
        # 1) хулганы дугуйгаар гүйлгэх (100% zoom)
        pg.mouse.move(700, 450)
        pg.evaluate("__fstart()")
        for i in range(50): pg.mouse.wheel(25, 15); pg.wait_for_timeout(16)
        pg.wait_for_timeout(300); r["pan_100"] = pg.evaluate("__fstop()")
        # 2) бүгдийг харахаар жижигрүүлээд гүйлгэх
        for i in range(12): pg.keyboard.press("Control+Minus"); pg.wait_for_timeout(60)
        pg.wait_for_timeout(800)
        r["zoom"] = pg.evaluate("JSON.parse(__mem.get('sticky-board')).viewport.zoom")
        pg.evaluate("__fstart()")
        for i in range(50): pg.mouse.wheel(-20, -10); pg.wait_for_timeout(16)
        pg.wait_for_timeout(300); r["pan_zoomed_out"] = pg.evaluate("__fstop()")
        pg.evaluate("__fstart()")
        for i in range(6): pg.keyboard.press("Control+Equal"); pg.wait_for_timeout(120)
        pg.wait_for_timeout(300); r["zoom_steps"] = pg.evaluate("__fstop()")
        pg.keyboard.press("Control+Digit0"); pg.wait_for_timeout(600)
        # 3) note чирэх
        tag = pg.locator("section.note.tag").first
        bb = tag.bounding_box() if tag.count() else None
        if bb and 0 < bb["y"] < 800:
            pg.mouse.move(bb["x"]+bb["width"]/2, bb["y"]+14); pg.mouse.down()
            pg.evaluate("__fstart()")
            for i in range(40): pg.mouse.move(bb["x"]+bb["width"]/2 + i*4, bb["y"]+14 + i*2); pg.wait_for_timeout(16)
            pg.mouse.up(); pg.wait_for_timeout(300); r["drag_note"] = pg.evaluate("__fstop()")
        # 4) чат талбарт бичих
        c = pg.locator("#chat-input"); c.click()
        pg.evaluate("__fstart()")
        t = time.time(); pg.keyboard.type("шинэ ажил бичиж байна тест", delay=30); typed = time.time()-t
        pg.wait_for_timeout(200); s = pg.evaluate("__fstop()"); s["slowest_key_ms"] = s.pop("events"); r["typing"] = s
        # 5) Enter: шинэ мөр нэмэх → харагдах хүртэл
        before = pg.evaluate("document.querySelectorAll('.row').length")
        pg.evaluate("__fstart()")
        t = time.time(); pg.keyboard.press("Enter")
        pg.wait_for_function(f"document.querySelectorAll('.row').length > {before}", polling="raf")
        r["add_item_ms"] = round((time.time()-t)*1000); pg.wait_for_timeout(400); r["add_item"] = pg.evaluate("__fstop()")
        # 6) check хийх
        pg.keyboard.press("Escape")
        pt = pg.evaluate("""(() => { for (const c of document.querySelectorAll('section.note .row:not(.is-done) .check')) { const r = c.getBoundingClientRect();
            if (r.top > 80 && r.bottom < 780 && r.left > 20 && r.right < 1400) return [r.left + r.width/2, r.top + r.height/2]; } return null; })()""")
        if pt:
            pg.evaluate("__fstart()"); pg.mouse.click(pt[0], pt[1]); pg.wait_for_timeout(500); s = pg.evaluate("__fstop()"); r["check_click_ms"] = s["events"]
        # 7) хайлт
        pg.keyboard.press("Control+KeyK"); pg.wait_for_timeout(200)
        pg.evaluate("__fstart()"); t = time.time()
        pg.keyboard.type("тайлан", delay=40)
        try:
            pg.wait_for_function("document.querySelectorAll('.search-hit').length > 0", polling="raf", timeout=20000)
            r["search_ms"] = round((time.time()-t)*1000)
        except Exception:
            r["search_ms"] = None; pg.wait_for_timeout(200); s = pg.evaluate("__fstop()"); r["search_slowest_key_ms"] = s["events"]
        pg.keyboard.press("Escape"); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        # 8) хадгалах өртөг (JSON болгох)
        r["save"] = pg.evaluate("""(() => { const o = JSON.parse(__mem.get('sticky-board')); const f = JSON.parse(__mem.get('sticky-board-folders')); const h = JSON.parse(__mem.get('sticky-board-history'));
            const m = fn => { const t = performance.now(); for (let i=0;i<3;i++) fn(); return Math.round((performance.now()-t)/3); };
            return { board_ms: m(()=>JSON.stringify(o)), folders_ms: m(()=>JSON.stringify(f)), history_ms: m(()=>JSON.stringify(h)) }; })()""")
        r["saves_during_test"] = pg.evaluate("__saves.length")
        # 9) folder нээх
        fc = pg.locator(".folder-card").first
        fb = fc.bounding_box()
        pg.mouse.move(700, 450)
        for _ in range(40):
            fb = fc.bounding_box()
            dx = max(-400, min(400, fb["x"] - 500)); dy = max(-400, min(400, fb["y"] - 300))
            if abs(dx) < 5 and abs(dy) < 5: break
            pg.mouse.wheel(dx, dy); pg.wait_for_timeout(60)
        pg.wait_for_timeout(500)
        fb = fc.bounding_box()
        pg.evaluate("__fstart()"); t = time.time()
        pg.mouse.click(fb["x"] + 60, fb["y"] + 100)
        pg.wait_for_function("!!document.querySelector('.crumb')", polling="raf", timeout=60000)
        r["open_folder_ms"] = round((time.time()-t)*1000); pg.evaluate("__fstop()")
        r["errors"] = errs[:2]
        out[tier] = r
        print(tier, json.dumps(r, ensure_ascii=False), flush=True)
        ctx.close()
    b.close()
json.dump(out, open(OUT + "bench.json", "w"), ensure_ascii=False, indent=1)
# Хурдны доод хязгаар: удаашрал (регресс) гарвал анхааруулна. Mac (M чип) дээр эдгээрээс хамаагүй сайн байх ёстой.
LIMITS = {"s": (2000, 30, 40), "m": (3000, 25, 50), "l": (5000, 20, 60), "xl": (10000, 15, 80)}
for tier, r in out.items():
    if tier not in LIMITS:
        continue
    load, fps, typing = LIMITS[tier]
    ok = r["load_ms"] <= load
    print(("OK " if ok else "FAIL ") + f"{tier}: нээгдэх {r['load_ms']} мс (≤ {load})")
    ok = r["pan_100"]["fps"] >= fps
    print(("OK " if ok else "FAIL ") + f"{tier}: гүйлгэх {r['pan_100']['fps']} fps (≥ {fps})")
    ok = r["typing"]["p50"] <= typing
    print(("OK " if ok else "FAIL ") + f"{tier}: бичих кадр {r['typing']['p50']} мс (≤ {typing})")
    print(("OK " if not r["errors"] else "FAIL ") + f"{tier}: алдаагүй {r['errors']}")
