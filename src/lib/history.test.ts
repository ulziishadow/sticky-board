import { describe, expect, it } from "vitest";
import { addItem, addTable, addTagItem, editItem, emptyBoard, moveNote, removeNote, setCell, toggleItem } from "./board";
import { emptyHistory, laterTouches, prune, record, restoreEntry, sanitizeHistory, type HistoryData } from "./history";
import type { BoardData } from "./types";

const DAY = "2026-12-10";
const T0 = new Date(2026, 11, 10, 9, 0).getTime();
const MIN = 60 * 1000;

/** Board-ын дараалсан өөрчлөлтүүдийг түүхэнд бичнэ */
function play(start: BoardData, steps: [number, (b: BoardData) => BoardData][]) {
  let b = start;
  let h: HistoryData = emptyHistory();
  for (const [t, fn] of steps) {
    const next = fn(b);
    h = record(h, b, next, t);
    b = next;
  }
  return { b, h };
}

describe("түүх", () => {
  it("үйлдэл бүр нэг мөр, шинэ нь эхэндээ, ойлгомжтой нэртэй", () => {
    const { h } = play(emptyBoard(), [
      [T0, (b) => addItem(b, "Талх авах", DAY, T0, "i1")],
      [T0 + MIN, (b) => addItem(b, "Сүү", DAY, T0, "i2")],
      [T0 + 2 * MIN, (b) => toggleItem(b, "days", DAY, "i1", T0)],
    ]);
    expect(h.entries.map((e) => e.label)).toEqual(["«Талх авах» хийгдлээ", "«Сүү» нэмэгдлээ", "«Талх авах» нэмэгдлээ"]);
    expect(h.entries[0].where).toBe("Пүрэв 12/10");
  });

  it("зөөх нь түүхэнд бичигдэхгүй", () => {
    const start = addItem(emptyBoard(), "Талх", DAY, T0, "i1");
    const { h } = play(start, [[T0, (b) => moveNote(b, "days", DAY, 500, 400)]]);
    expect(h.entries).toHaveLength(0);
  });

  it("үргэлжлүүлэн бичих нь нэг мөр болно; 2 минутаас хойш шинэ мөр", () => {
    const start = addTable(emptyBoard(), "Төсөв", ["Нэр", "Үнэ"], T0, "t1", "r1");
    const { h } = play(start, [
      [T0, (b) => setCell(b, "t1", "r1", 1, "1", T0)],
      [T0 + 1000, (b) => setCell(b, "t1", "r1", 1, "12", T0)],
      [T0 + 2000, (b) => setCell(b, "t1", "r1", 1, "120", T0)],
      [T0 + 10 * MIN, (b) => setCell(b, "t1", "r1", 1, "1200", T0)],
    ]);
    expect(h.entries).toHaveLength(2);
    expect(h.entries[1].label).toBe("B1 нүд засагдлаа");
    expect(h.entries[1].where).toBe("Төсөв");
  });

  it("устгасан хүснэгтийг буцаахад бусад note хөндөгдөхгүй", () => {
    let start = addTable(emptyBoard(), "Төсөв", ["Нэр"], T0, "t1", "r1");
    start = setCell(start, "t1", "r1", 0, "Түрээс", T0);
    const { b, h } = play(start, [
      [T0, (x) => removeNote(x, "tables", "t1").board],
      [T0 + MIN, (x) => addItem(x, "Дараа нь нэмсэн", DAY, T0, "i9")],
    ]);
    expect(b.tables.t1).toBeUndefined();
    const del = h.entries[1];
    expect(del.label).toBe("«Төсөв» хүснэгт устгагдлаа");
    expect(laterTouches(h, del.id)).toBe(0);
    const r = restoreEntry(b, h, del.id, T0 + 2 * MIN)!;
    expect(r.tables.t1.rows[0].cells[0]).toBe("Түрээс");
    expect(r.tables.t1.z).toBe(b.topZ + 1);
    expect(r.days[DAY].items[0].text).toBe("Дараа нь нэмсэн");
  });

  it("буцаах нь одоогийн байрлалыг хадгалж, дараагийн засварыг тоолно; буцаалтыг дахин буцаана", () => {
    let start = addTagItem(emptyBoard(), "ажил", "Тайлан", T0, "i1");
    start = moveNote(start, "tags", "ажил", 50, 60);
    const { b, h } = play(start, [
      [T0, (x) => editItem(x, "tags", "ажил", "i1", "Тайлан бичих", T0)],
      [T0 + 5 * MIN, (x) => toggleItem(x, "tags", "ажил", "i1", T0)],
      [T0 + 6 * MIN, (x) => moveNote(x, "tags", "ажил", 300, 300)],
    ]);
    const edit = h.entries[1];
    expect(edit.label).toBe("«Тайлан бичих» засагдлаа");
    expect(laterTouches(h, edit.id)).toBe(1);
    const r = restoreEntry(b, h, edit.id, T0 + 7 * MIN)!;
    expect(r.tags["ажил"].items[0]).toMatchObject({ text: "Тайлан", done: false });
    expect(r.tags["ажил"]).toMatchObject({ x: 300, y: 300 });
    // Буцаалтыг тэмдэглээд дахин буцаана
    const h2 = record(h, b, r, T0 + 7 * MIN, { label: `Буцаалаа: ${edit.label}`, restore: true });
    expect(h2.entries[0]).toMatchObject({ label: "Буцаалаа: «Тайлан бичих» засагдлаа", restore: true });
    const back = restoreEntry(r, h2, h2.entries[0].id, T0 + 8 * MIN)!;
    expect(back.tags["ажил"].items[0]).toMatchObject({ text: "Тайлан бичих", done: true });
  });

  it("шинээр үүссэн зүйлийг буцаавал арилна", () => {
    const { b, h } = play(emptyBoard(), [[T0, (x) => addTable(x, "Жагсаалт", ["А"], T0, "t1", "r1")]]);
    expect(h.entries[0].label).toBe("«Жагсаалт» хүснэгт үүслээ");
    expect(restoreEntry(b, h, h.entries[0].id, T0)!.tables.t1).toBeUndefined();
  });

  it("7 хоногоос хуучин мөр болон хэрэггүй агуулга цэвэрлэгдэнэ; ижил агуулга нэг удаа", () => {
    const { h } = play(emptyBoard(), [
      [T0, (b) => addItem(b, "a", DAY, T0, "i1")],
      [T0 + MIN, (b) => toggleItem(b, "days", DAY, "i1", T0)],
      [T0 + 2 * MIN, (b) => toggleItem(b, "days", DAY, "i1", T0)],
      [T0 + 3 * MIN, (b) => toggleItem(b, "days", DAY, "i1", T0)],
    ]);
    // Нэмэхээс өмнө байгаагүй (null) + check хийгдээгүй/хийгдсэн 2 хувилбар
    expect(Object.keys(h.objects)).toHaveLength(2);
    const later = prune(h, T0 + 3 * MIN + 7 * 24 * 60 * MIN - 30 * 1000);
    expect(later.entries).toHaveLength(1);
    expect(Object.keys(later.objects)).toHaveLength(1);
    expect(prune(h, T0 + 9 * 24 * 60 * MIN).entries).toHaveLength(0);
  });

  it("эвдэрсэн файл → хоосон түүх", () => {
    expect(sanitizeHistory({ nope: 1 }, T0).entries).toEqual([]);
    expect(sanitizeHistory(null, T0).entries).toEqual([]);
  });
});

