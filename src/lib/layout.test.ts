import { describe, expect, it } from "vitest";
import { addDoc, addPlainNote, addTagItem, emptyBoard, sortedDocs, sortedPlain, sortedTags } from "./board";
import { buildLayout, intersects, layoutBounds, type SizeCache } from "./layout";

describe("Картын байрлалын загвар (culling)", () => {
  let b = addTagItem(emptyBoard(), "ажил", "нэг", 1, "i1", { x: 0, y: 0 });
  b = addPlainNote(b, "Сайн\nбайна", 2, "n1", { x: 2000, y: 0 });
  b = addDoc(b, "<h1>Тайлан</h1>", 3, "d1", { x: 0, y: 3000 });
  const input = {
    days: [],
    tags: sortedTags(b),
    notes: sortedPlain(b),
    tables: [],
    docs: sortedDocs(b),
    texts: [],
    stickers: [],
    maps: [],
    folders: [],
    frames: [],
    card: null,
    todayKey: "2026-12-12",
    dark: false,
  };
  it("өгөгдлөөс тооцоолж, хэмжсэн хэмжээг давуу үзнэ", () => {
    const cache: SizeCache = new Map([["notes:n1", { w: 250, h: 123 }]]);
    const list = buildLayout(input, cache);
    expect(list.map((x) => x.key)).toEqual(["tags:ажил", "notes:n1", "docs:d1"]);
    expect(list[1]).toMatchObject({ w: 250, h: 123, label: "Сайн" });
    expect(list[2]).toMatchObject({ w: 595, h: 842, label: "Тайлан" });
    expect(list[0].label).toBe("#ажил");
  });
  it("дэлгэцэнд орох эсэх, бүх картын хүрээ", () => {
    const list = buildLayout(input, new Map());
    const view = { x: -100, y: -100, w: 1500, h: 900 };
    expect(list.filter((x) => intersects(x, view)).map((x) => x.id)).toEqual(["ажил"]);
    const bb = layoutBounds(list)!;
    expect(bb.x1).toBeGreaterThanOrEqual(2000);
    expect(bb.y1).toBeGreaterThanOrEqual(3842);
    expect(layoutBounds([])).toBeNull();
  });
});
