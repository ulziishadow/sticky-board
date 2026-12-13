/**
 * Board дээр наах sticker-ууд. Бүгд 100×100 хэмжээтэй SVG зураг (апп дотор зурсан, гадны зураг биш).
 * Цагаан хүрээ (наалт шиг) нь зургийг зузаан цагаан зураасаар дахин зурж гарна (StickerArt).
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

/* ---------- Бэлэг (төрсөн өдөр, шинэ жилд хуваарилна) ---------- */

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

/* ---------- Шинэ жил ---------- */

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

/* ---------- Төрсөн өдөр ---------- */

const birthday: StickerDef[] = [
  {
    id: "cake",
    name: "Бялуу",
    svg: `<ellipse cx="50" cy="87" rx="42" ry="6" fill="#e2e8f0"/>
<rect x="14" y="56" width="72" height="31" rx="7" fill="#f9a8d4"/>
<path d="M60 56H79A7 7 0 0 1 86 63V80A7 7 0 0 1 79 87H60Z" fill="#f472b6"/>
<path d="M14 62Q14 56 20 56H80Q86 56 86 62V65Q82 71 78 65Q74 72 69 65Q65 71 60 65Q56 73 51 65Q47 71 42 65Q38 73 33 65Q29 71 24 65Q20 72 14 66Z" fill="#fff"/>
<g fill="#fde047"><circle cx="24" cy="78" r="2.4"/><circle cx="38" cy="80" r="2.4"/><circle cx="52" cy="78" r="2.4"/><circle cx="66" cy="80" r="2.4"/><circle cx="78" cy="77" r="2.4"/></g>
<rect x="27" y="36" width="46" height="23" rx="6" fill="#fbcfe8"/>
<path d="M27 42Q27 36 33 36H67Q73 36 73 42V44Q70 49 66 44Q62 50 58 44Q54 49 50 44Q46 50 42 44Q38 49 34 44Q30 50 27 45Z" fill="#fff"/>
<g><rect x="36" y="22" width="5" height="15" rx="1.5" fill="#60a5fa"/><rect x="47.5" y="20" width="5" height="17" rx="1.5" fill="#4ade80"/><rect x="59" y="22" width="5" height="15" rx="1.5" fill="#f87171"/></g>
<g><path d="M38.5 21C35 17 37 12 38.5 9C40 12 42 17 38.5 21Z" fill="#fb923c"/><path d="M50 19C46.5 15 48.5 10 50 7C51.5 10 53.5 15 50 19Z" fill="#fb923c"/><path d="M61.5 21C58 17 60 12 61.5 9C63 12 65 17 61.5 21Z" fill="#fb923c"/></g>
<g fill="#fde047"><circle cx="38.5" cy="17" r="1.8"/><circle cx="50" cy="15" r="1.8"/><circle cx="61.5" cy="17" r="1.8"/></g>`,
  },
  {
    id: "balloons",
    name: "Бөмбөлөг",
    svg: `<path d="M34 60Q38 78 50 93M66 56Q61 76 50 93M50 66Q47 80 50 93" fill="none" stroke="#94a3b8" stroke-width="1.8"/>
<ellipse cx="33" cy="37" rx="18" ry="22" fill="#ef4444"/><path d="M31 58H35L33 62Z" fill="#dc2626"/>
<ellipse cx="67" cy="33" rx="18" ry="22" fill="#3b82f6"/><path d="M65 54H69L67 58Z" fill="#2563eb"/>
<ellipse cx="50" cy="45" rx="17" ry="21" fill="#facc15"/><path d="M48 65H52L50 69Z" fill="#eab308"/>
<g fill="#fff" opacity="0.55"><ellipse cx="26" cy="28" rx="4" ry="7" transform="rotate(20 26 28)"/><ellipse cx="60" cy="24" rx="4" ry="7" transform="rotate(20 60 24)"/><ellipse cx="44" cy="37" rx="3.5" ry="6" transform="rotate(20 44 37)"/></g>`,
  },
  {
    id: "party-hat",
    name: "Баярын малгай",
    svg: `<path d="M50 12L80 84Q50 94 20 84Z" fill="#a855f7"/>
<path d="M41.1 33.4H58.9L62.9 43H37.1Z" fill="#facc15"/><path d="M32.3 54.6H67.7L71.9 64.6H28.1Z" fill="#facc15"/>
<g fill="#f9a8d4"><circle cx="50" cy="26" r="2.6"/><circle cx="44" cy="49" r="2.6"/><circle cx="57" cy="49" r="2.6"/><circle cx="40" cy="73" r="2.6"/><circle cx="60" cy="74" r="2.6"/></g>
<path d="M50 12L80 84Q66 89 50 90Z" fill="#000" opacity="0.12"/>
<path d="M18 83Q50 95 82 83Q85 89 79 92Q50 102 21 92Q15 89 18 83Z" fill="#f472b6"/>
<circle cx="50" cy="11" r="8" fill="#f472b6"/><circle cx="47" cy="8" r="2.5" fill="#fbcfe8"/>`,
  },
  {
    id: "popper",
    name: "Конфетти",
    svg: `<path d="M10 92L26 56L46 76Z" fill="#f59e0b"/>
<path d="M18 74L35 66L39 70L15 81Z" fill="#fde68a"/><path d="M13 86L42 73L44 75L11 90Z" fill="#fde68a" opacity="0.8"/>
<ellipse cx="36" cy="66" rx="5" ry="14" fill="#d97706" transform="rotate(45 36 66)"/>
<path d="M42 56C48 40 58 50 62 34S78 26 80 14" fill="none" stroke="#ec4899" stroke-width="3.2" stroke-linecap="round"/>
<path d="M48 66C60 60 64 70 76 62S88 60 92 52" fill="none" stroke="#3b82f6" stroke-width="3.2" stroke-linecap="round"/>
<g><rect x="52" y="20" width="6" height="10" rx="1.5" fill="#22c55e" transform="rotate(25 55 25)"/><rect x="74" y="38" width="6" height="10" rx="1.5" fill="#ef4444" transform="rotate(-30 77 43)"/><rect x="62" y="50" width="5" height="9" rx="1.5" fill="#a855f7" transform="rotate(60 64 54)"/><rect x="36" y="38" width="5" height="9" rx="1.5" fill="#facc15" transform="rotate(-20 38 42)"/><circle cx="86" cy="30" r="3" fill="#f97316"/><circle cx="46" cy="24" r="2.6" fill="#3b82f6"/><circle cx="84" cy="74" r="2.6" fill="#22c55e"/></g>
<polygon points="${star(68, 18, 6, 2.6)}" fill="#fbbf24"/>`,
  },
  {
    id: "cupcake",
    name: "Кэкс",
    svg: `<path d="M24 56H76L67 90H33Z" fill="#38bdf8"/>
<path d="M37 56L41 90M50 56V90M63 56L59 90" stroke="#0ea5e9" stroke-width="2.6"/>
<path d="M20 59C15 48 24 40 32 42C32 29 46 23 54 30C61 21 76 26 73 39C84 41 86 54 80 59Z" fill="#fbcfe8"/>
<path d="M54 30C61 21 76 26 73 39C84 41 86 54 80 59H62C74 52 68 38 54 30Z" fill="#f9a8d4"/>
<g><rect x="30" y="47" width="6" height="2.4" rx="1.2" fill="#3b82f6" transform="rotate(-30 33 48)"/><rect x="44" y="40" width="6" height="2.4" rx="1.2" fill="#facc15" transform="rotate(20 47 41)"/><rect x="58" y="46" width="6" height="2.4" rx="1.2" fill="#22c55e" transform="rotate(-50 61 47)"/><rect x="38" y="53" width="6" height="2.4" rx="1.2" fill="#ef4444" transform="rotate(40 41 54)"/><rect x="66" y="52" width="6" height="2.4" rx="1.2" fill="#a855f7" transform="rotate(10 69 53)"/></g>
<path d="M57 22Q60 14 66 12" fill="none" stroke="#166534" stroke-width="2" stroke-linecap="round"/>
<circle cx="56" cy="25" r="7" fill="#ef4444"/><circle cx="54" cy="23" r="2" fill="#fecaca"/>`,
  },
  {
    id: "birthday",
    name: "Төрсөн өдрийн мэнд",
    svg: `<path d="M8 22Q50 38 92 22" fill="none" stroke="#a8a29e" stroke-width="1.6"/>
<g><path d="M14 24L24 27L17 37Z" fill="#f472b6"/><path d="M31 29L42 31L35 42Z" fill="#facc15"/><path d="M49 31L60 31L54 43Z" fill="#60a5fa"/><path d="M67 30L78 28L72 41Z" fill="#4ade80"/><path d="M83 26L91 23L88 34Z" fill="#a855f7"/></g>
<path d="M4 54L16 54L12 64L16 74L4 74Z" fill="#7e22ce"/><path d="M96 54L84 54L88 64L84 74L96 74Z" fill="#7e22ce"/>
<path d="M12 46H88V72H12Z" fill="#a855f7"/>
<path d="M12 72L18 78V72ZM88 72L82 78V72Z" fill="#581c87"/>
<text x="50" y="63.5" text-anchor="middle" font-size="11" font-weight="800" fill="#fff" textLength="70" lengthAdjust="spacingAndGlyphs" ${FONT}>Төрсөн өдрийн мэнд!</text>
<g fill="#facc15"><circle cx="30" cy="84" r="2"/><circle cx="50" cy="88" r="2.2"/><circle cx="70" cy="84" r="2"/></g>`,
  },
];

