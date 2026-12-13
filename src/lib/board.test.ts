import { describe, expect, it } from "vitest";
import {
  addColumn,
  addFrame,
  addItem,
  addRow,
  addTable,
  addTagItem,
  bringToFront,
  canAddItems,
  cycleTagColor,
  DONE_COLOR,
  dropBlankItem,
  editItem,
  emptyBoard,
  fitViewport,
  frameMembers,
  hasPending,
  insertBlankItem,
  isComplete,
  moveNote,
  parseInput,
  pendingCount,
  placeFrame,
  removeColumn,
  removedLabel,
  removeFrame,
  removeItem,
  removeNote,
  removeRow,
  resizeTable,
  setTheme,
  fillCells,
  addPlainNote,
  editPlainNote,

  rotationFor,
  clearCells,
  pasteGrid,
  parseClipboardGrid,
  isGridPaste,
  tableFromGrid,
  setColumnWidth,
  columnWidths,
  tableWidth,
  resizeCard,
  tableMinSize,
  renameFrame,
  restore,
  sanitize,
  setCell,
  setColumn,
  setHidden,
  sortedDays,
  TAG_COLORS,
  tagColor,
  tagSuggestions,
  toggleItem,
  toggleNoteDone,
  zoomAround,
} from "./board";
import { dayKey, dayLabel, shortDate, weekdayName } from "./date";
import { parseRich, plainText, toggleBold } from "./richtext";

const T = "2026-12-10";
const Y = "2026-12-09";

describe("энгийн note", () => {
  it("#note / #тэмдэглэл задлах", () => {
    expect(parseInput("#note Санаа\nхоёр")).toEqual({ type: "plain", text: "Санаа\nхоёр" });
    expect(parseInput("#тэмдэглэл")).toEqual({ type: "plain", text: "" });
    expect(parseInput("#notes ажил")).toEqual({ type: "tag", tag: "notes", text: "ажил" });
  });
  it("үүсгэх, засах, нуух, done, өнгө, устгаад буцаах, хадгалаад унших", () => {
    let b = addPlainNote(emptyBoard(), "Санаа", 1, "n1");
    expect(b.notes.n1).toMatchObject({ text: "Санаа", done: false, hidden: false, z: b.topZ });
    expect([-1, -0.5, 0.5, 1]).toContain(b.notes.n1.rot);
    b = editPlainNote(b, "n1", "Санаа\n*чухал*", 2);
    b = toggleNoteDone(b, "notes", "n1", 3);
    b = cycleTagColor(b, "n1", 4, "notes");
    expect(b.notes.n1).toMatchObject({ text: "Санаа\n*чухал*", done: false, color: 1 });
    b = setHidden(b, "notes", "n1", true, 5);
    expect(sanitize(JSON.parse(JSON.stringify(b))).notes.n1).toMatchObject({ hidden: true, text: "Санаа\n*чухал*" });
    const r = removeNote(b, "notes", "n1");
    expect(r.board.notes.n1).toBeUndefined();
    expect(removedLabel(r.removed!)).toBe("«Санаа» note устгагдлаа");
    expect(restore(r.board, r.removed!, 6).notes.n1.text).toBe("Санаа\n*чухал*");
  });
  it("хоёр дахь note давхцахгүй газар, өөр өнгөөр", () => {
    let b = addPlainNote(emptyBoard(), "a", 1, "n1");
    b = addPlainNote(b, "b", 2, "n2");
    expect(b.notes.n2.color).not.toBe(b.notes.n1.color);
    expect(b.notes.n2.x !== b.notes.n1.x || b.notes.n2.y !== b.notes.n1.y).toBe(true);
  });
});

describe("автомат Done", () => {
  it("бүх мөр check болоход Done, нэгийг нь авахад болиулна, шинэ мөр нэмэхэд ч", () => {
    let b = addTagItem(emptyBoard(), "ажил", "a", 1, "i1");
    b = addTagItem(b, "ажил", "b", 2, "i2");
    b = toggleItem(b, "tags", "ажил", "i1", 3);
    expect(b.tags["ажил"].done).toBe(false);
    b = toggleItem(b, "tags", "ажил", "i2", 4);
    expect(b.tags["ажил"].done).toBe(true);
    b = toggleItem(b, "tags", "ажил", "i2", 5);
    expect(b.tags["ажил"].done).toBe(false);
    b = toggleItem(b, "tags", "ажил", "i2", 6);
    b = addTagItem(b, "ажил", "c", 7, "i3");
    expect(b.tags["ажил"].done).toBe(false);
  });
});

