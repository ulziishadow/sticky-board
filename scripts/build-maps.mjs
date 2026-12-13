/**
 * Газрын зургийн өгөгдлийг бэлтгэж src/lib/mapdata.ts болгоно (нэг удаа ажиллуулна, үр дүнг нь хадгална).
 *
 * Эх сурвалж: Natural Earth (public domain)
 *   - Дэлхий: world-atlas@2 (countries-110m)
 *   - Монгол: ne_10m_admin_1_states_provinces.geojson (21 аймаг + Улаанбаатар)
 * Улсын монгол нэр: Unicode CLDR (Intl.DisplayNames "mn").
 *
 * Ажиллуулах (тусдаа хавтсанд):
 *   npm i world-atlas@2 topojson-client@3 d3-geo@3 i18n-iso-countries@7 countries-list@3 mapshaper@0.6
 *   curl -O https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson
 *   node build-maps.mjs <төслийн хавтас>/src/lib/mapdata.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { feature } from "topojson-client";
import { geoArea, geoMercator, geoNaturalEarth1, geoPath } from "d3-geo";

const require = createRequire(import.meta.url);
const countries = require("i18n-iso-countries");
const { countries: info } = require("countries-list");
const out = process.argv[2];
if (!out) throw new Error("гаралтын файлын замыг өгнө үү");

const round = (d) => d.replace(/(\d+\.\d)\d+/g, "$1");
/** d3-ийн path-ыг богиносгоно: 1 оронтой бутархай */
const pathOf = (gen, f) => round(gen(f) ?? "");

/* ---------- Дэлхий ---------- */
const topo = JSON.parse(readFileSync(require.resolve("world-atlas/countries-110m.json"), "utf8"));
const world = feature(topo, topo.objects.countries);
world.features = world.features.filter((f) => f.id !== "010"); // Антарктид
const W = 1000;
const wProj = geoNaturalEarth1().fitWidth(W, world);
const wGen = geoPath(wProj);
const [[, y0], [, y1]] = wGen.bounds(world);
const WH = Math.ceil(y1 - y0 + 4);
wProj.translate([wProj.translate()[0], wProj.translate()[1] - y0 + 2]);
const mn = new Intl.DisplayNames(["mn"], { type: "region" });
const EXTRA = { Kosovo: "XK", "N. Cyprus": "NCY", Somaliland: "SOL" };
const EXTRA_MN = { NCY: "Хойд Кипр", SOL: "Сомалиланд" };
const EXTRA_CONT = { NCY: "AS", SOL: "AF", XK: "EU" };
const worldRegions = world.features.map((f) => {
  const a2 = (f.id && countries.numericToAlpha2(f.id)) || EXTRA[f.properties.name] || f.properties.name;
  const cont = info[a2]?.continent ?? EXTRA_CONT[a2] ?? "AS";
  const name = EXTRA_MN[a2] ?? (a2.length === 2 ? mn.of(a2) : f.properties.name);
  const c = wGen.centroid(f);
  return { id: a2, name, group: cont, d: pathOf(wGen, f), cx: Math.round(c[0]), cy: Math.round(c[1]), area: Math.round(wGen.area(f)) };
});
const ids = new Set();
for (const r of worldRegions) {
  if (ids.has(r.id)) throw new Error(`давхардсан id ${r.id}`);
  ids.add(r.id);
}

/* ---------- Монгол ---------- */
const MN_NAMES = {
  "MNG-3332": "Дорнод", "MNG-3208": "Баян-Өлгий", "MNG-3320": "Ховд", "MNG-3333": "Сүхбаатар",
  "MNG-3297": "Дорноговь", "MNG-3319": "Говь-Алтай", "MNG-3317": "Баянхонгор", "MNG-3298": "Өмнөговь",
  "MNG-3321": "Хөвсгөл", "MNG-3323": "Булган", "MNG-3322": "Увс", "MNG-3326": "Сэлэнгэ",
  "MNG-3318": "Завхан", "MNG-3315": "Хэнтий", "MNG-3328": "Дархан-Уул", "MNG-3329": "Төв",
  "MNG-3316": "Архангай", "MNG-3324": "Орхон", "MNG-3325": "Дундговь", "MNG-3327": "Өвөрхангай",
  "MNG-3330": "Говьсүмбэр", "MNG-3331": "Улаанбаатар",
};
/** Бүс нутаг (өнгө): баруун, хангай, төв, зүүн, говь */
const MN_GROUP = {
  "MNG-3208": "W", "MNG-3320": "W", "MNG-3322": "W", "MNG-3318": "W", "MNG-3319": "W",
  "MNG-3316": "H", "MNG-3317": "H", "MNG-3323": "H", "MNG-3327": "H", "MNG-3324": "H", "MNG-3321": "H",
  "MNG-3329": "C", "MNG-3326": "C", "MNG-3328": "C", "MNG-3330": "C", "MNG-3325": "C", "MNG-3331": "U",
  "MNG-3332": "E", "MNG-3315": "E", "MNG-3333": "E",
  "MNG-3297": "G", "MNG-3298": "G",
};
const admin = process.env.ADMIN1 ?? "ne_10m_admin_1_states_provinces.geojson";
const tmp = "mn_simple.json";
execFileSync("npx", ["mapshaper", admin, "-filter", 'iso_a2=="MN"', "-simplify", "6%", "keep-shapes", "-o", tmp, "format=geojson", "force"], { stdio: "inherit" });
const mnGeo = JSON.parse(readFileSync(tmp, "utf8"));
// GeoJSON (RFC 7946) нь цагийн зүүний эсрэг; d3-geo нь эсрэгээр хүлээнэ — эс тэгвэл «дэлхий минус аймаг» болно
for (const f of mnGeo.features) {
  if (geoArea(f) <= 2 * Math.PI) continue;
  const g = f.geometry;
  const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  for (const poly of polys) for (const ring of poly) ring.reverse();
}
const MW = 1000;
const mProj = geoMercator().fitWidth(MW, mnGeo);
const mGen = geoPath(mProj);
const [[, m0], [, m1]] = mGen.bounds(mnGeo);
const MH = Math.ceil(m1 - m0 + 4);
mProj.translate([mProj.translate()[0], mProj.translate()[1] - m0 + 2]);
const mnRegions = mnGeo.features.map((f) => {
  const code = f.properties.adm1_code;
  if (!MN_NAMES[code]) throw new Error(`нэргүй аймаг ${code}`);
  const c = mGen.centroid(f);
  return { id: code.replace("MNG-", "mn"), name: MN_NAMES[code], group: MN_GROUP[code], d: pathOf(mGen, f), cx: Math.round(c[0]), cy: Math.round(c[1]), area: Math.round(mGen.area(f)) };
});

const json = (o) => JSON.stringify(o);
const ts = `/* Автоматаар үүсгэсэн: scripts/build-maps.mjs. Гараар бүү засаарай. */
/* Эх сурвалж: Natural Earth (public domain), улсын нэр: Unicode CLDR. */
import type { MapData } from "./maps";

export const WORLD: MapData = ${json({ w: W, h: WH, regions: worldRegions })};

export const MONGOLIA: MapData = ${json({ w: MW, h: MH, regions: mnRegions })};
`;
writeFileSync(out, ts);
console.log(`дэлхий: ${worldRegions.length} улс, ${W}×${WH}; монгол: ${mnRegions.length}, ${MW}×${MH}; ${(ts.length / 1024).toFixed(0)} KB`);
