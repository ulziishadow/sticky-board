import { describe, expect, it } from "vitest";
import { addDoc, editDoc, emptyBoard, parseInput, removeNote, removedLabel, restore, sanitize } from "./board";
import { emptyHistory, record } from "./history";
import { docTitle, htmlToText } from "./html";
import { searchBoard } from "./search";

describe("Word хуудас", () => {
  it("HTML → бичиг, гарчиг", () => {
    const html = "<h1>Гэрээ &amp; тохиролцоо</h1><p>Нэг <b>чухал</b> мөр</p><ul><li>a</li><li>b</li></ul>";
    expect(htmlToText(html)).toBe("Гэрээ & тохиролцоо\nНэг чухал мөр\na\nb");
    expect(docTitle(html)).toBe("Гэрээ & тохиролцоо");
    expect(docTitle("")).toBe("");
  });
  it("#doc задлах", () => {
    expect(parseInput("#doc Тайлан")).toEqual({ type: "doc", text: "Тайлан" });
    expect(parseInput("#хуудас")).toEqual({ type: "doc", text: "" });
  });
  it("үүсгэх, засах, хадгалаад унших, устгаад буцаах, хайх, түүх", () => {
    let b = addDoc(emptyBoard(), "", 1, "d1");
    expect(b.docs.d1).toMatchObject({ rot: 0, html: "", hidden: false });
    const h0 = emptyHistory();
    const b2 = editDoc(b, "d1", "<h1>Төсөл</h1><p>Танилцуулга</p>", 2);
    const h = record(h0, b, b2, 3);
    expect(h.entries[0].label).toBe("«Төсөл» засагдлаа");
    b = b2;
    expect(sanitize(JSON.parse(JSON.stringify(b))).docs.d1.html).toBe("<h1>Төсөл</h1><p>Танилцуулга</p>");
    expect(searchBoard(b, "танилцуулга", "2026-12-12")[0]).toMatchObject({ kind: "docs", id: "d1" });
    const r = removeNote(b, "docs", "d1");
    expect(removedLabel(r.removed!)).toBe("Word хуудас устгагдлаа");
    expect(restore(r.board, r.removed!, 4).docs.d1.html).toContain("Төсөл");
  });
});