describe("холбох зураас", () => {
  it("холбох, давхардал, сум, устгаад буцаах, хадгалаад унших, харагдах эсэх", async () => {
    const { addLink, toggleLinkArrow, removeLink, endVisible } = await import("./board");
    let b = addTagItem(emptyBoard(), "a", "x", 1, "i1");
    b = addTagItem(b, "b", "y", 2, "i2");
    const A = { kind: "tags" as const, id: "a" };
    const B = { kind: "tags" as const, id: "b" };
    b = addLink(b, A, B, "l1", 3);
    expect(Object.keys(b.links)).toEqual(["l1"]);
    expect(addLink(b, B, A, "l2", 4)).toBe(b); // эсрэг чиглэлд давхардахгүй
    expect(addLink(b, A, A, "l3", 4)).toBe(b);
    b = toggleLinkArrow(b, "l1", 5);
    expect(b.links.l1.arrow).toBe(false);
    expect(sanitize(JSON.parse(JSON.stringify(b))).links.l1).toMatchObject({ from: A, to: B, arrow: false });
    const r = removeLink(b, "l1");
    expect(removedLabel(r.removed!)).toBe("Холбох зураас устгагдлаа");
    expect(restore(r.board, r.removed!, 6).links.l1.to).toEqual(B);
    expect(endVisible(setHidden(b, "tags", "b", true, 7), B)).toBe(false);
    const { reverseLink } = await import("./board");
    const rv = reverseLink(b, "l1", 8);
    expect(rv.links.l1).toMatchObject({ from: B, to: A });
  });
});

describe("өнгө солих — хүрээ", () => {
  it("хүрээн доторх бусад note-уудын өнгийг алгасна; хүрээнээс гадуурх нөлөөлөхгүй", async () => {
    const { addPlainNote } = await import("./board");
    let b = addTagItem(emptyBoard(), "a", "x", 1, "i1");
    b = addTagItem(b, "b", "y", 2, "i2");
    b = addPlainNote(b, "z", 3, "n1");
    b = { ...b, tags: { ...b.tags, a: { ...b.tags.a, x: 100, y: 100, color: 0 }, b: { ...b.tags.b, x: 400, y: 100, color: 1 } } };
    b = { ...b, notes: { ...b.notes, n1: { ...b.notes.n1, x: 700, y: 100, color: 2 } } };
    // Гадуур нэг note 3-р өнгөтэй — нөлөөлөхгүй
    b = addTagItem(b, "c", "w", 4, "i3");
    b = { ...b, tags: { ...b.tags, c: { ...b.tags.c, x: 3000, y: 3000, color: 3 } } };
    b = addFrame(b, { x: 50, y: 50, w: 1000, h: 400 }, "f", 5);
    // a: 0 → 1 (b), 2 (n1) эзэлсэн тул 3
    b = cycleTagColor(b, "a", 6);
    expect(b.tags.a.color).toBe(3);
    // n1: 2 → 3 (a), 4 чөлөөтэй
    b = cycleTagColor(b, "n1", 7, "notes");
    expect(b.notes.n1.color).toBe(4);
    // Хүрээнээс гадуурх note энгийнээр дараагийнх руу
    expect(cycleTagColor(b, "c", 8).tags.c.color).toBe(4);
  });
});

describe("шинэ өдрийн note-ийн байрлал", () => {
  it("өмнөх өдрийн note-ийн хажууд, давхцахгүй", async () => {
    let b = addItem(emptyBoard(), "өчигдөр", "2026-12-11", 1, "i1");
    b = moveNote(b, "days", "2026-12-11", 2000, 1500);
    b = addItem(b, "өнөөдөр", "2026-12-12", 2, "i2", { x: 0, y: 0 });
    const prev = b.days["2026-12-11"];
    const today = b.days["2026-12-12"];
    expect(today.y).toBe(prev.y);
    expect(today.x).toBeGreaterThanOrEqual(prev.x + 280);
    expect(today.x).toBeLessThan(prev.x + 400);
  });
  it("өмнөх өдөр дууссан (board дээр байхгүй) бол түүний байранд", () => {
    let b = addItem(emptyBoard(), "өчигдөр", "2026-12-11", 1, "i1");
    b = moveNote(b, "days", "2026-12-11", 900, 700);
    b = toggleItem(b, "days", "2026-12-11", "i1", 2);
    b = addItem(b, "өнөөдөр", "2026-12-12", 3, "i2", { x: 0, y: 0 });
    expect(b.days["2026-12-12"]).toMatchObject({ x: 900, y: 700 });
  });
  it("өмнөх өдөр огт байхгүй бол дэлгэц дээрх цэгт", () => {
    const b = addItem(emptyBoard(), "анхны", "2026-12-12", 1, "i1", { x: 333, y: 222 });
    expect(b.days["2026-12-12"]).toMatchObject({ x: 333, y: 222 });
  });
});

describe("folder", () => {
  it("үүсгэх, нэр, устгаад буцаах, хадгалаад унших, хүрээгээр зөөх", async () => {
    const { addFolder, renameFolder, removeFolder, setCardCollapsed } = await import("./board");
    let b = addFolder(emptyBoard(), "  ", 1, "f1");
    expect(b.folders.f1).toMatchObject({ name: "Шинэ folder", z: b.topZ });
    b = renameFolder(b, "f1", "Төсөл", 2);
    b = setCardCollapsed(b, true);
    const s = sanitize(JSON.parse(JSON.stringify(b)));
    expect(s.folders.f1.name).toBe("Төсөл");
    expect(s.pendingCard.collapsed).toBe(true);
    const r = removeFolder(b, "f1");
    expect(r.board.folders.f1).toBeUndefined();
    expect(removedLabel(r.removed!)).toBe("«Төсөл» folder устгагдлаа");
    expect(restore(r.board, r.removed!, 3).folders.f1.name).toBe("Төсөл");
    const fr = addFrame(b, { x: b.folders.f1.x - 10, y: b.folders.f1.y - 10, w: 400, h: 300 }, "fr", 4);
    expect(frameMembers(fr, "fr").map((m) => m.kind)).toContain("folders");
  });
});

