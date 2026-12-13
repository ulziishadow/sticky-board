/**
 * Өгөгдлийн бүтэц (2-р хувилбар).
 *
 * Дараагийн шатанд Google Cloud (Firestore)-тэй синк хийхэд бэлэн байхаар
 * бүх зүйл өөрийн `id`, `updatedAt`-тай. Firestore дээр `days/{id}`,
 * `tags/{id}`, `tables/{id}`, `frames/{id}` баримтууд болж буухад шууд таарна.
 */

export interface Item {
  id: string;
  /** `*үг*` хэлбэрээр тодруулсан үг агуулж болно */
  text: string;
  done: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Board дээр чирэгддэг бүх зүйлийн нийтлэг талбар */
interface Placed {
  x: number;
  y: number;
  /** Бага зэрэг хазайлт (градус) — гараар наасан мэт харагдуулна */
  rot: number;
  /** Давхаргын дараалал: том нь дээр */
  z: number;
  createdAt: number;
  updatedAt: number;
}

/** Өдрийн шар note. Бүх мөр нь check болоход board-оос алга болно. */
export interface DayNote extends Placed {
  /** Өдрийн түлхүүр: "2026-12-10" (локал цагаар) */
  id: string;
  items: Item[];
}

/** #tag note. Бүгд check болсон ч үлдэнэ — гараар нууна. */
export interface TagNote extends Placed {
  /** Tag-ийн нэр, жижиг үсгээр: "ажил" */
  id: string;
  /** TAG_COLORS доторх дугаар */
  color: number;
  /** Цэснээс «Done» сонгосон — ногоон өнгөтэй болно */
  done: boolean;
  hidden: boolean;
  items: Item[];
}

/** Check-гүй энгийн sticky note: зөвхөн чөлөөт бичиг */
export interface PlainNote extends Placed {
  id: string;
  /** Олон мөртэй бичиг; `*үг*` тодруулж болно */
  text: string;
  /** TAG_COLORS доторх дугаар */
  color: number;
  done: boolean;
  hidden: boolean;
}

/** A4 хэмжээтэй Word шиг хуудас */
export interface DocPage extends Placed {
  id: string;
  /** Цэвэрлэсэн HTML (зөвхөн зөвшөөрсөн тэмдэглэгээ) */
  html: string;
  /** Хэвтээ (landscape) хуудас; байхгүй бол босоо */
  orient?: "landscape";
  /** Загвар засаж буй хуудас: хадгалахад энэ загвар руу бичигдэнэ */
  tpl?: { id: string; name: string };
  done: boolean;
  hidden: boolean;
}

export interface TableRow {
  id: string;
  cells: string[];
}

/** #table note — check-гүй, зөвхөн мэдээлэл хадгална */
export interface TableNote extends Placed {
  id: string;
  title: string;
  cols: string[];
  /** Багана бүрийн өргөн (px). Байхгүй бол анхны өргөн */
  widths?: number[];
  rows: TableRow[];
  done: boolean;
  hidden: boolean;
}

/** Tag/table note-уудыг бүлэглэх нэртэй хүрээ */
export interface Frame {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  createdAt: number;
  updatedAt: number;
}

/** Үндсэн board дээрх folder. Дотор нь дарахад өөрийн board нээгдэнэ. */
export interface FolderItem {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  createdAt: number;
  updatedAt: number;
}

/** Board дээрх дан бичвэр (карт, дэвсгэргүй) */
export interface TextItem {
  id: string;
  x: number;
  y: number;
  z: number;
  text: string;
  /** TEXT_COLORS-ийн дугаар (0 — үндсэн, өдөр/шөнийн горимд тохирно) */
  color: number;
  /** Үсгийн хэмжээ (px) */
  size: number;
  bold?: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Board дээр наасан sticker */
export interface StickerItem {
  id: string;
  x: number;
  y: number;
  z: number;
  /** STICKER_PACKS доторх зургийн id */
  kind: string;
  /** Өргөн = өндөр (px) */
  size: number;
  /** Эргүүлсэн өнцөг (градус) */
  rot: number;
  /** Толин тусгал (зүүн ↔ баруун) */
  flip?: boolean;
  createdAt: number;
  updatedAt: number;
}

export type MapKind = "world" | "mongolia";

/** Газрын зураг дээрх цэг (өгөгдлийн координатаар: дэлхий 1000×440, Монгол 1000×486) */
export interface MapPin {
  id: string;
  x: number;
  y: number;
  name: string;
  /** Очих гэж төлөвлөсөн (очоогүй) */
  plan?: boolean;
  /** Чөлөөт огноо: «2027.07», «7 сарын 3» */
  date?: string;
}

/** Board дээрх газрын зураг */
export interface MapItem {
  id: string;
  x: number;
  y: number;
  z: number;
  kind: MapKind;
  /** Өргөн (px); өндөр нь харьцаагаар */
  width: number;
  title: string;
  /** Очсон улс / аймгийн id */
  visited: string[];
  /** Цэгүүд — маршрут энэ дарааллаар */
  pins: MapPin[];
  /** Цэгүүдийг маршрутаар холбох */
  route: boolean;
  /** Очсон газрын будалтыг харуулах (false — нуусан) */
  paint?: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Зураасаар холбож болох зүйл */
export interface LinkEnd {
  kind: "days" | "tags" | "tables" | "notes" | "folders" | "docs" | "texts";
  id: string;
}

/** Хоёр note-ийг холбосон зураас */
export interface Link {
  id: string;
  from: LinkEnd;
  to: LinkEnd;
  /** Төгсгөлд сум байх эсэх */
  arrow: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CardPos {
  x: number;
  y: number;
  z: number;
  /** Эвхсэн: зөвхөн гарчиг, тоо харагдана */
  collapsed?: boolean;
  /** Хэрэглэгч тааруулсан өргөн, өндөр (байхгүй бол анхны хэмжээ) */
  w?: number;
  h?: number;
}

/** Board-ын харагдах хэсэг: zoom ба гүйлгэлт */
export interface Viewport {
  zoom: number;
  panX: number;
  panY: number;
}

/** Өдөр / шөнийн горим. system — Mac-ийн тохиргоог дагана */
export type Theme = "system" | "light" | "dark";

export interface BoardData {
  version: 2;
  /** Өдөр/шөнийн горим (байхгүй бол system) */
  theme?: Theme;
  /** Нууц горим (⌘L): дэлгэц бүдгэрсэн — апп дахин нээгдэхэд ч хэвээр */
  privacy?: boolean;
  days: Record<string, DayNote>;
  tags: Record<string, TagNote>;
  tables: Record<string, TableNote>;
  /** Энгийн note (check-гүй) */
  notes: Record<string, PlainNote>;
  /** Word хуудаснууд */
  docs: Record<string, DocPage>;
  /** Дан бичвэрүүд */
  texts: Record<string, TextItem>;
  /** Sticker-ууд */
  stickers: Record<string, StickerItem>;
  /** Газрын зургууд */
  maps: Record<string, MapItem>;
  frames: Record<string, Frame>;
  /** Folder-ууд (зөвхөн үндсэн board дээр) */
  folders: Record<string, FolderItem>;
  /** Note-уудыг холбосон зураас */
  links: Record<string, Link>;
  pendingCard: CardPos;
  viewport: Viewport;
  /** Хамгийн дээд z — шинэ/чирсэн note үүнээс нэгээр их авна */
  topZ: number;
}

/** Мөр бүхий note-ийн төрөл */
export type ListKind = "days" | "tags";
/** Board-оос нууж/устгаж болох note-ийн төрөл */
export type ExtraKind = "tags" | "tables" | "notes" | "docs";

/** «Буцаах» товчоор сэргээх мэдээлэл */
export type Removed =
  | { kind: "item"; noteKind: ListKind; noteId: string; index: number; item: Item; note?: DayNote | TagNote }
  | { kind: "note"; noteKind: ExtraKind; note: TagNote | TableNote | PlainNote | DocPage }
  | { kind: "frame"; frame: Frame }
  | { kind: "folder"; folder: FolderItem }
  | { kind: "link"; link: Link }
  | { kind: "text"; text: TextItem }
  | { kind: "sticker"; sticker: StickerItem }
  | { kind: "map"; map: MapItem }
  | { kind: "column"; tableId: string; index: number; name: string; cells: string[]; table?: TableNote }
  | { kind: "row"; tableId: string; index: number; row: TableRow; table?: TableNote }
  | { kind: "paste"; tableId: string; table: TableNote; rows: number; cols: number }
  | { kind: "fill"; tableId: string; table: TableNote; count: number }
  | { kind: "clear"; tableId: string; table: TableNote; count: number; cut: boolean };
