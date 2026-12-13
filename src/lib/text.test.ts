import { describe, expect, it } from "vitest";
import {
  addFrame,
  addLink,
  addPlainNote,
  addText,
  editText,
  emptyBoard,
  endVisible,
  frameMembers,
  movedName,
  parseInput,
  putMoved,
  removeText,
  removedLabel,
  restore,
  sanitize,
  styleText,
  takeForMove,
  textStep,
} from "./board";
import { emptyHistory, record } from "./history";
import { searchBoard } from "./search";

describe("Дан бичвэр", () => {
  it("#текст / #text", () => {
    expect(parseInput("#текст Гарчиг")).toEqual({ type: "text", text: "Гарчиг" });
    expect(parseInput("#text")).toEqual({ type: "text", text: "" });
  });

  it("нэмэх, засах, өнгө/хэмжээ/тод, хадгалаад унших", () => {
    let b = addText(emptyBoard(), "Сайн байна уу", 1, "t1", { x: 100, y: 100 });
    expect(b.texts.t1).toMatchObject({ text: "Сайн байна уу", color: 0, size: 24, z: b.topZ });
    b = editText(b, "t1", "Төлөвлөгөө\n2026", 2);
    b = styleText(b, "t1", { color: 5, size: 999, bold: true }, 3);
    expect(b.texts.t1).toMatchObject({ color: 5, size: 128, bold: true });
    expect(styleText(b, "t1", { color: 5 }, 4)).toBe(b);
    const back = sanitize(JSON.parse(JSON.stringify(b)));
    expect(back.texts.t1).toEqual(b.texts.t1);
    const off = styleText(b, "t1", { bold: false }, 5);
    expect("bold" in off.texts.t1).toBe(false);
  });

  it("хэмжээний шат", () => {
    expect(textStep(24, 1)).toBe(28);
    expect(textStep(24, -1)).toBe(20);
    expect(textStep(128, 1)).toBe(128);
    expect(textStep(12, -1)).toBe(12);
  });

  it("устгаад буцаах, түүх, хайлт", () => {
    const b0 = emptyBoard();
    const b = addText(b0, "Гол санаа", 1, "t1");
    const h = record(emptyHistory(), b0, b, 2);
    expect(h.entries[0].label).toBe("«Гол санаа» бичвэр нэмэгдлээ");
    const b2 = styleText(b, "t1", { color: 1, size: 40 }, 3);
    expect(record(emptyHistory(), b, b2, 4).entries[0].label).toBe("Бичвэрийн өнгө солигдлоо (+1)");
    const r = removeText(b2, "t1");
    expect(r.board.texts.t1).toBeUndefined();
    expect(removedLabel(r.removed!)).toBe("«Гол санаа» бичвэр устгагдлаа");
    expect(restore(r.board, r.removed!, 5).texts.t1.text).toBe("Гол санаа");
    expect(searchBoard(b2, "санаа", "2026-12-12")[0]).toMatchObject({ kind: "texts", id: "t1" });
  });

  it("хүрээтэй хамт зөөгдөнө, холбогдоно, folder руу зөөгдөнө", () => {
    let b = addFrame(emptyBoard(), { x: 0, y: 0, w: 800, h: 600 }, "f1", 1);
    b = addText(b, "Хүрээн доторх", 2, "t1", { x: 40, y: 60 });
    b = addPlainNote(b, "note", 3, "n1", { x: 300, y: 60 });
    expect(frameMembers(b, "f1").map((m) => m.kind).sort()).toEqual(["notes", "texts"]);
    b = addLink(b, { kind: "texts", id: "t1" }, { kind: "notes", id: "n1" }, "l1", 4);
    expect(endVisible(b, { kind: "texts", id: "t1" })).toBe(true);
    expect(sanitize(JSON.parse(JSON.stringify(b))).links.l1.from).toEqual({ kind: "texts", id: "t1" });
    const t = takeForMove(b, "frames", "f1")!;
    expect(Object.keys(t.payload.texts)).toEqual(["t1"]);
    expect(Object.keys(t.payload.links)).toEqual(["l1"]);
    expect(putMoved(emptyBoard(), t.payload, { x: 0, y: 0 }).texts.t1).toBeDefined();
    expect(movedName("texts", takeForMove(b, "texts", "t1")!.payload, "t1")).toBe("Хүрээн доторх");
  });
});
