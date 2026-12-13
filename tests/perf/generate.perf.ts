/**
 * Хурдны тестэд зориулсан том board-ууд — апп-ын өөрийн функцээр (жинхэнэ өгөгдөлтэй адил).
 * Ажиллуулах: npm run test:perf (tests/perf/vitest.perf.config.ts)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { it } from "vitest";
import * as B from "../../src/lib/board";
import { emptyHistory, record } from "../../src/lib/history";
import type { BoardData } from "../../src/lib/types";

/** `vite preview` эндээс өгнө: /perf/<хэмжээ>.json */
const OUT = resolve(__dirname, "../../dist/perf") + "/";
mkdirSync(OUT, { recursive: true });
let seq = 0;
const nid = () => `p${(seq++).toString(36)}`;
const WORDS = "төсөл тайлан уулзалт хурал гэрээ санхүү борлуулалт маркетинг дизайн хөгжүүлэлт тест засвар захиалга нийлүүлэлт агуулах ажилтан цалин төлбөр зардал орлого".split(" ");
const w = (n: number, s: number) => Array.from({ length: n }, (_, i) => WORDS[(s * 7 + i * 3) % WORDS.length]).join(" ");
const DAY = 86400000;
const T0 = new Date(2026, 11, 12, 9).getTime();
const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Нэг board дүүргэнэ: k — хэмжээний коэффициент */
function fill(b: BoardData, k: number, withDays: boolean, hist: { h: ReturnType<typeof emptyHistory>; at: object }) {
  let i = 0;
  const spot = () => {
    const n = i++;
    return { x: (n % 14) * 330, y: Math.floor(n / 14) * 420 };
  };
  const rec = (prev: BoardData, next: BoardData, t: number) => {
    hist.h = record(hist.h, prev, next, t, undefined, hist.at as never);
    return next;
  };
  let t = T0 - 6 * DAY;
  if (withDays)
    for (let d = 0; d < 30 * k; d++) {
      const day = key(new Date(T0 - d * DAY));
      const s = spot();
      for (let j = 0; j < 4; j++) {
        const id = nid();
        b = rec(b, B.addItem(b, `${w(4, d + j)} ${j + 1}`, day, (t += 1000), id, s), t);
        if (j < 2) b = B.toggleItem(b, "days", day, id, t);
      }
    }
  for (let n = 0; n < 40 * k; n++) {
    const s = spot();
    const tag = `${WORDS[n % WORDS.length]}${n}`;
    for (let j = 0; j < 6; j++) {
      const id = nid();
      b = rec(b, B.addTagItem(b, tag, `${w(5, n + j)} *${WORDS[j]}*`, (t += 1000), id, s), t);
      if (j % 3 === 0) b = B.toggleItem(b, "tags", tag, id, t);
    }
  }
  for (let n = 0; n < 30 * k; n++) {
    const text = Array.from({ length: 3 + (n % 4) }, (_, j) => `${j % 2 ? "- " : ""}${w(6, n + j)}`).join("\n");
    b = rec(b, B.addPlainNote(b, text, (t += 1000), nid(), spot()), t);
  }
  for (let n = 0; n < 8 * k; n++) {
    const id = nid();
    const cols = ["Нэр", "Тоо", "Үнэ", "Дүн", "Тайлбар", "Огноо"];
    b = B.addTable(b, `Хүснэгт ${n}`, cols, (t += 1000), id, nid(), spot(), 15);
    for (let r = 0; r < 14; r++) b = B.addRow(b, id, undefined as never, nid(), t);
    const rows = b.tables[id].rows;
    rows.forEach((row, r) => {
      b = B.setCell(b, id, row.id, 0, `${WORDS[r % WORDS.length]} ${r}`, t);
      b = B.setCell(b, id, row.id, 1, String(r + 1), t);
      b = B.setCell(b, id, row.id, 2, String((r + 3) * 1500), t);
      b = B.setCell(b, id, row.id, 3, `=B${r + 1}*C${r + 1}`, t);
      b = B.setCell(b, id, row.id, 4, w(3, r), t);
    });
    b = rec(b, b, t);
  }
  for (let n = 0; n < 3 * k; n++) {
    const para = Array.from({ length: 12 }, (_, j) => `<p>${w(40, n + j)}.</p>`).join("");
    const html = `<h1>Тайлан ${n}</h1>${para}<h2>Хүснэгт</h2><table><tbody>${Array.from({ length: 6 }, (_, r) => `<tr><td>${w(2, r)}</td><td>${r * 100}</td><td>${w(3, r + 1)}</td></tr>`).join("")}</tbody></table><ul>${Array.from({ length: 8 }, (_, j) => `<li>${w(8, j)}</li>`).join("")}</ul>${para}`;
    b = rec(b, B.addDoc(b, html, (t += 1000), nid(), spot()), t);
  }
  // Хүрээ, холбоос
  for (let n = 0; n < 6 * k; n++) b = B.addFrame(b, { x: (n % 7) * 660 - 20, y: Math.floor(n / 7) * 840 - 40, w: 640, h: 800 }, nid(), t);
  const ends = [
    ...Object.keys(b.tags).map((id) => ({ kind: "tags" as const, id })),
    ...Object.keys(b.notes).map((id) => ({ kind: "notes" as const, id })),
  ];
  for (let n = 0; n < 20 * k && ends.length > 2; n++) b = B.addLink(b, ends[(n * 7) % ends.length], ends[(n * 13 + 5) % ends.length], nid(), t);
  return b;
}

it("том board-ууд үүсгэх (S, M, L, XL)", () => {
  for (const [name, k] of [["s", 1], ["m", 4], ["l", 10], ["xl", 25]] as const) {
    seq = 0;
    const hist = { h: emptyHistory(), at: {} };
    let main = fill(B.emptyBoard(), k, true, hist);
    const folders: Record<string, BoardData> = {};
    for (let f = 0; f < 4 + k; f++) {
      const id = nid();
      main = B.addFolder(main, `Folder ${f}`, T0, id, { x: -400, y: f * 160 });
      hist.at = { id, name: `Folder ${f}` };
      folders[id] = fill(B.folderBoard(), Math.max(1, Math.round(k / 3)), false, hist);
    }
    main.viewport = { zoom: 1, panX: 0, panY: 0 };
    const cards = (b: BoardData) =>
      Object.values(b.days).filter(B.hasPending).length + Object.keys(b.tags).length + Object.keys(b.notes).length + Object.keys(b.tables).length + Object.keys(b.docs).length + Object.keys(b.folders).length;
    const data = { board: JSON.stringify(main), folders: JSON.stringify(folders), history: JSON.stringify(hist.h) };
    writeFileSync(`${OUT}${name}.json`, JSON.stringify(data));
    const fc = Object.values(folders).reduce((a, b) => a + cards(b), 0);
    console.log(name, "main cards", cards(main), "folder cards", fc, "links", Object.keys(main.links).length, "history", hist.h.entries.length,
      "MB board", (data.board.length / 1e6).toFixed(2), "folders", (data.folders.length / 1e6).toFixed(2), "history", (data.history.length / 1e6).toFixed(2));
  }
}, 600000);

it("хоосон board (харьцуулах суурь)", () => {
  let b = B.emptyBoard();
  b = B.addFolder(b, "F", T0, "f0", { x: -400, y: 0 });
  const data = { board: JSON.stringify(b), folders: JSON.stringify({ f0: B.folderBoard() }), history: JSON.stringify(emptyHistory()) };
  writeFileSync(`${OUT}e.json`, JSON.stringify(data));
});
