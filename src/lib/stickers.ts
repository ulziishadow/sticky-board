/**
 * Board дээр наах sticker-ууд. Бүгд 100×100 хэмжээтэй SVG зураг (апп дотор зурсан, гадны зураг биш).
 * Цагаан хүрээ (наалт шиг) нь SVG шүүлтүүрээр (#sb-diecut) нэмэгдэнэ.
 */

export interface StickerDef {
  id: string;
  name: string;
  /** viewBox="0 0 100 100" доторх SVG */
  svg: string;
}

export interface StickerPack {
  id: string;
  name: string;
  items: StickerDef[];
}

export const STICKER_MIN = 40;
export const STICKER_MAX = 480;
export const STICKER_DEFAULT = 128;

/** n хошуут од (points) */
function star(cx: number, cy: number, R: number, r: number, n = 5, turn = -90): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = ((turn + (i * 180) / n) * Math.PI) / 180;
    const rad = i % 2 ? r : R;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(" ");
}

/** Төвөөс цацарсан шугамууд (салют, гэрэл) */
function burst(cx: number, cy: number, r1: number, r2: number, n: number, colors: string[], width: number, dot = 0, turn = 0): string {
  let out = "";
  for (let i = 0; i < n; i++) {
    const a = ((turn + (i * 360) / n) * Math.PI) / 180;
    const c = colors[i % colors.length];
    const x1 = cx + r1 * Math.cos(a);
    const y1 = cy + r1 * Math.sin(a);
    const x2 = cx + r2 * Math.cos(a);
    const y2 = cy + r2 * Math.sin(a);
    out += `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${c}" stroke-width="${width}" stroke-linecap="round"/>`;
    if (dot) out += `<circle cx="${(cx + (r2 + dot * 2) * Math.cos(a)).toFixed(1)}" cy="${(cy + (r2 + dot * 2) * Math.sin(a)).toFixed(1)}" r="${dot}" fill="${c}"/>`;
  }
  return out;
}

const FONT = `font-family="-apple-system, 'SF Pro Rounded', 'Helvetica Neue', Arial, sans-serif"`;

/* ---------- Аялал ---------- */

