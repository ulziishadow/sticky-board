/**
 * Word хуудсыг файл болгох: PDF (хуудас бүрийг зураг болгон) ба Word (.docx, засах боломжтой бичвэр).
 * Хүнд сангууд (html2canvas, jspdf, docx) зөвхөн хэрэгтэй үед л ачаалагдана.
 */
import { resolveImages, type Assets } from "./assets";
import { DOC_MARGIN, docSize } from "./board";
import { docTitle, sanitizeHtml } from "./html";
import { paginate } from "./paginate";
import { isTauri } from "./storage";
import type { DocPage } from "./types";

export type ExportKind = "pdf" | "docx";

/** Файлын нэр: хуудасны гарчгаас */
export function exportName(html: string, kind: ExportKind): string {
  const base =
    docTitle(html)
      .replace(/[\\/:*?"<>|#%&{}$!'`@=+^~\u0000-\u001f]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60)
      .trim() || "Хуудас";
  return `${base}.${kind}`;
}

const MIME: Record<ExportKind, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

/**
 * Файлыг хадгална. Mac апп-д: «Хадгалах» цонх гарч, сонгосон газарт бичнэ.
 * Браузерт: татаж авна. Цуцалбал null.
 */
export async function saveFile(name: string, bytes: Uint8Array, kind: ExportKind): Promise<string | null> {
  if (isTauri()) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    let defaultPath = name;
    try {
      const { documentDir, join } = await import("@tauri-apps/api/path");
      defaultPath = await join(await documentDir(), name);
    } catch {
      /* зөвхөн нэр */
    }
    const path = await save({
      defaultPath,
      filters: [{ name: kind === "pdf" ? "PDF" : "Word", extensions: [kind] }],
    });
    if (!path) return null;
    const { writeFile } = await import("@tauri-apps/plugin-fs");
    await writeFile(path, bytes);
    return path;
  }
  const blob = new Blob([bytes as BlobPart], { type: MIME[kind] });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return name;
}

/* ---------- Харагдахгүй газар хуудсыг зурах ---------- */

interface Offscreen {
  wrap: HTMLDivElement;
  body: HTMLDivElement;
  pages: number;
  w: number;
  h: number;
  cleanup: () => void;
}

async function renderOffscreen(doc: DocPage, html: string, assets: Assets): Promise<Offscreen> {
  const { w, h } = docSize(doc);
  const wrap = document.createElement("div");
  wrap.className = "doc-print";
  wrap.style.cssText = `position:absolute;left:0;top:0;width:${w}px;box-sizing:border-box;padding:${DOC_MARGIN}px ${DOC_MARGIN}px 0;background:#fff;color:#1f1f1f;z-index:-10;pointer-events:none;`;
  const body = document.createElement("div");
  body.className = "doc-body";
  body.style.position = "relative";
  body.style.minHeight = "0";
  body.innerHTML = sanitizeHtml(html);
  wrap.appendChild(body);
  document.body.appendChild(wrap);
  resolveImages(body, assets, undefined, true);
  await Promise.all(
    Array.from(body.querySelectorAll("img")).map((img) => (img.complete ? Promise.resolve() : img.decode().catch(() => undefined))),
  );
  const pages = paginate(body, { pageH: h, gap: 0, margin: DOC_MARGIN });
  wrap.style.height = `${pages * h}px`;
  return { wrap, body, pages, w, h, cleanup: () => wrap.remove() };
}

/* ---------- PDF ---------- */

export async function docToPdf(doc: DocPage, html: string, assets: Assets): Promise<Uint8Array> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);
  const o = await renderOffscreen(doc, html, assets);
  try {
    const landscape = doc.orient === "landscape";
    const pdf = new jsPDF({ orientation: landscape ? "landscape" : "portrait", unit: "pt", format: "a4", compress: true });
    // Зөвхөн хуудсыг (ба стильүүдийг) хуулна — бусад board-ийг алгасна
    const ignore = (el: Element) =>
      !(el === o.wrap || o.wrap.contains(el) || el.contains(o.wrap) || el.closest("head") || el.tagName === "STYLE" || el.tagName === "LINK");
    for (let i = 0; i < o.pages; i++) {
      const canvas = await html2canvas(o.wrap, {
        scale: 2.5,
        backgroundColor: "#ffffff",
        x: 0,
        y: i * o.h,
        width: o.w,
        height: o.h,
        windowWidth: Math.max(window.innerWidth, o.w),
        windowHeight: Math.max(window.innerHeight, o.pages * o.h),
        logging: false,
        ignoreElements: ignore,
      });
      if (i > 0) pdf.addPage("a4", landscape ? "landscape" : "portrait");
      pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, o.w, o.h, undefined, "FAST");
    }
    pdf.setProperties({ title: docTitle(html) || "Хуудас", creator: "Sticky Board" });
    return new Uint8Array(pdf.output("arraybuffer"));
  } finally {
    o.cleanup();
  }
}

