import { describe, expect, it } from "vitest";
import { continueList, lineKind, renumber, toggleList } from "./lists";

describe("жагсаалт", () => {
  it("мөрийн төрөл", () => {
    expect(lineKind("- талх")).toMatchObject({ type: "bullet", rest: "талх" });
    expect(lineKind("• сүү")).toMatchObject({ type: "bullet", rest: "сүү" });
    expect(lineKind("12. алхам")).toMatchObject({ type: "number", num: 12, rest: "алхам" });
    expect(lineKind("3) алхам")).toMatchObject({ type: "number", num: 3 });
    expect(lineKind("-5 градус")).toMatchObject({ type: "text" });
    expect(lineKind("2026 он")).toMatchObject({ type: "text" });
  });

  it("Enter: дараагийн тэмдэг автоматаар, хоосон мөрөнд жагсаалт дуусна", () => {
    const t = "Худалдан авалт\n- талх";
    expect(continueList(t, t.length)).toEqual({ text: t + "\n- ", start: t.length + 3, end: t.length + 3 });
    const n = "1. нэг\n2. хоёр";
    expect(continueList(n, n.length)!.text).toBe("1. нэг\n2. хоёр\n3. ");
    const empty = "- талх\n- ";
    expect(continueList(empty, empty.length)).toEqual({ text: "- талх\n", start: 7, end: 7 });
    expect(continueList("энгийн мөр", 5)).toBeNull();
  });

  it("дунд нь Enter дарвал дараагийнхыг дахин дугаарлана", () => {
    const n = "1. нэг\n2. гурав";
    const r = continueList(n, 6)!; // «1. нэг»-ийн төгсгөлд
    expect(r.text).toBe("1. нэг\n2. \n3. гурав");
    expect(r.start).toBe(10);
  });

  it("сонгосон мөрүүдийг жагсаалт болгох / болиулах", () => {
    const t = "талх\nсүү\nөндөг";
    const b = toggleList(t, 0, t.length, "bullet");
    expect(b.text).toBe("- талх\n- сүү\n- өндөг");
    expect(toggleList(b.text, 0, b.text.length, "bullet").text).toBe(t);
    expect(toggleList(b.text, 0, b.text.length, "number").text).toBe("1. талх\n2. сүү\n3. өндөг");
    expect(toggleList("гарчиг\nнэг", 8, 8, "number").text).toBe("гарчиг\n1. нэг");
  });

  it("дахин дугаарлах", () => {
    expect(renumber("1. a\n1. b\n5. c\nтекст\n3. d\n9. e")).toBe("1. a\n2. b\n3. c\nтекст\n3. d\n4. e");
  });
});