describe("хазайлт", () => {
  it("зөвхөн -1, -0.5, 0.5, 1 градус; ижил түлхүүр ижил хазайлт", () => {
    const keys = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "ажил", "гэр", "төсөл", "a", "b", "c"];
    const rots = keys.map(rotationFor);
    rots.forEach((r) => expect([-1, -0.5, 0.5, 1]).toContain(r));
    expect(new Set(rots).size).toBeGreaterThan(2);
    expect(rotationFor("ажил")).toBe(rotationFor("ажил"));
  });
  it("хуучин хазайлттай note шинэ утга руу шилжинэ; хүснэгт 0", () => {
    const b = sanitize({
      version: 2,
      days: { "2026-12-01": { x: 0, y: 0, rot: -1.5, z: 1, items: [{ id: "a", text: "x", done: false }] } },
      tags: { ажил: { x: 0, y: 0, rot: 0.5, z: 1, items: [] } },
      tables: { t1: { x: 0, y: 0, rot: 1, z: 1, cols: ["A"], rows: [] } },
    });
    expect(b.days["2026-12-01"].rot).toBe(rotationFor("2026-12-01"));
    expect(b.tags["ажил"].rot).toBe(0.5);
    expect(b.tables.t1.rot).toBe(0);
  });
});

describe("чат талбарын бичвэр", () => {
  it("энгийн бичвэр → өдрийн мөр", () => {
    expect(parseInput("  Тайлан илгээх ")).toEqual({ type: "day", text: "Тайлан илгээх" });
  });
  it("#tag → tag мөр, нэр жижиг үсгээр", () => {
    expect(parseInput("#Ажил Тайлан бичих")).toEqual({ type: "tag", tag: "ажил", text: "Тайлан бичих" });
  });
  it("#table баганатай / нэртэй / хоосон", () => {
    expect(parseInput("#table Нэр | Утас | ")).toEqual({ type: "table", title: "Хүснэгт", cols: ["Нэр", "Утас"] });
    expect(parseInput("#table Утасны жагсаалт")).toEqual({
      type: "table",
      title: "Утасны жагсаалт",
      cols: ["Багана 1", "Багана 2"],
    });
    expect(parseInput("#TABLE")).toMatchObject({ type: "table", title: "Хүснэгт" });
  });
  it("ганц #tag эсвэл хоосон → юу ч үүсгэхгүй", () => {
    expect(parseInput("#ажил")).toEqual({ type: "none" });
    expect(parseInput("   ")).toEqual({ type: "none" });
  });
  it("tag санал: эхлэлээр шүүнэ, table-г санал болгоно", () => {
    let b = addTagItem(emptyBoard(), "ажил", "a", 1, "a");
    b = addTagItem(b, "аялал", "b", 2, "b");
    b = addTagItem(b, "гэр", "c", 3, "c");
    expect(tagSuggestions(b, "#а")).toEqual(["ажил", "аялал"]);
    expect(tagSuggestions(b, "#ta")).toEqual(["table"]);
    expect(tagSuggestions(b, "#ажил ")).toEqual([]);
    expect(tagSuggestions(b, "ажил")).toEqual([]);
  });
});

describe("өдрийн note", () => {
  it("байхгүй бол үүсгэж, байвал нэмнэ", () => {
    let b = addItem(emptyBoard(), "Нэг", T, 1, "a");
    b = addItem(b, "Хоёр", T, 2, "b");
    expect(Object.keys(b.days)).toEqual([T]);
    expect(b.days[T].items.map((i) => i.text)).toEqual(["Нэг", "Хоёр"]);
  });
  it("өнгөрсөн өдөрт хэзээ ч нэмэгдэхгүй", () => {
    let b = addItem(emptyBoard(), "Өчигдрийнх", Y, 1, "a");
    b = addItem(b, "Өнөөдрийнх", T, 2, "b");
    expect(b.days[Y].items).toHaveLength(1);
    expect(canAddItems("days", Y, T)).toBe(false);
    expect(canAddItems("days", T, T)).toBe(true);
    expect(canAddItems("tags", "ажил", T)).toBe(true);
  });
  it("бүх мөр check болвол дууссан, буцааж авбал дахин гарна", () => {
    let b = addItem(emptyBoard(), "a", T, 1, "a");
    b = toggleItem(b, "days", T, "a", 2);
    expect(isComplete(b.days[T])).toBe(true);
    b = toggleItem(b, "days", T, "a", 3);
    expect(hasPending(b.days[T])).toBe(true);
  });
  it("сүүлийн мөрийг устгавал өдөр алга болж, буцаахад байрандаа сэргэнэ", () => {
    let b = addItem(emptyBoard(), "a", T, 1, "a");
    b = moveNote(b, "days", T, 400, 300);
    const r = removeItem(b, "days", T, "a", 2);
    expect(r.board.days[T]).toBeUndefined();
    const back = restore(r.board, r.removed!, 3);
    expect([back.days[T].x, back.days[T].y]).toEqual([400, 300]);
  });
});

