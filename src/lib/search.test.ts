import { describe, expect, it } from "vitest";
import { addItem, addTable, addTagItem, emptyBoard, setCell, setHidden, toggleItem } from "./board";
import { searchBoard } from "./search";

const DAY = "2026-12-10";
const T = 1_000;

function sample() {
  let b = addItem(emptyBoard(), "Талх авах", DAY, T, "i1");
  b = addItem(b, "Сүү авах", "2026-12-09", T + 1, "i2");
  b = toggleItem(b, "days", "2026-12-09", "i2", T + 2);
  b = addTagItem(b, "ажил", "Тайлан бичих", T + 3, "i3");
  b = addTable(b, "Төсөв", ["Нэр", "Үнэ"], T + 4, "t1", "r1");
  b = setCell(b, "t1", "r1", 0, "Талхны мөнгө", T + 5);
  return b;
}

describe("хайлт", () => {
  it("мөр, нүд, тэмдэглэл бүрээс том жижиг үсэг ялгахгүй олно", () => {
    const hits = searchBoard(sample(), "талх", DAY);
    // Ижил оноотой бол сүүлд засварласан нь түрүүнд
    expect(hits.map((h) => [h.kind, h.snippet])).toEqual([
      ["tables", "A1: Талхны мөнгө"],
      ["days", "Талх авах"],
    ]);
    expect(hits[0].match).toEqual([4, 8]);
    expect(hits[1].match).toEqual([0, 4]);
  });
  it("#tag нэрээр; дууссан өдөр, нуусан note тэмдэглэгээтэй", () => {
    let b = sample();
    expect(searchBoard(b, "#ажил", DAY)[0]).toMatchObject({ kind: "tags", id: "ажил", place: "board" });
    expect(searchBoard(b, "сүү", DAY)[0]).toMatchObject({ kind: "days", place: "done" });
    b = setHidden(b, "tables", "t1", true, T + 9);
    expect(searchBoard(b, "төсөв", DAY)[0]).toMatchObject({ kind: "tables", place: "hidden" });
  });
  it("хоосон хайлт: board дээрх note эхэнд, сүүлд засварласан нь түрүүнд", () => {
    const hits = searchBoard(sample(), "", DAY);
    expect(hits.map((h) => h.kind)).toEqual(["tables", "tags", "days", "days"]);
    expect(hits[3].place).toBe("done");
  });
  it("урт мөрийг тохирсон хэсгийн орчимд таслана", () => {
    const long = "а".repeat(80) + " зорилт " + "б".repeat(80);
    const b = addItem(emptyBoard(), long, DAY, T, "i1");
    const [h] = searchBoard(b, "зорилт", DAY);
    expect(h.snippet.startsWith("…") && h.snippet.endsWith("…")).toBe(true);
    expect(h.snippet.slice(h.match![0], h.match![1])).toBe("зорилт");
  });
});

describe("хайлт — folder", () => {
  it("үндсэн board ба folder-оос хамт хайж, folder-ийн нэрийг хэлнэ", async () => {
    const { addFolder, addTagItem: add } = await import("./board");
    const { searchAll } = await import("./search");
    const main = addFolder(emptyBoard(), "Төсөл А", 1, "f1");
    const inner = add(emptyBoard(), "хийх", "Тайлан бичих", 2, "i1");
    const scopes = [{ board: main }, { id: "f1", name: "Төсөл А", board: inner }];
    const hits = searchAll(scopes, "тайлан", "2026-12-10");
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ kind: "tags", id: "хийх", boardId: "f1", boardName: "Төсөл А" });
    const f = searchAll(scopes, "төсөл", "2026-12-10");
    expect(f[0]).toMatchObject({ kind: "folders", id: "f1", snippet: "Folder · 1 хийгдээгүй" });
  });
});
