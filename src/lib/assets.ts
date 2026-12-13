/**
 * Word хуудсанд оруулсан зургууд.
 * HTML-д зөвхөн `<img data-asset="id">` хадгалагдана; зургийн өгөгдөл (data URL) энд.
 * Ингэснээр түүх, буцаалт хөнгөн байж, нэг зураг олон хувилбарт давхардахгүй.
 */

export type Assets = Record<string, string>;

/** Зөвшөөрөх зургийн төрөл (data URL) */
const DATA_URL = /^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i;
/** Хадгалах дээд өргөн, өндөр (px) — том зургийг багасгана */
export const MAX_IMAGE_SIDE = 1600;

export function sanitizeAssets(raw: unknown): Assets {
  const out: Assets = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (/^[a-z0-9-]{4,40}$/i.test(id) && typeof v === "string" && DATA_URL.test(v)) out[id] = v;
  }
  return out;
}

/** Бичвэр (HTML, JSON) доторх зургийн дугаарууд */
export function assetRefs(text: string): Set<string> {
  const out = new Set<string>();
  const re = /data-asset=\\?"([a-z0-9-]{4,40})\\?"/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.add(m[1]);
  return out;
}

/** Хаана ч ашиглагдаагүй зургуудыг хасна (board, folder, түүх бүгдийг шалгана) */
export function pruneAssets(assets: Assets, ...sources: unknown[]): Assets {
  const refs = new Set<string>();
  for (const s of sources) assetRefs(JSON.stringify(s ?? null)).forEach((id) => refs.add(id));
  let changed = false;
  const out: Assets = {};
  for (const [id, v] of Object.entries(assets)) {
    if (refs.has(id)) out[id] = v;
    else changed = true;
  }
  return changed ? out : assets;
}

export const newAssetId = () => `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

/** Зургийн файлыг уншаад хэт томыг багасгана: PNG → PNG (тунгалаг хэвээр), бусад → JPEG */
export async function imageToDataUrl(file: Blob): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Зургийг уншиж чадсангүй"));
      i.src = url;
    });
    const k = Math.min(1, MAX_IMAGE_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * k));
    const h = Math.max(1, Math.round(img.naturalHeight * k));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas алга");
    const png = file.type === "image/png" || file.type === "image/gif";
    if (!png) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
    return png ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", 0.86);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** data URL → blob: холбоос (нэг удаа). Засварлагчид урт data URL байлгахгүй — түүх хөнгөн */
const blobUrls = new Map<string, { data: string; url: string }>();
export function srcFor(id: string, data: string): string {
  const hit = blobUrls.get(id);
  if (hit && hit.data === data) return hit.url;
  try {
    const m = /^data:([^;]+);base64,(.*)$/.exec(data);
    if (!m) return data;
    const bin = atob(m[2]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: m[1] }));
    blobUrls.set(id, { data, url });
    return url;
  } catch {
    return data;
  }
}

/** Хуудасны бичих хэсэгт зургуудын src-ийг тавина (blob: эсвэл data:) */
export function resolveImages(root: HTMLElement, assets: Assets, onLoad?: () => void, inline = false) {
  root.querySelectorAll<HTMLImageElement>("img[data-asset]").forEach((img) => {
    const id = img.dataset.asset ?? "";
    const data = assets[id];
    const src = data && !inline ? srcFor(id, data) : data;
    if (!src) {
      img.classList.add("missing");
      return;
    }
    img.classList.remove("missing");
    if (img.getAttribute("src") !== src) {
      if (onLoad) img.addEventListener("load", onLoad, { once: true });
      img.setAttribute("src", src);
    }
  });
}
