/**
 * Board дээрх бүх зүйлээс хайх: өдрийн мөр, #tag, хүснэгтийн нэр/багана/нүд, хүрээний нэр.
 * Хоосон хайлтад бүх note-ийг сүүлд засварласнаар нь жагсаана.
 */
import { hasPending, pendingCount, tagColor } from "./board";
import { dayLabel } from "./date";
import { colName } from "./formula";
import { htmlToText } from "./html";
import { plainText } from "./richtext";
import type { BoardData } from "./types";

export type HitKind = "days" | "tags" | "tables" | "notes" | "docs" | "texts" | "frames" | "folders";

export interface SearchHit {
  key: string;
  kind: HitKind;
  id: string;
  /** «Өнөөдөр · 12/11», «#ажил», «Төсөв», «Ажил» */
  title: string;
  /** Олдсон мөр / нүдний бичиг */
  snippet: string;
  /** snippet доторх тохирсон хэсэг [эхлэл, төгсгөл) */
  match: [number, number] | null;
  /** board — board дээр; done — «Дууссан»-д; hidden — нуусан */
  place: "board" | "done" | "hidden";
  dot: string;
  updatedAt: number;
  /** Folder дотор бол тэр folder-ийн id, нэр */
  boardId?: string;
  boardName?: string;
}

/** Хайх board: үндсэн (id-гүй) эсвэл folder-ийн */
export interface SearchScope {
  id?: string;
  name?: string;
  board: BoardData;
}

export const FOLDER_DOT = "#C9A227";
/** Дан бичвэр */
export const TEXT_DOT = "#6B675C";
export const DOC_DOT = "#3B6FD8";
export const DAY_DOT = "#E2B33C";
export const TABLE_DOT = "#8E877A";
export const FRAME_DOT = "#7D8CA6";

const norm = (s: string) => s.toLocaleLowerCase();

/** Урт мөрийг тохирсон хэсгийнх нь орчимд таслана */
function clip(text: string, at: number, len: number, max = 64): { snippet: string; match: [number, number] } {
  if (text.length <= max) return { snippet: text, match: [at, at + len] };
  let start = Math.max(0, at - 20);
  if (start + max > text.length) start = Math.max(0, text.length - max);
  const pre = start > 0 ? "…" : "";
  const body = text.slice(start, start + max);
  const post = start + max < text.length ? "…" : "";
  return { snippet: pre + body + post, match: [pre.length + at - start, pre.length + at - start + len] };
}

interface Source {
  kind: HitKind;
  id: string;
  title: string;
  place: SearchHit["place"];
  dot: string;
  updatedAt: number;
  /** Хайх бичгүүд; prefix: «B2: » гэх мэт */
  lines: { text: string; prefix?: string }[];
  /** Хоосон хайлтад харуулах товч */
  summary: string;
}

function sources(board: BoardData, todayKey: string): Source[] {
  const out: Source[] = [];
  for (const d of Object.values(board.days)) {
    // Board дээр зөвхөн хийгдээгүй мөртэй өдөр харагдана
    const done = !hasPending(d);
    const open = d.items.filter((i) => !i.done).length;
    out.push({
      kind: "days",
      id: d.id,
      title: dayLabel(d.id, todayKey),
      place: done ? "done" : "board",
      dot: DAY_DOT,
      updatedAt: d.updatedAt,
      lines: d.items.map((i) => ({ text: plainText(i.text) })),
      summary: open ? `${open} хийгдээгүй мөр` : `${d.items.length} мөр, бүгд хийгдсэн`,
    });
  }
  for (const t of Object.values(board.tags)) {
    out.push({
      kind: "tags",
      id: t.id,
      title: `#${t.id}`,
      place: t.hidden ? "hidden" : "board",
      dot: tagColor(t).dot,
      updatedAt: t.updatedAt,
      lines: t.items.map((i) => ({ text: plainText(i.text) })),
      summary: `${t.items.filter((i) => i.done).length}/${t.items.length} хийгдсэн`,
    });
  }
  for (const t of Object.values(board.tables)) {
    const lines: Source["lines"] = t.cols.map((c) => ({ text: c, prefix: "Багана: " }));
    t.rows.forEach((r, ri) => r.cells.forEach((v, ci) => v && lines.push({ text: v, prefix: `${colName(ci)}${ri + 1}: ` })));
    out.push({
      kind: "tables",
      id: t.id,
      title: t.title || "Хүснэгт",
      place: t.hidden ? "hidden" : "board",
      dot: t.done ? "#3F9A45" : TABLE_DOT,
      updatedAt: t.updatedAt,
      lines,
      summary: `${t.cols.length} багана × ${t.rows.length} мөр`,
    });
  }
  for (const n of Object.values(board.notes)) {
    const lines = n.text.split("\n").filter((l) => l.trim());
    out.push({
      kind: "notes",
      id: n.id,
      title: plainText(lines[0] ?? "") || "Хоосон note",
      place: n.hidden ? "hidden" : "board",
      dot: tagColor(n).dot,
      updatedAt: n.updatedAt,
      lines: lines.map((l) => ({ text: plainText(l) })),
      summary: lines.length > 1 ? plainText(lines[1]) : "Энгийн note",
    });
  }
  for (const d of Object.values(board.docs)) {
    const lines = htmlToText(d.html).split("\n").filter((l) => l.trim());
    out.push({
      kind: "docs",
      id: d.id,
      title: lines[0]?.trim() || "Word хуудас",
      place: d.hidden ? "hidden" : "board",
      dot: DOC_DOT,
      updatedAt: d.updatedAt,
      lines: lines.map((l) => ({ text: l.trim() })),
      summary: lines.length > 1 ? lines[1].trim() : "Word хуудас",
    });
  }
  for (const t of Object.values(board.texts)) {
    const lines = t.text.split("\n").filter((l) => l.trim());
    out.push({
      kind: "texts",
      id: t.id,
      title: lines[0]?.trim() || "Бичвэр",
      place: "board",
      dot: TEXT_DOT,
      updatedAt: t.updatedAt,
      lines: lines.map((l) => ({ text: l.trim() })),
      summary: lines.length > 1 ? lines[1].trim() : "Бичвэр",
    });
  }
  for (const f of Object.values(board.folders)) {
    out.push({
      kind: "folders",
      id: f.id,
      title: f.name,
      place: "board",
      dot: FOLDER_DOT,
      updatedAt: f.updatedAt,
      lines: [],
      summary: "Folder",
    });
  }
  for (const f of Object.values(board.frames)) {
    out.push({
      kind: "frames",
      id: f.id,
      title: f.name || "Нэргүй хүрээ",
      place: "board",
      dot: FRAME_DOT,
      updatedAt: f.updatedAt,
      lines: [],
      summary: "Хүрээ",
    });
  }
  return out;
}