describe("tag note", () => {
  it("шинэ note-ууд бие бие дээрээ давхцахгүй байрлана", () => {
    let b = emptyBoard();
    for (const n of ["a", "b", "c", "d", "e", "f"]) b = addTagItem(b, n, "x", 1, n, { x: 300, y: 300 });
    const ts = Object.values(b.tags);
    for (const p of ts)
      for (const q of ts)
        if (p !== q) expect(Math.abs(p.x - q.x) >= 264 || Math.abs(p.y - q.y) >= 94).toBe(true);
  });

  it("tag бүр өөр өнгөтэй, ногоон хэзээ ч автоматаар ирэхгүй", () => {
    let b = emptyBoard();
    const names = ["a", "b", "c", "d", "e", "f", "g"];
    names.forEach((n, i) => (b = addTagItem(b, n, "x", i, n)));
    const first5 = names.slice(0, 5).map((n) => b.tags[n].color);
    expect(new Set(first5).size).toBe(5);
    for (const n of names) expect(tagColor(b.tags[n]).bg).not.toBe(DONE_COLOR.bg);
    expect(TAG_COLORS.some((c) => c.bg === DONE_COLOR.bg)).toBe(false);
  });
  it("бүх мөр check болсон ч board дээр үлдэнэ (нуух нь гараар)", () => {
    let b = addTagItem(emptyBoard(), "ажил", "a", 1, "a");
    b = toggleItem(b, "tags", "ажил", "a", 2);
    expect(b.tags["ажил"].hidden).toBe(false);
    expect(pendingCount(b)).toBe(0);
    b = setHidden(b, "tags", "ажил", true, 3);
    expect(b.tags["ажил"].hidden).toBe(true);
  });
  it("нуусан tag-д шинэ мөр нэмбэл board дээр буцаж гарна", () => {
    let b = addTagItem(emptyBoard(), "ажил", "a", 1, "a");
    b = setHidden(b, "tags", "ажил", true, 2);
    b = addTagItem(b, "#Ажил", "b", 3, "b");
    expect(b.tags["ажил"].hidden).toBe(false);
    expect(b.tags["ажил"].items).toHaveLength(2);
  });
  it("нуусан tag-ийн мөрүүд хийгдээгүйн тоонд орохгүй", () => {
    let b = addTagItem(emptyBoard(), "ажил", "a", 1, "a");
    b = addItem(b, "b", T, 1, "b");
    expect(pendingCount(b)).toBe(2);
    b = setHidden(b, "tags", "ажил", true, 2);
    expect(pendingCount(b)).toBe(1);
  });
  it("Done → ногоон, дахин дарвал буцна; өнгө солиход Done арилна", () => {
    let b = addTagItem(emptyBoard(), "ажил", "a", 1, "a");
    const original = tagColor(b.tags["ажил"]).bg;
    b = toggleNoteDone(b, "tags", "ажил", 2);
    expect(tagColor(b.tags["ажил"])).toEqual(DONE_COLOR);
    b = toggleNoteDone(b, "tags", "ажил", 3);
    expect(tagColor(b.tags["ажил"]).bg).toBe(original);
    b = toggleNoteDone(b, "tags", "ажил", 4);
    b = cycleTagColor(b, "ажил", 5);
    expect(b.tags["ажил"].done).toBe(false);
  });
  it("note устгаад буцаах", () => {
    const b = addTagItem(emptyBoard(), "ажил", "a", 1, "a");
    const r = removeNote(b, "tags", "ажил");
    expect(r.board.tags["ажил"]).toBeUndefined();
    expect(removedLabel(r.removed!)).toBe("«#ажил» устгагдлаа");
    expect(restore(r.board, r.removed!, 2).tags["ажил"].items).toHaveLength(1);
  });
});

describe("Enter-ээр шинэ мөр", () => {
  it("тухайн мөрийн дараа хоосон мөр оруулна", () => {
    let b = addTagItem(emptyBoard(), "ажил", "a", 1, "a");
    b = addTagItem(b, "ажил", "c", 1, "c");
    b = insertBlankItem(b, "tags", "ажил", "a", "b", 2);
    expect(b.tags["ажил"].items.map((i) => i.id)).toEqual(["a", "b", "c"]);
  });
  it("бичээгүй хоосон мөрийг чимээгүй хасна, бичсэнийг хасахгүй", () => {
    let b = addItem(emptyBoard(), "a", T, 1, "a");
    b = insertBlankItem(b, "days", T, "a", "b", 2);
    expect(dropBlankItem(b, "days", T, "a").days[T].items).toHaveLength(2);
    expect(dropBlankItem(b, "days", T, "b").days[T].items).toHaveLength(1);
  });
  it("засварыг хадгална, өнгөрсөн өдрийн мөрийг ч засна", () => {
    let b = addItem(emptyBoard(), "Хуучин", Y, 1, "a");
    b = editItem(b, "days", Y, "a", "Зассан", 5);
    expect(b.days[Y].items[0].text).toBe("Зассан");
  });
});

