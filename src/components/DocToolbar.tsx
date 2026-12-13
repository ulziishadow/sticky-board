import { useEffect, useState } from "react";
import type { ExportKind } from "../lib/export";
import { fillDate, type TemplateView } from "../lib/templates";
import { applySize, changed, currentSize, FONT_STEPS, insertBlocks, nextStep, undoFor } from "../lib/docedit";
import { isEmptyDoc } from "./DocCard";

interface Props {
  /** Засаж буй хуудасны бичих хэсэг */
  editor: HTMLDivElement;
  landscape: boolean;
  onDone: () => void;
  onExport: (kind: ExportKind) => void;
  onOrient: (landscape: boolean) => void;
  /** Зураг сонгох цонх нээнэ (курсорын байрлалыг хадгална) */
  onPickImage: (range: Range | null) => void;
  templates: TemplateView[];
  /** Загвар засаж буй хуудас ({{огноо}} хэвээр оруулна) */
  tplMode: boolean;
  onSaveAsTemplate: () => void;
  onManageTemplates: () => void;
}

type TableOp = "rowAbove" | "rowBelow" | "colLeft" | "colRight" | "delRow" | "delCol" | "delTable";
const TABLE_OPS: [TableOp, string][] = [
  ["rowAbove", "Дээр мөр нэмэх"],
  ["rowBelow", "Доор мөр нэмэх"],
  ["colLeft", "Зүүн талд багана"],
  ["colRight", "Баруун талд багана"],
  ["delRow", "Мөр устгах"],
  ["delCol", "Багана устгах"],
  ["delTable", "Хүснэгт устгах"],
];
const GRID = { cols: 8, rows: 6 };
const IMG_SIZES = [25, 50, 75, 100];

/** Курсор байгаа хүснэгтийн нүд */
function currentCell(editor: HTMLElement): HTMLTableCellElement | null {
  const n = document.getSelection()?.anchorNode ?? null;
  const el = n instanceof Element ? n : n?.parentElement;
  const cell = el?.closest("td, th") as HTMLTableCellElement | null;
  return cell && editor.contains(cell) ? cell : null;
}

function caretInto(el: Element) {
  const r = document.createRange();
  r.selectNodeContents(el);
  r.collapse(true);
  const s = window.getSelection();
  s?.removeAllRanges();
  s?.addRange(r);
}

/** Хүснэгтийн мөр, багана нэмэх / устгах */
export function tableOp(editor: HTMLElement, cell: HTMLTableCellElement, op: TableOp) {
  const tr = cell.parentElement as HTMLTableRowElement;
  const table = cell.closest("table") as HTMLTableElement;
  const ci = cell.cellIndex;
  const blank = (tag: string) => {
    const c = document.createElement(tag);
    c.innerHTML = "<br>";
    return c;
  };
  let focus: Element | null = null;
  const dropTable = () => {
    const para = document.createElement("p");
    para.innerHTML = "<br>";
    table.replaceWith(para);
    focus = para;
  };
  if (op === "rowAbove" || op === "rowBelow") {
    const header = Array.from(tr.cells).every((c) => c.tagName === "TH");
    const nr = document.createElement("tr");
    Array.from(tr.cells).forEach((c) => nr.appendChild(blank(header && op === "rowBelow" ? "td" : c.tagName.toLowerCase())));
    if (op === "rowAbove") tr.before(nr);
    else tr.after(nr);
    focus = nr.cells[Math.min(ci, nr.cells.length - 1)];
  } else if (op === "colLeft" || op === "colRight") {
    for (const r of Array.from(table.rows)) {
      const ref = r.cells[Math.min(ci, r.cells.length - 1)];
      if (!ref) continue;
      const c = blank(ref.tagName.toLowerCase());
      if (op === "colLeft") ref.before(c);
      else ref.after(c);
      if (r === tr) focus = c;
    }
  } else if (op === "delRow") {
    if (table.rows.length <= 1) dropTable();
    else {
      const idx = tr.rowIndex;
      tr.remove();
      const row = table.rows[Math.min(idx, table.rows.length - 1)];
      focus = row.cells[Math.min(ci, row.cells.length - 1)] ?? row;
    }
  } else if (op === "delCol") {
    if (tr.cells.length <= 1) dropTable();
    else {
      for (const r of Array.from(table.rows)) r.cells[ci]?.remove();
      focus = tr.cells[Math.min(ci, tr.cells.length - 1)];
    }
  } else dropTable();
  editor.focus({ preventScroll: true });
  if (focus) caretInto(focus);
  changed(editor);
}