const travel: StickerDef[] = [
  {
    id: "plane",
    name: "Онгоц",
    svg: `<g transform="rotate(-24 50 50)">
<path d="M44 46L60 46L44 14L36 14Z" fill="#3b82f6"/>
<path d="M16 46L25 46L18 30L12 30Z" fill="#3b82f6"/>
<path d="M10 52Q12 43 24 43L76 43Q91 43 94 52Q91 61 76 61L24 61Q12 61 10 52Z" fill="#f8fafc"/>
<path d="M10 52Q12 61 24 61L76 61Q91 61 94 52Z" fill="#dbe3ee"/>
<path d="M80 45Q89 46 92 51L80 51Z" fill="#60a5fa"/>
<g fill="#60a5fa"><circle cx="33" cy="49" r="2.4"/><circle cx="41" cy="49" r="2.4"/><circle cx="49" cy="49" r="2.4"/><circle cx="57" cy="49" r="2.4"/><circle cx="65" cy="49" r="2.4"/></g>
<rect x="20" y="54" width="58" height="2.6" rx="1.3" fill="#ef4444"/>
<path d="M44 58L60 58L46 88L37 88Z" fill="#2563eb"/>
</g>`,
  },
  {
    id: "suitcase",
    name: "Чемодан",
    svg: `<rect x="37" y="12" width="26" height="16" rx="6" fill="none" stroke="#78350f" stroke-width="5"/>
<rect x="14" y="24" width="72" height="60" rx="10" fill="#f59e0b"/>
<path d="M14 70H86V74A10 10 0 0 1 76 84H24A10 10 0 0 1 14 74Z" fill="#d97706"/>
<rect x="28" y="24" width="8" height="60" fill="#b45309"/><rect x="64" y="24" width="8" height="60" fill="#b45309"/>
<circle cx="50" cy="46" r="10" fill="#fff"/><circle cx="50" cy="46" r="6" fill="#38bdf8"/>
<rect x="40" y="62" width="20" height="8" rx="2" fill="#fef3c7" transform="rotate(-8 50 66)"/>
<circle cx="26" cy="88" r="4.5" fill="#3f3f46"/><circle cx="74" cy="88" r="4.5" fill="#3f3f46"/>`,
  },
  {
    id: "pin",
    name: "Байршил",
    svg: `<ellipse cx="50" cy="91" rx="14" ry="4" fill="#94a3b8"/>
<path d="M50 90C50 90 20 60 20 39A30 30 0 0 1 80 39C80 60 50 90 50 90Z" fill="#ef4444"/>
<path d="M50 9A30 30 0 0 1 80 39C80 60 50 90 50 90Z" fill="#dc2626"/>
<circle cx="50" cy="39" r="12" fill="#fff"/>
<path d="M33 27A20 20 0 0 1 44 17" fill="none" stroke="#fca5a5" stroke-width="4" stroke-linecap="round"/>`,
  },
  {
    id: "camera",
    name: "Камер",
    svg: `<path d="M33 30L40 19H60L67 30Z" fill="#475569"/>
<rect x="10" y="28" width="80" height="56" rx="11" fill="#334155"/>
<rect x="10" y="44" width="80" height="24" fill="#d6b88a"/>
<circle cx="50" cy="56" r="20" fill="#1e293b"/><circle cx="50" cy="56" r="14.5" fill="#0f172a"/>
<circle cx="50" cy="56" r="9" fill="#38bdf8"/><circle cx="46" cy="52" r="3.2" fill="#e0f2fe"/>
<rect x="70" y="33" width="12" height="6" rx="2.5" fill="#fde047"/>
<rect x="18" y="23" width="11" height="6" rx="2.5" fill="#ef4444"/>`,
  },
  {
    id: "passport",
    name: "Паспорт",
    svg: `<rect x="24" y="12" width="56" height="80" rx="7" fill="#172554" transform="rotate(6 52 52)"/>
<rect x="20" y="8" width="56" height="80" rx="7" fill="#1e3a8a"/>
<rect x="20" y="8" width="9" height="80" rx="4" fill="#1e40af"/>
<g fill="none" stroke="#fbbf24" stroke-width="2.4"><circle cx="52" cy="42" r="14"/><ellipse cx="52" cy="42" rx="6" ry="14"/><path d="M38 42H66M40 35H64M40 49H64"/></g>
<text x="52" y="73" text-anchor="middle" font-size="8.5" font-weight="800" fill="#fbbf24" textLength="38" lengthAdjust="spacingAndGlyphs" ${FONT}>ПАСПОРТ</text>`,
  },
  {
    id: "ticket",
    name: "Тасалбар",
    svg: `<g transform="rotate(-12 50 50)">
<path d="M8 30H92V42A8 8 0 0 0 92 58V70H8V58A8 8 0 0 0 8 42Z" fill="#fb7185"/>
<path d="M8 62H92V70H8Z" fill="#f43f5e"/>
<path d="M68 32V68" stroke="#fff" stroke-width="2" stroke-dasharray="3.5 3"/>
<text x="38" y="48" text-anchor="middle" font-size="9" font-weight="800" fill="#fff" textLength="44" lengthAdjust="spacingAndGlyphs" ${FONT}>ТАСАЛБАР</text>
<text x="38" y="59" text-anchor="middle" font-size="7" font-weight="700" fill="#ffe4e6" textLength="40" lengthAdjust="spacingAndGlyphs" ${FONT}>УБ → ДЭЛХИЙ</text>
<text x="79" y="54" text-anchor="middle" font-size="9" font-weight="800" fill="#fff" textLength="16" lengthAdjust="spacingAndGlyphs" ${FONT}>A12</text>
</g>`,
  },
  {
    id: "mountain",
    name: "Уул",
    svg: `<circle cx="76" cy="24" r="11" fill="#fbbf24"/>
<path d="M4 84L36 24L36 84Z" fill="#94a3b8"/><path d="M36 24L68 84L36 84Z" fill="#64748b"/>
<path d="M36 24L27 41L32 38L36 43L40 38L45 41Z" fill="#fff"/>
<path d="M38 84L68 42L68 84Z" fill="#a7b4c6"/><path d="M68 42L98 84L68 84Z" fill="#475569"/>
<path d="M68 42L61 52L65 50L68 54L71 50L75 52Z" fill="#fff"/>
<rect x="2" y="80" width="96" height="8" rx="4" fill="#4ade80"/>`,
  },
  {
    id: "ger",
    name: "Гэр",
    svg: `<ellipse cx="50" cy="85" rx="42" ry="5" fill="#86efac"/>
<rect x="17" y="50" width="66" height="34" rx="3" fill="#fafaf9"/>
<rect x="17" y="52" width="66" height="5" fill="#dc2626"/>
<path d="M17 66H83M17 76H83" stroke="#d6d3d1" stroke-width="2"/>
<path d="M11 53Q50 14 89 53Z" fill="#f5f5f4"/>
<path d="M16 50Q50 18 84 50" fill="none" stroke="#2563eb" stroke-width="3"/>
<path d="M11 53Q50 14 89 53" fill="none" stroke="#a8a29e" stroke-width="2.4"/>
<path d="M42 29Q50 24 58 29L56 24Q50 21 44 24Z" fill="#b91c1c"/>
<rect x="60" y="16" width="5" height="14" rx="1" fill="#57534e"/>
<circle cx="66" cy="11" r="3" fill="#e7e5e4"/><circle cx="71" cy="6" r="2.2" fill="#e7e5e4"/>
<rect x="41" y="60" width="18" height="24" rx="2" fill="#f97316"/>
<rect x="44" y="63" width="12" height="8" rx="1" fill="none" stroke="#fde68a" stroke-width="1.4"/>
<path d="M50 72V82" stroke="#c2410c" stroke-width="1.6"/>`,
  },
];

