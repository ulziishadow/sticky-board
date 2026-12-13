/**
 * Word хуудасны засварын туслахууд (DOM дээр ажиллана):
 * — хуудас бүрийн өөрийн буцаах/дахин хийх түүх (⌘Z, ⇧⌘Z)
 * — үсгийн хэмжээг шатлан томруулах, жижигрүүлэх
 * — хүснэгтийн багана, мөрийг чирж тааруулах
 * — блок (хүснэгт, загвар) оруулах
 */

/* ---------- Буцаах / дахин хийх ---------- */

type Path = number[];
interface SelPath {
  a: Path;
  ao: number;
  f: Path;
  fo: number;
}
interface Snap {
  html: string;
  sel: SelPath | null;
}

function pathOf(root: Node, node: Node): Path | null {
  const out: Path = [];
  let n: Node | null = node;
  while (n && n !== root) {
    const p: Node | null = n.parentNode;
    if (!p) return null;
    out.unshift(Array.prototype.indexOf.call(p.childNodes, n));
    n = p;
  }
  return n === root ? out : null;
}

function nodeAt(root: Node, path: Path): Node | null {
  let n: Node | null = root;
  for (const i of path) {
    n = n?.childNodes[i] ?? null;
    if (!n) return null;
  }
  return n;
}

const nodeLen = (n: Node) => (n.nodeType === Node.TEXT_NODE ? (n as Text).length : n.childNodes.length);

/** Бичиж буй үйлдлүүд (дараалсан бол нэг алхам болно) */
const TYPING = new Set(["insertText", "insertCompositionText", "insertReplacementText"]);
const ERASING = new Set(["deleteContentBackward", "deleteContentForward", "deleteWordBackward", "deleteWordForward"]);
const MAX_STEPS = 300;
/** Ингээс удаан зогсвол шинэ алхам */
const PAUSE_MS = 1200;

export class DocUndo {
  private stack: Snap[] = [];
  private idx = -1;
  private lastKind = "";
  private lastAt = 0;
  /** Өөрсдөө сэргээж байх үеийн input-ийг бүртгэхгүй */
  restoring = false;

  constructor(private el: HTMLElement) {
    this.reset();
  }

  private snap(): Snap {
    const s = window.getSelection();
    let sel: SelPath | null = null;
    if (s && s.rangeCount && s.anchorNode && s.focusNode && this.el.contains(s.anchorNode) && this.el.contains(s.focusNode)) {
      const a = pathOf(this.el, s.anchorNode);
      const f = pathOf(this.el, s.focusNode);
      if (a && f) sel = { a, ao: s.anchorOffset, f, fo: s.focusOffset };
    }
    return { html: this.el.innerHTML, sel };
  }

  /** Гаднаас бичвэр тавигдсан: түүхийг шинээр эхлүүлнэ */
  reset() {
    this.stack = [{ html: this.el.innerHTML, sel: null }];
    this.idx = 0;
    this.lastKind = "";
  }

  /** Өөрчлөлтийн дараа дуудна (input үйл явдал) */
  record(inputType = "") {
    if (this.restoring) return;
    const s = this.snap();
    const top = this.stack[this.idx];
    if (top && top.html === s.html) {
      top.sel = s.sel;
      return;
    }
    const kind = TYPING.has(inputType) ? "type" : ERASING.has(inputType) ? "erase" : "";
    const now = Date.now();
    if (kind && kind === this.lastKind && now - this.lastAt < PAUSE_MS && this.idx > 0) {
      // Үргэлжлүүлэн бичиж буй: сүүлийн алхамтай нийлнэ
      this.stack[this.idx] = s;
    } else {
      this.stack = this.stack.slice(0, this.idx + 1);
      this.stack.push(s);
      if (this.stack.length > MAX_STEPS) this.stack.shift();
      this.idx = this.stack.length - 1;
    }
    this.lastKind = kind;
    this.lastAt = now;
  }

  get canUndo() {
    return this.idx > 0;
  }
  get canRedo() {
    return this.idx < this.stack.length - 1;
  }

  undo() {
    if (!this.canUndo) return false;
    this.idx--;
    this.apply(this.stack[this.idx], this.stack[this.idx + 1].sel);
    return true;
  }

  redo() {
    if (!this.canRedo) return false;
    this.idx++;
    this.apply(this.stack[this.idx], this.stack[this.idx].sel);
    return true;
  }

