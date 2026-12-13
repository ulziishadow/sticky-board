import { describe, expect, it } from "vitest";
import { addMap, addPin, editMap, editPin, emptyBoard, frameMembers, removeMap, removedLabel, removePin, reorderPin, restore, sanitize, takeForMove, putMoved, toggleVisited } from "./board";
import { record, emptyHistory } from "./history";
import { buildLayout } from "./layout";
import { loadMapData, MAP_DIM, mapSize, nearestRegion, routeLegs, searchRegions, statsText } from "./maps";

const now = 1;

describe("maps", () => {
  it("data matches declared dimensions; all regions named", async () => {
    for (const kind of ["world", "mongolia"] as const) {
      const d = await loadMapData(kind);
      expect({ w: d.w, h: d.h }).toEqual(MAP_DIM[kind]);
      for (const r of d.regions) expect(r.name.length).toBeGreaterThan(1);
    }
    const mn = await loadMapData("mongolia");
    expect(mn.regions).toHaveLength(22);
    expect(mn.regions.map((r) => r.name)).toContain("Улаанбаатар");
    const w = await loadMapData("world");
    expect(w.regions.find((r) => r.id === "MN")?.name).toBe("Монгол");
    expect(w.regions.find((r) => r.id === "JP")?.group).toBe("AS");
  });

  it("add, paint, pins, reorder, edit", () => {
    let b = addMap(emptyBoard(), "world", now, "m", { x: 0, y: 0 }, true);
    expect(b.maps.m).toMatchObject({ kind: "world", width: 1000, title: "Дэлхийгээр аялах", route: true, visited: [], pins: [] });
    b = toggleVisited(b, "m", "JP", 2);
    b = toggleVisited(b, "m", "MN", 3);
    b = toggleVisited(b, "m", "JP", 4);
    expect(b.maps.m.visited).toEqual(["MN"]);
    b = addPin(b, "m", { id: "a", x: 700, y: 150, name: "УБ" }, 5);
    b = addPin(b, "m", { id: "c", x: 2000, y: -5, name: "Хол" }, 6);
    expect(b.maps.m.pins[1]).toMatchObject({ x: 1000, y: 0 });
    b = editPin(b, "m", "c", { name: "Токио", plan: true, x: 860, y: 170, date: "2027.07" }, 7);
    expect(b.maps.m.pins[1]).toMatchObject({ name: "Токио", plan: true, x: 860, date: "2027.07" });
    b = editPin(b, "m", "c", { date: "" }, 7);
    expect(b.maps.m.pins[1].date).toBeUndefined();
    b = editPin(b, "m", "c", { date: "2027.07" }, 7);
    expect(editMap(b, "m", { paint: false }, 7).maps.m.paint).toBe(false);
    expect(editMap(editMap(b, "m", { paint: false }, 7), "m", { paint: true }, 7).maps.m.paint).toBeUndefined();
    expect(editPin(b, "m", "c", { name: "Токио" }, 8)).toBe(b);
    b = reorderPin(b, "m", "c", -1, 9);
    expect(b.maps.m.pins.map((p) => p.id)).toEqual(["c", "a"]);
    expect(reorderPin(b, "m", "c", -1, 9)).toBe(b);
    b = removePin(b, "m", "c", 10);
    expect(b.maps.m.pins).toHaveLength(1);
    const before = mapSize(b.maps.m);
    const b2 = editMap(b, "m", { width: 1000, title: "  Аялал   2027 " }, 11);
    expect(b2.maps.m).toMatchObject({ width: 1000, title: "Аялал 2027" });
    // center kept
    expect(Math.abs(b2.maps.m.x + mapSize(b2.maps.m).w / 2 - (b.maps.m.x + before.w / 2))).toBeLessThan(1);
    expect(editMap(b2, "m", { width: 99999 }, 12).maps.m.width).toBe(1800);
  });

  it("remove / restore / move / frame / sanitize", () => {
    let b = addMap(emptyBoard(), "mongolia", now, "m", { x: 10, y: 10 }, true);
    b = toggleVisited(b, "m", "mn3321", 2);
    const r = removeMap(b, "m");
    expect(removedLabel(r.removed!)).toBe("«Монгол орноороо» газрын зураг устгагдлаа");
    expect(restore(r.board, r.removed!, 3).maps.m.visited).toEqual(["mn3321"]);
    b = { ...b, frames: { f: { id: "f", x: 0, y: 0, w: 100, h: 100, name: "", color: 0, createdAt: 0, updatedAt: 0 } as never } };
    expect(frameMembers(b, "f").map((x) => x.kind)).toContain("maps");
    const t = takeForMove(b, "maps", "m")!;
    expect(putMoved(emptyBoard(), t.payload, { x: 0, y: 0 }).maps.m.kind).toBe("mongolia");
    const s = sanitize({
      version: 2,
      maps: {
        ok: { kind: "world", x: 1, y: 2, width: 5, visited: ["MN", "MN", "<x>", 3], pins: [{ id: "p", x: 5000, y: 3, name: "a", plan: true }, { x: 1 }], route: true },
        bad: { kind: "moon", x: 1, y: 2 },
      },
    });
    expect(Object.keys(s.maps)).toEqual(["ok"]);
    expect(s.maps.ok).toMatchObject({ width: 300, visited: ["MN"], route: true, title: "Дэлхийгээр аялах" });
    expect(s.maps.ok.pins).toEqual([{ id: "p", x: 1000, y: 3, name: "a", plan: true }]);
  });

  it("route path, stats, history, layout", async () => {
    expect(routeLegs([{ x: 0, y: 0 }])).toEqual([]);
    const legs = routeLegs([{ x: 0, y: 0 }, { x: 100, y: 0, plan: true }, { x: 100, y: 100 }]);
    expect(legs.map((l) => l.d.startsWith("M"))).toEqual([true, true]);
    expect(legs.map((l) => l.angle)).toEqual([0, 90]);
    // Очих зогсоол руу / зогсоолоос явах хэсэг тасархай
    expect(legs.map((l) => l.plan)).toEqual([true, true]);
    expect(routeLegs([{ x: 0, y: 0 }, { x: 5, y: 5 }])[0].plan).toBe(false);
    const w = await loadMapData("world");
    expect(searchRegions(w, "мон").map((r) => r.id)[0]).toBe("MN");
    expect(searchRegions(w, "  ")).toEqual([]);
    const mnr = w.regions.find((r) => r.id === "MN")!;
    expect(nearestRegion(w, mnr.cx, mnr.cy)?.id).toBe("MN");
    expect(statsText({ kind: "world", visited: ["MN", "JP", "FR"], pins: [] }, w)).toBe("3 улс · 2 тив");
    expect(statsText({ kind: "mongolia", visited: ["mn3321"], pins: [{ id: "a", x: 0, y: 0, name: "" }] })).toBe("1/22 аймаг · 1 цэг");
    const a = addMap(emptyBoard(), "world", 1, "m", { x: 0, y: 0 }, true);
    const b = addPin(toggleVisited(a, "m", "MN", 2), "m", { id: "p", x: 1, y: 1, name: "Хархорин" }, 3);
    const h = record(record(emptyHistory(), emptyBoard(), a, 1), a, b, 5 * 60 * 1000);
    expect(h.entries.map((e) => e.label)).toEqual(["Очсон улс +1 (нийт 1) (+1)", "«Дэлхийгээр аялах» газрын зураг нэмэгдлээ"]);
    const box = buildLayout({ days: [], tags: [], notes: [], tables: [], docs: [], texts: [], stickers: [], maps: [b.maps.m], folders: [], frames: [], card: null, todayKey: "", dark: false }, new Map())[0];
    expect(box).toMatchObject({ key: "maps:m", ...mapSize(b.maps.m) });
  });
});