describe("түүх — нийлүүлэх дүрэм", () => {
  it("Enter-ээр нэмсэн хоосон мөр + бичсэн нь нэг мөр; хүснэгт үүсгээд бичих нь тусдаа", async () => {
    const { insertBlankItem } = await import("./board");
    const start = addItem(emptyBoard(), "Эхний", DAY, T0, "i1");
    const a = play(start, [
      [T0, (b) => insertBlankItem(b, "days", DAY, "i1", "i2", T0)],
      [T0 + 1000, (b) => editItem(b, "days", DAY, "i2", "Хоёр", T0)],
    ]);
    expect(a.h.entries.map((e) => e.label)).toEqual(["«Хоёр» нэмэгдлээ"]);
    const t = play(emptyBoard(), [
      [T0, (b) => addTable(b, "Т", ["А"], T0, "t1", "r1")],
      [T0 + 1000, (b) => setCell(b, "t1", "r1", 0, "x", T0)],
    ]);
    expect(t.h.entries.map((e) => e.label)).toEqual(["A1 нүд засагдлаа", "«Т» хүснэгт үүслээ"]);
  });
});

describe("түүх — хоосон note", () => {
  it("үүсгээд бичилгүй арилгавал түүхэнд үлдэхгүй", async () => {
    const { addPlainNote } = await import("./board");
    const t = play(emptyBoard(), [
      [T0, (b) => addPlainNote(b, "", T0, "n1")],
      [T0 + 2000, (b) => {
        const notes = { ...b.notes };
        delete notes.n1;
        return { ...b, notes };
      }],
    ]);
    expect(t.h.entries).toEqual([]);
  });
});