  private apply(s: Snap, sel: SelPath | null) {
    this.restoring = true;
    this.el.innerHTML = s.html;
    this.el.querySelectorAll("img.sel").forEach((i) => i.classList.remove("sel"));
    this.lastKind = "";
    this.el.focus({ preventScroll: true });
    const ws = window.getSelection();
    const want = sel ?? s.sel;
    const a = want && nodeAt(this.el, want.a);
    const f = want && nodeAt(this.el, want.f);
    if (ws) {
      try {
        if (a && f && want) ws.setBaseAndExtent(a, Math.min(want.ao, nodeLen(a)), f, Math.min(want.fo, nodeLen(f)));
        else {
          const r = document.createRange();
          r.selectNodeContents(this.el);
          r.collapse(false);
          ws.removeAllRanges();
          ws.addRange(r);
        }
      } catch {
        /* хуучин байрлал байхгүй болсон */
      }
    }
    this.el.dispatchEvent(new Event("input", { bubbles: true }));
    this.restoring = false;
  }
}

const undos = new WeakMap<HTMLElement, DocUndo>();
export const undoFor = (el: HTMLElement): DocUndo => {
  let u = undos.get(el);
  if (!u) {
    u = new DocUndo(el);
    undos.set(el, u);
  }
  return u;
};

/** DOM-ийг шууд өөрчилсний дараа: хадгалах, хуудаслах, түүхэнд бичих */
export const changed = (editor: HTMLElement) => editor.dispatchEvent(new Event("input", { bubbles: true }));

/* ---------- Үсгийн хэмжээ ---------- */

/** Word шиг хэмжээний шатууд (pt; хуудас 72 dpi тул px = pt) */
export const FONT_STEPS = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 32, 36, 40, 48, 56, 64, 72];

export function nextStep(cur: number, dir: 1 | -1): number {
  const c = Math.round(cur * 2) / 2;
  if (dir > 0) return FONT_STEPS.find((s) => s > c + 0.01) ?? FONT_STEPS[FONT_STEPS.length - 1];
  return [...FONT_STEPS].reverse().find((s) => s < c - 0.01) ?? FONT_STEPS[0];
}

const NO_TEXT_PARENT = new Set(["UL", "OL", "TABLE", "TBODY", "THEAD", "TR"]);

/** Курсор байгаа газрын үсгийн хэмжээ */
export function currentSize(editor: HTMLElement): number | null {
  const s = window.getSelection();
  const n = s?.anchorNode;
  if (!n || !editor.contains(n)) return null;
  const el = n.nodeType === Node.TEXT_NODE ? n.parentElement : (n as HTMLElement);
  if (!el) return null;
  return Math.round(parseFloat(getComputedStyle(el).fontSize) * 2) / 2;
}

/**
 * Сонгосон бичгийн хэмжээг өөрчилнө: to(одоогийн) → шинэ хэмжээ.
 * Сонголтгүй бол курсор байгаа үгэнд. Мөр бүр өөрийн хэмжээнээсээ шатлана.
 */
export function applySize(editor: HTMLElement, to: (cur: number) => number): boolean {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || !editor.contains(sel.anchorNode)) return false;
  if (sel.isCollapsed) {
    // Курсор дээрх үг
    sel.modify("move", "backward", "word");
    sel.modify("extend", "forward", "word");
    if (sel.isCollapsed || !sel.toString().trim()) return false;
  }
  const range = sel.getRangeAt(0);
  const root = range.commonAncestorContainer;
  const texts: Text[] = [];
  if (root.nodeType === Node.TEXT_NODE) texts.push(root as Text);
  else {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const t = n as Text;
      if (!t.length || !range.intersectsNode(t)) continue;
      if (t.parentElement && NO_TEXT_PARENT.has(t.parentElement.tagName)) continue;
      texts.push(t);
    }
  }
  let first: Text | null = null;
  let last: Text | null = null;
  const sc = range.startContainer;
  const so = range.startOffset;
  const ec = range.endContainer;
  const eo = range.endOffset;
  for (let node of texts) {
    const start = node === sc ? so : 0;
    const end = node === ec ? eo : node.length;
    if (start >= end) continue;
    if (end < node.length) node.splitText(end);
    if (start > 0) node = node.splitText(start);
    const parent = node.parentElement;
    if (!parent) continue;
    const cur = parseFloat(getComputedStyle(parent).fontSize);
    const size = to(cur);
    if (parent !== editor && parent.tagName === "SPAN" && parent.childNodes.length === 1) parent.style.fontSize = `${size}px`;
    else {
      const span = document.createElement("span");
      span.style.fontSize = `${size}px`;
      node.before(span);
      span.appendChild(node);
    }
    first ??= node;
    last = node;
  }
  if (!first || !last) return false;
  sel.setBaseAndExtent(first, 0, last, last.length);
  changed(editor);
  return true;
}

