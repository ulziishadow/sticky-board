#!/usr/bin/env python3
"""
Хөтөч дээрх бүх тестийг ажиллуулна.

    npm run test:browser                # build → vite preview → бүх тест → дүгнэлт
    npm run test:browser -- folder text # зөвхөн эдгээр
    npm run test:perf                   # том board (culling) + хурдны хэмжилт
    STICKY_BROWSER=webkit npm run test:browser   # Safari-ийн хөдөлгүүрээр (Tauri-тэй адил)

Тест бүр «OK …» / «FAIL …» мөр хэвлэнэ. Зураг, татсан файлууд tests/browser/out/<тест>/ дотор.
"""
import os
import shutil
import signal
import socket
import subprocess
import sys
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
SUITES = os.path.join(HERE, "suites")
PERF = os.path.join(ROOT, "tests", "perf")
OUT = os.path.join(HERE, "out")

# Ажиллах дараалал: үндсэн урсгал эхэлж, удаан нь сүүлд
ORDER = [
    "e2e", "keys", "features", "folder", "links", "links_frame", "theme", "history",
    "search_frames", "search_map", "privacy_lists", "select", "formula", "paste", "fill",
    "framecolor", "grip", "card", "more", "pend", "mouse", "text", "doc", "docpages", "feat3",
    "tablenav", "template", "sticker", "maps",
]

GREEN, RED, DIM, BOLD, RESET = "\033[32m", "\033[31m", "\033[2m", "\033[1m", "\033[0m"
if not sys.stdout.isatty():
    GREEN = RED = DIM = BOLD = RESET = ""


def free_port(start=4173):
    for port in range(start, start + 50):
        with socket.socket() as s:
            if s.connect_ex(("127.0.0.1", port)) != 0:
                return port
    raise RuntimeError("Сул порт олдсонгүй")


def wait_up(url, seconds=60):
    # localhost руу шууд (системийн proxy тохиргоог үл тооно)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    end = time.time() + seconds
    while time.time() < end:
        try:
            with opener.open(url, timeout=2) as r:
                if r.status == 200:
                    return
        except Exception:
            time.sleep(0.3)
    raise RuntimeError(f"{url} асахгүй байна")


def run_suite(path, name, url, timeout=900):
    """Нэг тестийг ажиллуулаад (OK, FAIL мөрүүд, анхааруулга, гаралт) буцаана."""
    out_dir = os.path.join(OUT, name)
    os.makedirs(out_dir, exist_ok=True)
    env = dict(os.environ, STICKY_URL=url, STICKY_SUITE=name, PYTHONPATH=HERE, PYTHONIOENCODING="utf-8")
    t0 = time.time()
    try:
        p = subprocess.run([sys.executable, path], cwd=out_dir, env=env, capture_output=True, text=True, timeout=timeout, encoding="utf-8")
        text = p.stdout + p.stderr
        code = p.returncode
    except subprocess.TimeoutExpired as e:
        text = (e.stdout or "") + (e.stderr or "") if isinstance(e.stdout, str) else ""
        text += f"\nTIMEOUT {timeout} сек"
        code = -1
    oks = [l[3:] for l in text.splitlines() if l.startswith("OK ")]
    fails = [l[5:] for l in text.splitlines() if l.startswith("FAIL ")]
    if code != 0:
        tail = [l for l in text.splitlines() if l.strip()][-6:]
        fails.append("унасан: " + " | ".join(tail))
    warns = [l for l in text.splitlines() if l.startswith("errors ") and l.strip() != "errors []"]
    open(os.path.join(out_dir, "output.txt"), "w", encoding="utf-8").write(text)
    return oks, fails, warns, time.time() - t0


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = {a for a in sys.argv[1:] if a.startswith("--")}
    perf = "--perf" in flags

    if "--no-build" not in flags:
        print(f"{DIM}› npm run build{RESET}")
        subprocess.run(["npm", "run", "build"], cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
    if perf:
        print(f"{DIM}› том board-ууд үүсгэж байна (S, M, L, XL)…{RESET}")
        subprocess.run(["npx", "vitest", "run", "--config", "tests/perf/vitest.perf.config.ts"], cwd=ROOT, check=True, stdout=subprocess.DEVNULL)

    port = free_port()
    url = f"http://localhost:{port}"
    server = subprocess.Popen(
        ["npx", "vite", "preview", "--port", str(port), "--strictPort"],
        cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True,
    )
    total_ok = total_fail = 0
    failed = []
    try:
        wait_up(url)
        if perf:
            plan = [(os.path.join(PERF, f"{n}.py"), n) for n in ["cull", "bench"]]
        else:
            names = args or ORDER
            unknown = [n for n in names if not os.path.exists(os.path.join(SUITES, f"{n}.py"))]
            if unknown:
                sys.exit(f"Ийм тест алга: {', '.join(unknown)}")
            plan = [(os.path.join(SUITES, f"{n}.py"), n) for n in names]
        browser = os.environ.get("STICKY_BROWSER", "chromium")
        print(f"{BOLD}{len(plan)} тест · {browser} · {url}{RESET}\n")
        for path, name in plan:
            oks, fails, warns, secs = run_suite(path, name, url)
            total_ok += len(oks)
            total_fail += len(fails)
            mark = f"{GREEN}✓{RESET}" if not fails else f"{RED}✗{RESET}"
            print(f"{mark} {name:<14} {len(oks):>3} OK" + (f", {RED}{len(fails)} FAIL{RESET}" if fails else "") + f"  {DIM}{secs:.0f} сек{RESET}")
            for f in fails:
                print(f"    {RED}FAIL{RESET} {f}")
            for w in warns:
                print(f"    {DIM}анхааруулга: {w[:160]}{RESET}")
            if fails:
                failed.append(name)
            if perf and name == "bench":
                for l in oks:
                    print(f"    {DIM}{l}{RESET}")
    finally:
        try:
            os.killpg(server.pid, signal.SIGTERM)
        except Exception:
            server.terminate()
        if perf:
            shutil.rmtree(os.path.join(ROOT, "dist", "perf"), ignore_errors=True)

    print()
    if failed:
        print(f"{RED}{BOLD}{total_fail} шалгалт амжилтгүй{RESET} ({', '.join(failed)}), {total_ok} амжилттай.")
        print(f"{DIM}Дэлгэрэнгүй: tests/browser/out/<тест>/output.txt{RESET}")
        sys.exit(1)
    print(f"{GREEN}{BOLD}Бүгд амжилттай: {total_ok} шалгалт.{RESET}")


if __name__ == "__main__":
    main()
