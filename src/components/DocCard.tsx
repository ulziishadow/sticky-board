import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useDrag } from "../hooks/useDrag";
import { resolveImages, type Assets } from "../lib/assets";
import { DOC_GAP, DOC_MARGIN, docSize } from "../lib/board";
import { applySize, edgeAt, insertBlocks, nextStep, startResize, undoFor, type Edge } from "../lib/docedit";
import { sanitizeHtml } from "../lib/html";
import { paginate } from "../lib/paginate";
import { fillDate, type TemplateView } from "../lib/templates";
import type { DocPage } from "../lib/types";
import { DoneBadge } from "./DoneBadge";
import { NoteMenu, type MenuItem } from "./NoteMenu";

interface Props {
  doc: DocPage;
  assets: Assets;
  scale: number;
  flash: boolean;
  menu: MenuItem[];
  /** Шинээр үүсгэсэн: шууд бичиж эхэлнэ */
  autoFocus: boolean;
  onAutoFocusDone: () => void;
  onFront: () => void;
  onMove: (x: number, y: number) => void;
  onSave: (html: string) => void;
  /** Засаж эхлэх / дуусах — дээд талын засах самбарт */
  onEditing: (el: HTMLDivElement | null) => void;
  /** Буулгасан зургийг хадгална */
  onImage: (file: Blob) => Promise<{ id: string; src: string } | null>;
  /** Хоосон хуудсанд санал болгох загварууд */
  templates: TemplateView[];
  /** Загвар сонгоход хуудасны чиглэлийг тааруулна */
  onOrient: (landscape: boolean) => void;
  /** «Загварууд» цонх */
  onTemplates: () => void;
  /** Загвар засаж буй хуудас: нэр, хадгалах, болих */
  onTplName: (name: string) => void;
  onTplSave: (html: string) => void;
  onTplCancel: () => void;
}

/** Хоосон хуудсан дээр харуулах загварын тоо (бусад нь «Бүгд…») */
const CHIPS = 4;

/** Хоосон эсэх (үлдсэн <br>, хоосон догол) */
export const isEmptyDoc = (el: HTMLElement) => !el.textContent?.trim() && !el.querySelector("hr, img, table");

/** Курсорын байрлалд мөр доторх HTML (зураг) оруулна */
export function insertHtml(editor: HTMLElement, html: string) {
  editor.focus({ preventScroll: true });
  document.execCommand("insertHTML", false, html);
  editor.dispatchEvent(new Event("input", { bubbles: true }));
}

