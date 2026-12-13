const WEEKDAYS = ["Ням", "Даваа", "Мягмар", "Лхагва", "Пүрэв", "Баасан", "Бямба"];

const pad = (n: number) => String(n).padStart(2, "0");

/** Локал цагаар өдрийн түлхүүр: "2026-12-10" */
export function dayKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseDayKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** "Пүрэв" */
export function weekdayName(key: string): string {
  return WEEKDAYS[parseDayKey(key).getDay()];
}

/** "12/10" */
export function shortDate(key: string): string {
  const d = parseDayKey(key);
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
}

/** "Пүрэв · 12/10", өнөөдөр бол "Өнөөдөр · 12/10", өчигдөр бол "Өчигдөр · 12/09" */
export function dayLabel(key: string, todayKey: string): string {
  if (key === todayKey) return `Өнөөдөр · ${shortDate(key)}`;
  const y = parseDayKey(todayKey);
  y.setDate(y.getDate() - 1);
  if (key === dayKey(y)) return `Өчигдөр · ${shortDate(key)}`;
  return `${weekdayName(key)} · ${shortDate(key)}`;
}
