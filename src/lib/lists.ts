/**
 * Энгийн note доторх жагсаалт: «- » / «• » цэгтэй, «1. » дугаартай мөрүүд.
 * Бичиг өөрөө энгийн текстээр хадгалагдана — харагдахдаа л жагсаалт болно.
 */

export type LineKind =
  | { type: "bullet"; indent: string; mark: string; rest: string }
  | { type: "number"; indent: string; num: number; rest: string }
  | { type: "text"; rest: string };

const BULLET = /^(\s*)([-•])\s(.*)$/;
const NUMBER = /^(\s*)(\d{1,3})[.)]\s(.*)$/;

export function lineKind(line: string): LineKind {
  const b = BULLET.exec(line);
  if (b) return { type: "bullet", indent: b[1], mark: b[2], rest: b[3] };
  const n = NUMBER.exec(line);
  if (n) return { type: "number", indent: n[1], num: Number(n[2]), rest: n[3] };
  return { type: "text", rest: line };
}

/** Мөрийн эхлэл, төгсгөл (caret байгаа мөр) */
function lineAt(text: string, pos: number) {
  const start = text.lastIndexOf("\n", pos - 1) + 1;
  const nl = text.indexOf("\n", pos);
  return { start, end: nl < 0 ? text.length : nl };
}

/** Дугаартай мөрүүдийн дараалсан блокийг 1, 2, 3… гэж дахин дугаарлана */
export function renumber(text: string): string {
  const lines = text.split("\n");
  let expect = 0;
  let indent: string | null = null;
  return lines
    .map((l) => {
      const k = lineKind(l);
      if (k.type !== "number") {
        expect = 0;
        indent = null;
        return l;
      }
      if (indent !== k.indent || !expect) {
        // Блокийн эхний мөр өөрийн дугаараа хадгална (жишээ нь 5.-аас эхэлсэн бол)
        indent = k.indent;
        expect = k.num + 1;
        return l;
      }
      const out = `${k.indent}${expect}. ${k.rest}`;
      expect++;
      return out;
    })
    .join("\n");
}

export interface Edit {
  text: string;
  start: number;
  end: number;
}

/**
 * Жагсаалтын мөрөнд Enter: дараагийн «- » эсвэл «3. »-ийг автоматаар нэмнэ.
 * Хоосон жагсаалтын мөрөнд Enter дарвал тэмдгийг авч жагсаалтыг дуусгана.
 * Жагсаалтын мөр биш бол null (энгийн шинэ мөр).
 */
export function continueList(text: string, caret: number): Edit | null {
  const { start, end } = lineAt(text, caret);
  const line = text.slice(start, end);
  const k = lineKind(line);
  if (k.type === "text") return null;
  if (!k.rest.trim()) {
    const next = text.slice(0, start) + k.indent + text.slice(end);
    const at = start + k.indent.length;
    return { text: next, start: at, end: at };
  }
  const marker = k.type === "bullet" ? `${k.indent}${k.mark} ` : `${k.indent}${k.num + 1}. `;
  const raw = text.slice(0, caret) + "\n" + marker + text.slice(caret);
  const at = caret + 1 + marker.length;
  const next = k.type === "number" ? renumber(raw) : raw;
  // Дахин дугаарлалт caret-ийн өмнөх тэмдэгтийн уртыг өөрчлөхгүй (зөвхөн дараагийн мөрүүд)
  return { text: next, start: at, end: at };
}

/** Сонгосон мөрүүдийг цэгтэй / дугаартай жагсаалт болгох эсвэл болиулах */
export function toggleList(text: string, selStart: number, selEnd: number, kind: "bullet" | "number"): Edit {
  const a = lineAt(text, selStart).start;
  const b = lineAt(text, Math.max(selStart, selEnd)).end;
  const lines = text.slice(a, b).split("\n");
  const kinds = lines.map(lineKind);
  const all = kinds.every((k) => k.type === kind || (!k.rest.trim() && lines.length > 1));
  let n = 0;
  const out = kinds.map((k, i) => {
    const indent = k.type === "text" ? "" : k.indent;
    if (all) return indent + k.rest;
    if (!k.rest.trim() && lines.length > 1) return lines[i];
    n++;
    return kind === "bullet" ? `${indent}- ${k.rest}` : `${indent}${n}. ${k.rest}`;
  });
  const block = out.join("\n");
  const next = text.slice(0, a) + block + text.slice(b);
  return { text: kind === "number" ? renumber(next) : next, start: a, end: a + block.length };
}