/* ---------- Word (.docx) ---------- */

/** CSS өнгө → "RRGGBB" */
export function hexColor(v: string | null | undefined): string | undefined {
  if (!v) return undefined;
  const s = v.trim().toLowerCase();
  if (!s || s === "transparent" || s === "inherit" || s === "initial") return undefined;
  let m = /^#([0-9a-f]{3})$/.exec(s);
  if (m) return m[1].split("").map((c) => c + c).join("").toUpperCase();
  m = /^#([0-9a-f]{6})$/.exec(s);
  if (m) return m[1].toUpperCase();
  m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?\s*\)$/.exec(s);
  if (m) {
    if (m[4] !== undefined && parseFloat(m[4]) === 0) return undefined;
    return [m[1], m[2], m[3]].map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("").toUpperCase();
  }
  return undefined;
}

const KEYWORD_SIZE: Record<string, number> = {
  "xx-small": 9,
  "x-small": 10,
  small: 13,
  medium: 16,
  large: 18,
  "x-large": 24,
  "xx-large": 32,
  "xxx-large": 48,
};

/** CSS үсгийн хэмжээ → pt (хуудас 72 dpi тул px = pt) */
export function fontPt(v: string | null | undefined, base: number): number | undefined {
  if (!v) return undefined;
  const s = v.trim().toLowerCase();
  if (s in KEYWORD_SIZE) return KEYWORD_SIZE[s];
  const m = /^([\d.]+)(px|pt|em|rem|%)$/.exec(s);
  if (!m) return undefined;
  const n = parseFloat(m[1]);
  if (m[2] === "px" || m[2] === "pt") return n;
  if (m[2] === "%") return (base * n) / 100;
  return base * n;
}

interface RunStyle {
  bold?: boolean;
  italics?: boolean;
  underline?: boolean;
  strike?: boolean;
  color?: string;
  shade?: string;
  size?: number;
  superScript?: boolean;
  subScript?: boolean;
}

const BLOCK_TAGS = new Set(["P", "DIV", "H1", "H2", "H3", "BLOCKQUOTE", "UL", "OL", "LI", "HR", "TABLE", "THEAD", "TBODY", "TR", "TD", "TH"]);
const HEADING_PT: Record<string, number> = { H1: 26, H2: 20, H3: 16 };
const BASE_PT = 14;

function dataUrlBytes(url: string): { bytes: Uint8Array; type: "png" | "jpg" | "gif" } | null {
  const m = /^data:image\/(png|jpeg|gif);base64,(.+)$/i.exec(url);
  if (!m) return null;
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const t = m[1].toLowerCase();
  return { bytes, type: t === "jpeg" ? "jpg" : (t as "png" | "gif") };
}