/* ---------- Блок оруулах ---------- */

/** Курсор байгаа дээд түвшний блок */
function topBlock(editor: HTMLElement): HTMLElement | null {
  const n = window.getSelection()?.anchorNode ?? null;
  if (!n || !editor.contains(n)) return null;
  let el: Node | null = n;
  while (el && el.parentNode !== editor) el = el.parentNode;
  return el instanceof HTMLElement ? el : null;
}

const emptyBlock = (el: HTMLElement) => !el.textContent?.trim() && !el.querySelector("img, table, hr");

/**
 * Хүснэгт, загвар зэрэг блокуудыг курсорын мөрийн дараа (хоосон мөр бол оронд нь) оруулна.
 * execCommand("insertHTML") нь гарчиг доторх блокийг гарчигт ороож эвддэг тул өөрсдөө.
 */
export function insertBlocks(editor: HTMLElement, html: string, replaceAll = false) {
  const tpl = document.createElement("template");
  tpl.innerHTML = html;
  const nodes = Array.from(tpl.content.childNodes);
  if (!nodes.length) return;
  editor.focus({ preventScroll: true });
  if (replaceAll) editor.replaceChildren(...nodes);
  else {
    const block = topBlock(editor);
    if (!block) editor.append(...nodes);
    else if (emptyBlock(block)) block.replaceWith(...nodes);
    else block.after(...nodes);
  }
  // Курсорыг оруулсан хэсгийн эхний нүд / мөрөнд
  const target =
    nodes.map((n) => (n instanceof HTMLElement ? (n.querySelector("td, th") ?? n) : null)).find(Boolean) ?? editor;
  const r = document.createRange();
  r.selectNodeContents(target);
  r.collapse(true);
  window.getSelection()?.removeAllRanges();
  window.getSelection()?.addRange(r);
  changed(editor);
}

/* ---------- Хүснэгтийн багана, мөрийг чирэх ---------- */

export type Edge = { kind: "col"; table: HTMLTableElement; index: number } | { kind: "row"; row: HTMLTableRowElement };

/** Нүдний хүрээний ойролцоо байна уу (px, дэлгэцийн) */
const NEAR = 4;

/** Хулганы доорх хүснэгтийн хүрээ (багана — нүдний баруун зах, мөр — доод зах). Байрлалаар нь олно */
export function edgeAt(editor: HTMLElement, x: number, y: number): Edge | null {
  for (const table of Array.from(editor.querySelectorAll("table"))) {
    const t = table.getBoundingClientRect();
    if (x < t.left - NEAR || x > t.right + NEAR || y < t.top - NEAR || y > t.bottom + NEAR) continue;
    // Нэгтгэсэн нүдтэй хүснэгтийн баганыг чирэхгүй
    if (!table.querySelector("[colspan]") && y > t.top + 1 && y < t.bottom - 1) {
      const cells = Array.from(table.rows[0]?.cells ?? []);
      for (let i = 0; i < cells.length - 1; i++)
        if (Math.abs(x - cells[i].getBoundingClientRect().right) <= NEAR) return { kind: "col", table, index: i };
    }
    if (x > t.left + 1 && x < t.right - 1)
      for (const row of Array.from(table.rows))
        if (Math.abs(y - row.getBoundingClientRect().bottom) <= NEAR) return { kind: "row", row };
  }
  return null;
}

/** Чирж эхлэхэд: одоогийн хэмжээг тогтоож, шилжилтээр (world px) өөрчлөх функц буцаана */
export function startResize(edge: Edge, scale: number): (dx: number, dy: number) => void {
  if (edge.kind === "col") {
    const { table, index } = edge;
    const first = table.rows[0];
    const widths = Array.from(first.cells).map((c) => c.getBoundingClientRect().width / scale);
    const total = widths.reduce((a, b) => a + b, 0) || 1;
    const pair = widths[index] + widths[index + 1];
    const MIN = 28;
    return (dx) => {
      const w = [...widths];
      w[index] = Math.min(pair - MIN, Math.max(MIN, widths[index] + dx));
      w[index + 1] = pair - w[index];
      for (const row of Array.from(table.rows))
        Array.from(row.cells).forEach((c, i) => {
          if (w[i] !== undefined) c.style.width = `${Math.round((w[i] / total) * 1000) / 10}%`;
        });
    };
  }
  const { row } = edge;
  const h0 = row.getBoundingClientRect().height / scale;
  return (_dx, dy) => {
    const h = Math.max(20, Math.round(h0 + dy));
    Array.from(row.cells).forEach((c) => (c.style.height = `${h}px`));
  };
}