describe("хүснэгт", () => {
  const base = () => addTable(emptyBoard(), "Утас", ["Нэр", "Утас"], 1, "t1", "r1");
  it("баганатай нэг хоосон мөртэй үүснэ", () => {
    const b = base();
    expect(b.tables.t1.rows).toEqual([{ id: "r1", cells: ["", ""] }]);
  });
  it("мөр, багана нэмэх, нүд засах", () => {
    let b = base();
    b = setCell(b, "t1", "r1", 1, "9911", 2);
    b = addRow(b, "t1", 0, "r2", 3);
    b = addColumn(b, "t1", 4);
    expect(b.tables.t1.cols).toEqual(["Нэр", "Утас", "Багана 3"]);
    expect(b.tables.t1.rows.map((r) => r.cells)).toEqual([
      ["", "9911", ""],
      ["", "", ""],
    ]);
  });
  it("багана устгаад буцаавал утгууд нь сэргэнэ; сүүлийн баганыг устгахгүй", () => {
    let b = setCell(base(), "t1", "r1", 0, "Бат", 2);
    const r = removeColumn(b, "t1", 0, 3);
    expect(r.board.tables.t1.cols).toEqual(["Утас"]);
    expect(removeColumn(r.board, "t1", 0, 4).removed).toBeNull();
    b = restore(r.board, r.removed!, 5);
    expect(b.tables.t1.cols).toEqual(["Нэр", "Утас"]);
    expect(b.tables.t1.rows[0].cells).toEqual(["Бат", ""]);
  });
  it("мөр устгаад буцаах", () => {
    let b = addRow(base(), "t1", 0, "r2", 2);
    const r = removeRow(b, "t1", "r1", 3);
    expect(r.board.tables.t1.rows.map((x) => x.id)).toEqual(["r2"]);
    b = restore(r.board, r.removed!, 4);
    expect(b.tables.t1.rows.map((x) => x.id)).toEqual(["r1", "r2"]);
  });
  it("булангаас татахад багана, мөр нэмэгдэнэ", () => {
    let n = 0;
    const b = resizeTable(base(), "t1", 4, 3, 2, () => `n${++n}`);
    expect(b.tables.t1.cols).toEqual(["Нэр", "Утас", "Багана 3", "Багана 4"]);
    expect(b.tables.t1.rows.map((r) => r.id)).toEqual(["r1", "n1", "n2"]);
    expect(b.tables.t1.rows.every((r) => r.cells.length === 4)).toBe(true);
  });
  it("буцааж татахад зөвхөн хоосон мөр, багана хасагдана", () => {
    let n = 0;
    let b = resizeTable(base(), "t1", 4, 4, 2, () => `n${++n}`);
    b = setCell(b, "t1", "n1", 2, "утга", 3);
    expect(tableMinSize(b.tables.t1)).toEqual({ cols: 3, rows: 2 });
    b = resizeTable(b, "t1", 1, 1, 4, () => "x");
    expect(b.tables.t1.cols).toEqual(["Нэр", "Утас", "Багана 3"]);
    expect(b.tables.t1.rows.map((r) => r.id)).toEqual(["r1", "n1"]);
    expect(b.tables.t1.rows[1].cells[2]).toBe("утга");
  });
  it("өөрөө нэр өгсөн хоосон баганыг ч хасахгүй", () => {
    let b = setColumn(base(), "t1", 1, "Имэйл", 2);
    b = resizeTable(b, "t1", 1, 1, 3, () => "x");
    expect(b.tables.t1.cols).toEqual(["Нэр", "Имэйл"]);
  });
  it("мөр оруулах, устгахад томьёо шилжиж, буцаахад яг хэвээр сэргэнэ", () => {
    let b = setCell(base(), "t1", "r1", 1, "5", 2);
    b = addRow(b, "t1", 0, "r2", 3);
    b = setCell(b, "t1", "r2", 1, "=B1*2", 4);
    b = addRow(b, "t1", -1, "r0", 5); // хамгийн дээр мөр оруулна
    expect(b.tables.t1.rows.map((r) => r.id)).toEqual(["r0", "r1", "r2"]);
    expect(b.tables.t1.rows[2].cells[1]).toBe("=B2*2");
    const r = removeRow(b, "t1", "r1", 6);
    expect(r.board.tables.t1.rows[1].cells[1]).toBe("=#REF!*2");
    const back = restore(r.board, r.removed!, 7);
    expect(back.tables.t1.rows[2].cells[1]).toBe("=B2*2");
  });
  it("багана устгахад томьёо шилжинэ", () => {
    let b = addColumn(base(), "t1", 2);
    b = setCell(b, "t1", "r1", 2, "=B1*3", 3);
    const r = removeColumn(b, "t1", 0, 4);
    expect(r.board.tables.t1.rows[0].cells[1]).toBe("=A1*3");
  });
  it("Excel-ийн хуулбарыг задлана (хашилт, мөр шилжилт, хоосон нүд)", () => {
    expect(parseClipboardGrid("Нэр\tУтас\r\nБат\t9911\r\n")).toEqual([
      ["Нэр", "Утас"],
      ["Бат", "9911"],
    ]);
    expect(parseClipboardGrid('a\t"олон\nмөр"\t""" ишлэл"""\n\tb')).toEqual([
      ["a", "олон\nмөр", '" ишлэл"'],
      ["", "b"],
    ]);
    expect(isGridPaste("ганц утга")).toBe(false);
    expect(isGridPaste("ганц утга\n")).toBe(false);
    expect(isGridPaste("a\tb")).toBe(true);
  });
  it("paste: сонгосон нүднээс бөглөж, мөр/багана нэмнэ, буцаана", () => {
    let n = 0;
    const b = base();
    const r = pasteGrid(b, "t1", 0, 1, [["1", "2", "3"], ["4", "5", "6"]], 2, () => `p${++n}`);
    const t = r.board.tables.t1;
    expect(t.cols).toEqual(["Нэр", "Утас", "Багана 3", "Багана 4"]);
    expect(t.rows.map((x) => x.cells)).toEqual([
      ["", "1", "2", "3"],
      ["", "4", "5", "6"],
    ]);
    expect(removedLabel(r.removed!)).toBe("2 мөр × 3 багана буулгалаа");
    expect(restore(r.board, r.removed!, 3).tables.t1).toMatchObject({ cols: ["Нэр", "Утас"], rows: [{ cells: ["", ""] }] });
  });
  it("paste толгой мөрөнд: эхний мөр нь баганын нэр", () => {
    const r = pasteGrid(base(), "t1", -1, 0, [["Бараа", "Үнэ"], ["Алим", "1200"]], 2, () => "x");
    expect(r.board.tables.t1.cols).toEqual(["Бараа", "Үнэ"]);
    expect(r.board.tables.t1.rows[0].cells).toEqual(["Алим", "1200"]);
  });
  it("чат талбарт paste → шинэ хүснэгт", () => {
    let n = 0;
    const b = tableFromGrid(emptyBoard(), [["Нэр", "Утас"], ["Бат", "9911"], ["Сараа", "8800"]], 1, "t9", () => `q${++n}`);
    expect(b.tables.t9.cols).toEqual(["Нэр", "Утас"]);
    expect(b.tables.t9.rows.map((r) => r.cells)).toEqual([
      ["Бат", "9911"],
      ["Сараа", "8800"],
    ]);
  });
  it("баганын өргөн: тааруулах, хязгаар, багана нэмэх/устгахад дагана", () => {
    let b = setColumnWidth(base(), "t1", 1, 250, 2);
    expect(columnWidths(b.tables.t1)).toEqual([108, 250]);
    expect(tableWidth(b.tables.t1)).toBe(108 + 250 + 32);
    b = setColumnWidth(b, "t1", 0, 5, 3);
    expect(columnWidths(b.tables.t1)[0]).toBe(48);
    b = addColumn(b, "t1", 4);
    expect(columnWidths(b.tables.t1)).toEqual([48, 250, 108]);
    const r = removeColumn(b, "t1", 1, 5);
    expect(columnWidths(r.board.tables.t1)).toEqual([48, 108]);
    expect(columnWidths(restore(r.board, r.removed!, 6).tables.t1)).toEqual([48, 250, 108]);
    expect(sanitize(JSON.parse(JSON.stringify(b))).tables.t1.widths).toEqual([48, 250, 108]);
  });
  it("fill: томьёог доош хуулж, хэтэрвэл мөр нэмнэ, буцаана", () => {
    let n = 0;
    let b = setCell(base(), "t1", "r1", 1, "=A1*2", 2);
    const r = fillCells(b, "t1", 0, 1, "down", 3, 3, () => `f${++n}`);
    expect(r.board.tables.t1.rows.map((x) => x.cells[1])).toEqual(["=A1*2", "=A2*2", "=A3*2", "=A4*2"]);
    expect(removedLabel(r.removed!)).toBe("3 нүдэнд хууллаа");
    b = restore(r.board, r.removed!, 4);
    expect(b.tables.t1.rows).toHaveLength(1);
  });
  it("fill баруун тийш: хүснэгтийн өргөнөөр хязгаарлагдана; текстийг шууд хуулна", () => {
    const b = setCell(base(), "t1", "r1", 0, "Бат", 2);
    const r = fillCells(b, "t1", 0, 0, "right", 5, 3, () => "x");
    expect(r.board.tables.t1.rows[0].cells).toEqual(["Бат", "Бат"]);
  });
  it("сонгосон мужийг цэвэрлэх, буцаах", () => {
    const p = pasteGrid(base(), "t1", 0, 0, [["a", "1"], ["b", "2"], ["c", "3"]], 2, () => `p${Math.random()}`);
    const r = clearCells(p.board, "t1", 2, 1, 0, 1, 3);
    expect(r.board.tables.t1.rows.map((x) => x.cells)).toEqual([["a", ""], ["b", ""], ["c", ""]]);
    expect(removedLabel(r.removed!)).toBe("3 нүд цэвэрлэлээ");
    expect(restore(r.board, r.removed!, 4).tables.t1.rows[2].cells).toEqual(["c", "3"]);
    const cut = clearCells(p.board, "t1", 0, 0, 0, 0, 3, true);
    expect(removedLabel(cut.removed!)).toBe("1 нүд хайчиллаа");
    // Хоосон муж: өөрчлөлтгүй
    expect(clearCells(r.board, "t1", 0, 1, 2, 1, 5).removed).toBeNull();
  });
  it("хүснэгт хийгдээгүйн тоонд орохгүй", () => {
    expect(pendingCount(base())).toBe(0);
  });
});

