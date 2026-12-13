import { describe, expect, it } from "vitest";
import {
  addDoc,
  addFrame,
  addLink,
  addPlainNote,
  addTagItem,
  dropMoved,
  emptyBoard,
  movedName,
  putMoved,
  sameTags,
  takeForMove,
} from "./board";
import { nextStep } from "./docedit";

describe("Folder руу зөөх", () => {
  it("note-ийг зөөхөд гадагш холбоос устаж, сул газарт байрлана", () => {
    let src = addPlainNote(emptyBoard(), "Сайн байна уу", 1, "n1", { x: 100, y: 100 });
    src = addDoc(src, "<h1>Тайлан</h1>", 2, "d1", { x: 600, y: 100 });
    src = addLink(src, { kind: "notes", id: "n1" }, { kind: "docs", id: "d1" }, "l1", 3);
    const t = takeForMove(src, "notes", "n1")!;
    expect(t.board.notes.n1).toBeUndefined();
    expect(t.board.links.l1).toBeUndefined();
    expect(t.payload.links).toEqual({});
    expect(movedName("notes", t.payload, "n1")).toBe("Сайн байна уу");
    let dst = addPlainNote(emptyBoard(), "Өмнөх", 1, "n0", { x: 80, y: 90 });
    dst = putMoved(dst, t.payload, { x: 80, y: 90 });
    expect(dst.notes.n1).toBeDefined();
    expect(dst.notes.n1.x !== 80 || dst.notes.n1.y !== 90).toBe(true);
    expect(dst.notes.n1.z).toBe(dst.topZ);
    expect(dropMoved(dst, t.payload).notes.n1).toBeUndefined();
    expect(movedName("docs", takeForMove(src, "docs", "d1")!.payload, "d1")).toBe("Тайлан");
  });

  it("хүрээ доторх note-уудтай, хоорондын зураастайгаа зөөгдөнө", () => {
    let b = addFrame(emptyBoard(), { x: 0, y: 0, w: 800, h: 600 }, "f1", 1);
    b = addPlainNote(b, "a", 2, "n1", { x: 50, y: 60 });
    b = addPlainNote(b, "b", 3, "n2", { x: 400, y: 60 });
    b = addPlainNote(b, "гадна", 4, "n3", { x: 1500, y: 60 });
    b = addLink(b, { kind: "notes", id: "n1" }, { kind: "notes", id: "n2" }, "in", 5);
    b = addLink(b, { kind: "notes", id: "n2" }, { kind: "notes", id: "n3" }, "out", 6);
    const t = takeForMove(b, "frames", "f1")!;
    expect(Object.keys(t.payload.notes).sort()).toEqual(["n1", "n2"]);
    expect(Object.keys(t.payload.links)).toEqual(["in"]);
    expect(Object.keys(t.board.links)).toEqual([]);
    expect(Object.keys(t.board.notes)).toEqual(["n3"]);
    const dst = putMoved(emptyBoard(), t.payload, { x: 200, y: 200 });
    // Хоорондын байрлал хэвээр
    expect(dst.notes.n2.x - dst.notes.n1.x).toBe(350);
    expect(dst.notes.n1.x - dst.frames.f1.x).toBe(50);
    expect(dst.links.in).toBeDefined();
    // Буцаахад анхны байранд
    expect(putMoved(t.board, t.payload).notes.n1).toMatchObject({ x: 50, y: 60 });
  });

  it("ижил tag байвал нэг note-д нийлж, буцаахад салж", () => {
    const src = addTagItem(emptyBoard(), "ажил", "шинэ", 1, "i1");
    const dst = addTagItem(emptyBoard(), "ажил", "хуучин", 1, "i0");
    const t = takeForMove(src, "tags", "ажил")!;
    const merged = sameTags(dst, t.payload);
    const next = putMoved(dst, t.payload, { x: 0, y: 0 });
    expect(next.tags.ажил.items.map((i) => i.text)).toEqual(["хуучин", "шинэ"]);
    expect(next.tags.ажил.x).toBe(dst.tags.ажил.x);
    expect(dropMoved(next, t.payload, merged).tags.ажил.items.map((i) => i.text)).toEqual(["хуучин"]);
    expect(movedName("tags", t.payload, "ажил")).toBe("#ажил");
  });

  it("байхгүй зүйл", () => {
    expect(takeForMove(emptyBoard(), "docs", "x")).toBeNull();
  });
});

describe("Үсгийн хэмжээний шат", () => {
  it("Word шиг шатална", () => {
    expect(nextStep(14, 1)).toBe(16);
    expect(nextStep(14, -1)).toBe(12);
    expect(nextStep(13, 1)).toBe(14);
    expect(nextStep(26, 1)).toBe(28);
    expect(nextStep(72, 1)).toBe(72);
    expect(nextStep(8, -1)).toBe(8);
    expect(nextStep(15.5, -1)).toBe(14);
  });
});