/* ---------- Шинэ жилийн бэлэг ---------- */

const gifts: StickerDef[] = [
  {
    id: "gift-red",
    name: "Бэлэг",
    svg: `<rect x="16" y="42" width="68" height="46" rx="5" fill="#ef4444"/>
<rect x="16" y="46" width="68" height="5" fill="#dc2626"/>
<rect x="11" y="31" width="78" height="15" rx="5" fill="#f87171"/>
<rect x="44.5" y="31" width="11" height="57" fill="#fbbf24"/>
<path d="M50 31C37 12 19 19 30 29C35 33 43 33 50 31Z" fill="#fbbf24"/>
<path d="M50 31C63 12 81 19 70 29C65 33 57 33 50 31Z" fill="#f59e0b"/>
<circle cx="50" cy="30" r="5" fill="#d97706"/>`,
  },
  {
    id: "gift-green",
    name: "Бэлгийн хайрцаг",
    svg: `<rect x="22" y="38" width="56" height="52" rx="5" fill="#16a34a"/>
<g fill="#bbf7d0"><circle cx="32" cy="50" r="3.2"/><circle cx="68" cy="52" r="3.2"/><circle cx="33" cy="79" r="3.2"/><circle cx="66" cy="82" r="3.2"/><circle cx="40" cy="64" r="2.4"/><circle cx="61" cy="72" r="2.4"/></g>
<rect x="18" y="29" width="64" height="13" rx="4" fill="#22c55e"/>
<rect x="22" y="58" width="56" height="9" fill="#ef4444"/>
<rect x="45.5" y="29" width="9" height="61" fill="#ef4444"/>
<path d="M50 29C43 9 27 13 34 24C38 30 45 30 50 29Z" fill="#ef4444"/>
<path d="M50 29C57 9 73 13 66 24C62 30 55 30 50 29Z" fill="#dc2626"/>`,
  },
  {
    id: "gift-tag",
    name: "Шошго «Танд»",
    svg: `<g transform="rotate(-14 50 50)">
<path d="M22 50C9 40 8 22 20 14" fill="none" stroke="#a16207" stroke-width="2.6" stroke-linecap="round"/>
<path d="M30 30H86A4 4 0 0 1 90 34V66A4 4 0 0 1 86 70H30L14 50Z" fill="#fef3c7"/>
<path d="M33 34H86V66H33L20 50Z" fill="none" stroke="#f59e0b" stroke-width="1.6" stroke-dasharray="3 2.4"/>
<circle cx="25" cy="50" r="4" fill="#fff" stroke="#d97706" stroke-width="2"/>
<text x="59" y="56" text-anchor="middle" font-size="16" font-weight="800" fill="#b91c1c" textLength="38" lengthAdjust="spacingAndGlyphs" ${FONT}>Танд</text>
</g>`,
  },
  {
    id: "bow",
    name: "Нум",
    svg: `<path d="M46 52L28 88L37 84L42 93L51 55Z" fill="#db2777"/>
<path d="M54 52L72 88L63 84L58 93L49 55Z" fill="#be185d"/>
<path d="M50 50C30 20 6 28 12 46C16 59 37 57 50 50Z" fill="#ec4899"/>
<path d="M50 50C70 20 94 28 88 46C84 59 63 57 50 50Z" fill="#db2777"/>
<path d="M46 47C33 33 21 34 21 43" fill="none" stroke="#f9a8d4" stroke-width="3.5" stroke-linecap="round"/>
<rect x="42" y="41" width="16" height="18" rx="6" fill="#f472b6"/>`,
  },
  {
    id: "stocking",
    name: "Оймс",
    svg: `<path d="M33 24H65V56L77 64C89 72 84 92 68 89L40 83C29 81 28 70 33 63Z" fill="#dc2626"/>
<path d="M65 56L77 64C89 72 84 92 68 89L60 87C72 86 76 74 67 68L58 62Z" fill="#b91c1c"/>
<path d="M33 41H65" stroke="#16a34a" stroke-width="5"/>
<polygon points="${star(48, 64, 7, 3)}" fill="#fde047"/>
<path d="M68 89C84 92 89 72 77 64L72 69C79 75 76 84 66 86Z" fill="#f8fafc"/>
<rect x="28" y="11" width="42" height="17" rx="6" fill="#f8fafc"/>
<path d="M30 24H68" stroke="#e2e8f0" stroke-width="3"/>`,
  },
  {
    id: "candy",
    name: "Чихэр таяг",
    svg: `<path d="M38 90V36A15 15 0 0 1 68 36V44" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round"/>
<path d="M38 90V36A15 15 0 0 1 68 36V44" fill="none" stroke="#ef4444" stroke-width="13" stroke-dasharray="6.5 6.5"/>
<path d="M33 52C26 46 22 54 28 58M33 52C40 46 44 54 38 58" fill="none" stroke="#16a34a" stroke-width="3.5" stroke-linecap="round"/>
<circle cx="33" cy="54" r="3" fill="#15803d"/>`,
  },
  {
    id: "wishlist",
    name: "Хүслийн жагсаалт",
    svg: `<rect x="24" y="12" width="56" height="80" rx="6" fill="#fde68a" transform="rotate(5 52 52)"/>
<rect x="20" y="8" width="56" height="80" rx="6" fill="#fffbeb"/>
<path d="M20 14A6 6 0 0 1 26 8H70A6 6 0 0 1 76 14V24H20Z" fill="#ef4444"/>
<text x="48" y="20.5" text-anchor="middle" font-size="9" font-weight="800" fill="#fff" textLength="34" lengthAdjust="spacingAndGlyphs" ${FONT}>Хүсэл ★</text>
<g fill="none" stroke-width="2.4" stroke-linecap="round">
<rect x="28" y="33" width="8" height="8" rx="2" stroke="#a8a29e"/><path d="M41 37H68" stroke="#d6d3d1"/>
<rect x="28" y="49" width="8" height="8" rx="2" stroke="#a8a29e"/><path d="M41 53H64" stroke="#d6d3d1"/>
<rect x="28" y="65" width="8" height="8" rx="2" stroke="#a8a29e"/><path d="M41 69H66" stroke="#d6d3d1"/>
<path d="M29 37L32 40L38 31M29 53L32 56L38 47" stroke="#16a34a" stroke-width="3"/></g>`,
  },
  {
    id: "letter",
    name: "Захидал",
    svg: `<rect x="10" y="26" width="80" height="54" rx="6" fill="#f8fafc"/>
<path d="M10 74L40 50M90 74L60 50" stroke="#e2e8f0" stroke-width="3"/>
<path d="M10 32A6 6 0 0 1 16 26H84A6 6 0 0 1 90 32L56 56Q50 60 44 56Z" fill="#e2e8f0"/>
<path d="M10 32L44 56Q50 60 56 56L90 32" fill="none" stroke="#cbd5e1" stroke-width="2"/>
<path d="M50 66C50 66 38 58 38 51C38 46 44 44 50 49C56 44 62 46 62 51C62 58 50 66 50 66Z" fill="#ef4444"/>
<rect x="70" y="32" width="12" height="14" rx="1.5" fill="#fbbf24"/><rect x="72.5" y="34.5" width="7" height="9" fill="#f59e0b"/>`,
  },
];

