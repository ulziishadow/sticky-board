/**
 * Тод үг: бичихдээ `*үг*` гэвэл тод харагдана, тэмдэг нь далд болно.
 */

export interface Segment {
  text: string;
  bold: boolean;
}

const BOLD = /\*([^*\n]+)\*/g;

export function parseRich(text: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(BOLD)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ text: text.slice(last, at), bold: false });
    out.push({ text: m[1], bold: true });
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), bold: false });
  return out;
}

export const plainText = (text: string) => text.replace(BOLD, "$1");

/**
 * ⌘B: сонгосон хэсгийг (эсвэл курсорын доорх үгийг) `*…*`-аар ороох,
 * аль хэдийн ороосон бол тайлах. Шинэ сонголтын байрлалыг буцаана.
 */
export function toggleBold(
  text: string,
  start: number,
  end: number,
): { text: string; start: number; end: number } {
  let s = Math.max(0, Math.min(start, end));
  let e = Math.min(text.length, Math.max(start, end));
  if (s === e) {
    while (s > 0 && !/\s/.test(text[s - 1])) s--;
    while (e < text.length && !/\s/.test(text[e])) e++;
  }
  if (s === e) return { text, start, end };

  // Сонголтын гадна талд од байвал тайлна: *үг*
  if (text[s - 1] === "*" && text[e] === "*") {
    return { text: text.slice(0, s - 1) + text.slice(s, e) + text.slice(e + 1), start: s - 1, end: e - 1 };
  }
  // Сонголт өөрөө одтой бол тайлна
  if (e - s > 2 && text[s] === "*" && text[e - 1] === "*") {
    return { text: text.slice(0, s) + text.slice(s + 1, e - 1) + text.slice(e), start: s, end: e - 2 };
  }
  return { text: `${text.slice(0, s)}*${text.slice(s, e)}*${text.slice(e)}`, start: s + 1, end: e + 1 };
}
