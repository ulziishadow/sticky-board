/**
 * Word шиг хуудаслалт: нэг бичих хэсгийг (contentEditable) олон A4 хуудсанд хуваана.
 * Хуудасны доод захаас хальсан мөр (догол, гарчиг, жагсаалтын мөр, хүснэгт, зураг)-ийг
 * дараагийн хуудасны эхэнд түлхэнэ (margin-top). Энэ түлхэлт хадгалагдахгүй —
 * sanitizeHtml нь margin-ийг хасдаг тул зөвхөн харагдацад үйлчилнэ.
 */

export interface PageGeom {
  /** Нэг хуудасны өндөр */
  pageH: number;
  /** Хуудас хоорондын зай */
  gap: number;
  /** Дээд, доод зах */
  margin: number;
}

/** Хуваах нэгжүүд: жагсаалтыг мөр мөрөөр нь, бусдыг бүтнээр */
function units(root: HTMLElement): HTMLElement[] {
  const out: HTMLElement[] = [];
  const walk = (el: HTMLElement) => {
    for (const c of Array.from(el.children) as HTMLElement[]) {
      if (c.tagName === "UL" || c.tagName === "OL") walk(c);
      else out.push(c);
    }
  };
  walk(root);
  return out;
}

/** root доторх босоо байрлал (transform/zoom-оос үл хамаарна) */
function offsetIn(el: HTMLElement, root: HTMLElement): number {
  let y = 0;
  let n: HTMLElement | null = el;
  while (n && n !== root) {
    y += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  return y;
}

/** Өмнөх түлхэлтүүдийг арилгана */
export function clearPagination(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>("[data-push]").forEach((el) => {
    el.style.removeProperty("margin-top");
    el.removeAttribute("data-push");
    if (!el.getAttribute("style")) el.removeAttribute("style");
  });
}

/**
 * Хуудаслаад хэдэн хуудас болсныг буцаана.
 * root нь `position: relative` бөгөөд эхний хуудасны дээд захаас `margin`-ий доор байрлана.
 */
export function paginate(root: HTMLElement, g: PageGeom): number {
  clearPagination(root);
  const stride = g.pageH + g.gap;
  const inner = g.pageH - 2 * g.margin;
  let bottom = g.margin;
  for (const el of units(root)) {
    for (let i = 0; i < 3; i++) {
      const top = offsetIn(el, root) + g.margin;
      const h = el.offsetHeight;
      const p = Math.max(0, Math.floor(top / stride));
      const pageTop = p * stride + g.margin;
      const pageBottom = p * stride + g.pageH - g.margin;
      let target: number | null = null;
      if (top < pageTop - 0.5) target = pageTop;
      else if (top >= pageBottom - 0.5) target = pageTop + stride;
      else if (top + h > pageBottom + 0.5 && h <= inner && top > pageTop + 0.5) target = pageTop + stride;
      if (target === null) break;
      const cur = parseFloat(getComputedStyle(el).marginTop) || 0;
      el.style.marginTop = `${Math.max(0, cur + target - top)}px`;
      el.setAttribute("data-push", "");
    }
  }
  // Сүүлийн мөрийн доод зах
  for (const el of units(root)) bottom = Math.max(bottom, offsetIn(el, root) + el.offsetHeight + g.margin);
  return Math.max(1, Math.ceil((bottom + g.margin - 0.5) / stride));
}