/** Шинэ хүснэгтийн HTML */
export const tableHtml = (rows: number, cols: number) =>
  `<table><tbody>${Array.from({ length: rows }, () => `<tr>${"<td><br></td>".repeat(cols)}</tr>`).join("")}</tbody></table><p><br></p>`;

const TEXT_COLORS = ["#1f1f1f", "#c0392b", "#d35400", "#b7950b", "#1e8449", "#1f6fd8", "#7d3c98", "#7f8c8d"];
const MARKS = ["transparent", "#fff59d", "#c8f7c5", "#bfe3ff", "#ffd1dc", "#e8d5ff"];

const STYLES: [string, string][] = [
  ["p", "Энгийн бичвэр"],
  ["h1", "Гарчиг 1"],
  ["h2", "Гарчиг 2"],
  ["h3", "Гарчиг 3"],
  ["blockquote", "Иш татах"],
];

type Cmd = "bold" | "italic" | "underline" | "strikeThrough" | "insertUnorderedList" | "insertOrderedList" | "justifyLeft" | "justifyCenter" | "justifyRight" | "justifyFull";

/** Сонгосон хэсгийн одоогийн хэлбэр (идэвхтэй товчийг тодруулахад) */
function readState() {
  const q = (c: Cmd) => {
    try {
      return document.queryCommandState(c);
    } catch {
      return false;
    }
  };
  let block = "p";
  try {
    block = String(document.queryCommandValue("formatBlock") || "p").toLowerCase().replace(/[<>]/g, "") || "p";
  } catch {
    /* хуучин WebKit */
  }
  if (block === "div") block = "p";
  return {
    bold: q("bold"),
    italic: q("italic"),
    underline: q("underline"),
    strikeThrough: q("strikeThrough"),
    insertUnorderedList: q("insertUnorderedList"),
    insertOrderedList: q("insertOrderedList"),
    justifyLeft: q("justifyLeft"),
    justifyCenter: q("justifyCenter"),
    justifyRight: q("justifyRight"),
    justifyFull: q("justifyFull"),
    block,
  };
}