describe("хүрээ", () => {
  it("доторх tag/table note-ууд хамт зөөгдөнө, өдрийн note орохгүй", () => {
    let b = addTagItem(emptyBoard(), "ажил", "a", 1, "a");
    b = addTable(b, "Утас", ["Нэр"], 1, "t1", "r1");
    b = addTagItem(b, "гэр", "c", 1, "c");
    b = addItem(b, "өдөр", T, 1, "d");
    b = moveNote(b, "tags", "ажил", 100, 100);
    b = moveNote(b, "tables", "t1", 300, 120);
    b = moveNote(b, "tags", "гэр", 900, 900);
    b = moveNote(b, "days", T, 150, 150);
    b = addFrame(b, { x: 80, y: 80, w: 400, h: 300 }, "f1", 1);
    const members = frameMembers(b, "f1");
    expect(members.map((m) => m.id).sort()).toEqual(["t1", "ажил"]);
    b = placeFrame(b, "f1", { x: 80, y: 80 }, members, 50, 20);
    expect([b.frames.f1.x, b.frames.f1.y]).toEqual([130, 100]);
    expect([b.tags["ажил"].x, b.tags["ажил"].y]).toEqual([150, 120]);
    expect([b.tables.t1.x, b.tables.t1.y]).toEqual([350, 140]);
    expect([b.tags["гэр"].x, b.days[T].x]).toEqual([900, 150]);
  });
  it("нэр өгөхгүй бол «Нэргүй хүрээ»; устгахад note-ууд үлдэнэ, буцаана", () => {
    let b = addTagItem(emptyBoard(), "ажил", "a", 1, "a", { x: 100, y: 100 });
    b = addFrame(b, { x: 80, y: 80, w: 400, h: 300 }, "f1", 1);
    b = renameFrame(b, "f1", "  ", 2);
    expect(b.frames.f1.name).toBe("Нэргүй хүрээ");
    const r = removeFrame(b, "f1");
    expect(r.board.frames.f1).toBeUndefined();
    expect(r.board.tags["ажил"]).toBeDefined();
    expect(restore(r.board, r.removed!, 3).frames.f1.name).toBe("Нэргүй хүрээ");
  });
});

