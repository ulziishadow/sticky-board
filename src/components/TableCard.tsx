import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useDrag } from "../hooks/useDrag";
import { columnWidths, isGridPaste, parseClipboardGrid, tableMinSize, tableWidth } from "../lib/board";
import {
  autoFormula,
  colName,
  displayNumber,
  evaluateTable,
  formatNumber,
  formulaRefs,
  isFormula,
  offsetFormula,
  toNumber,
  toTSV,
} from "../lib/formula";
import type { TableNote } from "../lib/types";
import { PlusIcon, XIcon } from "./icons";
import { DoneBadge } from "./DoneBadge";
import { NoteMenu, type MenuItem } from "./NoteMenu";

interface Props {
  table: TableNote;
  scale: number;
  flash: boolean;
  menu: MenuItem[];
  /** Цэснээс «Нэр өөрчлөх» сонгоход true болно */
  renaming: boolean;
  onRenameStart: () => void;
  onRename: (title: string) => void;
  onFront: () => void;
  onMove: (x: number, y: number) => void;
  onColumn: (ci: number, name: string) => void;
  onCell: (rowId: string, ci: number, value: string) => void;
  onAddRow: (afterIndex: number) => void;
  onAddColumn: () => void;
  onRemoveRow: (rowId: string) => void;
  onRemoveColumn: (ci: number) => void;
  /** Баруун доод булангаас татаж багана/мөрийн тоог өөрчлөх */
  onResize: (cols: number, rows: number) => void;
  /** Excel-ээс хуулсан нүднүүд. ri = -1: толгой мөр */
  onPaste: (ri: number, ci: number, grid: string[][]) => void;
  onColumnWidth: (ci: number, width: number) => void;
  /** Сонгосон нүдний буланг чирж доош/баруун тийш хуулах */
  onFill: (ri: number, ci: number, dir: "down" | "right", count: number) => void;
  /** Сонгосон мужийг хоосолно (Delete, ⌘X) */
  onClear: (r1: number, c1: number, r2: number, c2: number, cut: boolean) => void;
}

/** Нүдний муж: (r1, c1) — эхэлсэн нүд, (r2, c2) — хулганаар хүрсэн нүд */
interface Range {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

const norm = (s: Range): Range => ({
  r1: Math.min(s.r1, s.r2),
  c1: Math.min(s.c1, s.c2),
  r2: Math.max(s.r1, s.r2),
  c2: Math.max(s.c1, s.c2),
});
const cellCount = (s: Range) => (s.r2 - s.r1 + 1) * (s.c2 - s.c1 + 1);
const one = (ri: number, ci: number): Range => ({ r1: ri, c1: ci, r2: ri, c2: ci });

/** Томьёонд орсон нүднүүдийн өнгө (Excel шиг дарааллаар) */
export const REF_COLORS = ["#3B7BE0", "#D6457A", "#7A56D6", "#2B9C8C", "#D9822B"];

/**
 * Апп доторх хуулсан нүднүүд. Clipboard-д харагдах утга (Excel-д буулгахад),
 * энд томьёо нь өөрөө хадгалагдана — буулгахад холбоосыг шинэ байрлалд тааруулна.
 */
let clip: { text: string; raw: string[][]; r: number; c: number; cut: boolean } | null = null;
const sameText = (a: string, b: string) => {
  const n = (x: string) => x.replace(/\r\n?/g, "\n").replace(/\n+$/, "");
  return n(a) === n(b);
};

interface Box {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: "sel" | "ref" | "copy";
  color?: string;
}

interface FillPreview {
  x: number;
  y: number;
  w: number;
  h: number;
  n: number;
}

/**
 * Сонгосон нүдний баруун доод булан (Excel-ийн fill handle).
 * Доош эсвэл баруун тийш чирэхэд хэдэн нүдэнд хуулахыг тооцно.
 */
function FillHandle(props: {
  scale: number;
  left: number;
  measure: () => { x: number; y: number; w: number; h: number; rowH: number; rightWidths: number[] } | null;
  onPreview: (p: FillPreview | null) => void;
  onFill: (dir: "down" | "right", n: number) => void;
}) {
  const base = useRef<ReturnType<typeof props.measure>>(null);
  const last = useRef<{ dir: "down" | "right"; n: number }>({ dir: "down", n: 0 });
  const drag = useDrag({
    scale: props.scale,
    onStart: () => {
      base.current = props.measure();
      last.current = { dir: "down", n: 0 };
    },
    onMove: (dx, dy) => {
      const b = base.current;
      if (!b) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        const n = Math.max(0, Math.round(dy / b.rowH));
        last.current = { dir: "down", n };
        props.onPreview({ x: b.x, y: b.y, w: b.w, h: b.h + n * b.rowH, n });
      } else {
        let n = 0;
        let extra = 0;
        while (n < b.rightWidths.length && dx > extra + b.rightWidths[n] / 2) extra += b.rightWidths[n++];
        last.current = { dir: "right", n };
        props.onPreview({ x: b.x, y: b.y, w: b.w + extra, h: b.h, n });
      }
    },
    onEnd: () => {
      props.onPreview(null);
      if (last.current.n > 0) props.onFill(last.current.dir, last.current.n);
    },
  });
  return (
    <div
      className="fill-handle"
      style={{ left: props.left }}
      title="Чирж доош / баруун тийш хуулах"
      aria-hidden="true"
      onMouseDown={(e) => e.preventDefault()}
      {...drag.handleProps}
    />
  );
}