/* ---------- Цагаан сар ---------- */

/** Нэг бууз */
const buuz = (cx: number, cy: number) =>
  `<path d="M${cx - 15} ${cy + 7}Q${cx - 17} ${cy - 8} ${cx} ${cy - 15}Q${cx + 17} ${cy - 8} ${cx + 15} ${cy + 7}Q${cx} ${cy + 15} ${cx - 15} ${cy + 7}Z" fill="#fefae0"/>
<path d="M${cx} ${cy + 11}Q${cx + 12} ${cy + 10} ${cx + 15} ${cy + 7}Q${cx + 16} ${cy - 6} ${cx + 4} ${cy - 13}Q${cx + 11} ${cy - 2} ${cx} ${cy + 11}Z" fill="#efe3c0"/>
<path d="M${cx} ${cy - 15}L${cx - 7} ${cy + 3}M${cx} ${cy - 15}L${cx} ${cy + 6}M${cx} ${cy - 15}L${cx + 7} ${cy + 3}" stroke="#e2cf9c" stroke-width="2" stroke-linecap="round"/>`;

/** Нэг шагай */
const shagai = (x: number, y: number, rot: number, fill: string, shade: string) =>
  `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="M-15 -6C-15 -12 -9 -13 -4 -10C-1 -12 1 -12 4 -10C9 -13 15 -12 15 -6V6C15 12 9 13 4 10C1 12 -1 12 -4 10C-9 13 -15 12 -15 6Z" fill="${fill}"/><path d="M-15 2V6C-15 12 -9 13 -4 10C-1 12 1 12 4 10C9 13 15 12 15 6V2C12 8 -12 8 -15 2Z" fill="${shade}"/><path d="M-6 -3Q0 2 6 -3" fill="none" stroke="${shade}" stroke-width="2.2" stroke-linecap="round"/></g>`;