describe("zoom", () => {
  it("төвийн цэг хөдлөхгүй, хязгаартаа барина", () => {
    const vp = zoomAround({ zoom: 1, panX: 0, panY: 0 }, 2, 100, 100);
    expect(vp).toEqual({ zoom: 2, panX: -100, panY: -100 });
    expect(zoomAround(vp, 99, 0, 0).zoom).toBe(2);
    expect(zoomAround(vp, 0.01, 0, 0).zoom).toBe(0.1);
  });
  it("бүгдийг багтаана", () => {
    const vp = fitViewport({ x0: 0, y0: 0, x1: 2000, y1: 1000 }, 1080, 580);
    expect(vp.zoom).toBe(0.5);
    expect(fitViewport(null, 100, 100)).toEqual({ zoom: 1, panX: 0, panY: 0 });
  });
});

describe("байрлал ба эрэмбэ", () => {
  it("Хийгдээгүй картын хэмжээг тааруулж, хязгаартаа барина, хадгалагдана", () => {
    let b = resizeCard(emptyBoard(), 320.4, 500);
    expect([b.pendingCard.w, b.pendingCard.h]).toEqual([320, 500]);
    b = resizeCard(b, 10, 99999);
    expect([b.pendingCard.w, b.pendingCard.h]).toEqual([200, 1200]);
    expect(sanitize(JSON.parse(JSON.stringify(b))).pendingCard).toMatchObject({ w: 200, h: 1200 });
    expect(sanitize({ pendingCard: { x: 1, y: 2 } }).pendingCard.w).toBeUndefined();
  });
  it("чирсэн note хамгийн дээр гарна", () => {
    let b = addItem(emptyBoard(), "a", Y, 1, "a");
    b = addTagItem(b, "ажил", "b", 1, "b");
    b = bringToFront(b, "days", Y);
    expect(b.days[Y].z).toBeGreaterThan(b.tags["ажил"].z);
  });
  it("өдрүүд шинэ нь эхэндээ", () => {
    let b = addItem(emptyBoard(), "a", Y, 1, "a");
    b = addItem(b, "b", T, 1, "b");
    expect(sortedDays(b).map((d) => d.id)).toEqual([T, Y]);
  });
});