/** Баганын толгойн баруун ирмэг: чирж өргөсгөнө, давхар дарвал агуулгандаа тааруулна */
function ColResize(props: { scale: number; width: number; onWidth: (w: number) => void; onAutoFit: () => void }) {
  const start = useRef(props.width);
  const drag = useDrag({
    scale: props.scale,
    onStart: () => (start.current = props.width),
    onMove: (dx) => props.onWidth(start.current + dx),
  });
  return (
    <div
      className={drag.lifted ? "col-resize active" : "col-resize"}
      title="Чирж өргөсгөх · давхар дарвал тааруулна"
      aria-hidden="true"
      {...drag.handleProps}
      onDoubleClick={props.onAutoFit}
    />
  );
}

let measureCtx: CanvasRenderingContext2D | null = null;
function textWidth(text: string, font: string) {
  measureCtx ??= document.createElement("canvas").getContext("2d");
  if (!measureCtx) return text.length * 8;
  measureCtx.font = font;
  return Math.max(...text.split("\n").map((l) => measureCtx!.measureText(l).width));
}

interface Preview {
  cols: number;
  rows: number;
  w: number;
  h: number;
}

/** #table note: check-гүй, зөвхөн мэдээлэл хадгалах цэвэрхэн хүснэгт */
export function TableCard(p: Props) {
  const { table } = p;
  const origin = useRef({ x: table.x, y: table.y });
  const body = useRef<HTMLDivElement>(null);
  /** Мөр нэмсний дараа аль нүд рүү шилжих вэ */
  const focusNext = useRef<{ ri: number; ci: number } | null>(null);
  const [title, setTitle] = useState(table.title);

  /* ---------- Томьёо ---------- */
  const results = useMemo(() => evaluateTable(table.rows.map((r) => r.cells)), [table.rows]);
  const [focus, setFocus] = useState<{ ri: number; ci: number } | null>(null);
  const activeInput = useRef<HTMLInputElement | null>(null);
  const [sel, setSel] = useState<Range | null>(null);
  const selRef = useRef(sel);
  selRef.current = sel;
  const selN = sel ? norm(sel) : null;
  /** Олон нүд сонгосон үед эхний нүд ч бусдын адил үр дүнгээ харуулна */
  const multi = !!selN && cellCount(selN) > 1;
  const editingRaw = focus ? (table.rows[focus.ri]?.cells[focus.ci] ?? "") : "";
  /** `=`-ээр эхэлсэн нүд засаж байхад багана/мөрийн тэмдэглэгээ гарна */
  const formulaMode = !!focus && !multi && isFormula(editingRaw);
  /** "sum" гэж бичсэн бол Tab дарахад бичигдэх томьёо */
  const autoSuggest = focus && !multi ? autoFormula(editingRaw, results, focus.ri, focus.ci) : null;

  /* ---------- Fill handle ---------- */
  const wrap = useRef<HTMLDivElement>(null);
  const [fill, setFill] = useState<FillPreview | null>(null);
  const measureFill = () => {
    const el = activeInput.current;
    const box = wrap.current?.getBoundingClientRect();
    if (!el || !box || !focus) return null;
    const r = el.getBoundingClientRect();
    return {
      x: (r.left - box.left) / p.scale,
      y: (r.top - box.top) / p.scale,
      w: el.offsetWidth,
      h: el.offsetHeight,
      rowH: (el.parentElement?.offsetHeight ?? el.offsetHeight) || 32,
      rightWidths: columnWidths(table).slice(focus.ci + 1),
    };
  };

  /** Томьёо бичиж байхад өөр нүдэн дээр дарвал тэр нүдний холбоосыг (B2) оруулна */
  const insertRef = (ri: number, ci: number) => {
    const el = activeInput.current;
    if (!formulaMode || !focus || !el || (focus.ri === ri && focus.ci === ci)) return null;
    const s = el.selectionStart ?? el.value.length;
    const e = el.selectionEnd ?? s;
    if (!/[=+\-*/^(,:;×÷&]$/.test(el.value.slice(0, s).trimEnd())) return null;
    const ref = `${colName(ci)}${ri + 1}`;
    const row = table.rows[focus.ri];
    if (!row) return null;
    const next = el.value.slice(0, s) + ref + el.value.slice(e);
    p.onCell(row.id, focus.ci, next);
    // Курсорыг холбоосын ард тавина — хооронд нь хэрэглэгч бичсэн бол хөндөхгүй
    requestAnimationFrame(() => {
      if (el.value === next) el.setSelectionRange(s + ref.length, s + ref.length);
    });
    return { kind: "ref" as const, ri, ci, s, len: ref.length, el, rowId: row.id, col: focus.ci };
  };

  /* ---------- Олон нүд сонгох ---------- */
  const [selecting, setSelecting] = useState(false);
  /** ⌘C хийсэн муж — тасархай хүрээгээр харагдана */
  const [copied, setCopied] = useState<Range | null>(null);
  const dragSel = useRef<null | { kind: "sel" } | NonNullable<ReturnType<typeof insertRef>>>(null);

  const endDrag = () => {
    dragSel.current = null;
    setSelecting(false);
    const s = selRef.current;
    const el = activeInput.current;
    // Олон нүд сонгосны дараа эхний нүдний бичиг будагдсан үлдэхгүй
    if (s && cellCount(norm(s)) > 1 && el) el.setSelectionRange(el.value.length, el.value.length);
  };
  const startDrag = (d: NonNullable<typeof dragSel.current>) => {
    dragSel.current = d;
    document.addEventListener("mouseup", endDrag, { once: true });
  };

  /** Томьёонд холбоос оруулж байхдаа чирвэл мужаар (B1:B3) солино */
  const extendRef = (d: NonNullable<ReturnType<typeof insertRef>>, ri: number, ci: number) => {
    const a = `${colName(Math.min(d.ci, ci))}${Math.min(d.ri, ri) + 1}`;
    const b = `${colName(Math.max(d.ci, ci))}${Math.max(d.ri, ri) + 1}`;
    const text = a === b ? a : `${a}:${b}`;
    const v = d.el.value;
    const next = v.slice(0, d.s) + text + v.slice(d.s + d.len);
    if (next === v) return;
    d.len = text.length;
    p.onCell(d.rowId, d.col, next);
    const at = d.s + text.length;
    requestAnimationFrame(() => {
      if (d.el.value === next) d.el.setSelectionRange(at, at);
    });
  };

  const rangeValues = (r: Range, pick: (ri: number, ci: number) => string) => {
    const out: string[][] = [];
    for (let ri = r.r1; ri <= r.r2; ri++) {
      const line: string[] = [];
      for (let ci = r.c1; ci <= r.c2; ci++) line.push(pick(ri, ci));
      out.push(line);
    }
    return out;
  };

  /** ⌘C / ⌘X: олон нүд эсвэл бүтэн нүдийг хуулна (бичгийн хэсэг сонгосон бол энгийн хуулах) */
  const onCopy = (cut: boolean) => (e: React.ClipboardEvent<HTMLInputElement>) => {
    if (!focus) return;
    const el = e.currentTarget;
    if (!multi && el.selectionStart !== el.selectionEnd) return;
    const r = multi && selN ? selN : one(focus.ri, focus.ci);
    const raw = rangeValues(r, (ri, ci) => table.rows[ri]?.cells[ci] ?? "");
    const shown = rangeValues(r, (ri, ci) => results[ri]?.[ci]?.text ?? "");
    if (!cut && raw.every((l) => l.every((v) => v === "")) && !multi) return;
    e.preventDefault();
    const text = toTSV(shown);
    e.clipboardData.setData("text/plain", text);
    clip = { text, raw, r: r.r1, c: r.c1, cut };
    if (cut) {
      setCopied(null);
      p.onClear(r.r1, r.c1, r.r2, r.c2, true);
    } else setCopied(r);
  };

  /** Олон нүдтэй paste; апп доторх хуулбар бол томьёог шинэ байрлалд тааруулна */
  const onCellPaste = (ri: number, ci: number) => (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text/plain");
    const target = multi && selN ? selN : one(ri, ci);
    const own = clip && sameText(clip.text, text) ? clip : null;
    const moved = (v: string, r: number, c: number) =>
      own && !own.cut && isFormula(v) ? offsetFormula(v, r - own.r, c - own.c) : v;
    let grid: string[][] | null = null;
    if (own) {
      const single = own.raw.length === 1 && own.raw[0].length === 1;
      if (single && multi) {
        // Нэг нүдийг сонгосон муж бүхэлд нь хуулна
        grid = rangeValues(target, (r, c) => moved(own.raw[0][0], r, c));
      } else if (single && !isFormula(own.raw[0][0]) && !own.cut) {
        grid = null; // энгийн бичиг: курсорын байрлалд оруулна
      } else {
        // Бүх нүд ижил зайгаар шилжинэ: дээд зүүн нүд → target
        grid = own.raw.map((line) => line.map((v) => moved(v, target.r1, target.c1)));
      }
    } else if (isGridPaste(text)) {
      grid = parseClipboardGrid(text);
    } else if (multi) {
      const v = text.replace(/[\r\n]+$/, "");
      grid = rangeValues(target, () => v);
    }
    if (!grid) return;
    e.preventDefault();
    p.onPaste(target.r1, target.c1, grid);
    if (own?.cut) clip = null;
    setCopied(null);
    const w = Math.max(...grid.map((l) => l.length));
    setSel({ r1: target.r1, c1: target.c1, r2: target.r1 + grid.length - 1, c2: target.c1 + w - 1 });
  };

  /** Shift + сум: мужийг өргөтгөнө (бичиг дотор курсор хөдлөх боломжтой бол түүнийг хийнэ) */
  const extendByKey = (e: React.KeyboardEvent<HTMLInputElement>, ri: number, ci: number) => {
    const el = e.currentTarget;
    const len = el.value.length;
    const caret = el.selectionStart === el.selectionEnd ? el.selectionStart : null;
    const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (!d) return false;
    if (!multi && !nav) {
      if (e.key === "ArrowLeft" && caret !== 0) return false;
      if (e.key === "ArrowRight" && caret !== len) return false;
    }
    const base = sel ?? one(ri, ci);
    const r2 = Math.min(table.rows.length - 1, Math.max(0, base.r2 + d[0]));
    const c2 = Math.min(table.cols.length - 1, Math.max(0, base.c2 + d[1]));
    e.preventDefault();
    setSel({ ...base, r2, c2 });
    return true;
  };

  const focusCell = (ri: number, ci: number) =>
    body.current?.querySelectorAll<HTMLInputElement>(`[data-ri="${ri}"] input`)[ci]?.focus();

  /* ---------- Сумаар нүд шилжих ---------- */
  /**
   * Сумаар ирсэн нүд «сонгогдсон» горимд байна (Excel шиг): курсоргүй, бичвэл
   * шинээр бичнэ, сум дахин дарвал шууд дараагийн нүд рүү. Хулганаар дарах,
   * F2 — засах горим (курсор бичиг дотор хөдөлнө).
   */
  const [nav, setNav] = useState(false);
  /** ri = -1: толгой мөр (баганын нэр) */
  const cellEl = (ri: number, ci: number) =>
    ri < 0
      ? body.current?.querySelectorAll<HTMLInputElement>(".table-head input.cell")[ci]
      : body.current?.querySelectorAll<HTMLInputElement>(`[data-ri="${ri}"] input`)[ci];
  const go = (ri: number, ci: number) => {
    const r = Math.min(table.rows.length - 1, Math.max(-1, ri));
    const c = Math.min(table.cols.length - 1, Math.max(0, ci));
    const el = cellEl(r, c);
    if (!el) return;
    setCopied(null);
    if (r >= 0) setSel(one(r, c));
    el.focus({ preventScroll: true });
    el.select();
    setNav(true);
  };
  const ARROWS: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  /**
   * Сум, Tab, F2, ⌘A — нүд хооронд шилжих. Барьж авсан бол true.
   * Зүүн/баруун сум: засах горимд курсор бичгийн захад хүрсэн үед л шилжинэ.
   */
  const navKey = (e: React.KeyboardEvent<HTMLInputElement>, ri: number, ci: number) => {
    const el = e.currentTarget;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.code === "KeyA" && !e.shiftKey && !e.altKey) {
      if (ri < 0) return false;
      const whole = el.selectionStart === 0 && el.selectionEnd === el.value.length;
      // Засаж байхад эхний ⌘A бичгээ, дараагийнх нь бүх нүдийг сонгоно
      if (!nav && !multi && !whole) return false;
      e.preventDefault();
      e.stopPropagation();
      const all = { r1: 0, c1: 0, r2: table.rows.length - 1, c2: table.cols.length - 1 };
      setCopied(null);
      setSel(all);
      if (ri !== 0 || ci !== 0) focusCell(0, 0);
      setNav(true);
      return true;
    }
    if (e.key === "F2" && !mod) {
      e.preventDefault();
      setNav(false);
      if (multi && ri >= 0) setSel(one(ri, ci));
      el.setSelectionRange(el.value.length, el.value.length);
      return true;
    }
    if (e.key === "Tab" && !mod && !e.altKey) {
      // Excel шиг: мөрийн төгсгөлөөс дараагийн мөрийн эхэнд
      const last = table.cols.length - 1;
      if (e.shiftKey) {
        if (ci > 0) go(ri, ci - 1);
        else if (ri > -1) go(ri - 1, last);
        else return false;
      } else if (ci < last) go(ri, ci + 1);
      else if (ri < table.rows.length - 1) go(ri + 1, 0);
      else return false;
      e.preventDefault();
      return true;
    }
    const d = ARROWS[e.key];
    if (!d || e.shiftKey || e.altKey || mod) return false;
    const caret = el.selectionStart === el.selectionEnd ? el.selectionStart : null;
    const whole = el.selectionStart === 0 && el.selectionEnd === el.value.length;
    // Томьёо засаж байхад зүүн/баруун сум бичиг дотор хөдөлнө
    const editingFormula = ri >= 0 && formulaMode && !nav;
    const edge =
      d[0] !== 0 ||
      (!editingFormula && (nav || multi || whole || (d[1] < 0 ? caret === 0 : caret === el.value.length)));
    if (!edge) return false;
    const to = { ri: ri + d[0], ci: ci + d[1] };
    if (to.ri > table.rows.length - 1 || to.ci < 0 || to.ci > table.cols.length - 1 || to.ri < -1) {
      // Хүснэгтийн захад: үлдэнэ (сонголт ганц нүд болно)
      e.preventDefault();
      if (multi && ri >= 0) setSel(one(ri, ci));
      return true;
    }
    e.preventDefault();
    go(to.ri, to.ci);
    return true;
  };

  const { lifted, handleProps } = useDrag({
    scale: p.scale,
    droppable: true,
    onStart: () => {
      origin.current = { x: table.x, y: table.y };
      p.onFront();
    },
    onMove: (dx, dy) => p.onMove(origin.current.x + dx, origin.current.y + dy),
  });

  // Баруун доод булангийн бариул: татах зайгаар багана/мөрийн тоог тооцно
  const [preview, setPreview] = useState<Preview | null>(null);
  const previewRef = useRef<Preview | null>(null);
  const gripBase = useRef({ cols: 1, rows: 1, colW: 108, rowH: 33, headH: 34, min: { cols: 1, rows: 1 } });
  const showPreview = (v: Preview | null) => {
    previewRef.current = v;
    setPreview(v);
  };
  const grip = useDrag({
    scale: p.scale,
    onStart: () => {
      p.onFront();
      const el = body.current;
      const headH = el?.querySelector<HTMLElement>(".table-head")?.offsetHeight ?? 34;
      const w = el?.offsetWidth ?? table.cols.length * 108;
      const h = el?.offsetHeight ?? headH + table.rows.length * 33;
      gripBase.current = {
        cols: table.cols.length,
        rows: table.rows.length,
        colW: w / table.cols.length,
        rowH: table.rows.length ? (h - headH) / table.rows.length : 33,
        headH,
        min: tableMinSize(table),
      };
      showPreview({ cols: table.cols.length, rows: table.rows.length, w, h });
    },
    onMove: (dx, dy) => {
      const g = gripBase.current;
      const cols = Math.min(12, Math.max(g.min.cols, g.cols + Math.round(dx / g.colW)));
      const rows = Math.min(60, Math.max(g.min.rows, g.rows + Math.round(dy / g.rowH)));
      showPreview({ cols, rows, w: cols * g.colW, h: g.headH + rows * g.rowH });
    },
    onEnd: () => {
      const v = previewRef.current;
      showPreview(null);
      if (v && (v.cols !== table.cols.length || v.rows !== table.rows.length)) p.onResize(v.cols, v.rows);
    },
  });

  useEffect(() => {
    if (p.renaming) setTitle(table.title);
  }, [p.renaming, table.title]);

  // Мөр нэмсний дараа шинэ мөрийн нүд рүү
  useEffect(() => {
    const next = focusNext.current;
    if (!next) return;
    focusNext.current = null;
    focusCell(next.ri, next.ci);
  }, [table.rows.length]);

  const width = tableWidth(table);
  const widths = columnWidths(table);

  /** Багана доторх хамгийн урт бичигт тааруулна */
  const autoFit = (ci: number) => {
    const head = body.current?.querySelector<HTMLInputElement>(".cell.head");
    const cell = body.current?.querySelector<HTMLInputElement>(".trow .cell");
    const headFont = head ? getComputedStyle(head).font : "700 13px sans-serif";
    const cellFont = cell ? getComputedStyle(cell).font : "13px sans-serif";
    let w = textWidth(table.cols[ci] ?? "", headFont) + 34; // толгойд устгах товчны зай
    table.rows.forEach((_, ri) => {
      const r = results[ri]?.[ci];
      if (r) w = Math.max(w, textWidth(r.text, r.isFormula ? cellFont.replace(/^(normal|400)/, "600") : cellFont) + 24);
    });
    p.onColumnWidth(ci, Math.ceil(w));
  };

  /** Олон нүдтэй paste-ийг барьж авна; ганц утга бол энгийн paste */
  const onPaste = (ri: number, ci: number) => (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text/plain");
    if (!isGridPaste(text)) return;
    e.preventDefault();
    p.onPaste(ri, ci, parseClipboardGrid(text));
  };
  /* ---------- Сонголт, томьёоны холбоосын хүрээ ---------- */
  const refs = useMemo(() => (formulaMode ? formulaRefs(editingRaw) : []), [formulaMode, editingRaw]);
  const wanted: { key: string; r: Range; kind: Box["kind"]; color?: string }[] = [];
  if (copied) wanted.push({ key: "copy", r: norm(copied), kind: "copy" });
  if (multi && selN) wanted.push({ key: "sel", r: selN, kind: "sel" });
  const seen = new Set<number>();
  refs.forEach((x) => {
    if (seen.has(x.color)) return;
    seen.add(x.color);
    wanted.push({ key: `ref${x.color}`, r: x, kind: "ref", color: REF_COLORS[x.color % REF_COLORS.length] });
  });
  const wantKey = JSON.stringify(wanted) + widths.join(",") + table.rows.length + ":" + table.cols.length;
  const [boxes, setBoxes] = useState<Box[]>([]);
  useLayoutEffect(() => {
    const wrapEl = wrap.current;
    const rowsEl = body.current?.querySelectorAll<HTMLElement>(".trow");
    if (!wrapEl || !rowsEl) return;
    const origin = wrapEl.getBoundingClientRect();
    const cell = (ri: number, ci: number) => rowsEl[ri]?.querySelectorAll("input")[ci]?.getBoundingClientRect();
    const maxR = table.rows.length - 1;
    const maxC = table.cols.length - 1;
    const next: Box[] = [];
    for (const w of wanted) {
      if (w.r.r1 > maxR || w.r.c1 > maxC) continue; // хүснэгтээс гадуурх холбоос
      const a = cell(w.r.r1, w.r.c1);
      const z = cell(Math.min(w.r.r2, maxR), Math.min(w.r.c2, maxC));
      if (!a || !z) continue;
      next.push({
        key: w.key,
        kind: w.kind,
        color: w.color,
        x: (a.left - origin.left) / p.scale,
        y: (a.top - origin.top) / p.scale,
        w: (z.right - a.left) / p.scale,
        h: (z.bottom - a.top) / p.scale,
      });
    }
    setBoxes((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantKey, p.scale]);

  /** Олон нүд сонгоход Excel шиг нийлбэр, дундаж, тоо */
  const stats = useMemo(() => {
    if (!multi || !selN) return null;
    let sum = 0;
    let nums = 0;
    let count = 0;
    for (let ri = selN.r1; ri <= selN.r2; ri++)
      for (let ci = selN.c1; ci <= selN.c2; ci++) {
        const res = results[ri]?.[ci];
        if (!res || res.text === "") continue;
        count++;
        const n = res.isNumber ? toNumber(res.text) : null;
        if (n !== null) {
          sum += n;
          nums++;
        }
      }
    return { sum, nums, count };
  }, [multi, selN?.r1, selN?.c1, selN?.r2, selN?.c2, results]);

  /** Засаж буй томьёо, холбоос бүр өөрийн өнгөөр */
  const colored = useMemo(() => {
    const out: React.ReactNode[] = [];
    let at = 0;
    refs.forEach((x, i) => {
      if (x.start > at) out.push(editingRaw.slice(at, x.start));
      out.push(
        <span key={i} className="ref-chip" style={{ background: REF_COLORS[x.color % REF_COLORS.length] }}>
          {editingRaw.slice(x.start, x.end)}
        </span>,
      );
      at = x.end;
    });
    if (at < editingRaw.length) out.push(editingRaw.slice(at));
    return out;
  }, [refs, editingRaw]);

  const className = ["note", "table-note", lifted && "lifted", p.flash && "flash", table.done && "done"]
    .filter(Boolean)
    .join(" ");
  const sep = (ci: number) => (ci < table.cols.length - 1 ? "1px solid var(--grid)" : "0");

  return (
    <section
      className={className}
      data-fit
      aria-label={`Хүснэгт: ${table.title}`}
      data-mini="table"
      data-key={`tables:${table.id}`}
      style={{
        left: table.x,
        top: table.y,
        zIndex: table.z,
        width,
        transform: lifted ? "scale(1.02)" : "none", // хүснэгт үргэлж тэгш
      }}
      onPointerDown={p.onFront}
    >
      <div className="handle" {...handleProps} onDoubleClick={p.onRenameStart}>
        {p.renaming ? (
          <input
            className="title-input"
            aria-label="Хүснэгтийн нэр"
            value={title}
            autoFocus
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
            }}
            onBlur={() => p.onRename(title)}
          />
        ) : (
          <span className="handle-title">{table.title}</span>
        )}
        <NoteMenu items={p.menu} label={`${table.title} цэс`} />
      </div>

      <div
        className={
          // Баруун доод нүд сонгогдсон үед хуулах бариул хүснэгтийн бариултай давхцана
          focus && focus.ri === table.rows.length - 1 && focus.ci === table.cols.length - 1
            ? "table-wrap grip-clash"
            : "table-wrap"
        }
        ref={wrap}
      >
        <div className={["table", selecting && "selecting", multi && "multi", formulaMode && "formula"].filter(Boolean).join(" ")} ref={body}>
          <div className="table-head">
            {table.cols.map((c, ci) => (
              <div className="hcell" key={ci} style={{ width: widths[ci], borderRight: sep(ci) }}>
                {formulaMode && <span className="col-tag">{colName(ci)}</span>}
                <input
                  className="cell head"
                  aria-label="Баганын нэр"
                  value={c}
                  spellCheck={false}
                  onChange={(e) => {
                    setNav(false);
                    p.onColumn(ci, e.target.value);
                  }}
                  onPaste={onPaste(-1, ci)}
                  onMouseDown={() => setNav(false)}
                  onBlur={() => setNav(false)}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return;
                    if (navKey(e, -1, ci)) return;
                    if (e.key === "Enter") {
                      e.preventDefault();
                      go(0, ci);
                    } else if (e.key === "Escape") e.currentTarget.blur();
                  }}
                />
                <ColResize
                  scale={p.scale}
                  width={widths[ci]}
                  onWidth={(w) => p.onColumnWidth(ci, w)}
                  onAutoFit={() => autoFit(ci)}
                />
                {table.cols.length > 1 && (
                  <button
                    type="button"
                    className="cdel"
                    aria-label={`«${c}» баганыг устгах`}
                    onClick={() => p.onRemoveColumn(ci)}
                  >
                    <XIcon size={9} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {table.rows.map((r, ri) => (
            <div className={focus?.ri === ri ? "trow editing" : "trow"} key={r.id} data-ri={ri}>
              {formulaMode && <span className="row-tag">{ri + 1}</span>}
              {r.cells.map((v, ci) => {
                const res = results[ri]?.[ci];
                const editingThis = focus?.ri === ri && focus?.ci === ci && !multi;
                // Засаагүй үед: томьёоны үр дүн, том тоо мянгатаар таслагдсан
                const shown = editingThis ? v : res?.isFormula ? res.text : res?.isNumber ? displayNumber(v) : v;
                const cls = [
                  "cell",
                  nav && focus?.ri === ri && focus?.ci === ci && "nav",
                  res?.isNumber && !editingThis && "num",
                  res?.isFormula && !editingThis && "result",
                  res?.isError && !editingThis && "error",
                ]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <input
                    key={ci}
                    className={cls}
                    aria-label={`${table.cols[ci] ?? "Нүд"}, ${colName(ci)}${ri + 1}`}
                    title={res?.isFormula && !editingThis ? v : undefined}
                    value={shown}
                    spellCheck={false}
                    style={{ width: widths[ci], borderRight: sep(ci) }}
                    onPaste={onCellPaste(ri, ci)}
                    onCopy={onCopy(false)}
                    onCut={onCopy(true)}
                    onFocus={(e) => {
                      activeInput.current = e.currentTarget;
                      setFocus({ ri, ci });
                      setSel((s) => (s && s.r1 === ri && s.c1 === ci ? s : one(ri, ci)));
                    }}
                    onBlur={(e) => {
                      setFocus((f) => (f && f.ri === ri && f.ci === ci ? null : f));
                      setNav(false);
                      // Хүснэгтээс гадагш гарвал сонголт арилна
                      if (!body.current?.contains(e.relatedTarget as Node | null)) {
                        setSel(null);
                        setCopied(null);
                      }
                    }}
                    onMouseDown={(e) => {
                      if (e.button !== 0) return;
                      setNav(false);
                      const ref = insertRef(ri, ci);
                      if (ref) {
                        e.preventDefault();
                        startDrag(ref);
                      } else if (e.shiftKey && focus) {
                        // Shift + дарах: идэвхтэй нүднээс энэ нүд хүртэл
                        e.preventDefault();
                        setSel({ r1: focus.ri, c1: focus.ci, r2: ri, c2: ci });
                      } else {
                        setSel(one(ri, ci));
                        startDrag({ kind: "sel" });
                      }
                    }}
                    onMouseEnter={() => {
                      const d = dragSel.current;
                      if (!d) return;
                      if (d.kind === "ref") return extendRef(d, ri, ci);
                      setSel((s) => (s && (s.r2 !== ri || s.c2 !== ci) ? { ...s, r2: ri, c2: ci } : s));
                      if (sel && (sel.r1 !== ri || sel.c1 !== ci)) setSelecting(true);
                    }}
                    onChange={(e) => {
                      if (multi) setSel(one(ri, ci));
                      setCopied(null);
                      setNav(false);
                      p.onCell(r.id, ci, e.target.value);
                    }}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing) return;
                      if (e.shiftKey && !e.metaKey && !e.ctrlKey && extendByKey(e, ri, ci)) return;
                      if ((e.key === "Delete" || e.key === "Backspace") && multi && selN) {
                        e.preventDefault();
                        p.onClear(selN.r1, selN.c1, selN.r2, selN.c2, false);
                        return;
                      }
                      if (multi && e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
                        // Excel шиг: олон нүд сонгосон үед бичвэл эхний нүдийг шинээр бичнэ
                        e.preventDefault();
                        setSel(one(ri, ci));
                        setCopied(null);
                        setNav(false);
                        p.onCell(r.id, ci, e.key);
                        const el = e.currentTarget;
                        requestAnimationFrame(() => {
                          if (el.value === e.key) el.setSelectionRange(1, 1);
                        });
                        return;
                      }
                      if (e.key === "Escape" && (multi || copied)) {
                        e.preventDefault();
                        setSel(one(ri, ci));
                        setCopied(null);
                        return;
                      }
                      if (e.key === "Tab" && !e.shiftKey && editingThis) {
                        // sum + Tab → =SUM(дээрх тоонууд)
                        const sug = autoFormula(v, results, ri, ci);
                        if (sug) {
                          e.preventDefault();
                          p.onCell(r.id, ci, sug);
                          const el = e.currentTarget;
                          requestAnimationFrame(() => {
                            if (el.value === sug) el.setSelectionRange(sug.length, sug.length);
                          });
                          return;
                        }
                      }
                      if (navKey(e, ri, ci)) return;
                      if (e.key === "Enter") {
                        // Excel шиг: доорх нүд рүү; хамгийн доод мөр бол шинэ мөр нэмнэ
                        e.preventDefault();
                        if (ri < table.rows.length - 1) go(ri + 1, ci);
                        else {
                          focusNext.current = { ri: ri + 1, ci };
                          p.onAddRow(ri);
                        }
                      } else if (e.key === "Escape") {
                        e.currentTarget.blur();
                      }
                    }}
                  />
                );
              })}
              {focus?.ri === ri && !multi && (
                <FillHandle
                  scale={p.scale}
                  left={widths.slice(0, focus.ci + 1).reduce((a, b) => a + b, 0) - 5}
                  measure={measureFill}
                  onPreview={setFill}
                  onFill={(dir, n) => p.onFill(ri, focus.ci, dir, n)}
                />
              )}
              <button type="button" className="rdel" aria-label={`${ri + 1}-р мөрийг устгах`} onClick={() => p.onRemoveRow(r.id)}>
                <XIcon size={9} />
              </button>
            </div>
          ))}
        </div>
        {fill && (
          <div className="fill-preview" style={{ left: fill.x, top: fill.y, width: fill.w, height: fill.h }} aria-hidden="true">
            {fill.n > 0 && <span>+{fill.n}</span>}
          </div>
        )}
        {boxes.map((b) => (
          <div
            key={b.key}
            className={`range-box ${b.kind}`}
            style={{
              left: b.x,
              top: b.y,
              width: b.w,
              height: b.h,
              ...(b.color ? { borderColor: b.color, background: `${b.color}1A` } : null),
            }}
            aria-hidden="true"
          />
        ))}
        {multi && stats ? (
          <div className="formula-hint sel-stats" aria-live="polite">
            {stats.nums > 0 && (
              <>
                <span>Нийлбэр {formatNumber(stats.sum)}</span>
                <span>Дундаж {formatNumber(stats.sum / stats.nums)}</span>
              </>
            )}
            <span>Тоо {stats.count}</span>
          </div>
        ) : autoSuggest ? (
          <div className="formula-hint" aria-hidden="true">
            <span className="kbd-dark">Tab</span> → {autoSuggest}
          </div>
        ) : formulaMode && refs.length ? (
          <div className="formula-hint formula-colored" aria-hidden="true">
            {colored}
          </div>
        ) : (
          formulaMode && (
            <div className="formula-hint" aria-hidden="true">
              =B1*C1 · =SUM(B1:B5) · нүдэн дээр дарж, чирж холбоос оруулна
            </div>
          )
        )}
        <div className="edge edge-right">
          <button type="button" className="plus" aria-label="Багана нэмэх" onClick={p.onAddColumn}>
            <PlusIcon />
          </button>
        </div>
        {preview && (
          <div className="table-ghost" style={{ width: preview.w, height: preview.h }} aria-hidden="true">
            <span>
              {preview.cols} × {preview.rows}
            </span>
          </div>
        )}
        <div
          className={grip.lifted ? "table-grip active" : "table-grip"}
          title="Татаж багана, мөр нэмэх"
          aria-hidden="true"
          {...grip.handleProps}
        />
        <div className="edge edge-bottom">
          <button
            type="button"
            className="plus"
            aria-label="Мөр нэмэх"
            onClick={() => {
              focusNext.current = { ri: table.rows.length, ci: 0 };
              p.onAddRow(table.rows.length - 1);
            }}
          >
            <PlusIcon />
          </button>
        </div>
      </div>
      {table.done && <DoneBadge />}
    </section>
  );
}