/* ---------- Шинэ жилийн баяр ---------- */

const party: StickerDef[] = [
  {
    id: "tree",
    name: "Гацуур",
    svg: `<rect x="44" y="78" width="12" height="13" rx="2" fill="#92400e"/>
<path d="M50 14L74 46H63L81 66H66L86 82H14L34 66H19L37 46H26Z" fill="#16a34a"/>
<path d="M50 14L74 46H63L81 66H66L86 82H50Z" fill="#15803d"/>
<path d="M34 50Q50 60 66 49M28 70Q50 80 72 69" fill="none" stroke="#fbbf24" stroke-width="2.4" stroke-linecap="round"/>
<circle cx="42" cy="40" r="3.6" fill="#ef4444"/><circle cx="58" cy="57" r="3.6" fill="#3b82f6"/><circle cx="38" cy="62" r="3.6" fill="#f472b6"/>
<circle cx="64" cy="76" r="3.6" fill="#ef4444"/><circle cx="34" cy="78" r="3.6" fill="#fbbf24"/><circle cx="56" cy="38" r="3" fill="#fbbf24"/>
<polygon points="${star(50, 13, 11, 4.6)}" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.5" stroke-linejoin="round"/>`,
  },
  {
    id: "santa-hat",
    name: "Өвлийн өвгөний малгай",
    svg: `<path d="M16 76C20 42 44 16 70 22C81 25 86 37 83 50C77 42 71 41 67 47C62 55 72 66 80 76Z" fill="#dc2626"/>
<path d="M70 22C81 25 86 37 83 50C77 42 71 41 67 47C62 55 72 66 80 76H62C56 62 58 40 70 22Z" fill="#b91c1c"/>
<rect x="9" y="68" width="78" height="18" rx="9" fill="#f8fafc"/>
<path d="M17 80H79" stroke="#e2e8f0" stroke-width="3" stroke-linecap="round"/>
<circle cx="84" cy="53" r="10" fill="#f8fafc"/><circle cx="87" cy="56" r="5" fill="#e2e8f0"/>`,
  },
  {
    id: "snowflake",
    name: "Цасан ширхэг",
    svg: `<g stroke="#38bdf8" stroke-width="5.5" stroke-linecap="round" fill="none">${[0, 60, 120, 180, 240, 300]
      .map((a) => `<path transform="rotate(${a} 50 50)" d="M50 50V12M50 25L41 16M50 25L59 16M50 38L43 31M50 38L57 31"/>`)
      .join("")}</g>
<circle cx="50" cy="50" r="7" fill="#7dd3fc"/>`,
  },
  {
    id: "snowman",
    name: "Цасан хүн",
    svg: `<path d="M31 63L13 52M19 56L15 47" stroke="#78350f" stroke-width="3.2" stroke-linecap="round"/>
<path d="M69 63L87 52M81 56L85 47" stroke="#78350f" stroke-width="3.2" stroke-linecap="round"/>
<circle cx="50" cy="69" r="22" fill="#f8fafc"/><path d="M62 51A22 22 0 0 1 55 90A24 24 0 0 0 62 51Z" fill="#e2e8f0"/>
<circle cx="50" cy="37" r="15" fill="#f8fafc"/><path d="M58 25A15 15 0 0 1 55 51A17 17 0 0 0 58 25Z" fill="#e2e8f0"/>
<rect x="38" y="10" width="24" height="15" rx="2" fill="#1f2937"/><rect x="33" y="23" width="34" height="5" rx="2.5" fill="#1f2937"/>
<rect x="38" y="18" width="24" height="3.5" fill="#dc2626"/>
<circle cx="45" cy="35" r="2.2" fill="#1f2937"/><circle cx="55" cy="35" r="2.2" fill="#1f2937"/>
<path d="M50 39L65 42L50 43.5Z" fill="#f97316"/>
<path d="M35 48Q50 55 65 48L65 54Q50 61 35 54Z" fill="#dc2626"/><path d="M57 53L60 68L66 66L63 52Z" fill="#b91c1c"/>
<circle cx="50" cy="65" r="2.6" fill="#1f2937"/><circle cx="50" cy="75" r="2.6" fill="#1f2937"/>`,
  },
  {
    id: "ornament",
    name: "Чимэглэл",
    svg: `<circle cx="50" cy="11" r="4.5" fill="none" stroke="#d97706" stroke-width="2.4"/>
<rect x="42" y="15" width="16" height="10" rx="2.5" fill="#fbbf24"/>
<circle cx="50" cy="58" r="34" fill="#2563eb"/>
<path d="M50 24A34 34 0 0 1 50 92A40 40 0 0 0 50 24Z" fill="#1d4ed8"/>
<path d="M17 52Q50 64 83 52L84 61Q50 73 16 61Z" fill="#fbbf24"/>
<g fill="#bfdbfe"><circle cx="30" cy="76" r="2.6"/><circle cx="44" cy="82" r="2.6"/><circle cx="60" cy="81" r="2.6"/><circle cx="72" cy="74" r="2.6"/></g>
<ellipse cx="37" cy="40" rx="8.5" ry="5" fill="#fff" opacity="0.5" transform="rotate(-32 37 40)"/>`,
  },
  {
    id: "glasses",
    name: "Хундага",
    svg: `<polygon points="${star(50, 13, 8, 3.2, 4, -90)}" fill="#fbbf24"/>
<g transform="rotate(-16 36 86)">
<path d="M27 18H45L43 48Q36 58 29 48Z" fill="#e0f2fe"/><path d="M28 30H44L43 48Q36 58 29 48Z" fill="#fcd34d"/>
<circle cx="35" cy="40" r="1.6" fill="#fff"/><circle cx="39" cy="34" r="1.2" fill="#fff"/>
<rect x="34.5" y="54" width="3" height="27" fill="#bae6fd"/><ellipse cx="36" cy="83" rx="10" ry="3.2" fill="#bae6fd"/>
</g>
<g transform="rotate(16 64 86)">
<path d="M55 18H73L71 48Q64 58 57 48Z" fill="#e0f2fe"/><path d="M56 30H72L71 48Q64 58 57 48Z" fill="#fcd34d"/>
<circle cx="63" cy="42" r="1.6" fill="#fff"/><circle cx="66" cy="35" r="1.2" fill="#fff"/>
<rect x="62.5" y="54" width="3" height="27" fill="#bae6fd"/><ellipse cx="64" cy="83" rx="10" ry="3.2" fill="#bae6fd"/>
</g>
<path d="M44 11L41 5M56 11L59 5M50 4V0" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" transform="translate(0 2)"/>`,
  },
  {
    id: "fireworks",
    name: "Салют",
    svg: `<circle cx="50" cy="50" r="40" fill="#1e1b4b"/>
<g>${burst(42, 44, 7, 22, 12, ["#f472b6", "#fbbf24", "#60a5fa", "#4ade80"], 3.4, 2.2)}</g>
<g>${burst(70, 68, 4, 11, 10, ["#fde047", "#fb923c"], 2.4, 1.4, 18)}</g>
<g fill="#fef9c3"><circle cx="24" cy="74" r="1.6"/><circle cx="74" cy="28" r="1.6"/><circle cx="30" cy="22" r="1.2"/></g>`,
  },
  {
    id: "new-year",
    name: "Шинэ оны мэнд",
    svg: `<path d="M4 48L16 48L12 58L16 68L4 68Z" fill="#b91c1c"/><path d="M96 48L84 48L88 58L84 68L96 68Z" fill="#b91c1c"/>
<path d="M12 40H88V66H12Z" fill="#dc2626"/>
<path d="M12 66L18 72V66ZM88 66L82 72V66Z" fill="#7f1d1d"/>
<text x="50" y="57.5" text-anchor="middle" font-size="12" font-weight="800" fill="#fff" textLength="68" lengthAdjust="spacingAndGlyphs" ${FONT}>Шинэ оны мэнд!</text>
<polygon points="${star(26, 28, 7, 3)}" fill="#fbbf24"/><polygon points="${star(74, 26, 6, 2.6)}" fill="#fbbf24"/><polygon points="${star(50, 22, 9, 3.8)}" fill="#fde047"/>
<g fill="#fbbf24"><circle cx="38" cy="80" r="2"/><circle cx="62" cy="82" r="2"/><circle cx="50" cy="86" r="1.6"/></g>`,
  },
];