async function imageSizes(assets: Assets, ids: Iterable<string>) {
  const out = new Map<string, { w: number; h: number }>();
  await Promise.all(
    Array.from(ids).map(
      (id) =>
        new Promise<void>((resolve) => {
          const src = assets[id];
          if (!src) return resolve();
          const img = new Image();
          img.onload = () => {
            out.set(id, { w: img.naturalWidth, h: img.naturalHeight });
            resolve();
          };
          img.onerror = () => resolve();
          img.src = src;
        }),
    ),
  );
  return out;
}

export async function docToDocx(doc: DocPage, html: string, assets: Assets): Promise<Uint8Array> {
  const d = await import("docx");
  const { w, h } = docSize(doc);
  const landscape = doc.orient === "landscape";
  const contentW = w - 2 * DOC_MARGIN;

  const root = new DOMParser().parseFromString(`<body>${sanitizeHtml(html)}</body>`, "text/html").body;
  const ids = new Set(Array.from(root.querySelectorAll("img[data-asset]")).map((i) => i.getAttribute("data-asset") ?? ""));
  const sizes = await imageSizes(assets, ids);

  type Block = InstanceType<typeof d.Paragraph> | InstanceType<typeof d.Table>;
  type Run = InstanceType<typeof d.TextRun> | InstanceType<typeof d.ImageRun>;
  let listInstance = 0;

  const ALIGN: Record<string, (typeof d.AlignmentType)[keyof typeof d.AlignmentType]> = {
    left: d.AlignmentType.LEFT,
    center: d.AlignmentType.CENTER,
    right: d.AlignmentType.RIGHT,
    justify: d.AlignmentType.JUSTIFIED,
  };

  /** Элементийн өөрийн хэв маягийг өвлөсөн дээр нэмнэ */
  const styleOf = (el: HTMLElement, base: RunStyle): RunStyle => {
    const s: RunStyle = { ...base };
    const t = el.tagName;
    if (t === "B" || t === "STRONG" || t === "TH") s.bold = true;
    if (t === "I" || t === "EM") s.italics = true;
    if (t === "U") s.underline = true;
    if (t === "S" || t === "STRIKE" || t === "DEL") s.strike = true;
    if (t === "SUP") s.superScript = true;
    if (t === "SUB") s.subScript = true;
    if (t === "MARK") s.shade = "FFF59D";
    if (t in HEADING_PT) {
      s.size = HEADING_PT[t];
      s.bold = true;
    }
    if (t === "BLOCKQUOTE") s.color = "555555";
    const st = el.style;
    const fw = st.fontWeight;
    if (fw) s.bold = fw === "bold" || fw === "bolder" || Number(fw) >= 600;
    if (st.fontStyle) s.italics = st.fontStyle === "italic";
    const deco = `${st.textDecoration} ${st.getPropertyValue("text-decoration-line")}`;
    if (/underline/.test(deco)) s.underline = true;
    if (/line-through/.test(deco)) s.strike = true;
    const c = hexColor(st.color);
    if (c) s.color = c;
    const bg = hexColor(st.backgroundColor);
    if (bg) s.shade = bg;
    else if (st.backgroundColor === "transparent") s.shade = undefined;
    const fs = fontPt(st.fontSize, s.size ?? BASE_PT);
    if (fs) s.size = fs;
    return s;
  };

  const textRun = (text: string, s: RunStyle, brk = false) =>
    new d.TextRun({
      text,
      break: brk ? 1 : undefined,
      bold: s.bold,
      italics: s.italics,
      underline: s.underline ? {} : undefined,
      strike: s.strike,
      color: s.color,
      size: s.size ? Math.round(s.size * 2) : undefined,
      superScript: s.superScript,
      subScript: s.subScript,
      shading: s.shade ? { type: d.ShadingType.CLEAR, fill: s.shade, color: "auto" } : undefined,
    });

  /** Мөр доторх бичиг, зураг */
  const runs = (nodes: Node[], s: RunStyle, maxW: number): Run[] => {
    const out: Run[] = [];
    const walk = (n: Node, st: RunStyle) => {
      if (n.nodeType === Node.TEXT_NODE) {
        const t = (n.textContent ?? "").replace(/[\t\n\r ]+/g, " ");
        if (t) out.push(textRun(t, st));
        return;
      }
      if (n.nodeType !== Node.ELEMENT_NODE) return;
      const el = n as HTMLElement;
      if (el.tagName === "BR") {
        out.push(textRun("", st, true));
        return;
      }
      if (el.tagName === "IMG") {
        const id = el.getAttribute("data-asset") ?? "";
        const data = assets[id] ? dataUrlBytes(assets[id]) : null;
        const size = sizes.get(id);
        if (!data || !size) return;
        const pct = parseFloat(el.style.width) || 100;
        // Хуудасны цэг (pt) → Word-ийн px (96 dpi)
        let iw = Math.min(maxW, (maxW * pct) / 100);
        let ih = (iw * size.h) / size.w;
        const maxH = h - 2 * DOC_MARGIN - 20;
        if (ih > maxH) {
          iw = (iw * maxH) / ih;
          ih = maxH;
        }
        out.push(
          new d.ImageRun({
            type: data.type,
            data: data.bytes,
            transformation: { width: Math.round((iw * 96) / 72), height: Math.round((ih * 96) / 72) },
          }),
        );
        return;
      }
      const next = styleOf(el, st);
      el.childNodes.forEach((c) => walk(c, next));
    };
    nodes.forEach((n) => walk(n, s));
    // Мөрийн эхэн, төгсгөлийн илүү зай
    return out;
  };

  const hasContent = (nodes: Node[]) =>
    nodes.some((n) =>
      n.nodeType === Node.TEXT_NODE ? /\S/.test(n.textContent ?? "") : n.nodeType === Node.ELEMENT_NODE && (n as Element).tagName !== "BR",
    );

  interface Ctx {
    style: RunStyle;
    maxW: number;
    quote?: boolean;
    /** Хүснэгтийн нүдэнд: доголын доод зайгүй */
    cell?: boolean;
    heading?: "H1" | "H2" | "H3";
    list?: { ordered: boolean; level: number; instance: number };
  }

  const paragraph = (nodes: Node[], ctx: Ctx, el?: HTMLElement) => {
    const align = el?.style.textAlign;
    // Засварлагчийн үлдээдэг төгсгөлийн <br> нь шинэ мөр биш
    const last = nodes[nodes.length - 1];
    const trimmed = last && last.nodeType === Node.ELEMENT_NODE && (last as Element).tagName === "BR" ? nodes.slice(0, -1) : nodes;
    const children = runs(trimmed, ctx.style, ctx.maxW);
    return new d.Paragraph({
      children,
      alignment: align ? ALIGN[align] : undefined,
      heading: ctx.heading ? d.HeadingLevel[`HEADING_${ctx.heading[1]}` as "HEADING_1"] : undefined,
      bullet: ctx.list && !ctx.list.ordered ? { level: ctx.list.level } : undefined,
      numbering: ctx.list?.ordered ? { reference: "num", level: ctx.list.level, instance: ctx.list.instance } : undefined,
      indent: ctx.quote && !ctx.list ? { left: 280 } : undefined,
      border: ctx.quote ? { left: { style: d.BorderStyle.SINGLE, size: 18, color: "CFCFCF", space: 8 } } : undefined,
      spacing: ctx.cell ? { after: 0, line: 300, lineRule: d.LineRuleType.AUTO } : undefined,
    });
  };

  const blocks = (parent: HTMLElement, ctx: Ctx): Block[] => {
    const out: Block[] = [];
    let inline: Node[] = [];
    const flush = (el?: HTMLElement) => {
      if (hasContent(inline)) out.push(paragraph(inline, ctx, el));
      inline = [];
    };
    parent.childNodes.forEach((n) => {
      if (n.nodeType !== Node.ELEMENT_NODE || !BLOCK_TAGS.has((n as HTMLElement).tagName)) {
        inline.push(n);
        return;
      }
      flush(parent === root ? undefined : parent);
      const el = n as HTMLElement;
      const t = el.tagName;
      if (t === "HR") {
        out.push(new d.Paragraph({ border: { bottom: { style: d.BorderStyle.SINGLE, size: 6, color: "CFCFCF", space: 1 } }, children: [] }));
      } else if (t === "UL" || t === "OL") {
        const ordered = t === "OL";
        const level = ctx.list ? Math.min(ctx.list.level + 1, 8) : 0;
        const instance = ordered ? (ctx.list?.ordered ? ctx.list.instance : ++listInstance) : 0;
        el.childNodes.forEach((li) => {
          if (li.nodeType !== Node.ELEMENT_NODE) return;
          const liEl = li as HTMLElement;
          const sub: Ctx = { ...ctx, style: styleOf(liEl, ctx.style), list: { ordered, level, instance } };
          // Мөрийн бичиг нэг догол, доторх жагсаалт доод түвшин
          const own: Node[] = [];
          const rest: HTMLElement[] = [];
          liEl.childNodes.forEach((c) => {
            if (c.nodeType === Node.ELEMENT_NODE && BLOCK_TAGS.has((c as HTMLElement).tagName)) rest.push(c as HTMLElement);
            else own.push(c);
          });
          out.push(paragraph(own, sub, liEl));
          for (const r of rest) {
            if (r.tagName === "UL" || r.tagName === "OL") {
              const wrapper = document.createElement("div");
              wrapper.appendChild(r.cloneNode(true));
              out.push(...blocks(wrapper, sub));
            } else out.push(...blocks(r, { ...sub, list: undefined }));
          }
        });
      } else if (t === "TABLE") {
        out.push(table(el, ctx));
        // Дараалсан хоёр хүснэгт Word-д нийлчихгүй
        if (el.nextElementSibling?.tagName === "TABLE") out.push(new d.Paragraph({ children: [] }));
      } else if (t === "THEAD" || t === "TBODY" || t === "TR" || t === "TD" || t === "TH") {
        out.push(...blocks(el, ctx));
      } else {
        const heading = t === "H1" || t === "H2" || t === "H3" ? (t as Ctx["heading"]) : ctx.heading;
        const sub: Ctx = { ...ctx, style: styleOf(el, ctx.style), heading, quote: ctx.quote || t === "BLOCKQUOTE" };
        const hasBlocks = Array.from(el.children).some((c) => BLOCK_TAGS.has(c.tagName));
        if (hasBlocks) out.push(...blocks(el, sub));
        else out.push(paragraph(Array.from(el.childNodes), sub, el));
      }
    });
    flush(parent === root ? undefined : parent);
    return out;
  };

  const border = { style: d.BorderStyle.SINGLE, size: 4, color: "BFBFBF" };
  const table = (el: HTMLElement, ctx: Ctx) => {
    const rows = Array.from(el.querySelectorAll("tr")).filter((r) => r.closest("table") === el);
    const cols = Math.max(1, ...rows.map((r) => Array.from(r.children).reduce((n, c) => n + (Number(c.getAttribute("colspan")) || 1), 0)));
    // Чирж тааруулсан баганын өргөн (%) — эхний бүтэн мөрөөс
    const full = rows.find((r) => r.children.length === cols);
    const pcts = full ? Array.from(full.children).map((c) => (/%$/.test((c as HTMLElement).style.width) ? parseFloat((c as HTMLElement).style.width) : 0)) : [];
    const known = pcts.filter((x) => x > 0);
    const rest = cols - known.length;
    const left = Math.max(0, 100 - known.reduce((a, b) => a + b, 0));
    const colPct = Array.from({ length: cols }, (_, i) => (pcts[i] > 0 ? pcts[i] : rest ? left / rest : 100 / cols));
    const sum = colPct.reduce((a, b) => a + b, 0) || 100;
    const colW = colPct.map((x) => (contentW * x) / sum);
    return new d.Table({
      width: { size: Math.round(contentW * 20), type: d.WidthType.DXA },
      layout: d.TableLayoutType.FIXED,
      columnWidths: colW.map((w) => Math.round(w * 20)),
      borders: { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border },
      rows: rows.map((r) => {
        const hpx = Math.max(0, ...Array.from(r.children).map((c) => parseFloat((c as HTMLElement).style.height) || 0));
        let ci = 0;
        return new d.TableRow({
          height: hpx ? { value: Math.round(hpx * 20), rule: d.HeightRule.ATLEAST } : undefined,
          children: Array.from(r.children).map((c) => {
            const cell = c as HTMLElement;
            const span = Number(cell.getAttribute("colspan")) || 1;
            const w = colW.slice(ci, ci + span).reduce((a, b) => a + b, 0) || contentW / cols;
            ci += span;
            const sub: Ctx = { style: styleOf(cell, ctx.style), maxW: w - 12, cell: true };
            const kids = blocks(cell, sub);
            return new d.TableCell({
              children: kids.length ? kids : [new d.Paragraph({ children: [], spacing: { after: 0 } })],
              columnSpan: span > 1 ? span : undefined,
              rowSpan: Number(cell.getAttribute("rowspan")) > 1 ? Number(cell.getAttribute("rowspan")) : undefined,
              width: { size: Math.round(w * 20), type: d.WidthType.DXA },
              shading: cell.tagName === "TH" ? { type: d.ShadingType.CLEAR, fill: "F2F2F2", color: "auto" } : undefined,
              margins: { top: 60, bottom: 60, left: 100, right: 100 },
            });
          }),
        });
      }),
    });
  };

  const children = blocks(root, { style: {}, maxW: contentW });
  const heading = (id: string, name: string, pt: number, before: number, after: number) => ({
    id,
    name,
    basedOn: "Normal",
    next: "Normal",
    quickFormat: true,
    run: { size: pt * 2, bold: true, color: "1F1F1F", font: "Arial" },
    paragraph: { spacing: { before: before * 20, after: after * 20, line: 300, lineRule: d.LineRuleType.AUTO } },
  });

  const file = new d.Document({
    creator: "Sticky Board",
    title: docTitle(html) || "Хуудас",
    styles: {
      default: {
        document: {
          run: { font: "Arial", size: BASE_PT * 2, color: "1F1F1F" },
          paragraph: { spacing: { after: 120, line: 372, lineRule: d.LineRuleType.AUTO } },
        },
      },
      paragraphStyles: [heading("Heading1", "Heading 1", 26, 0, 12), heading("Heading2", "Heading 2", 20, 14, 8), heading("Heading3", "Heading 3", 16, 12, 6)],
    },
    numbering: {
      config: [
        {
          reference: "num",
          levels: Array.from({ length: 9 }, (_, level) => ({
            level,
            format: [d.LevelFormat.DECIMAL, d.LevelFormat.LOWER_LETTER, d.LevelFormat.LOWER_ROMAN][level % 3],
            text: `%${level + 1}.`,
            alignment: d.AlignmentType.START,
            style: { paragraph: { indent: { left: 520 + level * 360, hanging: 300 } } },
          })),
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838, orientation: landscape ? d.PageOrientation.LANDSCAPE : d.PageOrientation.PORTRAIT },
            margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
          },
        },
        children: children.length ? children : [new d.Paragraph({ children: [] })],
      },
    ],
  });
  const blob = await d.Packer.toBlob(file);
  return new Uint8Array(await blob.arrayBuffer());
}

/** Хуудсыг сонгосон хэлбэрээр хадгална. Буцаах: хадгалсан зам/нэр, цуцалбал null */
export async function exportDoc(kind: ExportKind, doc: DocPage, html: string, assets: Assets): Promise<string | null> {
  const bytes = kind === "pdf" ? await docToPdf(doc, html, assets) : await docToDocx(doc, html, assets);
  return saveFile(exportName(html, kind), bytes, kind);
}
