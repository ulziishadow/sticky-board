import { describe, expect, it } from "vitest";
import { assetRefs, pruneAssets, sanitizeAssets } from "./assets";
import { addDoc, docSize, emptyBoard, sanitize, setDocOrient } from "./board";
import { exportName, fontPt, hexColor } from "./export";
import { emptyHistory, record } from "./history";
import { htmlToText } from "./html";
import { TEMPLATES, mnDate } from "./templates";

describe("Word хуудас: чиглэл, зураг, файл", () => {
  it("хэвтээ / босоо хуудас, хадгалаад унших, түүх", () => {
    const b = addDoc(emptyBoard(), "<p>a</p>", 1, "d1");
    expect(docSize(b.docs.d1)).toEqual({ w: 595, h: 842 });
    const l = setDocOrient(b, "d1", "landscape", 2);
    expect(docSize(l.docs.d1)).toEqual({ w: 842, h: 595 });
    expect(setDocOrient(l, "d1", "landscape", 3)).toBe(l);
    expect(sanitize(JSON.parse(JSON.stringify(l))).docs.d1.orient).toBe("landscape");
    const back = setDocOrient(l, "d1", "portrait", 4);
    expect("orient" in back.docs.d1).toBe(false);
    expect(record(emptyHistory(), b, l, 5).entries[0].label).toBe("Хуудсыг хэвтээ болголоо");
  });

  it("зургийн өгөгдөл: шүүх, ашиглагдаагүйг цэвэрлэх", () => {
    const png = "data:image/png;base64,iVBORw0KGgo=";
    const a = sanitizeAssets({ "img-a1": png, "img-b2": png, bad: "javascript:x", "img-c3": "data:image/svg+xml;base64,PHN2Zz4=" });
    expect(Object.keys(a)).toEqual(["img-a1", "img-b2"]);
    const board = addDoc(emptyBoard(), '<p><img data-asset="img-a1" style="width: 50%"></p>', 1, "d1");
    expect([...assetRefs(JSON.stringify(board))]).toEqual(["img-a1"]);
    expect(Object.keys(pruneAssets(a, board, {}, null))).toEqual(["img-a1"]);
    const same = { "img-a1": png };
    expect(pruneAssets(same, board)).toBe(same);
  });

  it("өнгө, үсгийн хэмжээ, файлын нэр", () => {
    expect(hexColor("rgb(192, 57, 43)")).toBe("C0392B");
    expect(hexColor("#abc")).toBe("AABBCC");
    expect(hexColor("rgba(0, 0, 0, 0)")).toBeUndefined();
    expect(hexColor("transparent")).toBeUndefined();
    expect(fontPt("x-large", 14)).toBe(24);
    expect(fontPt("18px", 14)).toBe(18);
    expect(fontPt("150%", 14)).toBe(21);
    expect(exportName("<h1>Тайлан: 2026/12</h1>", "pdf")).toBe("Тайлан 2026 12.pdf");
    expect(exportName("", "docx")).toBe("Хуудас.docx");
  });

  it("загварууд, хүснэгтийн бичиг", () => {
    const d = new Date(2026, 11, 12);
    expect(mnDate(d)).toBe("2026 оны 12 сарын 12");
    expect(TEMPLATES.map((t) => t.name)).toEqual(["Албан бичиг", "Тайлан", "Хурлын тэмдэглэл"]);
    expect(TEMPLATES[2].html(d)).toContain("2026.12.12");
    expect(htmlToText("<table><tbody><tr><td>А</td><td>Б</td></tr><tr><td>В</td></tr></tbody></table>")).toBe("А Б\nВ");
  });
});