/** Word шиг засах самбар: хуудас засаж байх үед дэлгэцийн дээд хэсэгт гарна */
export function DocToolbar({ editor, landscape, onDone, onExport, onOrient, onPickImage, templates, tplMode, onSaveAsTemplate, onManageTemplates }: Props) {
  const [st, setSt] = useState(readState);
  const [words, setWords] = useState(0);
  const [popup, setPopup] = useState<null | "color" | "mark" | "style" | "size" | "file" | "table">(null);
  const [cell, setCell] = useState<HTMLTableCellElement | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [grid, setGrid] = useState({ r: 0, c: 0 });
  const [size, setSize] = useState<number | null>(null);

  useEffect(() => {
    const update = () => {
      if (!editor.contains(document.getSelection()?.anchorNode ?? null)) return;
      setSt(readState());
      setCell(currentCell(editor));
      setSize(currentSize(editor));
      const text = editor.innerText.trim();
      setWords(text ? text.split(/\s+/).length : 0);
    };
    // Зураг дээр дарахад сонгоно (хэмжээ өөрчлөх, устгах)
    const click = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      setImg(t.tagName === "IMG" && editor.contains(t) ? (t as HTMLImageElement) : null);
    };
    const typed = () => setImg((cur) => (cur && editor.contains(cur) ? cur : null));
    update();
    document.addEventListener("selectionchange", update);
    editor.addEventListener("input", update);
    editor.addEventListener("input", typed);
    editor.addEventListener("click", click);
    return () => {
      document.removeEventListener("selectionchange", update);
      editor.removeEventListener("input", update);
      editor.removeEventListener("input", typed);
      editor.removeEventListener("click", click);
    };
  }, [editor]);

  // Сонгосон зургийг тодруулна
  useEffect(() => {
    if (!img) return;
    img.classList.add("sel");
    return () => img.classList.remove("sel");
  }, [img]);

  const imgSize = (pct: number) => {
    if (!img) return;
    img.style.width = `${pct}%`;
    editor.dispatchEvent(new Event("input", { bubbles: true }));
    setImg(img);
  };
  const imgDelete = () => {
    if (!img) return;
    img.remove();
    setImg(null);
    editor.focus({ preventScroll: true });
    editor.dispatchEvent(new Event("input", { bubbles: true }));
  };

  /** Курсорын байрлал (зураг сонгох цонх нээхээс өмнө) */
  const savedRange = () => {
    const s = window.getSelection();
    return s && s.rangeCount && editor.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null;
  };

  const tableTitle = cell ? "Хүснэгт засах" : "Хүснэгт оруулах";

  /** Тушаал хийгээд бичих хэсгийг хадгалуулна */
  const run = (cmd: string, value?: string) => {
    editor.focus({ preventScroll: true });
    document.execCommand(cmd, false, value);
    editor.dispatchEvent(new Event("input", { bubbles: true }));
    setSt(readState());
    setPopup(null);
  };

  // Товч дээр дарахад сонголт алдагдахгүй
  const keep = (e: React.MouseEvent) => e.preventDefault();

  const Btn = ({ cmd, label, children }: { cmd: Cmd; label: string; children: React.ReactNode }) => (
    <button type="button" className={st[cmd] ? "on" : undefined} aria-pressed={st[cmd]} aria-label={label} title={label} onMouseDown={keep} onClick={() => run(cmd)}>
      {children}
    </button>
  );

  return (
    <div className="doc-toolbar" role="toolbar" aria-label="Хуудас засах" onMouseDown={keep} onPointerDown={(e) => e.stopPropagation()}>
      <div className="tb-group">
        <div className="tb-pop-wrap">
          <button type="button" className="tb-select" aria-label="Файл" title="Файл: PDF, Word, хуудасны чиглэл, загвар" onMouseDown={keep} onClick={() => setPopup(popup === "file" ? null : "file")}>
            Файл
            <Caret />
          </button>
          {popup === "file" && (
            <div className="tb-pop list file-menu">
              <button type="button" className="tb-opt" onMouseDown={keep} onClick={() => (setPopup(null), onExport("pdf"))}>
                PDF болгож хадгалах…
              </button>
              <button type="button" className="tb-opt" onMouseDown={keep} onClick={() => (setPopup(null), onExport("docx"))}>
                Word (.docx) болгож хадгалах…
              </button>
              <div className="tb-sep" />
              <div className="tb-label">Хуудасны чиглэл</div>
              <button type="button" className={`tb-opt check${!landscape ? " on" : ""}`} aria-pressed={!landscape} onMouseDown={keep} onClick={() => (setPopup(null), onOrient(false))}>
                Босоо
              </button>
              <button type="button" className={`tb-opt check${landscape ? " on" : ""}`} aria-pressed={landscape} onMouseDown={keep} onClick={() => (setPopup(null), onOrient(true))}>
                Хэвтээ
              </button>
              <div className="tb-sep" />
              <div className="tb-label">Загвар оруулах</div>
              {templates.map((t) => (
                <button
                  type="button"
                  key={t.id}
                  className="tb-opt"
                  title={t.hint}
                  onMouseDown={keep}
                  onClick={() => {
                    setPopup(null);
                    const empty = isEmptyDoc(editor);
                    insertBlocks(editor, tplMode ? t.source : fillDate(t.source, new Date()), empty);
                    if (empty && !!t.orient !== landscape) onOrient(t.orient === "landscape");
                  }}
                >
                  {t.name}
                </button>
              ))}
              <div className="tb-sep" />
              {!tplMode && (
                <button type="button" className="tb-opt" onMouseDown={keep} onClick={() => (setPopup(null), onSaveAsTemplate())}>
                  Энэ хуудсыг загвар болгох
                </button>
              )}
              <button type="button" className="tb-opt" onMouseDown={keep} onClick={() => (setPopup(null), onManageTemplates())}>
                Загваруудыг удирдах…
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="tb-group">
        <button type="button" aria-label="Буцаах (⌘Z)" title="Буцаах (⌘Z)" onMouseDown={keep} onClick={() => undoFor(editor).undo()}>
          <Icon d="M5 4 2 7l3 3M2.5 7h7a3.5 3.5 0 0 1 0 7H7" />
        </button>
        <button type="button" aria-label="Дахин хийх (⇧⌘Z)" title="Дахин хийх (⇧⌘Z)" onMouseDown={keep} onClick={() => undoFor(editor).redo()}>
          <Icon d="M11 4l3 3-3 3M13.5 7h-7a3.5 3.5 0 0 0 0 7H9" />
        </button>
      </div>

      <div className="tb-group" hidden={!!img}>
        {/* Сонгох цэсүүд: native select нь бичих хэсгээс курсорыг авдаг тул өөрсдөө */}
        <div className="tb-pop-wrap">
          <button type="button" className="tb-select wide" aria-label="Хэв маяг" title="Хэв маяг" onMouseDown={keep} onClick={() => setPopup(popup === "style" ? null : "style")}>
            {STYLES.find(([v]) => v === st.block)?.[1] ?? "Энгийн бичвэр"}
            <Caret />
          </button>
          {popup === "style" && (
            <div className="tb-pop list">
              {STYLES.map(([v, l]) => (
                <button type="button" key={v} className={`tb-opt opt-${v}${st.block === v ? " on" : ""}`} onMouseDown={keep} onClick={() => run("formatBlock", `<${v}>`)}>
                  {l}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="tb-pop-wrap">
          <button type="button" className="tb-select tb-size" aria-label="Үсгийн хэмжээ" title="Үсгийн хэмжээ (pt)" onMouseDown={keep} onClick={() => setPopup(popup === "size" ? null : "size")}>
            {size ?? "—"}
            <Caret />
          </button>
          {popup === "size" && (
            <div className="tb-pop list size-list">
              {FONT_STEPS.map((n) => (
                <button
                  type="button"
                  key={n}
                  className={`tb-opt${size === n ? " on" : ""}`}
                  onMouseDown={keep}
                  onClick={() => {
                    setPopup(null);
                    applySize(editor, () => n);
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
          )}
        </div>
        <button type="button" className="tb-grow" aria-label="Томруулах (⇧⌘.)" title="Томруулах (⇧⌘.)" onMouseDown={keep} onClick={() => applySize(editor, (c) => nextStep(c, 1))}>
          A<sup>▲</sup>
        </button>
        <button type="button" className="tb-grow small" aria-label="Жижигрүүлэх (⇧⌘,)" title="Жижигрүүлэх (⇧⌘,)" onMouseDown={keep} onClick={() => applySize(editor, (c) => nextStep(c, -1))}>
          A<sup>▼</sup>
        </button>
      </div>

      <div className="tb-group">
        <Btn cmd="bold" label="Тод (⌘B)">
          <b>B</b>
        </Btn>
        <Btn cmd="italic" label="Налуу (⌘I)">
          <i style={{ fontFamily: "Georgia, serif" }}>I</i>
        </Btn>
        <Btn cmd="underline" label="Доогуур зураас (⌘U)">
          <u>U</u>
        </Btn>
        <Btn cmd="strikeThrough" label="Дундуур зураас">
          <s>S</s>
        </Btn>
        <div className="tb-pop-wrap">
          <button type="button" aria-label="Бичгийн өнгө" title="Бичгийн өнгө" onMouseDown={keep} onClick={() => setPopup(popup === "color" ? null : "color")}>
            <span className="tb-color">A</span>
          </button>
          {popup === "color" && (
            <div className="tb-pop">
              {TEXT_COLORS.map((c) => (
                <button type="button" key={c} className="swatch" style={{ background: c }} aria-label={c} onMouseDown={keep} onClick={() => run("foreColor", c)} />
              ))}
            </div>
          )}
        </div>
        <div className="tb-pop-wrap">
          <button type="button" aria-label="Тодруулагч" title="Тодруулагч" onMouseDown={keep} onClick={() => setPopup(popup === "mark" ? null : "mark")}>
            <span className="tb-mark">ab</span>
          </button>
          {popup === "mark" && (
            <div className="tb-pop">
              {MARKS.map((c) => (
                <button
                  type="button"
                  key={c}
                  className={c === "transparent" ? "swatch none" : "swatch"}
                  style={{ background: c }}
                  aria-label={c === "transparent" ? "Тодруулгагүй" : c}
                  onMouseDown={keep}
                  onClick={() => run("hiliteColor", c)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="tb-group">
        <Btn cmd="justifyLeft" label="Зүүн тийш">
          <Icon d="M2 4h12M2 7h8M2 10h12M2 13h8" />
        </Btn>
        <Btn cmd="justifyCenter" label="Голлуулах">
          <Icon d="M2 4h12M4 7h8M2 10h12M4 13h8" />
        </Btn>
        <Btn cmd="justifyRight" label="Баруун тийш">
          <Icon d="M2 4h12M6 7h8M2 10h12M6 13h8" />
        </Btn>
        <Btn cmd="justifyFull" label="Тэгшлэх">
          <Icon d="M2 4h12M2 7h12M2 10h12M2 13h12" />
        </Btn>
      </div>

      <div className="tb-group">
        <Btn cmd="insertUnorderedList" label="Цэгтэй жагсаалт">
          <Icon d="M6 4h8M6 8h8M6 12h8" dots />
        </Btn>
        <Btn cmd="insertOrderedList" label="Дугаартай жагсаалт">
          <Icon d="M6 4h8M6 8h8M6 12h8" nums />
        </Btn>
        <button type="button" aria-label="Догол багасгах (⇧Tab)" title="Догол багасгах (⇧Tab)" onMouseDown={keep} onClick={() => run("outdent")}>
          <Icon d="M7 4h7M7 8h7M7 12h7M4.5 6 2 8l2.5 2" />
        </button>
        <button type="button" aria-label="Догол нэмэх (Tab)" title="Догол нэмэх (Tab)" onMouseDown={keep} onClick={() => run("indent")}>
          <Icon d="M7 4h7M7 8h7M7 12h7M2 6l2.5 2L2 10" />
        </button>
      </div>

      <div className="tb-group">
        <div className="tb-pop-wrap">
          <button
            type="button"
            className={cell ? "on" : undefined}
            aria-label={tableTitle}
            title={tableTitle}
            onMouseDown={keep}
            onClick={() => {
              setGrid({ r: 0, c: 0 });
              setPopup(popup === "table" ? null : "table");
            }}
          >
            <Icon d="M2.5 3.5h11v9h-11zM2.5 6.5h11M2.5 9.5h11M6.2 3.5v9M9.8 3.5v9" />
          </button>
          {popup === "table" &&
            (cell ? (
              <div className="tb-pop list">
                {TABLE_OPS.map(([op, l]) => (
                  <button
                    type="button"
                    key={op}
                    className={`tb-opt${op.startsWith("del") ? " danger" : ""}`}
                    onMouseDown={keep}
                    onClick={() => {
                      setPopup(null);
                      tableOp(editor, cell, op);
                      setCell(currentCell(editor));
                    }}
                  >
                    {l}
                  </button>
                ))}
              </div>
            ) : (
              <div className="tb-pop grid-pick" onMouseLeave={() => setGrid({ r: 0, c: 0 })}>
                <div className="grid-cells" style={{ gridTemplateColumns: `repeat(${GRID.cols}, 16px)` }}>
                  {Array.from({ length: GRID.rows * GRID.cols }, (_, i) => {
                    const r = Math.floor(i / GRID.cols) + 1;
                    const c = (i % GRID.cols) + 1;
                    return (
                      <button
                        type="button"
                        key={i}
                        className={r <= grid.r && c <= grid.c ? "gc on" : "gc"}
                        aria-label={`${r} × ${c}`}
                        onMouseDown={keep}
                        onMouseEnter={() => setGrid({ r, c })}
                        onClick={() => {
                          setPopup(null);
                          insertBlocks(editor, tableHtml(r, c));
                        }}
                      />
                    );
                  })}
                </div>
                <div className="grid-label">{grid.r ? `${grid.r} мөр × ${grid.c} багана` : "Хүснэгтийн хэмжээ"}</div>
              </div>
            ))}
        </div>
        <button type="button" aria-label="Зураг оруулах" title="Зураг оруулах (эсвэл ⌘V-ээр буулгах)" onMouseDown={keep} onClick={() => onPickImage(savedRange())}>
          <Icon d="M2.5 3.5h11v9h-11zM2.5 10.5l3-3 2.5 2.5 2-2 3.5 3.5M10.5 6.2a.9.9 0 1 0 0-.1" />
        </button>
      </div>

      {img && (
        <div className="tb-group img-group" aria-label="Зураг">
          {IMG_SIZES.map((n) => (
            <button type="button" key={n} className={img.style.width === `${n}%` ? "on" : undefined} title={`Өргөн ${n}%`} onMouseDown={keep} onClick={() => imgSize(n)}>
              {n}%
            </button>
          ))}
          <button type="button" className="danger" aria-label="Зураг устгах" title="Зураг устгах" onMouseDown={keep} onClick={imgDelete}>
            <Icon d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.7 8.5h5.6l.7-8.5" />
          </button>
        </div>
      )}

      <div className="tb-group">
        <button type="button" aria-label="Хэвтээ зураас" title="Хэвтээ зураас" onMouseDown={keep} onClick={() => run("insertHorizontalRule")}>
          <Icon d="M2 8h12" />
        </button>
        <button type="button" aria-label="Хэлбэрийг арилгах" title="Хэлбэрийг арилгах" onMouseDown={keep} onClick={() => (run("removeFormat"), run("formatBlock", "<p>"))}>
          <Icon d="M4 3h8M8 3l-2 10M3 13l10-10" />
        </button>
      </div>

      {!img && <span className="tb-words">{words} үг</span>}
      <button type="button" className="tb-done" onMouseDown={keep} onClick={onDone}>
        Дуусгах
      </button>
    </div>
  );
}

function Icon({ d, dots, nums }: { d: string; dots?: boolean; nums?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {dots && [4, 8, 12].map((y) => <circle key={y} cx="2.6" cy={y} r="1.1" fill="currentColor" />)}
      {nums &&
        ["1", "2", "3"].map((n, i) => (
          <text key={n} x="1" y={5.6 + i * 4} fontSize="4.6" fontWeight="700" fill="currentColor">
            {n}
          </text>
        ))}
    </svg>
  );
}

function Caret() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <path d="M2.5 4 5 6.5 7.5 4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
