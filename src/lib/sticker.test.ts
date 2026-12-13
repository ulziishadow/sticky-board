import { describe, expect, it } from "vitest";
import {
  addSticker,
  emptyBoard,
  frameMembers,
  normRot,
  putMoved,
  removeSticker,
  removedLabel,
  restore,
  sanitize,
  styleSticker,
  takeForMove,
} from "./board";
import { changedKeys, emptyHistory, record } from "./history";
import { buildLayout } from "./layout";
import { STICKER_MAX, STICKER_MIN, STICKER_PACKS, stickerDef } from "./stickers";

const at = { x: 100, y: 100 };

describe("stickers", () => {
  it("packs have unique ids and names", () => {
    const ids = STICKER_PACKS.flatMap((p) => p.items.map((s) => s.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(STICKER_PACKS.map((p) => p.name)).toEqual(["Аялал", "Төрсөн өдөр", "Тэмдэг", "Шинэ жил", "Цагаан сар"]);
    for (const p of STICKER_PACKS) expect(p.items.length).toBeGreaterThanOrEqual(6);
    expect(stickerDef("tree")?.svg).toContain("<polygon");
    expect(stickerDef("nope")).toBeUndefined();
  });

  it("add / style / remove / restore", () => {
    let b = addSticker(emptyBoard(), "gift-red", 1, "s1", at, { rot: 370, exact: true });
    expect(b.stickers.s1).toMatchObject({ kind: "gift-red", size: 128, rot: 10, x: 100, y: 100 });
    expect(addSticker(b, "unknown", 1, "s2", at)).toBe(b);
    // size change keeps the center
    b = styleSticker(b, "s1", { size: 200 }, 2);
    expect(b.stickers.s1).toMatchObject({ size: 200, x: 64, y: 64 });
    b = styleSticker(b, "s1", { size: 9999, flip: true, rot: -200 }, 3);
    expect(b.stickers.s1).toMatchObject({ size: STICKER_MAX, flip: true, rot: 160 });
    b = styleSticker(b, "s1", { flip: false }, 4);
    expect(b.stickers.s1.flip).toBeUndefined();
    expect(styleSticker(b, "s1", { flip: false }, 5)).toBe(b);
    const r = removeSticker(b, "s1");
    expect(r.board.stickers.s1).toBeUndefined();
    expect(removedLabel(r.removed!)).toBe("«Бэлэг» sticker устгагдлаа");
    expect(restore(r.board, r.removed!, 9).stickers.s1.kind).toBe("gift-red");
    expect(normRot(180)).toBe(180);
    expect(normRot(-180)).toBe(180);
    expect(normRot(725)).toBe(5);
  });

  it("free spot unless exact; frames and folders carry stickers", () => {
    let b = addSticker(emptyBoard(), "heart", 1, "a", at, { exact: true });
    b = addSticker(b, "star", 2, "b", at);
    expect(b.stickers.b.x !== 100 || b.stickers.b.y !== 100).toBe(true);
    b = { ...b, frames: { f: { id: "f", x: 0, y: 0, w: 400, h: 400, name: "", color: 0, createdAt: 0, updatedAt: 0 } as never } };
    expect(frameMembers(b, "f").map((m) => m.kind)).toContain("stickers");
    const t = takeForMove(b, "stickers", "a")!;
    expect(t.board.stickers.a).toBeUndefined();
    expect(putMoved(emptyBoard(), t.payload, { x: 0, y: 0 }).stickers.a.kind).toBe("heart");
  });

  it("sanitize drops bad stickers and clamps", () => {
    const b = sanitize({
      version: 2,
      stickers: {
        ok: { kind: "tree", x: 1, y: 2, z: 5, size: 5, rot: 400, flip: true },
        bad: { kind: "<script>", x: 1, y: 2 },
        nopos: { kind: "tree" },
      },
    });
    expect(Object.keys(b.stickers)).toEqual(["ok"]);
    expect(b.stickers.ok).toMatchObject({ size: STICKER_MIN, rot: 40, flip: true });
    expect(b.topZ).toBeGreaterThanOrEqual(5);
    expect(sanitize({ version: 2 }).stickers).toEqual({});
  });

  it("history and layout", () => {
    const a = emptyBoard();
    const b = addSticker(a, "snowman", 1, "s", at, { exact: true });
    expect(changedKeys(a, b)).toEqual(["stickers/s"]);
    // moving / rotating is layout, not an action
    expect(changedKeys(b, styleSticker(b, "s", { rot: 30, x: 5 }, 2))).toEqual([]);
    const h = record(emptyHistory(), a, b, 1);
    expect(h.entries[0].label).toBe("«Цасан хүн» sticker нэмэгдлээ");
    const h2 = record(h, b, styleSticker(b, "s", { size: 200 }, 2), 3);
    expect(h2.entries[0].label).toBe("«Цасан хүн» sticker-ийн хэмжээ 200");
    const box = buildLayout(
      { days: [], tags: [], notes: [], tables: [], docs: [], texts: [], stickers: [{ ...b.stickers.s, rot: 20 }], maps: [], folders: [], frames: [], card: null, todayKey: "", dark: false },
      new Map(),
    )[0];
    expect(box).toMatchObject({ key: "stickers:s", label: "Цасан хүн" });
    expect(box.w).toBeGreaterThan(128);
  });
});