describe("уншсан өгөгдлийг шалгах", () => {
  it("1-р хувилбарын файлыг уншина", () => {
    const b = sanitize({
      version: 1,
      topZ: 7,
      days: { [T]: { id: T, x: 10, y: 20, rot: 1, z: 7, items: [{ id: "a", text: "ok", done: true }] } },
      pendingCard: { x: 5, y: 6, z: 2 },
    });
    expect(b.version).toBe(2);
    expect(b.days[T].items[0].text).toBe("ok");
    expect(b.tags).toEqual({});
    expect(b.viewport).toEqual({ zoom: 1, panX: 0, panY: 0 });
    expect(b.topZ).toBe(7);
  });
  it("эвдэрсэн хэсгүүд, хоосон мөрүүдийг хаяна", () => {
    const b = sanitize({
      days: { "not-a-date": { items: [{ id: "x", text: "x" }] }, [Y]: { items: [{ id: "e", text: "  " }] } },
      tags: { "#Ажил": { color: 99, items: [{ id: "a", text: "t" }] }, table: { items: [] } },
      tables: { t1: { title: "", cols: ["A", 3, "B"], rows: [{ id: "r", cells: ["1"] }, { bad: 1 }] } },
      frames: { f: { x: 1, y: 2, w: 3, h: 4 }, g: { x: "no" } },
      viewport: { zoom: 9, panX: 1, panY: 2 },
    });
    expect(Object.keys(b.days)).toEqual([]);
    expect(Object.keys(b.tags)).toEqual(["ажил"]);
    expect(b.tags["ажил"].color).toBeLessThan(TAG_COLORS.length);
    expect(b.tables.t1).toMatchObject({ title: "Хүснэгт", cols: ["A", "B"], rows: [{ id: "r", cells: ["1", ""] }] });
    expect(Object.keys(b.frames)).toEqual(["f"]);
    expect(b.viewport.zoom).toBe(2);
  });
  it("өдөр/шөнийн горим хадгалагдана, буруу утгыг хаяна", () => {
    const b = setTheme(emptyBoard(), "dark");
    expect(sanitize(JSON.parse(JSON.stringify(b))).theme).toBe("dark");
    expect(sanitize({ theme: "pink" }).theme).toBeUndefined();
  });
  it("өргөн хүснэгт хөрш note-оо дарахгүй байрлана", () => {
    let b = addItem(emptyBoard(), "a", T, 1, "a", { x: 300, y: 300 });
    b = tableFromGrid(b, [["A", "B", "C", "D"], ["1", "2", "3", "4"]], 2, "t1", () => "r", { x: 100, y: 300 });
    const t = b.tables.t1;
    const d = b.days[T];
    const w = tableWidth(t);
    const apart = t.x + w + 16 <= d.x || d.x + 280 + 16 <= t.x || t.y + 166 + 16 <= d.y || d.y + 94 + 16 <= t.y;
    expect(apart).toBe(true);
  });
  it("tag бүр шөнийн өнгөтэй", () => {
    for (const c of TAG_COLORS) expect(c.dark).toMatch(/^#[0-9A-F]{6}$/i);
    expect(DONE_COLOR.dark).toBeDefined();
  });
  it("хоосон эсвэл буруу утгаас хоосон board", () => {
    expect(sanitize(null)).toEqual(emptyBoard());
    expect(sanitize("x")).toEqual(emptyBoard());
  });
});

describe("тод үг", () => {
  it("*үг* → тод хэсэг", () => {
    expect(parseRich("Банк руу *заавал* залгах")).toEqual([
      { text: "Банк руу ", bold: false },
      { text: "заавал", bold: true },
      { text: " залгах", bold: false },
    ]);
    expect(plainText("a *b* c")).toBe("a b c");
    expect(parseRich("2 * 3 = 6")).toEqual([{ text: "2 * 3 = 6", bold: false }]);
  });
  it("⌘B: курсорын доорх үгийг ороож, дахин дарвал тайлна", () => {
    const once = toggleBold("Банк руу заавал залгах", 11, 11);
    expect(once.text).toBe("Банк руу *заавал* залгах");
    expect(toggleBold(once.text, once.start, once.end).text).toBe("Банк руу заавал залгах");
    expect(toggleBold("a b", 0, 3).text).toBe("*a b*");
  });
});

describe("огноо", () => {
  it("Монгол гарагийн нэр, богино огноо", () => {
    expect(weekdayName(T)).toBe("Пүрэв");
    expect(shortDate(T)).toBe("12/10");
    expect(dayKey(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
  it("өнөөдөр/өчигдөр гэж нэрлэнэ", () => {
    expect(dayLabel(T, T)).toBe("Өнөөдөр · 12/10");
    expect(dayLabel(Y, T)).toBe("Өчигдөр · 12/09");
    expect(dayLabel("2026-12-31", "2027-01-01")).toBe("Өчигдөр · 12/31");
  });
});
