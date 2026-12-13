/**
 * Word хуудасны HTML-ийг аюулгүй болгох.
 * Зөвхөн бичгийн хэлбэр, хүснэгтийн тэмдэглэгээг үлдээнэ: script, холбоос, event-үүд хасагдана.
 * Зураг нь зөвхөн апп-ын дотоод хадгалсан зураг (data-asset) байж болно — src хадгалагдахгүй.
 * Хуулж буулгасан (вэб, Word) бичигт ч мөн хэрэглэнэ.
 */

const BLOCK = new Set([
  "P", "DIV", "H1", "H2", "H3", "BLOCKQUOTE", "UL", "OL", "LI", "HR", "BR",
  "TABLE", "THEAD", "TBODY", "TR", "TD", "TH",
]);
const INLINE = new Set(["B", "STRONG", "I", "EM", "U", "S", "STRIKE", "DEL", "SPAN", "FONT", "SUB", "SUP", "MARK"]);
/** Хэв маягаас зөвшөөрөх шинжүүд */
const STYLE_KEYS = ["color", "background-color", "font-weight", "font-style", "text-decoration", "text-decoration-line", "text-align", "font-size"];

const SAFE_VALUE = /^[#a-z0-9(),.%\s-]+$/i;

/** Зураг, хүснэгтийн нүдний өргөн: зөвхөн хувь (зураг) эсвэл хувь/px (нүд) */
const WIDTH_IMG = /^\d{1,3}(\.\d+)?%$/;
const WIDTH_CELL = /^\d{1,4}(\.\d+)?(%|px)$/;
/** Дотоод зургийн дугаар */
export const ASSET_ID = /^[a-z0-9-]{4,40}$/i;

function cleanStyle(style: CSSStyleDeclaration, tag: string): string {
  const out: string[] = [];
  for (const k of STYLE_KEYS) {
    const v = style.getPropertyValue(k).trim();
    if (v && SAFE_VALUE.test(v) && !/url|expression/i.test(v)) out.push(`${k}: ${v}`);
  }
  const w = style.getPropertyValue("width").trim();
  if (w && (tag === "IMG" ? WIDTH_IMG : WIDTH_CELL).test(w) && (tag === "IMG" || tag === "TD" || tag === "TH")) out.push(`width: ${w}`);
  // Хүснэгтийн мөрийн өндөр (чирж тааруулсан)
  const h = style.getPropertyValue("height").trim();
  if (h && (tag === "TD" || tag === "TH") && /^\d{1,4}(\.\d+)?px$/.test(h)) out.push(`height: ${h}`);
  return out.join("; ");
}

function cleanNode(node: Node, doc: Document): Node | null {
  if (node.nodeType === Node.TEXT_NODE) return doc.createTextNode(node.textContent ?? "");
  if (node.nodeType !== Node.ELEMENT_NODE) return null;
  const el = node as HTMLElement;
  const tag = el.tagName;
  if (["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "META", "LINK", "TITLE", "HEAD"].includes(tag)) return null;
  if (tag === "IMG") {
    // Зөвхөн апп-д хадгалсан зураг: src нь харуулах үед л тавигдана
    const id = el.getAttribute("data-asset") ?? "";
    if (!ASSET_ID.test(id)) return null;
    const img = doc.createElement("img");
    img.setAttribute("data-asset", id);
    const w = el.style.getPropertyValue("width").trim();
    if (WIDTH_IMG.test(w)) img.setAttribute("style", `width: ${w}`);
    return img;
  }
  const keep = BLOCK.has(tag) || INLINE.has(tag);
  const frag = doc.createDocumentFragment();
  el.childNodes.forEach((c) => {
    const x = cleanNode(c, doc);
    if (x) frag.appendChild(x);
  });
  if (!keep) {
    // Үл мэдэгдэх тэмдэглэгээ (a, section…) — дотор нь байгаа бичгийг л үлдээнэ
    return frag;
  }
  const out = doc.createElement(tag === "FONT" ? "span" : tag);
  if (tag === "TD" || tag === "TH") {
    for (const a of ["colspan", "rowspan"]) {
      const n = Number(el.getAttribute(a));
      if (Number.isInteger(n) && n > 1 && n <= 50) out.setAttribute(a, String(n));
    }
  }
  const style = cleanStyle(el.style, tag);
  const parts = style ? [style] : [];
  if (tag === "FONT") {
    const color = el.getAttribute("color");
    if (color && SAFE_VALUE.test(color)) parts.push(`color: ${color}`);
  }
  const align = el.getAttribute("align");
  if (align && /^(left|right|center|justify)$/i.test(align)) parts.push(`text-align: ${align}`);
  if (parts.length) out.setAttribute("style", parts.join("; "));
  out.appendChild(frag);
  return out;
}

export function sanitizeHtml(html: string): string {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const target = document.implementation.createHTMLDocument("");
  const box = target.createElement("div");
  doc.body.childNodes.forEach((c) => {
    const x = cleanNode(c, target);
    if (x) box.appendChild(x);
  });
  return box.innerHTML;
}

/** Хайлт, түүхэнд: HTML-ээс энгийн бичиг (мөрөөр) */
export function htmlToText(html: string): string {
  return html
    .replace(/<(br|hr)\s*\/?>/gi, "\n")
    .replace(/<\/t[dh]>/gi, " ")
    .replace(/<\/tr>/gi, "\n")
    .replace(/<\/(p|div|h1|h2|h3|li|blockquote)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Хуудасны гарчиг: эхний хоосон биш мөр */
export function docTitle(html: string): string {
  return htmlToText(html).split("\n").find((l) => l.trim())?.trim() ?? "";
}
