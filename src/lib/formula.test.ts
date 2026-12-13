import { describe, expect, it } from "vitest";
import {
  autoFormula,
  colName,
  evaluateTable,
  formatNumber,
  formulaRefs,
  offsetFormula,
  shiftFormula,
  toNumber,
  toTSV,
} from "./formula";

/** Ганц томьёог жижиг хүснэгт дээр тооцоод харагдах бичгийг буцаана */
const calc = (formula: string, cells: string[][] = [["10", "4"], ["2", "5"]]) => {
  const grid = cells.map((r) => [...r]);
  grid.push([formula]);
  return evaluateTable(grid)[grid.length - 1][0].text;
};

describe("тоо", () => {
  it("бичвэрээс тоо таних", () => {
    expect(toNumber("1,200")).toBe(1200);
    expect(toNumber(" 12.5 ")).toBe(12.5);
    expect(toNumber("15%")).toBe(0.15);
    expect(toNumber("-3")).toBe(-3);
    expect(toNumber("1 200 000")).toBe(1200000);
    expect(toNumber("9911 2233")).toBeNull();
    expect(toNumber("12,34")).toBeNull();
    expect(toNumber("Бат")).toBeNull();
    expect(toNumber("")).toBeNull();
  });
  it("үр дүнг уншихад хялбар хэлбэрээр", () => {
    expect(formatNumber(1234567)).toBe("1,234,567");
    expect(formatNumber(1 / 3)).toBe("0.33");
    expect(formatNumber(2.5)).toBe("2.5");
  });
  it("баганын нэр", () => {
    expect([colName(0), colName(25), colName(26)]).toEqual(["A", "Z", "AA"]);
  });
});

describe("үйлдлүүд", () => {
  it("үржих, хуваах, нэмэх, хасах, зэрэг, хаалт", () => {
    expect(calc("=A1*B1")).toBe("40");
    expect(calc("=A1/B1")).toBe("2.5");
    expect(calc("=A1+B2-A2")).toBe("13");
    expect(calc("=(A1+A2)^2")).toBe("144");
    expect(calc("=-A1*2")).toBe("-20");
    expect(calc("= a1 × b1 ÷ 2")).toBe("20");
    expect(calc("=A1*10%")).toBe("1");
  });
  it("функцүүд", () => {
    expect(calc("=SUM(A1:B2)")).toBe("21");
    expect(calc("=sum(A1:A2, 100)")).toBe("112");
    expect(calc("=AVERAGE(A1:A2)")).toBe("6");
    expect(calc("=MIN(A1:B2)")).toBe("2");
    expect(calc("=MAX(A1:B2)")).toBe("10");
    expect(calc("=COUNT(A1:B2)")).toBe("4");
    expect(calc("=ROUND(A1/3, 1)")).toBe("3.3");
    expect(calc("=ABS(A2-A1)")).toBe("8");
    expect(calc("=НИЙЛБЭР(A1:A2)")).toBe("12");
    expect(calc("=ДУНДАЖ(B1:B2)")).toBe("4.5");
  });
  it("мужийн доторх текст, хоосон нүдийг алгасна", () => {
    expect(calc("=SUM(A1:A3)", [["Нэр"], ["5"], [""]])).toBe("5");
  });
  it("хоосон нүд 0 гэж тооцогдоно", () => {
    expect(calc("=A1+5", [[""]])).toBe("5");
  });
  it("томьёо өөр томьёо руу заана", () => {
    const r = evaluateTable([["2", "3", "=A1*B1"], ["=C1*10", "", ""]]);
    expect(r[1][0].text).toBe("60");
  });
});

describe("алдаа", () => {
  it("тэгд хуваах", () => expect(calc("=A1/0")).toBe("#DIV/0!"));
  it("текстээр үйлдэл", () => expect(calc("=A1*B1", [["Бат", "2"]])).toBe("#VALUE!"));
  it("үл мэдэгдэх функц", () => expect(calc("=FOO(A1)")).toBe("#NAME?"));
  it("бичлэгийн алдаа", () => expect(calc("=A1*")).toBe("#ERROR!"));
  it("тойрог", () => {
    const r = evaluateTable([["=B1", "=A1"]]);
    expect(r[0][0].text).toBe("#CYCLE!");
  });
  it("алдаа цааш дамжина", () => {
    const r = evaluateTable([["=1/0", "=A1+1"]]);
    expect(r[0][1].isError).toBe(true);
  });
});

describe("мөр/багана нэмэх, устгахад холбоос шилжинэ", () => {
  it("мөр оруулах", () => {
    expect(shiftFormula("=A1+A3", { axis: "row", at: 1, delta: 1 })).toBe("=A1+A4");
    expect(shiftFormula("=SUM(B1:B3)", { axis: "row", at: 1, delta: 1 })).toBe("=SUM(B1:B4)");
  });
  it("мөр устгах: заасан нүд устсан бол #REF!, муж багасна", () => {
    expect(shiftFormula("=A2*2", { axis: "row", at: 1, delta: -1 })).toBe("=#REF!*2");
    expect(shiftFormula("=A3", { axis: "row", at: 1, delta: -1 })).toBe("=A2");
    expect(shiftFormula("=SUM(A1:A3)", { axis: "row", at: 1, delta: -1 })).toBe("=SUM(A1:A2)");
    expect(shiftFormula("=SUM(A2:A2)", { axis: "row", at: 1, delta: -1 })).toBe("=SUM(#REF!)");
    expect(calc("=#REF!*2")).toBe("#REF!");
  });
  it("багана устгах", () => {
    expect(shiftFormula("=C1*D1", { axis: "col", at: 1, delta: -1 })).toBe("=B1*C1");
    expect(shiftFormula("=B1", { axis: "col", at: 1, delta: -1 })).toBe("=#REF!");
  });
  it("функцийн нэр, текстэд хүрэхгүй", () => {
    expect(shiftFormula('=ROUND(A2, 1)&"A2"', { axis: "row", at: 0, delta: 1 })).toBe('=ROUND(A3, 1)&"A2"');
    expect(shiftFormula("Бат", { axis: "row", at: 0, delta: 1 })).toBe("Бат");
  });
});