/* ---------- Тэмдэг ---------- */

const marks: StickerDef[] = [
  {
    id: "heart",
    name: "Зүрх",
    svg: `<path d="M50 88C50 88 10 62 10 36C10 20 22 12 33 12C41 12 47 17 50 23C53 17 59 12 67 12C78 12 90 20 90 36C90 62 50 88 50 88Z" fill="#ef4444"/>
<path d="M67 12C78 12 90 20 90 36C90 62 50 88 50 88C60 76 80 58 80 38C80 26 74 16 67 12Z" fill="#dc2626"/>
<path d="M22 30C23 24 28 21 33 21" fill="none" stroke="#fecaca" stroke-width="5" stroke-linecap="round"/>`,
  },
  {
    id: "star",
    name: "Од",
    svg: `<polygon points="${star(50, 53, 42, 18)}" fill="#fbbf24" stroke="#fbbf24" stroke-width="6" stroke-linejoin="round"/>
<path d="M50 20L57 39" stroke="#fde68a" stroke-width="4" stroke-linecap="round"/>
<circle cx="43" cy="56" r="2.8" fill="#78350f"/><circle cx="57" cy="56" r="2.8" fill="#78350f"/>
<path d="M45 64Q50 68 55 64" fill="none" stroke="#78350f" stroke-width="2.4" stroke-linecap="round"/>`,
  },
  {
    id: "check",
    name: "Болсон",
    svg: `<circle cx="50" cy="50" r="40" fill="#22c55e"/>
<path d="M50 10A40 40 0 0 1 50 90A46 46 0 0 0 50 10Z" fill="#16a34a"/>
<path d="M30 51L44 65L71 36" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  {
    id: "warning",
    name: "Анхаар",
    svg: `<path d="M50 12L90 82H10Z" fill="#facc15" stroke="#facc15" stroke-width="10" stroke-linejoin="round"/>
<path d="M50 12L90 82H50Z" fill="#eab308" stroke="#eab308" stroke-width="10" stroke-linejoin="round"/>
<rect x="45" y="36" width="10" height="27" rx="5" fill="#1f2937"/><circle cx="50" cy="72" r="5.5" fill="#1f2937"/>`,
  },
  {
    id: "idea",
    name: "Санаа",
    svg: `<g>${burst(50, 40, 34, 42, 7, ["#fbbf24"], 4, 0, 200)}</g>
<path d="M50 14A24 24 0 0 1 64 57C61 60 60 63 60 68H40C40 63 39 60 36 57A24 24 0 0 1 50 14Z" fill="#fde047"/>
<path d="M50 14A24 24 0 0 1 64 57C61 60 60 63 60 68H52C53 60 70 44 58 22Z" fill="#facc15"/>
<path d="M45 66V52L50 46L55 52V66" fill="none" stroke="#f59e0b" stroke-width="2.4" stroke-linejoin="round"/>
<rect x="39" y="68" width="22" height="7" rx="2" fill="#94a3b8"/><rect x="40" y="75" width="20" height="7" rx="2" fill="#64748b"/>
<rect x="44" y="82" width="12" height="5" rx="2.5" fill="#475569"/>
<path d="M40 28A14 14 0 0 1 48 22" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>`,
  },
  {
    id: "fire",
    name: "Яаралтай",
    svg: `<path d="M50 92C30 92 18 78 18 62C18 44 32 36 34 18C44 26 46 34 46 40C52 32 54 24 52 10C70 22 82 40 82 60C82 78 70 92 50 92Z" fill="#f97316"/>
<path d="M50 92C38 92 30 84 30 73C30 62 40 56 42 46C47 52 48 58 48 62C53 58 56 52 56 46C66 54 70 64 70 72C70 84 62 92 50 92Z" fill="#facc15"/>
<path d="M50 92C44 92 40 87 40 82C40 76 46 72 48 66C53 72 60 76 60 82C60 87 56 92 50 92Z" fill="#fef9c3"/>`,
  },
  {
    id: "pushpin",
    name: "Хадаас",
    svg: `<path d="M48 58L30 88" stroke="#94a3b8" stroke-width="4.5" stroke-linecap="round"/>
<g transform="rotate(30 56 40)">
<rect x="40" y="46" width="32" height="10" rx="5" fill="#b91c1c"/>
<path d="M46 20H66L63 46H49Z" fill="#ef4444"/>
<rect x="42" y="10" width="28" height="12" rx="6" fill="#ef4444"/>
<path d="M58 22L57 44H63L66 22Z" fill="#dc2626"/>
<rect x="46" y="13" width="8" height="5" rx="2.5" fill="#fca5a5"/>
</g>`,
  },
  {
    id: "smile",
    name: "Инээмсэглэл",
    svg: `<circle cx="50" cy="50" r="40" fill="#fde047"/>
<path d="M50 10A40 40 0 0 1 50 90A46 46 0 0 0 50 10Z" fill="#facc15"/>
<ellipse cx="37" cy="41" rx="5" ry="7" fill="#1f2937"/><ellipse cx="63" cy="41" rx="5" ry="7" fill="#1f2937"/>
<path d="M29 57Q50 80 71 57" fill="none" stroke="#1f2937" stroke-width="6" stroke-linecap="round"/>
<ellipse cx="25" cy="58" rx="6" ry="4" fill="#fb923c" opacity="0.55"/><ellipse cx="75" cy="58" rx="6" ry="4" fill="#fb923c" opacity="0.55"/>`,
  },
];

export const STICKER_PACKS: StickerPack[] = [
  { id: "travel", name: "Аялал", items: travel },
  { id: "gifts", name: "Шинэ жилийн бэлэг", items: gifts },
  { id: "party", name: "Шинэ жилийн баяр", items: party },
  { id: "marks", name: "Тэмдэг", items: marks },
];

const BY_ID = new Map(STICKER_PACKS.flatMap((p) => p.items.map((s) => [s.id, s] as const)));

export const stickerDef = (id: string): StickerDef | undefined => BY_ID.get(id);
export const isStickerKind = (id: string) => BY_ID.has(id);
export const stickerName = (id: string) => BY_ID.get(id)?.name ?? "Sticker";
