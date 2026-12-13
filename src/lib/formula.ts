/**
 * Хүснэгтийн томьёо — Excel-тэй адил.
 *
 *   =B1*C1        үржих        =B2/2         хуваах
 *   =A1+A2-3      нэмэх/хасах  =(B1+B2)^2    зэрэг, хаалт
 *   =SUM(C1:C5)   нийлбэр      =AVERAGE(...) MIN MAX COUNT ROUND ABS
 *   =НИЙЛБЭР(...) =ДУНДАЖ(...) — монгол нэрээр ч болно
 *
 * Багана: A, B, C, … (зүүнээс), мөр: 1, 2, 3, … (толгойн доорх эхний мөр = 1).
 */

export const isFormula = (raw: string) => raw.trimStart().startsWith("=");

/** 0 → A, 25 → Z, 26 → AA */
export function colName(i: number): string {
  let s = "";
  let n = i + 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function colIndex(letters: string): number {
  let n = 0;
  for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/* ---------- Үр дүн ---------- */

export type CellError = "#DIV/0!" | "#REF!" | "#VALUE!" | "#CYCLE!" | "#NAME?" | "#ERROR!";
type Value = number | string | { error: CellError };

const err = (e: CellError) => ({ error: e });
const isErr = (v: unknown): v is { error: CellError } => typeof v === "object" && v !== null && "error" in v;

/**
 * "1,200", "1 200", "12.5", "15%" → тоо; бусад нь текст.
 * Зай/таслал зөвхөн 3 оронтой бүлэг тусгаарлах үед л тоо: "9911 2233" (утас) нь текст.
 */
export function toNumber(raw: string): number | null {
  const t = raw.trim();
  if (!t) return null;
  const grouped = /^[-+]?\d{1,3}(?:[ ,]\d{3})+(?:\.\d+)?%?$/.test(t);
  if (!grouped && /[\s,]/.test(t)) return null;
  const s = t.replace(/[\s,]/g, "");
  const pct = s.endsWith("%");
  const body = pct ? s.slice(0, -1) : s;
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(body)) return null;
  const n = Number(body);
  return pct ? n / 100 : n;
}

export interface CellResult {
  /** Нүдэнд харагдах бичиг */
  text: string;
  isFormula: boolean;
  isNumber: boolean;
  isError: boolean;
}

export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return "#VALUE!";
  const rounded = Math.round(n * 100) / 100;
  return rounded.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/**
 * Гараар бичсэн том тоог мянгатаар нь таслаж харуулна: 500000 → 500,000, 12500.5 → 12,500.5.
 * Жижиг тоо, 0-ээр эхэлсэн код (007), хувь, аль хэдийн таслалтай бичиг хэвээр үлдэнэ.
 */
export function displayNumber(raw: string): string {
  const t = raw.trim();
  const m = /^(-?)([1-9]\d{3,})(\.\d+)?$/.exec(t);
  if (!m) return raw;
  return m[1] + m[2].replace(/\B(?=(\d{3})+$)/g, ",") + (m[3] ?? "");
}

/* ---------- Задлагч ---------- */

type Token =
  | { t: "num"; v: number }
  | { t: "str"; v: string }
  | { t: "ref"; c: number; r: number }
  | { t: "range"; c1: number; r1: number; c2: number; r2: number }
  | { t: "name"; v: string }
  | { t: "op"; v: string }
  | { t: "bad" };

const REF = /^([A-Za-z]{1,3})(\d{1,4})/;

function tokenize(src: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    const rest = src.slice(i);
    if (rest.startsWith("#REF!")) {
      out.push({ t: "bad" });
      i += 5;
      continue;
    }
    const num = /^(\d+\.?\d*|\.\d+)(e[-+]?\d+)?%?/i.exec(rest);
    if (num) {
      const raw = num[0];
      const n = Number(raw.replace("%", ""));
      out.push({ t: "num", v: raw.endsWith("%") ? n / 100 : n });
      i += raw.length;
      continue;
    }
    if (ch === '"') {
      const end = src.indexOf('"', i + 1);
      const v = end < 0 ? src.slice(i + 1) : src.slice(i + 1, end);
      out.push({ t: "str", v });
      i = end < 0 ? src.length : end + 1;
      continue;
    }
    const range = /^\$?([A-Za-z]{1,3})\$?(\d{1,4})\s*:\s*\$?([A-Za-z]{1,3})\$?(\d{1,4})(?![\wА-Яа-яӨөҮүЁё(])/.exec(rest);
    if (range) {
      out.push({
        t: "range",
        c1: colIndex(range[1]),
        r1: Number(range[2]) - 1,
        c2: colIndex(range[3]),
        r2: Number(range[4]) - 1,
      });
      i += range[0].length;
      continue;
    }
    // A1, $A$1, A$1 — `$` нь чирж хуулахад хөдлөхгүй гэсэн тэмдэг, тооцоонд нөлөөгүй
    const cell = /^\$?([A-Za-z]{1,3})\$?(\d{1,4})(?![A-Za-zА-Яа-яӨөҮүЁё_\d.(])/.exec(rest);
    if (cell) {
      out.push({ t: "ref", c: colIndex(cell[1]), r: Number(cell[2]) - 1 });
      i += cell[0].length;
      continue;
    }
    const word = /^[A-Za-zА-Яа-яӨөҮүЁё_][A-Za-zА-Яа-яӨөҮүЁё_\d.]*/.exec(rest);
    if (word) {
      const w = word[0];
      const ref = REF.exec(w);
      const next = src.slice(i + w.length).trimStart()[0];
      if (ref && ref[0] === w && next !== "(") out.push({ t: "ref", c: colIndex(ref[1]), r: Number(ref[2]) - 1 });
      else out.push({ t: "name", v: w.toUpperCase() });
      i += w.length;
      continue;
    }
    if ("+-*/^(),;×÷&".includes(ch)) {
      const v = ch === "×" ? "*" : ch === "÷" ? "/" : ch === ";" ? "," : ch;
      out.push({ t: "op", v });
      i++;
      continue;
    }
    out.push({ t: "bad" });
    i++;
  }
  return out;
}

type Getter = (c: number, r: number) => Value;
type Arg = Value | Value[];

const FUNCS: Record<string, string> = {
  SUM: "SUM",
  НИЙЛБЭР: "SUM",
  AVERAGE: "AVERAGE",
  AVG: "AVERAGE",
  ДУНДАЖ: "AVERAGE",
  MIN: "MIN",
  MAX: "MAX",
  COUNT: "COUNT",
  ROUND: "ROUND",
  ABS: "ABS",
};

class Parser {
  private i = 0;
  constructor(
    private toks: Token[],
    private get: Getter,
  ) {}

  run(): Value {
    if (!this.toks.length) return err("#ERROR!");
    const v = this.expr();
    // Үлдсэн хэсэг байвал бичлэгийн алдаа; гэхдээ илүү тодорхой алдаа (#NAME? гэх мэт) түрүүлнэ
    if (this.i < this.toks.length) return isErr(v) ? v : err("#ERROR!");
    return v;
  }

  private peek() {
    return this.toks[this.i];
  }
  private isOp(v: string) {
    const t = this.peek();
    return !!t && t.t === "op" && t.v === v;
  }

  private expr(): Value {
    let left = this.term();
    while (this.isOp("+") || this.isOp("-") || this.isOp("&")) {
      const op = (this.toks[this.i++] as { v: string }).v;
      const right = this.term();
      if (op === "&") {
        if (isErr(left)) return left;
        if (isErr(right)) return right;
        left = `${typeof left === "number" ? formatNumber(left) : left}${typeof right === "number" ? formatNumber(right) : right}`;
        continue;
      }
      left = arith(left, right, (a, b) => (op === "+" ? a + b : a - b));
    }
    return left;
  }

  private term(): Value {
    let left = this.power();
    while (this.isOp("*") || this.isOp("/")) {
      const op = (this.toks[this.i++] as { v: string }).v;
      const right = this.power();
      if (op === "/") {
        const d = num(right);
        if (d === 0) {
          left = isErr(left) ? left : err("#DIV/0!");
          continue;
        }
        left = arith(left, right, (a, b) => a / b);
      } else left = arith(left, right, (a, b) => a * b);
    }
    return left;
  }

  private power(): Value {
    const base = this.unary();
    if (this.isOp("^")) {
      this.i++;
      const exp = this.power();
      return arith(base, exp, (a, b) => a ** b);
    }
    return base;
  }

  private unary(): Value {
    if (this.isOp("-")) {
      this.i++;
      return arith(0, this.unary(), (a, b) => a - b);
    }
    if (this.isOp("+")) {
      this.i++;
      return this.unary();
    }
    return this.primary();
  }

  private primary(): Value {
    const t = this.toks[this.i++];
    if (!t) return err("#ERROR!");
    switch (t.t) {
      case "num":
        return t.v;
      case "str":
        return t.v;
      case "ref":
        return this.get(t.c, t.r);
      case "bad":
        return err("#REF!");
      case "range":
        return err("#VALUE!");
      case "name": {
        const fn = FUNCS[t.v];
        if (!fn || !this.isOp("(")) return err("#NAME?");
        this.i++;
        const args: Arg[] = [];
        if (!this.isOp(")")) {
          for (;;) {
            args.push(this.arg());
            if (this.isOp(",")) {
              this.i++;
              continue;
            }
            break;
          }
        }
        if (!this.isOp(")")) return err("#ERROR!");
        this.i++;
        return callFn(fn, args);
      }
      case "op":
        if (t.v === "(") {
          const v = this.expr();
          if (!this.isOp(")")) return err("#ERROR!");
          this.i++;
          return v;
        }
        return err("#ERROR!");
    }
  }

  private arg(): Arg {
    const t = this.peek();
    if (t && t.t === "range") {
      this.i++;
      const out: Value[] = [];
      for (let r = Math.min(t.r1, t.r2); r <= Math.max(t.r1, t.r2); r++)
        for (let c = Math.min(t.c1, t.c2); c <= Math.max(t.c1, t.c2); c++) out.push(this.get(c, r));
      return out;
    }
    return this.expr();
  }
}

/** Тоо руу хувиргах; хоосон текст = 0, бусад текст = null */
function num(v: Value): number | null {
  if (typeof v === "number") return v;
  if (typeof v === "string") return v.trim() === "" ? 0 : toNumber(v);
  return null;
}

function arith(a: Value, b: Value, f: (x: number, y: number) => number): Value {
  if (isErr(a)) return a;
  if (isErr(b)) return b;
  const x = num(a);
  const y = num(b);
  if (x === null || y === null) return err("#VALUE!");
  const r = f(x, y);
  return Number.isFinite(r) ? r : err("#VALUE!");
}

function callFn(fn: string, args: Arg[]): Value {
  const flat: Value[] = [];
  for (const a of args) {
    if (Array.isArray(a)) {
      // Мужийн доторх текст, хоосон нүдийг алгасна (Excel шиг)
      for (const v of a) {
        if (isErr(v)) return v;
        if (typeof v === "number") flat.push(v);
        else if (typeof v === "string") {
          const n = toNumber(v);
          if (n !== null) flat.push(n);
        }
      }
    } else {
      if (isErr(a)) return a;
      const n = num(a);
      if (n === null) return err("#VALUE!");
      flat.push(n);
    }
  }
  const nums = flat as number[];
  switch (fn) {
    case "SUM":
      return nums.reduce((s, n) => s + n, 0);
    case "AVERAGE":
      return nums.length ? nums.reduce((s, n) => s + n, 0) / nums.length : err("#DIV/0!");
    case "MIN":
      return nums.length ? Math.min(...nums) : 0;
    case "MAX":
      return nums.length ? Math.max(...nums) : 0;
    case "COUNT":
      return nums.length;
    case "ROUND": {
      const digits = nums[1] ?? 0;
      const k = 10 ** Math.round(digits);
      return Math.round((nums[0] ?? 0) * k) / k;
    }
    case "ABS":
      return Math.abs(nums[0] ?? 0);
  }
  return err("#NAME?");
}

/* ---------- Хүснэгтийг бүхэлд нь тооцох ---------- */

/** Бүх нүдний харагдах утга. Томьёо бусад томьёо руу ч заана; тойрог бол #CYCLE! */
export function evaluateTable(cells: string[][]): CellResult[][] {
  const memo = new Map<string, Value>();
  const visiting = new Set<string>();

  const value = (c: number, r: number): Value => {
    const raw = cells[r]?.[c];
    if (raw === undefined) return "";
    if (!isFormula(raw)) {
      const n = toNumber(raw);
      return n === null ? raw : n;
    }
    const key = `${c}:${r}`;
    if (memo.has(key)) return memo.get(key)!;
    if (visiting.has(key)) return err("#CYCLE!");
    visiting.add(key);
    const v = new Parser(tokenize(raw.trimStart().slice(1)), value).run();
    visiting.delete(key);
    memo.set(key, v);
    return v;
  };

  return cells.map((row, r) =>
    row.map((raw, c) => {
      if (!isFormula(raw)) {
        return { text: raw, isFormula: false, isNumber: toNumber(raw) !== null, isError: false };
      }
      const v = value(c, r);
      if (isErr(v)) return { text: v.error, isFormula: true, isNumber: false, isError: true };
      if (typeof v === "number") return { text: formatNumber(v), isFormula: true, isNumber: true, isError: false };
      return { text: v, isFormula: true, isNumber: false, isError: false };
    }),
  );
}

/* ---------- Холбоосыг дахин бичих (мөр/багана нэмэх-устгах, чирж хуулах) ---------- */

interface Ref {
  c: number;
  r: number;
  absC: boolean;
  absR: boolean;
}

const REF_TOKEN =
  /("[^"]*")|(^|[^\wА-Яа-яӨөҮүЁё$])(\$?)([A-Za-z]{1,3})(\$?)(\d{1,4})(?:\s*:\s*(\$?)([A-Za-z]{1,3})(\$?)(\d{1,4}))?(?![\wА-Яа-яӨөҮүЁё(])/g;

const refText = (x: Ref) => `${x.absC ? "$" : ""}${colName(x.c)}${x.absR ? "$" : ""}${x.r + 1}`;

/**
 * Томьёо доторх бүх холбоосыг (ганц нүд эсвэл муж) `fn`-ээр солино; текст ("...") хөндөгдөхгүй.
 * fn нь null буцаавал тэр холбоос #REF! болно.
 */
function rewriteRefs(raw: string, fn: (a: Ref, b: Ref | null) => [Ref, Ref | null] | null): string {
  if (!isFormula(raw)) return raw;
  return raw.replace(REF_TOKEN, (m, str, pre, d1, l1, e1, n1, d2, l2, e2, n2) => {
    if (str) return m;
    const a: Ref = { c: colIndex(l1), r: Number(n1) - 1, absC: !!d1, absR: !!e1 };
    const b: Ref | null = l2 ? { c: colIndex(l2), r: Number(n2) - 1, absC: !!d2, absR: !!e2 } : null;
    const res = fn(a, b);
    if (!res) return `${pre}#REF!`;
    return pre + (res[1] ? `${refText(res[0])}:${refText(res[1])}` : refText(res[0]));
  });
}

export interface Shift {
  axis: "row" | "col";
  /** 0-ээс эхэлсэн байрлал */
  at: number;
  /** +1: тэр байрлалд шинээр оруулсан, -1: тэр байрлалыг устгасан */
  delta: 1 | -1;
}

/** Мөр/багана нэмэх, устгахад холбоосыг шилжүүлнэ. Устгасан нүд рүү заасан бол #REF! болно. */
export function shiftFormula(raw: string, s: Shift): string {
  const key = s.axis === "row" ? "r" : "c";
  return rewriteRefs(raw, (a, b) => {
    if (!b) {
      const v = a[key];
      if (s.delta === 1) return [{ ...a, [key]: v >= s.at ? v + 1 : v }, null];
      if (v === s.at) return null;
      return [{ ...a, [key]: v > s.at ? v - 1 : v }, null];
    }
    const lo = Math.min(a[key], b[key]);
    const hi = Math.max(a[key], b[key]);
    let nlo: number;
    let nhi: number;
    if (s.delta === 1) {
      nlo = lo >= s.at ? lo + 1 : lo;
      nhi = hi >= s.at ? hi + 1 : hi;
    } else {
      // Мужийн дотроос устгавал муж нэгээр багасна
      nlo = lo > s.at ? lo - 1 : lo;
      nhi = hi >= s.at ? hi - 1 : hi;
      if (nhi < nlo) return null;
    }
    return [
      { ...a, [key]: a[key] === lo ? nlo : nhi },
      { ...b, [key]: b[key] === hi ? nhi : nlo },
    ];
  });
}

/**
 * Чирж хуулахад: холбоосуудыг dr мөр, dc баганаар шилжүүлнэ ($ тэмдэгтэй хэсэг хөдлөхгүй).
 * =B1*C1 → (1 мөр доош) =B2*C2
 */
export function offsetFormula(raw: string, dr: number, dc: number): string {
  const move = (x: Ref): Ref | null => {
    const r = x.absR ? x.r : x.r + dr;
    const c = x.absC ? x.c : x.c + dc;
    return r < 0 || c < 0 ? null : { ...x, r, c };
  };
  return rewriteRefs(raw, (a, b) => {
    const na = move(a);
    const nb = b ? move(b) : null;
    if (!na || (b && !nb)) return null;
    return [na, nb];
  });
}

/* ---------- sum + Tab: дээрх тоонуудаас томьёо үүсгэх ---------- */

const AUTO_FUNCS: Record<string, string> = {
  SUM: "SUM",
  НИЙЛБЭР: "SUM",
  AVG: "AVERAGE",
  AVERAGE: "AVERAGE",
  ДУНДАЖ: "AVERAGE",
  MIN: "MIN",
  MAX: "MAX",
  COUNT: "COUNT",
};

/**
 * Нүдэнд "sum" (эсвэл avg, min, max, count, нийлбэр, дундаж) гэж бичсэн бол
 * дээрх тоон нүднүүдийн мужаар томьёо санал болгоно: =SUM(D1:D3).
 * Excel-ийн AutoSum шиг: шууд дээрх тасралтгүй тоон мужийг авна.
 */
export function autoFormula(word: string, results: CellResult[][], ri: number, ci: number): string | null {
  const m = /^=?\s*([A-Za-zА-Яа-яӨөҮүЁё]+)\s*$/.exec(word);
  const fn = m ? AUTO_FUNCS[m[1].toUpperCase()] : undefined;
  if (!fn || ri <= 0) return null;
  const numeric = (r: number) => !!results[r]?.[ci]?.isNumber;
  let end = ri - 1;
  // Шууд дээр хоосон эсвэл текст нүд байвал алгасаж тоо хайна
  while (end >= 0 && !numeric(end)) end--;
  if (end < 0) return null;
  let start = end;
  while (start - 1 >= 0 && numeric(start - 1)) start--;
  const col = colName(ci);
  return `=${fn}(${col}${start + 1}:${col}${end + 1})`;
}

/* ---------- Томьёонд орсон нүднүүдийг өнгөөр харуулах ---------- */

export interface FormulaRef {
  /** Томьёоны бичиг доторх байрлал [start, end) */
  start: number;
  end: number;
  /** Мужийн дээд зүүн, доод баруун нүд (0-ээс) */
  r1: number;
  c1: number;
  r2: number;
  c2: number;
  /** Ижил нүд/муж нэг өнгөтэй байхын тулд дугаар */
  color: number;
}

/** Excel шиг: томьёо доторх холбоос бүрийг байрлал, мужтай нь буцаана */
export function formulaRefs(raw: string): FormulaRef[] {
  if (!isFormula(raw)) return [];
  const out: FormulaRef[] = [];
  const colors = new Map<string, number>();
  REF_TOKEN.lastIndex = 0;
  for (const m of raw.matchAll(REF_TOKEN)) {
    if (m[1]) continue;
    const start = (m.index ?? 0) + m[2].length;
    const a = { c: colIndex(m[4]), r: Number(m[6]) - 1 };
    const b = m[8] ? { c: colIndex(m[8]), r: Number(m[10]) - 1 } : a;
    if (a.r < 0 || b.r < 0) continue;
    const ref = {
      r1: Math.min(a.r, b.r),
      c1: Math.min(a.c, b.c),
      r2: Math.max(a.r, b.r),
      c2: Math.max(a.c, b.c),
    };
    const key = `${ref.r1},${ref.c1},${ref.r2},${ref.c2}`;
    if (!colors.has(key)) colors.set(key, colors.size);
    out.push({ start, end: (m.index ?? 0) + m[0].length, ...ref, color: colors.get(key)! });
  }
  return out;
}

/* ---------- Олон нүд хуулах ---------- */

/** Excel-д буулгаж болох TSV: таб, мөр шилжилт, хашилттай утгыг хашилтанд хийнэ */
export function toTSV(grid: string[][]): string {
  const q = (v: string) => (/[\t\n\r"]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return grid.map((r) => r.map(q).join("\t")).join("\n");
}