const placeRank = { board: 0, hidden: 1, done: 2 } as const;

export function searchBoard(board: BoardData, query: string, todayKey: string, limit = 40): SearchHit[] {
  return searchAll([{ board }], query, todayKey, limit);
}

/** Үндсэн board болон бүх folder-оос хайна. Үр дүн бүр аль board дээр байгаагаа мэднэ. */
export function searchAll(scopes: SearchScope[], query: string, todayKey: string, limit = 40): SearchHit[] {
  const q = norm(query.trim());
  const all: (Source & { scope: SearchScope })[] = [];
  for (const sc of scopes) {
    for (const s of sources(sc.board, todayKey)) {
      // Folder-ийн карт дээр доторх хийгдээгүйн тоо
      if (s.kind === "folders") {
        const inner = scopes.find((x) => x.id === s.id);
        const n = inner ? pendingCount(inner.board) : 0;
        s.summary = n ? `Folder · ${n} хийгдээгүй` : "Folder";
      }
      all.push({ ...s, scope: sc });
    }
  }
  const base = (s: Source & { scope: SearchScope }) => ({
    kind: s.kind,
    id: s.id,
    title: s.title,
    place: s.place,
    dot: s.dot,
    updatedAt: s.updatedAt,
    ...(s.scope.id ? { boardId: s.scope.id, boardName: s.scope.name } : {}),
  });
  const keyOf = (s: Source & { scope: SearchScope }) => `${s.scope.id ?? "main"}:${s.kind}:${s.id}`;

  if (!q) {
    return all
      .sort((a, b) => placeRank[a.place] - placeRank[b.place] || b.updatedAt - a.updatedAt)
      .slice(0, limit)
      .map((s) => ({ ...base(s), key: keyOf(s), snippet: s.summary, match: null }));
  }

  const scored: (SearchHit & { score: number })[] = [];
  for (const s of all) {
    // Нэр нь тохирвол (#ажил, хүснэгтийн нэр, хүрээ)
    // Энгийн note-ийн нэр нь эхний мөр — мөрөөр нь хайна
    const ti = s.kind === "notes" || s.kind === "docs" || s.kind === "texts" ? -1 : norm(s.title).indexOf(q);
    if (ti >= 0) {
      scored.push({
        ...base(s),
        key: `${keyOf(s)}:title`,
        snippet: s.summary,
        match: null,
        score: (ti === 0 || s.title[ti - 1] === "#" ? 0 : 1) + placeRank[s.place] * 4,
      });
    }
    let n = 0;
    s.lines.forEach((line, li) => {
      if (n >= 3) return; // нэг note-оос хамгийн ихдээ 3
      const i = norm(line.text).indexOf(q);
      if (i < 0) return;
      n++;
      const pre = line.prefix ?? "";
      const c = clip(pre + line.text, pre.length + i, q.length);
      scored.push({
        ...base(s),
        key: `${keyOf(s)}:${li}`,
        ...c,
        score: (i === 0 || /\s/.test(line.text[i - 1]) ? 2 : 3) + placeRank[s.place] * 4,
      });
    });
  }
  return scored
    .sort((a, b) => a.score - b.score || b.updatedAt - a.updatedAt)
    .slice(0, limit)
    .map(({ score: _s, ...h }) => h);
}