describe("чирж хуулах ($ холбоос)", () => {
  it("холбоос мөр, баганаар шилжинэ", () => {
    expect(offsetFormula("=B1*C1", 1, 0)).toBe("=B2*C2");
    expect(offsetFormula("=SUM(A1:A3)", 2, 0)).toBe("=SUM(A3:A5)");
    expect(offsetFormula("=B1*C1", 0, 1)).toBe("=C1*D1");
  });
  it("$ тэмдэгтэй хэсэг хөдлөхгүй", () => {
    expect(offsetFormula("=B1*$C$1", 3, 0)).toBe("=B4*$C$1");
    expect(offsetFormula("=A$1+$A2", 1, 1)).toBe("=B$1+$A3");
  });
  it("хүснэгтээс гадагш гарвал #REF!", () => {
    expect(offsetFormula("=A1", -1, 0)).toBe("=#REF!");
  });
  it("$ холбоос тооцоонд нөлөөгүй", () => {
    const r = evaluateTable([["2", "3", "=$A$1*B$1"]]);
    expect(r[0][2].text).toBe("6");
  });
  it("мөр устгахад $ тэмдгийг хадгална", () => {
    expect(shiftFormula("=$A$3", { axis: "row", at: 0, delta: -1 })).toBe("=$A$2");
  });
});

describe("sum + Tab", () => {
  const grid = evaluateTable([
    ["Алим", "3", "1200"],
    ["Банана", "2", "800"],
    ["Нийт", "", "sum"],
  ]);
  it("дээрх тасралтгүй тоон мужийг авна", () => {
    expect(autoFormula("sum", grid, 2, 2)).toBe("=SUM(C1:C2)");
    expect(autoFormula("SUM", grid, 2, 1)).toBe("=SUM(B1:B2)");
    expect(autoFormula("avg", grid, 2, 2)).toBe("=AVERAGE(C1:C2)");
    expect(autoFormula("нийлбэр", grid, 2, 2)).toBe("=SUM(C1:C2)");
    expect(autoFormula("=max", grid, 2, 2)).toBe("=MAX(C1:C2)");
  });
  it("тоо байхгүй, эсвэл өөр үг бол санал гаргахгүй", () => {
    expect(autoFormula("sum", grid, 2, 0)).toBeNull();
    expect(autoFormula("sum", grid, 0, 2)).toBeNull();
    expect(autoFormula("sumx", grid, 2, 2)).toBeNull();
  });
  it("дээр нь хоосон нүд байвал алгасна, томьёоны тоон үр дүнг ч авна", () => {
    const g = evaluateTable([["5"], ["=A1*2"], [""], ["sum"]]);
    expect(autoFormula("sum", g, 3, 0)).toBe("=SUM(A1:A2)");
  });
});

describe("томьёоны холбоосыг өнгөөр харуулах", () => {
  it("холбоос, муж, байрлал", () => {
    const f = "=SUM(B1:B3)*C2+$A$1";
    const refs = formulaRefs(f);
    expect(refs.map((r) => f.slice(r.start, r.end))).toEqual(["B1:B3", "C2", "$A$1"]);
    expect(refs[0]).toMatchObject({ r1: 0, c1: 1, r2: 2, c2: 1, color: 0 });
    expect(refs[1]).toMatchObject({ r1: 1, c1: 2, r2: 1, c2: 2, color: 1 });
    expect(refs[2]).toMatchObject({ r1: 0, c1: 0, color: 2 });
  });
  it("ижил нүд нэг өнгөтэй; урвуу муж; текст доторх холбоос тооцогдохгүй", () => {
    const refs = formulaRefs('=A1+A1&"B2"+C3:A1');
    expect(refs).toHaveLength(3);
    expect(refs[0].color).toBe(refs[1].color);
    expect(refs[2]).toMatchObject({ r1: 0, c1: 0, r2: 2, c2: 2 });
    expect(formulaRefs("A1+B2")).toEqual([]);
  });
});

describe("тоо харуулах", () => {
  it("том тоог мянгатаар таслана, код ба жижиг тоо хэвээр", async () => {
    const { displayNumber } = await import("./formula");
    expect(displayNumber("500000")).toBe("500,000");
    expect(displayNumber("12500.5")).toBe("12,500.5");
    expect(displayNumber("-1234567")).toBe("-1,234,567");
    expect(displayNumber("2")).toBe("2");
    expect(displayNumber("0071234")).toBe("0071234");
    expect(displayNumber("1,200")).toBe("1,200");
    expect(displayNumber("15%")).toBe("15%");
  });
});

describe("олон нүд хуулах", () => {
  it("TSV: таб, мөр, хашилт", () => {
    expect(toTSV([["a", "1"], ["b c", "x\ty"]])).toBe('a\t1\nb c\t"x\ty"');
    expect(toTSV([['he said "hi"']])).toBe('"he said ""hi"""');
  });
});