/** A4 хуудас(ууд): дээр нь шууд бичнэ; засах үед дээд талд Word шиг самбар гарна */
export function DocCard(p: Props) {
  const { doc } = p;
  const { w, h } = docSize(doc);
  const origin = useRef({ x: doc.x, y: doc.y });
  const body = useRef<HTMLDivElement>(null);
  const saveTimer = useRef(0);
  const [pages, setPages] = useState(1);
  const [empty, setEmpty] = useState(!doc.html);
  const assetsRef = useRef(p.assets);
  assetsRef.current = p.assets;
  /** Хүснэгтийн багана / мөр чирж байгаа */
  const resizing = useRef<{ move: (dx: number, dy: number) => void; x: number; y: number } | null>(null);

  const { lifted, handleProps } = useDrag({
    scale: p.scale,
    droppable: true,
    onStart: () => {
      origin.current = { x: doc.x, y: doc.y };
      p.onFront();
    },
    onMove: (dx, dy) => p.onMove(origin.current.x + dx, origin.current.y + dy),
  });

  /** Хуудаслаж, хэдэн хуудас болсныг тоолно */
  const layout = () => {
    const el = body.current;
    if (!el) return;
    resolveImages(el, assetsRef.current, layout);
    setPages(paginate(el, { pageH: h, gap: DOC_GAP, margin: DOC_MARGIN }));
    setEmpty(isEmptyDoc(el));
  };

  // Гаднаас өөрчлөгдвөл (буцаах, түүх) бичиг рүү тавина — бичиж байх үед хөндөхгүй
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    if (document.activeElement !== el) {
      const clean = sanitizeHtml(doc.html);
      if (sanitizeHtml(el.innerHTML) !== clean) {
        el.innerHTML = clean;
        layout();
        // Гаднаас (түүх, буцаалт) ирсэн: хуудасны буцаах түүхийг шинээр эхлүүлнэ
        undoFor(el).reset();
        return;
      }
    }
    layout();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.html, doc.orient, p.assets]);

  useEffect(() => {
    if (!p.autoFocus) return;
    body.current?.focus({ preventScroll: true });
    p.onAutoFocusDone();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.autoFocus]);

  useEffect(() => () => window.clearTimeout(saveTimer.current), []);

  const save = () => {
    window.clearTimeout(saveTimer.current);
    const el = body.current;
    if (!el) return;
    p.onSave(isEmptyDoc(el) ? "" : sanitizeHtml(el.innerHTML));
  };

  const pasteImages = async (files: File[]) => {
    const el = body.current;
    if (!el) return;
    for (const f of files) {
      const img = await p.onImage(f);
      if (img) insertHtml(el, `<img data-asset="${img.id}" src="${img.src}" style="width: 100%">`);
    }
  };

  const total = pages * h + (pages - 1) * DOC_GAP;
  const className = ["doc-page", lifted && "lifted", p.flash && "flash", doc.done && "done", doc.orient && "landscape", doc.tpl && "tpl-editing"]
    .filter(Boolean)
    .join(" ");

  return (
    <section
      className={className}
      data-fit
      data-mini="doc"
      data-key={`docs:${doc.id}`}
      aria-label="Word хуудас"
      style={{ left: doc.x, top: doc.y, zIndex: doc.z, width: w, height: total }}
      onPointerDown={(e) => {
        p.onFront();
        if (e.button !== 0 || !body.current) return;
        const edge: Edge | null = edgeAt(body.current, e.clientX, e.clientY);
        if (!edge) return;
        // Хүснэгтийн хүрээг чирнэ: курсор тавихгүй, board хөдлөхгүй
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        resizing.current = { move: startResize(edge, p.scale), x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        const r = resizing.current;
        if (r) {
          r.move((e.clientX - r.x) / p.scale, (e.clientY - r.y) / p.scale);
          return;
        }
        if (e.buttons || !body.current) return;
        const edge = edgeAt(body.current, e.clientX, e.clientY);
        e.currentTarget.classList.toggle("col-resize", edge?.kind === "col");
        e.currentTarget.classList.toggle("row-resize", edge?.kind === "row");
      }}
      onPointerUp={(e) => {
        if (!resizing.current) return;
        resizing.current = null;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
        body.current?.dispatchEvent(new Event("input", { bubbles: true }));
      }}
      onPointerLeave={(e) => {
        if (!resizing.current) e.currentTarget.classList.remove("col-resize", "row-resize");
      }}
    >
      {Array.from({ length: pages }, (_, i) => (
        <div key={i} className="doc-sheet" style={{ top: i * (h + DOC_GAP), height: h }} aria-hidden="true">
          {pages > 1 && <span className="doc-pno">{`${i + 1} / ${pages}`}</span>}
        </div>
      ))}
      {/* Дээд захын зай: чирж зөөх газар */}
      <div className="doc-handle" {...handleProps} title="Чирж зөөх">
        <span className="doc-grip" aria-hidden="true" />
        <NoteMenu items={p.menu} label="Хуудасны цэс" />
      </div>
      <div
        ref={body}
        className="doc-body"
        style={{ minHeight: total - 2 * DOC_MARGIN }}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Хуудасны бичиг"
        data-placeholder="Гарчиг, бичвэрээ энд бичнэ үү…"
        spellCheck={false}
        onFocus={(e) => {
          document.execCommand("styleWithCSS", false, "true");
          document.execCommand("defaultParagraphSeparator", false, "p");
          // Хоосон хуудас: эхний мөр ч догол (<p>) байна
          const el = e.currentTarget;
          if (!el.firstChild) {
            el.innerHTML = "<p><br></p>";
            const r = document.createRange();
            r.setStart(el.firstChild!, 0);
            r.collapse(true);
            window.getSelection()?.removeAllRanges();
            window.getSelection()?.addRange(r);
            undoFor(el).reset();
          }
          p.onEditing(e.currentTarget);
        }}
        onBlur={() => {
          save();
          p.onEditing(null);
        }}
        onBeforeInput={(e) => {
          // Засах цэсний «Буцаах»: өөрсдийн түүхээр
          const t = (e.nativeEvent as InputEvent).inputType;
          if (t === "historyUndo" || t === "historyRedo") {
            e.preventDefault();
            const u = undoFor(e.currentTarget);
            if (t === "historyUndo") u.undo();
            else u.redo();
          }
        }}
        onInput={(e) => {
          layout();
          undoFor(e.currentTarget).record((e.nativeEvent as InputEvent).inputType ?? "");
          window.clearTimeout(saveTimer.current);
          saveTimer.current = window.setTimeout(save, 500);
        }}
        onPaste={(e) => {
          e.preventDefault();
          // Зураг (дэлгэцийн зураг гэх мэт)
          const files = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith("image/"));
          if (files.length) {
            void pasteImages(files);
            return;
          }
          // Вэб, Word-оос хуулсан бичгийг цэвэрлээд л оруулна
          const html = e.clipboardData.getData("text/html");
          if (html) document.execCommand("insertHTML", false, sanitizeHtml(html));
          else document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
        }}
        onKeyDown={(e) => {
          const mod = e.metaKey || e.ctrlKey;
          if (mod && e.code === "KeyZ") {
            // ⌘Z / ⇧⌘Z — хуудасны өөрийн түүхээр (хүснэгт, зураг, хэмжээ өөрчлөлт ч буцна)
            e.preventDefault();
            e.stopPropagation();
            const u = undoFor(e.currentTarget);
            if (e.shiftKey) u.redo();
            else u.undo();
            return;
          }
          if (mod && e.shiftKey && (e.code === "Period" || e.code === "Comma")) {
            // ⇧⌘. томруулах, ⇧⌘, жижигрүүлэх
            e.preventDefault();
            e.stopPropagation();
            applySize(e.currentTarget, (c) => nextStep(c, e.code === "Period" ? 1 : -1));
            return;
          }
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.blur();
          } else if (e.key === "Tab") {
            e.preventDefault();
            const node = window.getSelection()?.anchorNode;
            const at = node instanceof Element ? node : node?.parentElement;
            const cell = at?.closest("td, th");
            if (cell && e.currentTarget.contains(cell)) {
              // Хүснэгтэд: дараагийн / өмнөх нүд рүү
              const cells = Array.from(cell.closest("table")!.querySelectorAll("td, th"));
              const next = cells[cells.indexOf(cell) + (e.shiftKey ? -1 : 1)];
              if (next) {
                const r = document.createRange();
                r.selectNodeContents(next);
                r.collapse(false);
                window.getSelection()?.removeAllRanges();
                window.getSelection()?.addRange(r);
              }
            } else if (at?.closest("li")) document.execCommand(e.shiftKey ? "outdent" : "indent");
            else if (!e.shiftKey) document.execCommand("insertText", false, " ");
          }
        }}
      />
      {doc.tpl && (
        <div className="tpl-bar" onPointerDown={(e) => e.stopPropagation()} role="group" aria-label="Загвар засах">
          <span className="tpl-bar-label">Загвар</span>
          <input
            className="tpl-bar-name"
            aria-label="Загварын нэр"
            title="{{огноо}} гэж бичсэн газар загвар оруулах өдрийн огноо болно"
            value={doc.tpl.name}
            maxLength={60}
            spellCheck={false}
            onChange={(e) => p.onTplName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
            }}
          />
          <button type="button" className="tpl-bar-cancel" onMouseDown={(e) => e.preventDefault()} onClick={p.onTplCancel}>
            Болих
          </button>
          <button
            type="button"
            className="tpl-bar-save"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const el = body.current;
              window.clearTimeout(saveTimer.current);
              p.onTplSave(el && !isEmptyDoc(el) ? sanitizeHtml(el.innerHTML) : "");
            }}
          >
            Загварт хадгалах
          </button>
        </div>
      )}
      {empty && (
        <div className="doc-templates" onPointerDown={(e) => e.stopPropagation()}>
          <span>Загвараас эхлэх</span>
          {p.templates.slice(0, CHIPS).map((t) => (
            <button
              key={t.id}
              type="button"
              title={t.hint}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                if (!body.current) return;
                // Загвар засаж байхад огнооны тэмдэглэгээ хэвээр үлдэнэ
                insertBlocks(body.current, doc.tpl ? t.source : fillDate(t.source, new Date()), true);
                if (!!t.orient !== !!doc.orient) p.onOrient(t.orient === "landscape");
              }}
            >
              {t.name}
            </button>
          ))}
          <button type="button" className="tpl-more" title="Бүх загвар: шинээр үүсгэх, засах" onMouseDown={(e) => e.preventDefault()} onClick={p.onTemplates}>
            {p.templates.length > CHIPS ? `Бүгд (${p.templates.length})…` : "Загварууд…"}
          </button>
        </div>
      )}
      {doc.done && <DoneBadge />}
    </section>
  );
}
