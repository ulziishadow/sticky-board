import { describe, expect, it } from "vitest";
import {
  builtinSource,
  DATE_TOKEN,
  duplicateTemplate,
  fillDate,
  hiddenBuiltins,
  listTemplates,
  removeTemplate,
  renameTemplate,
  resetTemplate,
  sanitizeTemplates,
  saveTemplate,
  suggestName,
  templateHint,
  TEMPLATES,
} from "./templates";

const d = new Date(2026, 11, 13);

describe("templates", () => {
  it("builtin source keeps date tokens and fills back", () => {
    const src = builtinSource(TEMPLATES[2]);
    expect(src).toContain(DATE_TOKEN);
    expect(src).not.toContain("1901");
    expect(fillDate(src, d)).toBe(TEMPLATES[2].html(d));
    expect(fillDate(builtinSource(TEMPLATES[0]), d)).toBe(TEMPLATES[0].html(d));
  });

  it("lists builtins then own templates in creation order", () => {
    let s = saveTemplate({}, "tpl-b", { name: "Б", html: "<h1>Б</h1>" }, 20);
    s = saveTemplate(s, "tpl-a", { name: "А", html: "<p>а</p>", orient: "landscape" }, 10);
    const l = listTemplates(s);
    expect(l.map((t) => t.name)).toEqual(["Албан бичиг", "Тайлан", "Хурлын тэмдэглэл", "А", "Б"]);
    expect(l[3]).toMatchObject({ builtin: false, orient: "landscape", hint: "а" });
  });

  it("editing a builtin overrides it in place; reset restores", () => {
    const s = saveTemplate({}, "report", { name: "Сарын тайлан", html: "<h1>Сар</h1>" }, 5);
    const t = listTemplates(s)[1];
    expect(t).toMatchObject({ id: "report", name: "Сарын тайлан", builtin: true, edited: true, source: "<h1>Сар</h1>" });
    expect(listTemplates(resetTemplate(s, "report"))[1]).toMatchObject({ name: "Тайлан", edited: false });
  });

  it("rename, duplicate, remove", () => {
    let s = renameTemplate({}, "letter", "Захидал", 1);
    expect(listTemplates(s)[0]).toMatchObject({ name: "Захидал", edited: true });
    expect(s.letter.html).toContain("{{огноо бүтэн}}");
    s = renameTemplate(s, "letter", "   ", 2);
    expect(s.letter.name).toBe("Захидал");
    s = duplicateTemplate(s, listTemplates(s)[1], "tpl-x", 3);
    expect(listTemplates(s).slice(-1)[0]).toMatchObject({ id: "tpl-x", name: "Тайлан (хуулбар)", builtin: false });
    s = removeTemplate(s, "tpl-x", 4);
    expect(s["tpl-x"]).toBeUndefined();
    s = removeTemplate(s, "minutes", 5);
    expect(listTemplates(s).map((t) => t.id)).toEqual(["letter", "report"]);
    expect(hiddenBuiltins(s).map((t) => t.id)).toEqual(["minutes"]);
    expect(listTemplates(resetTemplate(s, "minutes")).map((t) => t.id)).toEqual(["letter", "report", "minutes"]);
  });

  it("sanitizes stored data", () => {
    const s = sanitizeTemplates({
      ok: { name: " Миний  загвар ", html: "<p>x</p>", orient: "landscape", createdAt: 3 },
      bad: { name: 5, html: "<p>" },
      "../x": { name: "a", html: "" },
      report: { name: "Т", html: "", hidden: true },
      own: { name: "О", html: "", hidden: true },
    });
    expect(Object.keys(s)).toEqual(["ok", "report", "own"]);
    expect(s.ok).toMatchObject({ name: "Миний загвар", orient: "landscape", createdAt: 3 });
    expect(s.report.hidden).toBe(true);
    expect(s.own.hidden).toBeUndefined();
    expect(sanitizeTemplates(null)).toEqual({});
  });

  it("hint and suggested name", () => {
    expect(templateHint("<h1>Гарчиг</h1><p>Нэг&nbsp;хоёр</p><table><tr><td>a</td><td>b</td></tr></table>")).toBe("Гарчиг · Нэг хоёр · a · b");
    expect(suggestName("<h1>Тайлан</h1>", {})).toBe("Тайлан 2");
    expect(suggestName("", {})).toBe("Миний загвар");
    expect(suggestName("<h1>Аялал</h1>", {})).toBe("Аялал");
  });
});