const tsagaanSar: StickerDef[] = [
  {
    id: "ul-boov",
    name: "Ул боов",
    svg: `<ellipse cx="50" cy="89" rx="44" ry="7" fill="#dbeafe"/><ellipse cx="50" cy="87" rx="38" ry="5" fill="#eff6ff"/>
${[0, 1, 2, 3, 4]
  .map((i) => {
    const y = 74 - i * 11;
    return `<rect x="17" y="${y}" width="66" height="12" rx="6" fill="#e8c28a"/><rect x="17" y="${y + 7}" width="66" height="5" rx="2.5" fill="#c99a5b"/><g fill="#d4a86a"><circle cx="30" cy="${y + 4}" r="1.8"/><circle cx="50" cy="${y + 4}" r="1.8"/><circle cx="70" cy="${y + 4}" r="1.8"/></g>`;
  })
  .join("")}
<g><rect x="26" y="22" width="11" height="10" rx="2" fill="#fff"/><rect x="38" y="18" width="11" height="13" rx="2" fill="#fef9c3"/><rect x="51" y="20" width="10" height="11" rx="2" fill="#fff"/><rect x="62" y="23" width="11" height="9" rx="2" fill="#fef9c3"/></g>
<g><rect x="32" y="13" width="9" height="7" rx="3.5" fill="#ef4444"/><rect x="44" y="9" width="9" height="7" rx="3.5" fill="#22c55e"/><rect x="56" y="12" width="9" height="7" rx="3.5" fill="#3b82f6"/><rect x="50" y="3" width="8" height="6" rx="3" fill="#f59e0b"/></g>`,
  },
  {
    id: "buuz",
    name: "Бууз",
    svg: `<ellipse cx="50" cy="74" rx="44" ry="14" fill="#f8fafc"/><ellipse cx="50" cy="72" rx="36" ry="9" fill="#e2e8f0"/>
<path d="M14 74Q50 90 86 74" fill="none" stroke="#3b82f6" stroke-width="2.4"/>
${buuz(32, 64)}${buuz(68, 64)}${buuz(50, 56)}
<path d="M38 30C34 24 42 20 38 12M52 26C48 20 56 16 52 8M64 30C60 24 68 20 64 12" fill="none" stroke="#cbd5e1" stroke-width="3" stroke-linecap="round"/>`,
  },
  {
    id: "khadag",
    name: "Хадаг",
    svg: `<path d="M30 14C24 34 22 60 26 88H40C36 62 38 38 44 20Z" fill="#60a5fa"/>
<path d="M70 14C76 34 78 60 74 88H60C64 62 62 38 56 20Z" fill="#3b82f6"/>
<path d="M30 14Q50 6 70 14L56 20Q50 16 44 20Z" fill="#93c5fd"/>
<g fill="none" stroke="#bfdbfe" stroke-width="1.8" stroke-linecap="round"><path d="M30 40Q33 36 36 40Q33 44 30 40ZM29 62Q32 58 35 62Q32 66 29 62ZM64 42Q67 38 70 42Q67 46 64 42ZM65 64Q68 60 71 64Q68 68 65 64Z"/><path d="M28 80H38M62 80H72"/></g>
<path d="M27 88V95M30 88V95M33 88V95M36 88V95M39 88V95M61 88V95M64 88V95M67 88V95M70 88V95M73 88V95" stroke="#93c5fd" stroke-width="1.6" stroke-linecap="round"/>`,
  },
  {
    id: "tea",
    name: "Сүүтэй цай",
    svg: `<path d="M40 34C36 28 44 24 40 16M54 32C50 26 58 22 54 14" fill="none" stroke="#cbd5e1" stroke-width="3" stroke-linecap="round"/>
<path d="M12 44H88Q86 78 60 86H40Q14 78 12 44Z" fill="#f8fafc"/>
<path d="M66 44H88Q86 78 60 86H52Q78 74 66 44Z" fill="#e2e8f0"/>
<rect x="37" y="84" width="26" height="7" rx="3" fill="#cbd5e1"/>
<path d="M17 57Q50 68 83 57" fill="none" stroke="#2563eb" stroke-width="3"/>
<path d="M22 65Q26 61 30 65T38 65T46 65T54 65T62 65T70 65T78 65" fill="none" stroke="#3b82f6" stroke-width="2"/>
<ellipse cx="50" cy="44" rx="38" ry="9" fill="#e2e8f0"/><ellipse cx="50" cy="44" rx="34" ry="7" fill="#e7c9a0"/>
<ellipse cx="40" cy="43" rx="8" ry="2" fill="#f1dcbc"/>`,
  },
  {
    id: "shagai",
    name: "Шагай",
    svg: `${shagai(30, 34, -20, "#f5e6c8", "#dcc48f")}${shagai(68, 30, 15, "#ef4444", "#b91c1c")}${shagai(34, 70, 10, "#f5e6c8", "#dcc48f")}${shagai(70, 68, -30, "#3b82f6", "#1d4ed8")}`,
  },
  {
    id: "olziy",
    name: "Өлзий хээ",
    svg: `<circle cx="50" cy="50" r="42" fill="#dc2626"/>
<circle cx="50" cy="50" r="36" fill="none" stroke="#fbbf24" stroke-width="2"/>
<g transform="rotate(45 50 50)" fill="none" stroke="#fbbf24" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
<rect x="35" y="35" width="30" height="30"/><path d="M45 35V65M55 35V65M35 45H65M35 55H65"/>
<path d="M35 45A8 8 0 1 1 45 35M55 35A8 8 0 1 1 65 45M65 55A8 8 0 1 1 55 65M45 65A8 8 0 1 1 35 55"/>
</g>`,
  },
  {
    id: "morin-khuur",
    name: "Морин хуур",
    svg: `<path d="M16 46Q40 76 84 70" fill="none" stroke="#451a03" stroke-width="3" stroke-linecap="round"/><path d="M18 49Q41 74 82 68" fill="none" stroke="#fef3c7" stroke-width="1.2"/>
<rect x="47" y="18" width="7" height="52" rx="2" fill="#92400e"/>
<path d="M46 22C43 12 48 5 57 5C64 5 68 10 66 15L59 17C57 19 55 22 54 25H47Z" fill="#78350f"/>
<path d="M51 7L53 0L57 6Z" fill="#78350f"/><circle cx="58.5" cy="9.5" r="1.4" fill="#fde68a"/>
<rect x="39" y="28" width="9" height="3.6" rx="1.8" fill="#451a03"/><rect x="53" y="34" width="9" height="3.6" rx="1.8" fill="#451a03"/>
<path d="M33 60H67L72 94H28Z" fill="#b45309"/><path d="M50 60H67L72 94H50Z" fill="#92400e"/>
<rect x="38" y="68" width="24" height="20" rx="3" fill="#fde68a"/><rect x="38" y="68" width="24" height="20" rx="3" fill="none" stroke="#d97706" stroke-width="1.6"/>
<rect x="43" y="80" width="14" height="3" rx="1" fill="#78350f"/>
<path d="M49 22V82M52 22V82" stroke="#fef3c7" stroke-width="0.9"/>`,
  },
  {
    id: "tsagaan-sar",
    name: "Сар шинийн мэнд",
    svg: `<path d="M4 50L16 50L12 60L16 70L4 70Z" fill="#1d4ed8"/><path d="M96 50L84 50L88 60L84 70L96 70Z" fill="#1d4ed8"/>
<path d="M12 42H88V68H12Z" fill="#2563eb"/>
<path d="M12 68L18 74V68ZM88 68L82 74V68Z" fill="#1e3a8a"/>
<path d="M14 45H86M14 65H86" stroke="#fbbf24" stroke-width="1.4"/>
<text x="50" y="59.5" text-anchor="middle" font-size="11.5" font-weight="800" fill="#fff" textLength="66" lengthAdjust="spacingAndGlyphs" ${FONT}>Сар шинийн мэнд!</text>
<circle cx="50" cy="24" r="12" fill="#fbbf24"/><circle cx="55" cy="20" r="10" fill="#f8fafc"/>
<g fill="#fbbf24"><circle cx="28" cy="28" r="2.4"/><circle cx="72" cy="28" r="2.4"/><circle cx="36" cy="84" r="2"/><circle cx="64" cy="84" r="2"/></g>`,
  },
];

export const STICKER_PACKS: StickerPack[] = [
  { id: "travel", name: "Аялал", items: travel },
  {
    id: "birthday",
    name: "Төрсөн өдөр",
    // Бэлгийн sticker-ууд төрсөн өдөрт ч тохирно
    items: [...birthday, ...gifts.filter((g) => ["gift-red", "gift-green", "gift-tag", "bow", "letter"].includes(g.id))],
  },
  { id: "marks", name: "Тэмдэг", items: marks },
  {
    id: "newyear",
    name: "Шинэ жил",
    items: [...party, ...gifts.filter((g) => ["stocking", "candy", "wishlist"].includes(g.id))],
  },
  { id: "tsagaansar", name: "Цагаан сар", items: tsagaanSar },
];

const BY_ID = new Map(STICKER_PACKS.flatMap((p) => p.items.map((s) => [s.id, s] as const)));

export const stickerDef = (id: string): StickerDef | undefined => BY_ID.get(id);
export const isStickerKind = (id: string) => BY_ID.has(id);
export const stickerName = (id: string) => BY_ID.get(id)?.name ?? "Sticker";
