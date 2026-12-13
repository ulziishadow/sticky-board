import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { BoardMenu } from "./components/BoardMenu";
import { ChatInput } from "./components/ChatBar";
import { DonePanel } from "./components/DonePanel";
import { HistoryPanel } from "./components/HistoryPanel";
import { HelpPanel } from "./components/HelpPanel";
import { entryTarget, record, restoreEntry, type HistoryData, type HistoryEntry, type RecordNote } from "./lib/history";
import { FrameBox } from "./components/FrameBox";
import { DoneIcon } from "./components/icons";
import type { MenuItem } from "./components/NoteMenu";
import { NoteCard } from "./components/NoteCard";
import { PendingCard } from "./components/PendingCard";
import { PlainNoteCard } from "./components/PlainNoteCard";
import { DocCard } from "./components/DocCard";
import { DocToolbar } from "./components/DocToolbar";
import { MovePicker } from "./components/MovePicker";
import { TextItemCard } from "./components/TextItemCard";
import type { DragSignal } from "./hooks/useDrag";
import { FolderCard } from "./components/FolderCard";
import { LinkLayer } from "./components/LinkLayer";
import {
  BackIcon,
  DoneMarkIcon,
  ExportIcon,
  FolderIcon,
  HideIcon,
  LockIcon,
  MoveIcon,
  OpenIcon,
  OrientIcon,
  PencilIcon,
  TemplateIcon,
  TrashIcon,
} from "./components/icons";
import { TemplatePanel } from "./components/TemplatePanel";
import { StickerCard, StickerDefs } from "./components/StickerCard";
import { StickerPicker } from "./components/StickerPicker";
import { STICKER_DEFAULT, stickerName } from "./lib/stickers";
import { MapCard } from "./components/MapCard";
import { MapEditor } from "./components/MapEditor";
import { MAP_DEFAULT_W, mapSize } from "./lib/maps";
import type { MapKind } from "./lib/types";
import {
  fillDate,
  listTemplates,
  newTemplateId,
  saveTemplate,
  suggestName,
  type TemplateStore,
  type TemplateView,
} from "./lib/templates";
import { TableCard } from "./components/TableCard";
import { ZoomControl } from "./components/ZoomControl";
import { MiniMap } from "./components/MiniMap";
import { SearchBox, type SearchHandle } from "./components/SearchBox";
import type { SearchHit, SearchScope } from "./lib/search";
import { useElementSize } from "./hooks/useElementSize";
import { useTheme } from "./hooks/useTheme";
import { useToday } from "./hooks/useToday";
import {
  CARD_WIDTH,
  addColumn,
  addFrame,
  addItem,
  addRow,
  addTable,
  addTagItem,
  bringCardToFront,
  bringToFront,
  canAddItems,
  clampZoom,
  cycleTagColor,
  dropBlankItem,
  editItem,
  emptyBoard,
  fitViewport,
  frameMembers,
  hasPending,
  insertBlankItem,
  isComplete,
  moveCard,
  resizeCard,
  moveNote,
  parseInput,
  pendingCount,
  placeFrame,
  removeColumn,
  removedLabel,
  removeFrame,
  removeItem,
  removeNote,
  removeRow,
  renameFrame,
  renameTable,
  resizeFrame,
  resizeTable,
  setTheme,
  clearCells,
  fillCells,
  pasteGrid,
  setColumnWidth,
  tableFromGrid,
  restore,
  setCell,
  setColumn,
  setHidden,
  sortedDays,
  sortedTables,
  sortedPlain,
  sortedDocs,
  addDoc,
  editDoc,
  setDocOrient,
  addText,
  editText,
  styleText,
  removeText,
  sortedTexts,
  addSticker,
  styleSticker,
  removeSticker,
  sortedStickers,
  addMap,
  editMap,
  toggleVisited,
  addPin,
  editPin,
  removePin,
  reorderPin,
  removeMap,
  sortedMaps,
  TAG_COLORS,
  addFolder,
  takeForMove,
  putMoved,
  dropMoved,
  sameTags,
  movedName,
  type MoveKind,
  type MovePayload,
  renameFolder,
  removeFolder,
  folderBoard,
  setCardCollapsed,
  addLink,
  removeLink,
  toggleLinkArrow,
  reverseLink,
  endVisible,
  FOLDER_LIST_TAG,
  addPlainNote,
  editPlainNote,
  sortedTags,
  toggleItem,
  toggleNoteDone,
  zoomAround,
  type Member,
  type PlacedKind,
  type Point,
} from "./lib/board";
import { parseDayKey, weekdayName } from "./lib/date";
import { createStorage, isTauri } from "./lib/storage";
import type { BoardData, ExtraKind, LinkEnd, ListKind, Removed, TagNote, Viewport } from "./lib/types";
import { imageToDataUrl, newAssetId, pruneAssets, srcFor, type Assets } from "./lib/assets";
import { exportDoc, type ExportKind } from "./lib/export";
import { sanitizeHtml } from "./lib/html";
import { buildLayout, intersects, layoutBounds, type LBox, type SizeCache } from "./lib/layout";

type Leaving = Record<string, "hold" | "fade">;
type Rect = { x: number; y: number; w: number; h: number };

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const isTyping = (el: Element | null) =>
  !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || (el as HTMLElement).isContentEditable);

/** Чат талбар хэр өндөр зай эзэлдэг вэ (fit хийхэд хасна) */
const CHAT_SPACE = 96;

interface MovedInfo {
  label: string;
  /** Хаанаас (null — үндсэн board) */
  from: string | null;
  /** Хаашаа */
  to: string | null;
  payload: MovePayload;
  /** Буцаахад тавих байрлал (чирэхээс өмнөх) */
  back: MovePayload;
  merged: Record<string, TagNote>;
  /** Энэ зөөлтөд үүсгэсэн folder */
  created: string | null;
}

/** Зөөж буй бүх зүйлийг (dx, dy)-ээр шилжүүлнэ */
function shiftPayload(p: MovePayload, dx: number, dy: number): MovePayload {
  const sh = <T extends { x: number; y: number }>(r: Record<string, T>) =>
    Object.fromEntries(Object.entries(r).map(([k, o]) => [k, { ...o, x: o.x + dx, y: o.y + dy }])) as Record<string, T>;
  return { tags: sh(p.tags), notes: sh(p.notes), tables: sh(p.tables), docs: sh(p.docs), frames: sh(p.frames), texts: sh(p.texts), stickers: sh(p.stickers), maps: sh(p.maps), links: p.links };
}

export default function App() {
  const storage = useMemo(createStorage, []);
  /** Үндсэн board (өдрийн note, folder-ууд энд) */
  const [main, setMain] = useState<BoardData | null>(null);
  /** Folder бүрийн доторх board */
  const [folders, setFolders] = useState<Record<string, BoardData> | null>(null);
  /** Одоо нээлттэй folder (null — үндсэн board) */
  const [where, setWhere] = useState<string | null>(null);
  const whereRef = useRef(where);
  whereRef.current = where;
  const folderItem = where && main ? main.folders[where] : null;
  // Нээлттэй board — бусад бүх код үүнтэй ажиллана
  const board: BoardData | null = main && folders ? (where ? (folders[where] ?? null) : main) : null;
  /** Нээлттэй board-ыг өөрчлөх (useState-ийн setter шиг: утга эсвэл функц) */
  const setBoard = useCallback((v: BoardData | null | ((b: BoardData | null) => BoardData | null)) => {
    const w = whereRef.current;
    if (!w) {
      setMain(v);
      return;
    }
    setFolders((fs) => {
      if (!fs) return fs;
      const cur = fs[w] ?? null;
      const next = typeof v === "function" ? v(cur) : v;
      return next && next !== cur ? { ...fs, [w]: next } : fs;
    });
  }, []);
  const [leaving, setLeaving] = useState<Leaving>({});
  const [flash, setFlash] = useState<string | null>(null);
  const [undo, setUndo] = useState<Removed | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [history, setHistory] = useState<HistoryData | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showHelp, setShowHelp] = useState<false | "features" | "keys" | "about">(false);
  /** Холбох горим: эхний note сонгогдсон эсэх, хулганы байрлал (world) */
  const [connect, setConnect] = useState<{ from: LinkEnd | null; to: Point | null } | null>(null);
  const [selectedLink, setSelectedLink] = useState<string | null>(null);
  const [drawMode, setDrawMode] = useState(false);
  const [drawRect, setDrawRect] = useState<Rect | null>(null);
  const [editRequest, setEditRequest] = useState<string | null>(null);
  const [renameFrameId, setRenameFrameId] = useState<string | null>(null);
  const [renameTableId, setRenameTableId] = useState<string | null>(null);
  const [renameFolderItemId, setRenameFolderItemId] = useState<string | null>(null);
  /** Шинэ Word хуудсанд шууд бичүүлэх; засаж буй хуудас (дээд талын самбарт) */
  const [editDocId, setEditDocId] = useState<string | null>(null);
  const [activeDoc, setActiveDoc] = useState<{ id: string; el: HTMLDivElement } | null>(null);
  /** Word хуудсан дахь зургууд (тусдаа файлд) */
  const [assets, setAssets] = useState<Assets | null>(null);
  /** Хэрэглэгчийн Word загварууд (тусдаа файлд) ба «Загварууд» цонх */
  const [templates, setTemplates] = useState<TemplateStore | null>(null);
  const [tplPanel, setTplPanel] = useState<null | { focus?: string; rename?: boolean }>(null);
  const assetsRef = useRef<Assets>({});
  assetsRef.current = assets ?? {};
  /** «Хаашаа зөөх вэ?» цонх */
  const [movePick, setMovePick] = useState<{ kind: MoveKind; id: string } | null>(null);
  /** Сая зөөсөн зүйл (5 секунд «Буцаах») */
  const [moved, setMoved] = useState<MovedInfo | null>(null);
  /** Note-ийг чирж авчирсан folder */
  const [dropFolder, setDropFolder] = useState<string | null>(null);
  /** Түр мэдэгдэл (файл хадгалж байна гэх мэт) */
  const [notice, setNotice] = useState<{ text: string; busy?: boolean } | null>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  /** Зураг оруулах газар: хуудас ба курсорын байрлал */
  const imageTarget = useRef<{ el: HTMLDivElement; range: Range | null } | null>(null);
  /** Sticker сонгох самбар; ⌥⌘S-ээр нээсэн бол хулганы байрлал (эхний sticker тэнд) */
  const [showStickers, setShowStickers] = useState(false);
  const stickerSpot = useRef<Point | null>(null);
  /** Том цонхонд засаж буй газрын зураг */
  const [mapEdit, setMapEdit] = useState<string | null>(null);
  /** Шинэ дан бичвэрийг шууд бичих горимд нээх */
  const [editTextId, setEditTextId] = useState<string | null>(null);
  /** Шинэ энгийн note-ийг шууд бичих горимд нээх */
  const [editNoteId, setEditNoteId] = useState<string | null>(null);
  const [panning, setPanning] = useState(false);

  const todayKey = useToday();
  const theme = main?.theme ?? "system";
  const privacy = !!main?.privacy;
  /** Нууц горим: ⌘L — бүдгэрүүлэх, ⌘O — нээх */
  const setPrivacy = useCallback((on: boolean) => {
    setMain((b) => (b && !!b.privacy !== on ? { ...b, privacy: on || undefined } : b));
    // Нуугдсан хэсэгт гараас бичигдэхгүй
    if (on && document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }, []);
  const resolvedTheme = useTheme(theme);
  const boardRef = useRef<HTMLDivElement>(null);
  const chatRef = useRef<HTMLInputElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  /** Board дээрх картуудын байрлал, хэмжээ (өгөгдлөөс) — дор нь тооцоолоод энд хадгална */
  const layoutRef = useRef<{ list: LBox[]; byKey: Map<string, LBox> }>({ list: [], byKey: new Map() });
  const searchRef = useRef<SearchHandle>(null);
  /** Хайлтаас сонгосон note-ийг state шинэчлэгдсэний дараа голд нь авчирна */
  const focusNextRef = useRef<{ kind: PlacedKind | "frames"; id: string } | null>(null);
  const [glide, setGlide] = useState(false);
  const glideTimer = useRef(0);
  const doneWrapRef = useRef<HTMLDivElement>(null);
  const leaveTimers = useRef<Record<string, number[]>>({});
  const panStart = useRef<{ px: number; py: number; vp: Viewport } | null>(null);
  const drawStart = useRef<Point | null>(null);
  const frameDrag = useRef<{ origin: Point; members: Member[] } | null>(null);
  const revealNext = useRef<{ kind: PlacedKind; id: string } | null>(null);
  const size = useElementSize(boardRef);

  const update = useCallback((fn: (b: BoardData) => BoardData) => setBoard((b) => (b ? fn(b) : b)), []);
  const vp: Viewport = board?.viewport ?? { zoom: 1, panX: 0, panY: 0 };
  const vpRef = useRef(vp);
  vpRef.current = vp;

  const setViewport = useCallback(
    (next: Viewport) => update((b) => ({ ...b, viewport: { zoom: clampZoom(next.zoom), panX: next.panX, panY: next.panY } })),
    [update],
  );

  const toWorld = useCallback((sx: number, sy: number): Point => {
    const v = vpRef.current;
    return { x: (sx - v.panX) / v.zoom, y: (sy - v.panY) / v.zoom };
  }, []);

  /* ---------- Уншиж, хадгалах ---------- */

  useEffect(() => {
    let alive = true;
    storage
      .load()
      .then((b) => alive && setMain(b ?? emptyBoard()))
      .catch((err) => {
        console.error("Өгөгдөл уншиж чадсангүй", err);
        if (alive) setMain(emptyBoard());
      });
    storage
      .loadFolders()
      .then((f) => alive && setFolders(f))
      .catch((err) => {
        console.error("Folder-ууд уншиж чадсангүй", err);
        if (alive) setFolders({});
      });
    return () => {
      alive = false;
    };
  }, [storage]);

  useEffect(() => {
    if (!main) return;
    const t = window.setTimeout(() => {
      storage.save(main).catch((err) => console.error("Хадгалж чадсангүй", err));
    }, 200);
    return () => window.clearTimeout(t);
  }, [main, storage]);

  useEffect(() => {
    if (!folders) return;
    const t = window.setTimeout(() => {
      storage.saveFolders(folders).catch((err) => console.error("Folder хадгалж чадсангүй", err));
    }, 250);
    return () => window.clearTimeout(t);
  }, [folders, storage]);

  /* ---------- Түүх (7 хоног) ---------- */

  useEffect(() => {
    let alive = true;
    storage
      .loadHistory()
      .then((h) => alive && setHistory(h))
      .catch((err) => {
        console.error("Түүх уншиж чадсангүй", err);
        if (alive) setHistory({ version: 1, entries: [], objects: {} });
      });
    return () => {
      alive = false;
    };
  }, [storage]);

  // Board өөрчлөгдөх бүрт өмнөх байдлыг түүхэнд бичнэ (зөөх, zoom бичигдэхгүй)
  const recPrev = useRef<{ where: string | null; board: BoardData } | null>(null);
  /** Дараагийн өөрчлөлтийг ямар нэрээр бичих (буцаалт гэх мэт) */
  const recNote = useRef<{ note: RecordNote; at: number } | null>(null);
  const historyReady = history !== null;
  const folderName = folderItem?.name;
  useEffect(() => {
    if (!board || !historyReady) return;
    const prev = recPrev.current;
    recPrev.current = { where, board };
    // Өөр board руу шилжсэн бол харьцуулахгүй
    if (!prev || prev.where !== where || prev.board === board) return;
    const n = recNote.current;
    recNote.current = null;
    const note = n && Date.now() - n.at < 1000 ? n.note : undefined;
    const at = where ? { id: where, name: folderName } : {};
    setHistory((h) => (h ? record(h, prev.board, board, Date.now(), note, at) : h));
  }, [board, historyReady, where, folderName]);

  /* ---------- Зургууд ---------- */

  useEffect(() => {
    let alive = true;
    storage
      .loadAssets()
      .then((a) => alive && setAssets(a))
      .catch((err) => {
        console.error("Зургууд уншиж чадсангүй", err);
        if (alive) setAssets({});
      });
    return () => {
      alive = false;
    };
  }, [storage]);

  const assetsLoaded = useRef(false);
  useEffect(() => {
    if (!assets) return;
    // Анх уншсаныг буцааж бичихгүй
    if (!assetsLoaded.current) {
      assetsLoaded.current = true;
      return;
    }
    const t = window.setTimeout(() => {
      storage.saveAssets(assets).catch((err) => console.error("Зураг хадгалж чадсангүй", err));
    }, 400);
    return () => window.clearTimeout(t);
  }, [assets, storage]);

  /* ---------- Word загварууд ---------- */

  useEffect(() => {
    let alive = true;
    storage
      .loadTemplates()
      .then((t) => alive && setTemplates(t))
      .catch((err) => {
        console.error("Загварууд уншиж чадсангүй", err);
        if (alive) setTemplates({});
      });
    return () => {
      alive = false;
    };
  }, [storage]);

  const templatesLoaded = useRef(false);
  useEffect(() => {
    if (!templates) return;
    if (!templatesLoaded.current) {
      templatesLoaded.current = true;
      return;
    }
    const t = window.setTimeout(() => {
      storage.saveTemplates(templates).catch((err) => console.error("Загвар хадгалж чадсангүй", err));
    }, 300);
    return () => window.clearTimeout(t);
  }, [templates, storage]);

  const tplList = useMemo(() => listTemplates(templates ?? {}), [templates]);

  // Хаана ч (board, folder, 7 хоногийн түүх, загвар) ашиглагдаагүй зургийг нэг удаа цэвэрлэнэ
  const assetsPruned = useRef(false);
  useEffect(() => {
    if (assetsPruned.current || !main || !folders || !history || !assets || !templates) return;
    assetsPruned.current = true;
    const next = pruneAssets(assets, main, folders, history, templates);
    if (next !== assets) setAssets(next);
  }, [main, folders, history, assets, templates]);

  /** Зургийг багасгаад хадгална */
  const addImage = useCallback(async (file: Blob) => {
    try {
      const src = await imageToDataUrl(file);
      const id = newAssetId();
      assetsRef.current = { ...assetsRef.current, [id]: src };
      setAssets((a) => ({ ...(a ?? {}), [id]: src }));
      return { id, src: srcFor(id, src) };
    } catch (err) {
      console.error(err);
      setNotice({ text: "Зургийг уншиж чадсангүй" });
      return null;
    }
  }, []);

  const pickImage = (el: HTMLDivElement, range: Range | null) => {
    imageTarget.current = { el, range };
    const input = imageInput.current;
    if (!input) return;
    input.value = "";
    input.click();
  };

  const insertImages = async (files: File[]) => {
    const target = imageTarget.current;
    if (!target || !target.el.isConnected) return;
    for (const f of files) {
      const img = await addImage(f);
      if (!img) continue;
      target.el.focus({ preventScroll: true });
      const sel = window.getSelection();
      if (target.range && target.el.contains(target.range.startContainer)) {
        sel?.removeAllRanges();
        sel?.addRange(target.range);
      }
      document.execCommand("insertHTML", false, `<img data-asset="${img.id}" src="${img.src}" style="width: 100%">`);
      target.el.dispatchEvent(new Event("input", { bubbles: true }));
      target.range = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
    }
  };

  /* ---------- Файл болгох (PDF, Word) ---------- */

  const noticeTimer = useRef(0);
  const flashNotice = (text: string) => {
    window.clearTimeout(noticeTimer.current);
    setNotice({ text });
    noticeTimer.current = window.setTimeout(() => setNotice(null), 4000);
  };

  const exportBusy = useRef(false);
  const exportDocument = async (kind: ExportKind, id: string) => {
    const d = board?.docs[id];
    if (!d || exportBusy.current) return;
    // Засаж байгаа бол хадгалагдаагүй байж болох сүүлийн бичвэрийг авна
    const live = activeDoc?.id === id ? sanitizeHtml(activeDoc.el.innerHTML) : d.html;
    exportBusy.current = true;
    window.clearTimeout(noticeTimer.current);
    setNotice({ text: kind === "pdf" ? "PDF бэлтгэж байна…" : "Word файл бэлтгэж байна…", busy: true });
    try {
      const where = await exportDoc(kind, d, live, assetsRef.current);
      if (where) flashNotice(`Хадгаллаа: ${where.split(/[\\/]/).pop()}`);
      else setNotice(null);
    } catch (err) {
      console.error("Файл болгож чадсангүй", err);
      flashNotice("Файл болгож чадсангүй");
    } finally {
      exportBusy.current = false;
    }
  };

  // 7 хоногийн түүхэнд ч үлдээгүй, устгасан folder-ийн агуулгыг цэвэрлэнэ
  const cleaned = useRef(false);
  useEffect(() => {
    if (cleaned.current || !main || !folders || !history) return;
    cleaned.current = true;
    const keep = (id: string) =>
      !!main.folders[id] || history.entries.some((e) => e.board === id || `folders/${id}` in e.before);
    const ids = Object.keys(folders).filter((id) => !keep(id));
    if (!ids.length) return;
    setFolders((fs) => {
      if (!fs) return fs;
      const next = { ...fs };
      ids.forEach((id) => delete next[id]);
      return next;
    });
  }, [main, folders, history]);

  useEffect(() => {
    if (!history) return;
    const t = window.setTimeout(() => {
      storage.saveHistory(history).catch((err) => console.error("Түүх хадгалж чадсангүй", err));
    }, 800);
    return () => window.clearTimeout(t);
  }, [history, storage]);

  /* ---------- Бүрэн дууссан өдрийг бүдгэрүүлж нуух ---------- */

  const cancelLeave = useCallback((dayId: string) => {
    (leaveTimers.current[dayId] ?? []).forEach((t) => window.clearTimeout(t));
    delete leaveTimers.current[dayId];
    setLeaving((l) => {
      if (!l[dayId]) return l;
      const next = { ...l };
      delete next[dayId];
      return next;
    });
  }, []);

  const scheduleLeave = useCallback(
    (dayId: string) => {
      cancelLeave(dayId);
      setLeaving((l) => ({ ...l, [dayId]: "hold" }));
      leaveTimers.current[dayId] = [
        window.setTimeout(() => setLeaving((l) => (l[dayId] ? { ...l, [dayId]: "fade" } : l)), 450),
        window.setTimeout(() => cancelLeave(dayId), 1000),
      ];
    },
    [cancelLeave],
  );

  useEffect(() => {
    const timers = leaveTimers.current;
    return () => Object.values(timers).flat().forEach((t) => window.clearTimeout(t));
  }, []);

  /* ---------- Note-ийг тодруулж харуулах ---------- */

  const flashNote = useCallback((key: string) => {
    setFlash(null);
    requestAnimationFrame(() => setFlash(key));
    window.setTimeout(() => setFlash((f) => (f === key ? null : f)), 950);
  }, []);

  const reveal = useCallback(
    (kind: PlacedKind, id: string) => {
      update((b) => {
        const next = bringToFront(b, kind, id);
        const n = next[kind][id];
        if (!n) return next;
        const v = next.viewport;
        const sx = n.x * v.zoom + v.panX;
        const sy = n.y * v.zoom + v.panY;
        const offscreen = sx < 16 || sy < 16 || sx > size.w - 280 || sy > size.h - CHAT_SPACE - 140;
        if (!offscreen) return next;
        return { ...next, viewport: { ...v, panX: size.w * 0.32 - n.x * v.zoom, panY: size.h * 0.22 - n.y * v.zoom } };
      });
      flashNote(`${kind}:${id}`);
    },
    [update, flashNote, size.w, size.h],
  );

  // Шинээр үүссэн note-ийг state шинэчлэгдсэний дараа харуулна
  useEffect(() => {
    const r = revealNext.current;
    if (!r || !board?.[r.kind][r.id]) return;
    revealNext.current = null;
    reveal(r.kind, r.id);
  }, [board, reveal]);

  /* ---------- Чат талбар ---------- */

  /** Чат талбараас илгээх. Юу ч үүсээгүй бол false (бичвэр талбарт үлдэнэ) */
  const submit = (draft: string): boolean => {
    if (!board) return false;
    const parsed = parseInput(draft);
    if (parsed.type === "none") return false;
    const now = Date.now();
    const spot = toWorld(size.w * 0.3, size.h * 0.42);
    if (parsed.type === "day" && where) {
      // Folder дотор өдрийн note байхгүй — folder-ийн «#хийх» жагсаалтад орно
      setBoard(addTagItem(board, FOLDER_LIST_TAG, parsed.text, now, newId(), spot));
      revealNext.current = { kind: "tags", id: FOLDER_LIST_TAG };
    } else if (parsed.type === "day") {
      cancelLeave(todayKey);
      setBoard(addItem(board, parsed.text, todayKey, now, newId(), spot));
      revealNext.current = { kind: "days", id: todayKey };
    } else if (parsed.type === "tag") {
      setBoard(addTagItem(board, parsed.tag, parsed.text, now, newId(), spot));
      revealNext.current = { kind: "tags", id: parsed.tag };
    } else if (parsed.type === "doc") {
      const id = newId();
      const esc = parsed.text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      setBoard(addDoc(board, esc ? `<h1>${esc}</h1><p><br></p>` : "", now, id, spot));
      focusNextRef.current = { kind: "docs", id };
      setEditDocId(id);
    } else if (parsed.type === "text") {
      const id = newId();
      setBoard(addText(board, parsed.text, now, id, spot));
      revealNext.current = { kind: "texts", id };
      if (!parsed.text) setEditTextId(id);
    } else if (parsed.type === "plain") {
      const id = newId();
      setBoard(addPlainNote(board, parsed.text, now, id, spot));
      revealNext.current = { kind: "notes", id };
      if (!parsed.text) setEditNoteId(id);
    } else {
      const id = newId();
      setBoard(addTable(board, parsed.title, parsed.cols, now, id, newId(), spot));
      revealNext.current = { kind: "tables", id };
    }
    return true;
  };

  /** ☰ цэснээс: хоосон энгийн note үүсгээд шууд бичүүлнэ */
  /** Холбох зураасыг устгана (буцааж болно) */
  const deleteLink = (id: string) => {
    if (!board) return;
    const r = removeLink(board, id);
    if (!r.removed) return;
    setBoard(r.board);
    setUndo(r.removed);
    setSelectedLink(null);
  };

  /*
   * Шинээр үүсгэх. at өгвөл (гарын товчлолоор) яг хулганы байгаа газарт, дэлгэц хөдөлгөхгүй.
   * at байхгүй бол (☰ цэснээс) өмнөх шигээ дэлгэцийн зүүн дээд хэсгийн сул газарт.
   */
  const placed = (b: BoardData, kind: PlacedKind, id: string, at?: Point) => (at ? moveNote(b, kind, id, at.x, at.y) : b);
  const showNew = (kind: PlacedKind, id: string, at?: Point) => {
    if (at) flashNote(`${kind}:${id}`);
    else revealNext.current = { kind, id };
  };

  /** ☰ цэс / ⇧⌘N (зөвхөн үндсэн board дээр): folder үүсгээд нэрийг нь шууд бичүүлнэ */
  const createFolder = (at?: Point) => {
    if (!main || where) return;
    const id = newId();
    setFolders((fs) => (fs ? { ...fs, [id]: folderBoard() } : fs));
    setMain(placed(addFolder(main, "Шинэ folder", Date.now(), id, toWorld(size.w * 0.3, size.h * 0.42)), "folders", id, at));
    showNew("folders", id, at);
    setRenameFolderItemId(id);
  };

  /** ☰ цэс / ⌥⌘P: A4 Word хуудас */
  const createDoc = (at?: Point) => {
    if (!board) return;
    const id = newId();
    setBoard(placed(addDoc(board, "", Date.now(), id, toWorld(size.w * 0.3, size.h * 0.2)), "docs", id, at));
    // Цэснээс бол хуудсыг дээд самбарын доор харагдахаар төвлөрүүлнэ
    if (!at) focusNextRef.current = { kind: "docs", id };
    setEditDocId(id);
  };

  /** Загвараас (эсвэл загвар засахаар) шинэ хуудас — дэлгэцийн төвд, шууд бичнэ */
  const docFromTemplate = (html: string, orient?: "landscape", tpl?: { id: string; name: string }) => {
    if (!board) return;
    const id = newId();
    const now = Date.now();
    let b = addDoc(board, html, now, id, toWorld(size.w * 0.3, size.h * 0.2));
    if (orient === "landscape") b = setDocOrient(b, id, "landscape", now);
    if (tpl) b = { ...b, docs: { ...b.docs, [id]: { ...b.docs[id], tpl } } };
    setBoard(b);
    focusNextRef.current = { kind: "docs", id };
    setEditDocId(id);
  };
  const applyTemplate = (t: TemplateView) => {
    setTplPanel(null);
    docFromTemplate(fillDate(t.source, new Date()), t.orient);
  };
  /** Загварыг board дээр хуудас болгож засна; «Загварт хадгалах» дарахад загвар руу бичигдэнэ */
  const editTemplate = (t: TemplateView | null) => {
    setTplPanel(null);
    docFromTemplate(t?.source ?? "", t?.orient, { id: t?.id ?? newTemplateId(), name: t?.name ?? "Шинэ загвар" });
  };
  const dropTplDoc = (docId: string) => {
    update((b) => removeNote(b, "docs", docId).board);
    setActiveDoc((cur) => (cur?.id === docId ? null : cur));
  };
  const saveTplDoc = (docId: string, html: string) => {
    const d = board?.docs[docId];
    if (!d?.tpl) return;
    const tpl = d.tpl;
    setTemplates((s) => saveTemplate(s ?? {}, tpl.id, { name: tpl.name, html, orient: d.orient }, Date.now()));
    dropTplDoc(docId);
    flashNotice(`«${tpl.name.trim() || "Шинэ загвар"}» загвар хадгалагдлаа`);
    setTplPanel({ focus: tpl.id });
  };
  /** Хуудасны одоогийн агуулгаас шинэ загвар; нэрийг нь шууд засуулна */
  const saveAsTemplate = (docId: string) => {
    const d = board?.docs[docId];
    if (!d) return;
    const html = activeDoc?.id === docId ? sanitizeHtml(activeDoc.el.innerHTML) : d.html;
    const id = newTemplateId();
    setTemplates((s) => saveTemplate(s ?? {}, id, { name: suggestName(html, s ?? {}), html, orient: d.orient }, Date.now()));
    activeDoc?.el.blur();
    setTplPanel({ focus: id, rename: true });
  };

  /**
   * Sticker наах. exact — яг тэр цэгт (чирж тавьсан, ⌥⌘S); үгүй бол дэлгэцийн төвийн орчмын сул газарт.
   * Жинхэнэ наалт шиг бага зэрэг хазайна.
   */
  const placeSticker = (kind: string, center?: Point) => {
    if (!board) return;
    if (kind.startsWith("map:")) return placeMap(kind.slice(4) as MapKind, center);
    const id = newId();
    const half = STICKER_DEFAULT / 2;
    const c = center ?? stickerSpot.current ?? toWorld(size.w / 2, (size.h - CHAT_SPACE) / 2);
    const exact = !!center || !!stickerSpot.current;
    stickerSpot.current = null;
    const rot = Math.round((Math.random() * 2 - 1) * 8);
    setBoard(addSticker(board, kind, Date.now(), id, { x: c.x - half, y: c.y - half }, { rot, exact }));
    flashNote(`stickers:${id}`);
  };
  const openStickers = (at?: Point) => {
    // mouseSpot нь курсороос 14px зүүн дээш — sticker-ийн төв яг курсор дээр
    stickerSpot.current = at ? { x: at.x + 14, y: at.y + 14 } : null;
    setShowStickers(true);
  };
  /** Газрын зураг: төв нь өгсөн цэг (эсвэл дэлгэцийн төв) дээр */
  const placeMap = (kind: MapKind, center?: Point) => {
    if (!board) return;
    const id = newId();
    const c = center ?? stickerSpot.current ?? toWorld(size.w / 2, (size.h - CHAT_SPACE) / 2);
    stickerSpot.current = null;
    const s = mapSize({ kind, width: MAP_DEFAULT_W[kind] });
    setBoard(addMap(board, kind, Date.now(), id, { x: c.x - s.w / 2, y: c.y - s.h / 2 }, true));
    flashNote(`maps:${id}`);
  };
  const deleteMap = (id: string) => {
    if (!board) return;
    const { board: next, removed } = removeMap(board, id);
    if (!removed) return;
    setBoard(next);
    setUndo(removed);
  };
  const deleteSticker = (id: string) => {
    if (!board) return;
    const { board: next, removed } = removeSticker(board, id);
    if (!removed) return;
    setBoard(next);
    setUndo(removed);
  };

  /** ☰ цэс / ⌥⌘X: дан бичвэр */
  const createText = (at?: Point) => {
    if (!board) return;
    const id = newId();
    setBoard(placed(addText(board, "", Date.now(), id, toWorld(size.w * 0.3, size.h * 0.42)), "texts", id, at));
    showNew("texts", id, at);
    setEditTextId(id);
  };

  /** ☰ цэс / ⌥⌘N: энгийн note */
  const createPlainNote = (at?: Point) => {
    if (!board) return;
    const id = newId();
    setBoard(placed(addPlainNote(board, "", Date.now(), id, toWorld(size.w * 0.3, size.h * 0.42)), "notes", id, at));
    showNew("notes", id, at);
    setEditNoteId(id);
  };

  /** Чат талбарт Excel-ийн хүснэгт paste хийхэд: шинэ хүснэгт үүснэ */
  const pasteTable = (grid: string[][]) => {
    if (!board || !grid.length) return;
    const id = newId();
    const spot = toWorld(size.w * 0.3, size.h * 0.42);
    setBoard(tableFromGrid(board, grid, Date.now(), id, newId, spot));
    revealNext.current = { kind: "tables", id };
  };

  /** ☰ цэс / ⌥⌘T: хоосон хүснэгт үүсгээд нэрийг нь шууд бичүүлнэ */
  const createTable = (at?: Point) => {
    if (!board) return;
    const id = newId();
    const spot = toWorld(size.w * 0.3, size.h * 0.42);
    setBoard(placed(addTable(board, "Хүснэгт", ["Багана 1", "Багана 2"], Date.now(), id, newId(), spot), "tables", id, at));
    showNew("tables", id, at);
    setRenameTableId(id);
  };

  /** Хулгана board дээр (чат талбараас дээш) байвал түүний world байрлал */
  const pointerAt = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const move = (e: PointerEvent) => (pointerAt.current = { x: e.clientX, y: e.clientY });
    const away = () => (pointerAt.current = null);
    window.addEventListener("pointermove", move);
    document.documentElement.addEventListener("mouseleave", away);
    window.addEventListener("blur", away);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("mouseleave", away);
      window.removeEventListener("blur", away);
    };
  }, []);
  const mouseSpot = (): Point | undefined => {
    const p = pointerAt.current;
    const r = boardRef.current?.getBoundingClientRect();
    if (!p || !r) return undefined;
    const sx = p.x - r.left;
    const sy = p.y - r.top;
    if (sx < 0 || sy < 0 || sx > r.width || sy > r.height - CHAT_SPACE) return undefined;
    // Курсор картын зүүн дээд буланд (бариул дээр) байхаар бага зэрэг зүүн дээш
    const w = toWorld(sx - 14, sy - 14);
    return { x: Math.round(w.x), y: Math.round(w.y) };
  };

  /* ---------- Мөрийн үйлдлүүд ---------- */

  const toggle = (kind: ListKind, noteId: string, itemId: string) => {
    if (!board) return;
    const before = board[kind][noteId];
    let next = toggleItem(board, kind, noteId, itemId, Date.now());
    const after = next[kind][noteId];
    if (kind === "days" && before && after) {
      if (!isComplete(before) && isComplete(after)) scheduleLeave(noteId);
      else if (isComplete(before) && !isComplete(after)) {
        // Дууссан самбараас буцаж board дээр гарч ирнэ
        cancelLeave(noteId);
        next = bringToFront(next, "days", noteId);
        revealNext.current = { kind: "days", id: noteId };
      }
    }
    setBoard(next);
  };

  const removeRowItem = (kind: ListKind, noteId: string, itemId: string) => {
    if (!board) return;
    const before = board[kind][noteId];
    const { board: next, removed } = removeItem(board, kind, noteId, itemId, Date.now());
    if (!removed) return;
    const after = next[kind][noteId];
    if (kind === "days" && before && after && hasPending(before) && isComplete(after)) scheduleLeave(noteId);
    setBoard(next);
    setUndo(removed);
  };

  const append = (kind: ListKind, noteId: string, itemId: string, text: string) => {
    const id = newId();
    const now = Date.now();
    update((b) => insertBlankItem(editItem(b, kind, noteId, itemId, text, now), kind, noteId, itemId, id, now));
    setEditRequest(id);
  };

  const listHandlers = (kind: ListKind, noteId: string) => ({
    onToggle: (itemId: string) => toggle(kind, noteId, itemId),
    onSave: (itemId: string, text: string) => update((b) => editItem(b, kind, noteId, itemId, text, Date.now())),
    onRemove: (itemId: string) => removeRowItem(kind, noteId, itemId),
    onDropBlank: (itemId: string) => update((b) => dropBlankItem(b, kind, noteId, itemId)),
    onAppend: (itemId: string, text: string) => append(kind, noteId, itemId, text),
    onFront: () => update((b) => bringToFront(b, kind, noteId)),
    onMove: (x: number, y: number) => update((b) => moveNote(b, kind, noteId, x, y)),
  });

  /* ---------- Tag / table note-ийн цэс ---------- */

  const deleteText = (id: string) => {
    if (!board) return;
    const { board: next, removed } = removeText(board, id);
    if (!removed) return;
    setBoard(next);
    setUndo(removed);
  };

  const deleteNote = (kind: ExtraKind, id: string) => {
    if (!board) return;
    const { board: next, removed } = removeNote(board, kind, id);
    if (!removed) return;
    setBoard(next);
    setUndo(removed);
  };

  /* ⋯ цэсний мөрүүд: дүрстэй, бүлгээрээ (sep — өмнө нь зураас) */
  const doneItem = (kind: ExtraKind, id: string, done: boolean, sep = false): MenuItem => ({
    label: done ? "Done-ийг болиулах" : "Done болгох",
    icon: <DoneMarkIcon on={!done} />,
    sep,
    onSelect: () => update((b) => toggleNoteDone(b, kind, id, Date.now())),
  });
  const colorItem = (kind: "tags" | "notes", id: string, color: number): MenuItem => ({
    label: "Өнгө солих",
    dot: TAG_COLORS[((color % TAG_COLORS.length) + TAG_COLORS.length) % TAG_COLORS.length].dot,
    onSelect: () => update((b) => cycleTagColor(b, id, Date.now(), kind)),
  });
  const hideItem = (kind: ExtraKind, id: string): MenuItem => ({
    label: "Board-оос нуух",
    icon: <HideIcon />,
    onSelect: () => update((b) => setHidden(b, kind, id, true, Date.now())),
  });
  const deleteItem = (kind: ExtraKind, id: string): MenuItem => ({
    label: "Устгах",
    icon: <TrashIcon />,
    danger: true,
    sep: true,
    onSelect: () => deleteNote(kind, id),
  });

  /* ---------- Буцаах ---------- */

  const doUndo = useCallback(() => {
    if (!undo) return;
    recNote.current = { note: { label: `Буцаалаа: ${removedLabel(undo)}`, restore: true }, at: Date.now() };
    update((b) => restore(b, undo, Date.now()));
    if (undo.kind === "item" && undo.noteKind === "days") cancelLeave(undo.noteId);
    setUndo(null);
  }, [undo, update, cancelLeave]);

  /** Түүхээс нэг үйлдлийг буцаах: зөвхөн тэр үйлдэлд хамаарсан зүйлс өмнөх байдалдаа орно */
  const historyRef = useRef(history);
  historyRef.current = history;
  const applyRestore = useCallback(
    (e: HistoryEntry) => {
      const h = historyRef.current;
      if (!h) return;
      recNote.current = { note: { label: `Буцаалаа: ${e.label}`, where: e.where.replace(/^.* › /, ""), restore: true }, at: Date.now() };
      setBoard((b) => (b ? (restoreEntry(b, h, e.id, Date.now()) ?? b) : b));
      setUndo(null);
      const target = entryTarget(e);
      if (target) revealNext.current = target;
    },
    [setBoard],
  );

  /* ---------- Folder: дотогшоо орох, гарах ---------- */

  /** Өөр board руу шилжсэний дараа хийх үйлдэл (хайлт, түүхээс) */
  const afterSwitch = useRef<{ where: string | null; run: () => void } | null>(null);
  const goTo = useCallback((target: string | null) => {
    if (target === whereRef.current) return;
    setFolders((fs) => (fs && target && !fs[target] ? { ...fs, [target]: folderBoard() } : fs));
    setWhere(target);
    setUndo(null);
    setMoved(null);
    setMovePick(null);
    setShowDone(false);
    setDrawMode(false);
    setEditRequest(null);
    setConnect(null);
    setSelectedLink(null);
  }, []);
  useEffect(() => {
    const a = afterSwitch.current;
    if (!a || a.where !== where || !board) return;
    afterSwitch.current = null;
    requestAnimationFrame(a.run);
  }, [where, board]);

  // Нээлттэй folder устсан бол (жишээ нь түүхээс) үндсэн board руу буцна
  useEffect(() => {
    if (where && main && !main.folders[where]) goTo(null);
  }, [where, main, goTo]);

  /** Өөр board дээрх зүйл бол эхлээд тийшээ шилжинэ */
  const onBoard = useCallback(
    (target: string | null, run: () => void) => {
      if (target === whereRef.current) run();
      else {
        afterSwitch.current = { where: target, run };
        goTo(target);
      }
    },
    [goTo],
  );

  /* ---------- Folder руу зөөх ---------- */

  /**
   * Нээлттэй board-оос зүйлийг өөр board руу зөөнө.
   * target: folder id, null — үндсэн board. newName өгвөл үндсэн board дээр шинэ folder үүсгээд тийшээ.
   * dragged: folder дээр чирж тавьсан бол чирэхээс өмнөх байрлал руу буцаах зөрүү
   */
  const moveTo = (kind: MoveKind, id: string, target: string | null, newName?: string, dragged?: { dx: number; dy: number }) => {
    const from = whereRef.current;
    if (!main || !folders || (target === from && newName === undefined)) return;
    const src = from ? folders[from] : main;
    if (!src) return;
    const taken = takeForMove(src, kind, id);
    if (!taken) return;
    const now = Date.now();
    let mainNext = from ? main : taken.board;
    let to = target;
    if (newName !== undefined) {
      to = newId();
      // Үндсэн board-оос зөөж байвал folder-ийг зүйлийн байсан газарт үүсгэнэ
      const o = (src[kind] as Record<string, { x: number; y: number }>)[id];
      mainNext = addFolder(mainNext, newName, now, to, from ? undefined : { x: o.x, y: o.y });
    }
    const dstPrev = to ? (folders[to] ?? folderBoard()) : mainNext;
    const v = dstPrev.viewport;
    const spot = { x: Math.round((-v.panX + 80) / v.zoom), y: Math.round((-v.panY + 90) / v.zoom) };
    const merged = sameTags(dstPrev, taken.payload);
    const dstNext = putMoved(dstPrev, taken.payload, spot);
    const name = movedName(kind, taken.payload, id);
    const toName = to ? (main.folders[to]?.name ?? (newName?.trim() || "Шинэ folder")) : undefined;
    const label = `«${name}» → ${toName ? `«${toName}»` : "Үндсэн board"} руу зөөлөө`;
    // Нээлттэй board-ын өөрчлөлтийг түүхэнд энэ нэрээр бичүүлнэ
    recNote.current = { note: { label }, at: now };
    // Очих board-ын өөрчлөлт: түүхэнд шууд
    setHistory((h) => (h ? record(h, dstPrev, dstNext, now, { label }, to ? { id: to, name: toName } : {}) : h));
    if (from) {
      setFolders((fs) => (fs ? { ...fs, [from]: taken.board, ...(to ? { [to]: dstNext } : {}) } : fs));
      setMain(to ? mainNext : dstNext);
    } else {
      setMain(mainNext);
      setFolders((fs) => (fs && to ? { ...fs, [to]: dstNext } : fs));
    }
    // Буцаахад: чирэхээс өмнөх байранд нь
    setUndo(null);
    setMoved({
      label: `«${name}» ${to ? `«${toName}» folder` : "үндсэн board"} руу зөөгдлөө`,
      from,
      to,
      payload: taken.payload,
      back: dragged ? shiftPayload(taken.payload, -dragged.dx, -dragged.dy) : taken.payload,
      merged,
      created: newName !== undefined ? to : null,
    });
    setMovePick(null);
    setDropFolder(null);
  };

  /** Сая зөөснийг буцаана */
  const undoMove = () => {
    const m = moved;
    if (!m || !main || !folders) return;
    setMoved(null);
    if (whereRef.current !== m.from) return;
    const now = Date.now();
    const label = `Буцаалаа: ${m.label}`;
    const dstPrev = m.to ? folders[m.to] : main;
    if (!dstPrev) return;
    const dstNext = dropMoved(dstPrev, m.payload, m.merged);
    recNote.current = { note: { label, restore: true }, at: now };
    setHistory((h) =>
      h ? record(h, dstPrev, dstNext, now, { label, restore: true }, m.to ? { id: m.to, name: main.folders[m.to]?.name } : {}) : h,
    );
    const back = (b: BoardData) => putMoved(b, m.back);
    if (m.from) {
      setFolders((fs) => {
        if (!fs) return fs;
        const next = { ...fs, [m.from!]: back(fs[m.from!] ?? folderBoard()) };
        if (m.to) next[m.to] = dstNext;
        return next;
      });
      if (!m.to) setMain(dstNext);
    } else {
      setMain((mb) => {
        if (!mb) return mb;
        let nb = back(mb);
        // Зөвхөн энэ зөөлтөд үүсгэсэн хоосон folder-ийг устгана
        if (m.created && nb.folders[m.created] && !Object.keys(dstNext.tags).length && !Object.keys(dstNext.notes).length && !Object.keys(dstNext.tables).length && !Object.keys(dstNext.docs).length) {
          const fs = { ...nb.folders };
          delete fs[m.created];
          nb = { ...nb, folders: fs };
        }
        return nb;
      });
      if (m.to) setFolders((fs) => (fs ? { ...fs, [m.to!]: dstNext } : fs));
    }
  };

  useEffect(() => {
    if (!moved) return;
    const t = window.setTimeout(() => setMoved(null), 6000);
    return () => window.clearTimeout(t);
  }, [moved]);

  const moveItem = (kind: MoveKind, id: string): MenuItem => ({
    label: where ? "Өөр газар зөөх…" : "Folder руу зөөх…",
    icon: <MoveIcon />,
    sep: true,
    onSelect: () => setMovePick({ kind, id }),
  });

  // Note-ийг folder дээр чирж тавихад зөөнө (зөвхөн үндсэн board дээр folder байна)
  const dragFrom = useRef<{ key: string; x: number; y: number } | null>(null);
  const dropActions = useRef({ moveTo, setDropFolder, main });
  dropActions.current = { moveTo, setDropFolder, main };
  useEffect(() => {
    const MOVABLE = new Set(["tags", "notes", "tables", "docs", "frames", "texts", "stickers", "maps"]);
    const folderAt = (x: number, y: number) => {
      for (const el of document.elementsFromPoint(x, y)) {
        const k = el.closest("[data-key^='folders:']")?.getAttribute("data-key");
        if (k) return k.slice(8);
      }
      return null;
    };
    const posOf = (key: string) => {
      const [kind, id] = key.split(":");
      const o = (dropActions.current.main?.[kind as MoveKind] as Record<string, { x: number; y: number }> | undefined)?.[id];
      return o ? { x: o.x, y: o.y } : null;
    };
    const on = (ev: Event) => {
      const d = (ev as CustomEvent<DragSignal>).detail;
      const [kind, id] = d.key.split(":");
      if (whereRef.current || !MOVABLE.has(kind)) return;
      const a = dropActions.current;
      if (d.phase === "start") {
        const p = posOf(d.key);
        dragFrom.current = p ? { key: d.key, ...p } : null;
        return;
      }
      const f = folderAt(d.x, d.y);
      if (d.phase === "move") {
        a.setDropFolder(f);
        return;
      }
      a.setDropFolder(null);
      const start = dragFrom.current;
      dragFrom.current = null;
      if (!f) return;
      const now = posOf(d.key);
      const dragged = start && now && start.key === d.key ? { dx: now.x - start.x, dy: now.y - start.y } : undefined;
      a.moveTo(kind as MoveKind, id, f, undefined, dragged);
    };
    window.addEventListener("sb-drag", on);
    return () => window.removeEventListener("sb-drag", on);
  }, []);

  const restoreFromHistory = useCallback(
    (e: HistoryEntry) => {
      const target = e.board ?? null;
      if (target && !main?.folders[target]) {
        // Folder нь устсан: агуулгыг нь чимээгүй сэргээнэ (folder-ийг буцаавал харагдана)
        const h = historyRef.current;
        if (h) setFolders((fs) => (fs?.[target] ? { ...fs, [target]: restoreEntry(fs[target], h, e.id, Date.now()) ?? fs[target] } : fs));
        return;
      }
      onBoard(target, () => applyRestore(e));
    },
    [main, onBoard, applyRestore],
  );

  useEffect(() => {
    if (!undo) return;
    const t = window.setTimeout(() => setUndo(null), 5000);
    return () => window.clearTimeout(t);
  }, [undo]);

  /* ---------- Zoom ба гүйлгэлт ---------- */

  const zoomBy = useCallback(
    (factor: number, cx = size.w / 2, cy = (size.h - CHAT_SPACE) / 2) =>
      setViewport(zoomAround(vpRef.current, vpRef.current.zoom * factor, cx, cy)),
    [setViewport, size.w, size.h],
  );

  const zoomStep = useCallback(
    (dir: 1 | -1) => {
      const z = vpRef.current.zoom;
      const next = Math.round((z + dir * 0.1) * 10) / 10;
      zoomBy(next / z);
    },
    [zoomBy],
  );

  const fit = useCallback(() => {
    // Дэлгэцэнд зурагдаагүй картууд ч орохын тулд өгөгдлөөс тооцно
    const bounds = layoutBounds(layoutRef.current.list);
    setViewport(fitViewport(bounds, size.w, size.h - CHAT_SPACE));
  }, [setViewport, size.w, size.h]);

  /* ---------- Хайлт, газрын зураг: тодорхой газар руу очих ---------- */

  const boardData = useRef(board);
  boardData.current = board;

  /** world-ийн (x, y) цэгийг дэлгэцийн голд авчирна; smooth бол зөөлөн гулсана */
  const centerOn = useCallback(
    (x: number, y: number, smooth: boolean, zoom?: number) => {
      if (smooth) {
        setGlide(true);
        window.clearTimeout(glideTimer.current);
        glideTimer.current = window.setTimeout(() => setGlide(false), 450);
      }
      const z = clampZoom(zoom ?? vpRef.current.zoom);
      setViewport({ zoom: z, panX: size.w / 2 - x * z, panY: (size.h - CHAT_SPACE) / 2 - y * z });
    },
    [setViewport, size.w, size.h],
  );

  /** Note/хүснэгт/хүрээг голд нь авчирч тодруулна. Хэт жижиг zoom-оос уншигдахуйц болгоно. */
  const focusOn = useCallback(
    (kind: PlacedKind | "frames", id: string) => {
      const b = boardData.current;
      const n = b && (kind === "frames" ? b.frames[id] : b[kind][id]);
      if (!n) return;
      const box = layoutRef.current.byKey.get(`${kind}:${id}`);
      const w = box?.w ?? 280;
      const h = box?.h ?? 200;
      const availW = size.w - 80;
      // Word хуудсыг засах үед дээд самбар гарах тул доошлуулж байрлуулна
      const availH = size.h - CHAT_SPACE - (kind === "docs" ? 150 : 80);
      let z = vpRef.current.zoom < 0.75 ? 1 : vpRef.current.zoom;
      if (w * z > availW || h * z > availH) z = Math.max(0.5, Math.min(availW / w, availH / h, z));
      // Өндөр зүйлийн дээд хэсгийг харуулна
      // Өндөр зүйл (A4 хуудас гэх мэт): дээд хэсэг нь дээд самбарын доор харагдана
      const cy =
        kind === "docs" || h * z > availH ? n.y + ((size.h - CHAT_SPACE) / 2 - 100) / z : n.y + h / 2;
      centerOn(n.x + w / 2, cy, true, z);
      if (kind !== "frames") {
        update((x) => bringToFront(x, kind, id));
        flashNote(`${kind}:${id}`);
      }
    },
    [centerOn, update, flashNote, size.w, size.h],
  );

  useEffect(() => {
    const f = focusNextRef.current;
    if (!f || !board || !(f.kind === "frames" ? board.frames[f.id] : board[f.kind][f.id])) return;
    focusNextRef.current = null;
    // Шинээр board руу гарсан note DOM-д орсны дараа хэмжинэ
    requestAnimationFrame(() => focusOn(f.kind, f.id));
  }, [board, focusOn]);

  const pickSearch = useCallback(
    (h: SearchHit) => {
      if (h.kind === "folders") {
        goTo(h.id);
        return;
      }
      onBoard(h.boardId ?? null, () => pickHere(h));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [goTo, onBoard],
  );

  const pickHere = useCallback(
    (h: SearchHit) => {
      if (h.place === "done") {
        setShowDone(true);
        return;
      }
      if (h.place === "hidden" && (h.kind === "tags" || h.kind === "tables" || h.kind === "notes" || h.kind === "docs")) {
        update((b) => setHidden(b, h.kind as ExtraKind, h.id, false, Date.now()));
        focusNextRef.current = { kind: h.kind, id: h.id };
        return;
      }
      focusOn(h.kind, h.id);
    },
    [focusOn, update],
  );

  // Trackpad: чимхэх (ctrl+wheel) → zoom, хоёр хуруугаар гүйлгэх → board хөдөлнө
  useEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest(".card-body, .done-panel, .menu, .history-panel, .search, .minimap")) return;
      e.preventDefault();
      const v = vpRef.current;
      if (e.ctrlKey || e.metaKey) {
        const box = el.getBoundingClientRect();
        setViewport(zoomAround(v, v.zoom * Math.exp(-e.deltaY * 0.01), e.clientX - box.left, e.clientY - box.top));
      } else {
        setViewport({ ...v, panX: v.panX - e.deltaX, panY: v.panY - e.deltaY });
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [setViewport]);

  // Хоосон газрыг чирэхэд board гүйлгэгдэнэ
  const onBoardPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || e.target !== e.currentTarget) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    setShowDone(false);
    e.currentTarget.setPointerCapture(e.pointerId);
    panStart.current = { px: e.clientX, py: e.clientY, vp: vpRef.current };
    setPanning(true);
  };
  const onBoardPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const s = panStart.current;
    if (!s) return;
    setViewport({ ...s.vp, panX: s.vp.panX + e.clientX - s.px, panY: s.vp.panY + e.clientY - s.py });
  };
  const onBoardPointerUp = () => {
    panStart.current = null;
    setPanning(false);
  };

  /* ---------- Хүрээ зурах ---------- */

  const boardPoint = (e: ReactPointerEvent<HTMLElement>) => {
    const box = boardRef.current!.getBoundingClientRect();
    return toWorld(e.clientX - box.left, e.clientY - box.top);
  };
  const onDrawDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = boardPoint(e);
    drawStart.current = p;
    setDrawRect({ x: p.x, y: p.y, w: 0, h: 0 });
  };
  const onDrawMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const a = drawStart.current;
    if (!a) return;
    const p = boardPoint(e);
    setDrawRect({ x: Math.min(a.x, p.x), y: Math.min(a.y, p.y), w: Math.abs(p.x - a.x), h: Math.abs(p.y - a.y) });
  };
  const onDrawUp = () => {
    const r = drawRect;
    drawStart.current = null;
    setDrawRect(null);
    if (!r || r.w < 60 || r.h < 60) return;
    const id = newId();
    update((b) => addFrame(b, r, id, Date.now()));
    setDrawMode(false);
    setRenameFrameId(id);
  };

  /* ---------- Гарын товчлол ---------- */

  const privacyRef = useRef(privacy);
  privacyRef.current = privacy;

  // Товчлолоос дуудах үйлдлүүд — үргэлж хамгийн сүүлийн board-той ажиллахын тулд ref-ээр
  const keyActions = useRef({
    createPlainNote: (_at?: Point) => {},
    createDoc: (_at?: Point) => {},
    createTable: (_at?: Point) => {},
    createFolder: (_at?: Point) => {},
    createText: (_at?: Point) => {},
    openStickers: (_at?: Point) => {},
    mouseSpot: (): Point | undefined => undefined,
    startConnect: () => {},
    startFrame: () => {},
    deleteLink: (_id: string) => {},
  });
  keyActions.current = {
    openStickers,
    createPlainNote,
    createDoc,
    createTable,
    createFolder,
    createText,
    mouseSpot,
    startConnect: () => {
      setSelectedLink(null);
      setDrawMode(false);
      setConnect({ from: null, to: null });
    },
    startFrame: () => {
      setConnect(null);
      setDrawMode(true);
    },
    deleteLink,
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const typing = isTyping(document.activeElement);
      // Үсгийн товчлолыг e.code-оор шалгана: монгол (кирилл) гарын байрлалд ч ажиллана
      const code = e.code;
      const act = keyActions.current;
      const run = (fn: () => void) => {
        e.preventDefault();
        fn();
      };
      if (mod && !e.altKey && !e.shiftKey && code === "KeyL") return run(() => setPrivacy(true));
      if (mod && !e.altKey && !e.shiftKey && code === "KeyO") return run(() => setPrivacy(false));
      // Нууц горимд бусад товчлол ажиллахгүй
      if (privacyRef.current) {
        e.preventDefault();
        return;
      }
      if (mod && e.altKey && !e.shiftKey) {
        // ⌥⌘ — шинээр үүсгэх: хулгана байгаа газарт
        if (code === "KeyN") run(() => act.createPlainNote(act.mouseSpot()));
        else if (code === "KeyP") run(() => act.createDoc(act.mouseSpot()));
        else if (code === "KeyT") run(() => act.createTable(act.mouseSpot()));
        else if (code === "KeyX") run(() => act.createText(act.mouseSpot()));
        else if (code === "KeyS") run(() => act.openStickers(act.mouseSpot()));
        else if (code === "KeyL") run(act.startConnect);
        else if (code === "KeyF") run(act.startFrame);
        return;
      }
      if (mod && e.shiftKey && code === "KeyN") {
        // ⇧⌘N — folder (Finder-тэй адил); folder дотор folder үүсэхгүй
        run(() => {
          if (!whereRef.current) act.createFolder(act.mouseSpot());
        });
        return;
      }
      // Хүснэгтийн нүд сонгогдсон (засаагүй) үед ⌘Z — апп-ын буцаах (цэвэрлэсэн, буулгасан нүднүүд)
      const cellPicked = !!document.activeElement?.matches?.(".table .cell.nav, .table.multi .cell");
      if (mod && code === "KeyZ" && !e.shiftKey && undo && (!typing || cellPicked)) run(doUndo);
      else if (mod && e.key === "ArrowUp" && whereRef.current && !typing) run(() => goTo(null));
      else if (mod && (code === "Slash" || e.key === "/")) run(() => setShowHelp((v) => (v ? false : "features")));
      else if (mod && (code === "KeyK" || code === "KeyF")) run(() => searchRef.current?.open());
      else if (mod && code === "KeyN") run(() => chatRef.current?.focus());
      else if (mod && code === "KeyY") run(() => setShowHistory((v) => !v));
      else if (mod && (code === "Equal" || code === "NumpadAdd" || e.key === "+" || e.key === "=")) run(() => zoomStep(1));
      else if (mod && (code === "Minus" || code === "NumpadSubtract" || e.key === "-")) run(() => zoomStep(-1));
      else if (mod && (code === "Digit0" || code === "Numpad0")) run(() => zoomBy(1 / vpRef.current.zoom));
      else if ((e.key === "Delete" || e.key === "Backspace") && selectedLink && !typing) run(() => act.deleteLink(selectedLink));
      else if (e.key === "Escape") {
        if (connect) setConnect(null);
        else if (selectedLink) setSelectedLink(null);
        else if (drawMode) setDrawMode(false);
        else if (showHelp) setShowHelp(false);
        else if (showHistory) setShowHistory(false);
        else if (showDone) setShowDone(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [undo, doUndo, drawMode, showDone, showHistory, showHelp, zoomStep, zoomBy, connect, selectedLink, setPrivacy]);

  // Дууссан самбарын гадна дарвал хаагдана
  useEffect(() => {
    if (!showDone) return;
    const onDown = (e: PointerEvent) => {
      if (!doneWrapRef.current?.contains(e.target as Node)) setShowDone(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [showDone]);

  /* ---------- Харуулах ---------- */

  // Жагсаалтууд: board хөдлөхөд (viewport) дахин эрэмбэлэхгүй — зөвхөн агуулга өөрчлөгдөхөд
  const bDays = board?.days;
  const bTags = board?.tags;
  const bTables = board?.tables;
  const bNotes = board?.notes;
  const bDocs = board?.docs;
  const bFrames = board?.frames;
  const bTexts = board?.texts;
  const bStickers = board?.stickers;
  const bMaps = board?.maps;
  const mainFolders = !where ? main?.folders : undefined;
  const lists = useMemo(() => {
    const b = board;
    const days = b ? sortedDays(b) : [];
    const tags = b ? sortedTags(b) : [];
    const tables = b ? sortedTables(b) : [];
    const plainNotes = b ? sortedPlain(b) : [];
    const docs = b ? sortedDocs(b) : [];
    return {
      days,
      tags,
      tables,
      visiblePlain: plainNotes.filter((n) => !n.hidden),
      hiddenPlain: plainNotes.filter((n) => n.hidden),
      docs,
      visibleDocs: docs.filter((d) => !d.hidden),
      hiddenDocs: docs.filter((d) => d.hidden),
      onBoardDays: days.filter((d) => hasPending(d) || leaving[d.id]),
      visibleTags: tags.filter((t) => !t.hidden),
      visibleTables: tables.filter((t) => !t.hidden),
      doneDays: days.filter((d) => isComplete(d) && !leaving[d.id]),
      hiddenTags: tags.filter((t) => t.hidden),
      hiddenTables: tables.filter((t) => t.hidden),
      pending: b ? pendingCount(b) : 0,
      folderItems: mainFolders ? Object.values(mainFolders).sort((a, b2) => a.createdAt - b2.createdAt) : [],
      frames: b ? Object.values(b.frames).sort((a, b2) => a.createdAt - b2.createdAt) : [],
      texts: b ? sortedTexts(b) : [],
      stickers: b ? sortedStickers(b) : [],
      maps: b ? sortedMaps(b) : [],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bDays, bTags, bTables, bNotes, bDocs, bFrames, bTexts, bStickers, bMaps, mainFolders, leaving]);
  const { days, tags, visiblePlain, hiddenPlain, visibleDocs, hiddenDocs, onBoardDays, visibleTags, visibleTables, doneDays, hiddenTags, hiddenTables, pending, folderItems, frames, texts, stickers, maps } = lists;
  const doneCount = doneDays.length + hiddenTags.length + hiddenTables.length + hiddenPlain.length + hiddenDocs.length;
  const isEmpty =
    !!board && !onBoardDays.length && !visibleTags.length && !visibleTables.length && !visiblePlain.length && !visibleDocs.length && !folderItems.length && !texts.length && !stickers.length && !maps.length;

  /** Хайлт: үндсэн board + бүх folder */
  const searchScopes = useMemo<SearchScope[]>(() => {
    if (!main || !folders) return [];
    return [
      { board: main },
      ...Object.values(main.folders)
        .filter((f) => folders[f.id])
        .map((f) => ({ id: f.id, name: f.name, board: folders[f.id] })),
    ];
  }, [main, folders]);

  /** Folder-ийн карт дээр: доторх note, хийгдээгүй мөрийн тоо */
  const folderStats = (id: string) => {
    const fb = folders?.[id];
    if (!fb) return { notes: 0, pending: 0 };
    const notes =
      Object.values(fb.tags).filter((t) => !t.hidden).length +
      Object.values(fb.tables).filter((t) => !t.hidden).length +
      Object.values(fb.notes).filter((n) => !n.hidden).length +
      Object.values(fb.docs).filter((n) => !n.hidden).length;
    return { notes, pending: pendingCount(fb) };
  };

  const cardPos = board
    ? {
        x: board.pendingCard.x < 0 ? (size.w - (board.pendingCard.w ?? CARD_WIDTH) - 28 - vp.panX) / vp.zoom : board.pendingCard.x,
        y: board.pendingCard.y,
      }
    : { x: 0, y: 0 };

  // «Хийгдээгүй» картыг хэзээ ч чирээгүй бол (шинэ folder гэх мэт) байрлал нь хадгалагдаагүй тул
  // дэлгэцтэй хамт баруун, зүүн тийш дагаж хөдөлдөг байсан. Анх харагдах үед нь board дээр тогтооно.
  const cardUnplaced = !!board && board.pendingCard.x < 0 && size.w > 0;
  useEffect(() => {
    if (!cardUnplaced) return;
    update((b) => (b.pendingCard.x < 0 ? moveCard(b, Math.round(cardPos.x), b.pendingCard.y) : b));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardUnplaced, where]);

  // Цэгэн дэвсгэр: маш жижиг zoom-д цэгүүд нягтарч саарал болохгүйн тулд алхмыг томруулна
  let dot = 22 * vp.zoom;
  while (dot < 11) dot *= 2;

  const today = parseDayKey(todayKey);
  const todayText = `${today.getMonth() + 1}-р сарын ${today.getDate()}, ${weekdayName(todayKey)}`;
  /* ---------- Зөвхөн дэлгэцэнд харагдах картыг зурах ---------- */

  // Зурагдсан картын жинхэнэ хэмжээ (нэг удаа хэмжээд кэшлэнэ)
  const sizeCache = useRef<SizeCache>(new Map());
  const [sizeTick, setSizeTick] = useState(0);
  const sizeRO = useRef<ResizeObserver | null>(null);
  const observed = useRef(new Set<HTMLElement>());
  useEffect(() => {
    let raf = 0;
    const ro = new ResizeObserver((entries) => {
      let changed = false;
      for (const e of entries) {
        const el = e.target as HTMLElement;
        const k = el.dataset.key;
        if (!k || !el.isConnected) continue;
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        const c = sizeCache.current.get(k);
        if (!c || Math.abs(c.w - w) > 1 || Math.abs(c.h - h) > 1) {
          sizeCache.current.set(k, { w, h });
          changed = true;
        }
      }
      if (changed && !raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          setSizeTick((t) => t + 1);
        });
    });
    sizeRO.current = ro;
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);
  useLayoutEffect(() => {
    const ro = sizeRO.current;
    const w = worldRef.current;
    if (!ro || !w) return;
    for (const el of observed.current)
      if (!el.isConnected) {
        ro.unobserve(el);
        observed.current.delete(el);
      }
    w.querySelectorAll<HTMLElement>(":scope > [data-key]:not([data-lod])").forEach((el) => {
      if (observed.current.has(el)) return;
      observed.current.add(el);
      ro.observe(el);
    });
  });
  // Folder солигдоход өөр картууд
  useEffect(() => {
    sizeCache.current.clear();
  }, [where]);

  // Курсор байгаа (бичиж буй) карт дэлгэцээс гарсан ч зурагдсан хэвээр байна — бичиж буй зүйл алдагдахгүй
  const [focusKey, setFocusKey] = useState<string | null>(null);
  useEffect(() => {
    const w = worldRef.current;
    if (!w) return;
    const into = (e: FocusEvent) => setFocusKey((e.target as HTMLElement).closest?.("[data-key]")?.getAttribute("data-key") ?? null);
    const out = (e: FocusEvent) => {
      const next = e.relatedTarget as HTMLElement | null;
      if (!next || !w.contains(next)) setFocusKey(null);
    };
    w.addEventListener("focusin", into);
    w.addEventListener("focusout", out);
    return () => {
      w.removeEventListener("focusin", into);
      w.removeEventListener("focusout", out);
    };
  }, []);

  const cardBox = board ? { x: cardPos.x, y: cardPos.y, w: board.pendingCard.w, h: board.pendingCard.h } : null;
  const layout = useMemo(() => {
    const list = buildLayout(
      {
        days: onBoardDays,
        tags: visibleTags,
        notes: visiblePlain,
        tables: visibleTables,
        docs: visibleDocs,
        texts,
        stickers,
        maps,
        folders: folderItems,
        frames,
        card: cardBox,
        todayKey,
        dark: resolvedTheme === "dark",
      },
      sizeCache.current,
    );
    return { list, byKey: new Map(list.map((b) => [b.key, b])) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lists, sizeTick, todayKey, resolvedTheme, cardBox?.x, cardBox?.y, cardBox?.w, cardBox?.h]);
  layoutRef.current = layout;

  // Дэлгэцийн хүрээ (world) — эргэн тойронд нь нэг дэлгэцийн хагас нөөцтэй (хурдан гүйлгэхэд хоосон харагдахгүй)
  const pad = Math.max(size.w, size.h) / 2 / vp.zoom;
  const viewRect = { x: -vp.panX / vp.zoom - pad, y: -vp.panY / vp.zoom - pad, w: size.w / vp.zoom + 2 * pad, h: size.h / vp.zoom + 2 * pad };
  const pinned = new Set<string>(
    [
      focusKey,
      editNoteId && `notes:${editNoteId}`,
      editDocId && `docs:${editDocId}`,
      activeDoc && `docs:${activeDoc.id}`,
      renameTableId && `tables:${renameTableId}`,
      renameFrameId && `frames:${renameFrameId}`,
      renameFolderItemId && `folders:${renameFolderItemId}`,
      editTextId && `texts:${editTextId}`,
    ].filter((k): k is string => !!k),
  );
  const inView = new Set<string>();
  for (const b of layout.list) if (intersects(b, viewRect)) inView.add(b.key);
  // Хол жижигрүүлээд олон карт харагдаж байвал хөнгөн дүрслэл (өнгөт тэгш өнцөгт + нэр)
  const LOD_ZOOM = 0.4;
  const LOD_MIN = 80;
  const lod = vp.zoom < LOD_ZOOM && inView.size > LOD_MIN;
  /** Бүрэн карт зурах уу */
  const full = (key: string) => pinned.has(key) || (!lod && inView.has(key)) || (lod && key.startsWith("frames:") && inView.has(key));
  const lodBoxes = lod
    ? layout.list.filter((b) => inView.has(b.key) && !pinned.has(b.key) && b.kind !== "frames" && b.kind !== "card" && b.kind !== "texts" && b.kind !== "stickers" && b.kind !== "maps")
    : [];
  const rectOf = useCallback((k: string) => layoutRef.current.byKey.get(k), []);

  return (
    <div className="app">
      <header className={isTauri() ? "titlebar tauri" : "titlebar"} data-tauri-drag-region>
        <span className="titlebar-title">Sticky Board</span>
        <span className="titlebar-date">{todayText}</span>
      </header>

      <main
        // Нууц горимд доорх юу ч дарагдахгүй, Tab-аар ч хүрэхгүй
        inert={privacy || undefined}
        aria-hidden={privacy || undefined}
        className={panning ? "board panning" : "board"}
        ref={boardRef}
        style={{
          backgroundSize: `${dot}px ${dot}px`,
          backgroundPosition: `${vp.panX}px ${vp.panY}px`,
        }}
        onPointerDown={onBoardPointerDown}
        onPointerDownCapture={(e) => {
          // Зураасаас гадуур дарвал сонголт арилна
          if (selectedLink && !(e.target as HTMLElement).closest(".link-hit, .link-toolbar")) setSelectedLink(null);
        }}
        onPointerMove={onBoardPointerMove}
        onPointerUp={onBoardPointerUp}
        onPointerCancel={onBoardPointerUp}
        onScroll={(e) => {
          // overflow: clip-гүй хуучин WebKit-д: board санамсаргүй гүйлгэгдвэл буцаана
          const el = e.currentTarget;
          if (el.scrollLeft || el.scrollTop) el.scrollTo(0, 0);
        }}
      >
        <div ref={worldRef} className={glide ? "world glide" : "world"} style={{ transform: `translate(${vp.panX}px, ${vp.panY}px) scale(${vp.zoom})` }}>
          {frames.filter((f) => full(`frames:${f.id}`)).map((f) => (
            <FrameBox
              key={f.id}
              frame={f}
              scale={vp.zoom}
              renaming={renameFrameId === f.id}
              onRenameStart={() => setRenameFrameId(f.id)}
              onRename={(name) => {
                update((b) => renameFrame(b, f.id, name, Date.now()));
                setRenameFrameId(null);
              }}
              onDragStart={() => {
                if (board) frameDrag.current = { origin: { x: f.x, y: f.y }, members: frameMembers(board, f.id) };
              }}
              onDrag={(dx, dy) => {
                const d = frameDrag.current;
                if (d) update((b) => placeFrame(b, f.id, d.origin, d.members, dx, dy));
              }}
              onResize={(w, h) => update((b) => resizeFrame(b, f.id, w, h))}
              onRemove={() => {
                if (!board) return;
                const { board: next, removed } = removeFrame(board, f.id);
                setBoard(next);
                setUndo(removed);
              }}
              moveLabel={where ? "Өөр газар зөөх" : "Folder руу зөөх"}
              onMoveTo={() => setMovePick({ kind: "frames", id: f.id })}
            />
          ))}

          {/* Хүрээнүүдийн дараа: хүрээ доторх зураас дээр ч дарж болно */}
          {board && (
            <LinkLayer
              links={Object.values(board.links).filter((l) => endVisible(board, l.from) && endVisible(board, l.to))}
              rectOf={rectOf}
              selected={selectedLink}
              onSelect={setSelectedLink}
              onToggleArrow={(id) => update((b) => toggleLinkArrow(b, id, Date.now()))}
              onReverse={(id) => update((b) => reverseLink(b, id, Date.now()))}
              onRemove={deleteLink}
              draft={connect}
            />
          )}

          {drawRect && (
            <div className="frame-draft" style={{ left: drawRect.x, top: drawRect.y, width: drawRect.w, height: drawRect.h }} />
          )}

          {/* Хол жижигрүүлсэн үед: хөнгөн дүрслэл. Дарвал тэр карт руу томруулна */}
          {lodBoxes.map((b) => (
            <div
              key={`lod:${b.key}`}
              className={`lod k-${b.kind}`}
              data-lod
              style={{ left: b.x, top: b.y, width: b.w, height: b.h, background: b.color }}
              title={b.label}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => focusOn(b.kind as PlacedKind, b.id)}
            >
              <span>{b.label}</span>
            </div>
          ))}

          {onBoardDays.filter((d) => full(`days:${d.id}`)).map((day) => {
            const h = listHandlers("days", day.id);
            return (
              <NoteCard
                key={`d:${day.id}`}
                kind="days"
                note={day}
                isToday={day.id === todayKey}
                scale={vp.zoom}
                leaving={leaving[day.id] === "fade"}
                flash={flash === `days:${day.id}`}
                canAppend={canAddItems("days", day.id, todayKey)}
                autoEditId={editRequest}
                onAutoEditDone={() => setEditRequest(null)}
                {...h}
              />
            );
          })}

          {visibleTags.filter((t) => full(`tags:${t.id}`)).map((tag) => {
            const h = listHandlers("tags", tag.id);
            return (
              <NoteCard
                key={`t:${tag.id}`}
                kind="tags"
                note={tag}
                scale={vp.zoom}
                leaving={false}
                flash={flash === `tags:${tag.id}`}
                canAppend
                autoEditId={editRequest}
                onAutoEditDone={() => setEditRequest(null)}
                menu={[
                  doneItem("tags", tag.id, tag.done),
                  colorItem("tags", tag.id, tag.color),
                  moveItem("tags", tag.id),
                  hideItem("tags", tag.id),
                  deleteItem("tags", tag.id),
                ]}
                {...h}
              />
            );
          })}

          {folderItems.filter((f) => full(`folders:${f.id}`)).map((f) => (
            <FolderCard
              key={`f:${f.id}`}
              folder={f}
              scale={vp.zoom}
              flash={flash === `folders:${f.id}`}
              stats={folderStats(f.id)}
              dropping={dropFolder === f.id}
              renaming={renameFolderItemId === f.id}
              onRename={(name) => {
                update((b) => renameFolder(b, f.id, name, Date.now()));
                setRenameFolderItemId(null);
              }}
              menu={[
                { label: "Нээх", icon: <OpenIcon />, onSelect: () => goTo(f.id) },
                { label: "Нэр өөрчлөх", icon: <PencilIcon />, onSelect: () => setRenameFolderItemId(f.id) },
                {
                  label: "Устгах",
                  icon: <TrashIcon />,
                  sep: true,
                  danger: true,
                  onSelect: () => {
                    if (!board) return;
                    const r = removeFolder(board, f.id);
                    setBoard(r.board);
                    setUndo(r.removed);
                  },
                },
              ]}
              onOpen={() => goTo(f.id)}
              onFront={() => update((b) => bringToFront(b, "folders", f.id))}
              onMove={(x, y) => update((b) => moveNote(b, "folders", f.id, x, y))}
            />
          ))}

          {visibleDocs.filter((d) => full(`docs:${d.id}`)).map((d) => (
            <DocCard
              key={`d:${d.id}`}
              doc={d}
              assets={assets ?? {}}
              scale={vp.zoom}
              flash={flash === `docs:${d.id}`}
              autoFocus={editDocId === d.id}
              onAutoFocusDone={() => setEditDocId(null)}
              menu={[
                { label: "PDF болгох…", hint: ".pdf", icon: <ExportIcon />, onSelect: () => void exportDocument("pdf", d.id) },
                { label: "Word болгох…", hint: ".docx", icon: <ExportIcon />, onSelect: () => void exportDocument("docx", d.id) },
                {
                  label: d.orient === "landscape" ? "Босоо хуудас" : "Хэвтээ хуудас",
                  icon: <OrientIcon landscape={d.orient !== "landscape"} />,
                  sep: true,
                  onSelect: () => update((b) => setDocOrient(b, d.id, d.orient === "landscape" ? "portrait" : "landscape", Date.now())),
                },
                { label: "Загвар болгох", icon: <TemplateIcon />, onSelect: () => saveAsTemplate(d.id) },
                doneItem("docs", d.id, d.done),
                moveItem("docs", d.id),
                hideItem("docs", d.id),
                deleteItem("docs", d.id),
              ]}
              onFront={() => update((b) => bringToFront(b, "docs", d.id))}
              onMove={(x, y) => update((b) => moveNote(b, "docs", d.id, x, y))}
              onSave={(html) => update((b) => editDoc(b, d.id, html, Date.now()))}
              templates={tplList}
              onOrient={(l) => update((b) => setDocOrient(b, d.id, l ? "landscape" : "portrait", Date.now()))}
              onTemplates={() => setTplPanel({})}
              onTplName={(name) =>
                update((b) => {
                  const cur = b.docs[d.id];
                  return cur?.tpl ? { ...b, docs: { ...b.docs, [d.id]: { ...cur, tpl: { ...cur.tpl, name: name.slice(0, 60) } } } } : b;
                })
              }
              onTplSave={(html) => saveTplDoc(d.id, html)}
              onTplCancel={() => {
                dropTplDoc(d.id);
                setTplPanel({ focus: d.tpl?.id });
              }}
              onEditing={(el) => setActiveDoc((cur) => (el ? { id: d.id, el } : cur?.id === d.id ? null : cur))}
              onImage={addImage}
            />
          ))}

          {/* Дан бичвэр: хол жижигрүүлсэн үед ч өөрөөрөө (хөнгөн) */}
          {maps
            .filter((mp) => inView.has(`maps:${mp.id}`))
            .map((mp) => (
              <MapCard
                key={`m:${mp.id}`}
                map={mp}
                scale={vp.zoom}
                flash={flash === `maps:${mp.id}`}
                onFront={() => update((b) => bringToFront(b, "maps", mp.id))}
                onMove={(x, y) => update((b) => moveNote(b, "maps", mp.id, x, y))}
                onEdit={(patch) => update((b) => editMap(b, mp.id, patch, Date.now()))}
                onOpen={() => setMapEdit(mp.id)}
                onRemove={() => deleteMap(mp.id)}
                moveLabel={where ? "Өөр газар зөөх" : "Folder руу зөөх"}
                onMoveTo={() => setMovePick({ kind: "maps", id: mp.id })}
              />
            ))}

          {stickers
            .filter((st) => inView.has(`stickers:${st.id}`))
            .map((st) => (
              <StickerCard
                key={`s:${st.id}`}
                sticker={st}
                name={stickerName(st.kind)}
                scale={vp.zoom}
                flash={flash === `stickers:${st.id}`}
                onFront={() => update((b) => bringToFront(b, "stickers", st.id))}
                onMove={(x, y) => update((b) => moveNote(b, "stickers", st.id, x, y))}
                onStyle={(patch) => update((b) => styleSticker(b, st.id, patch, Date.now()))}
                onRemove={() => deleteSticker(st.id)}
                moveLabel={where ? "Өөр газар зөөх" : "Folder руу зөөх"}
                onMoveTo={() => setMovePick({ kind: "stickers", id: st.id })}
              />
            ))}

          {texts
            .filter((t) => pinned.has(`texts:${t.id}`) || inView.has(`texts:${t.id}`))
            .map((t) => (
              <TextItemCard
                key={`t:${t.id}`}
                text={t}
                scale={vp.zoom}
                flash={flash === `texts:${t.id}`}
                autoEdit={editTextId === t.id}
                onAutoEditDone={() => setEditTextId(null)}
                onFront={() => update((b) => bringToFront(b, "texts", t.id))}
                onMove={(x, y) => update((b) => moveNote(b, "texts", t.id, x, y))}
                onSave={(text) => update((b) => editText(b, t.id, text, Date.now()))}
                onStyle={(patch) => update((b) => styleText(b, t.id, patch, Date.now()))}
                onRemove={() => deleteText(t.id)}
                onDropEmpty={() =>
                  update((b) => {
                    const next = { ...b.texts };
                    delete next[t.id];
                    return { ...b, texts: next };
                  })
                }
                moveLabel={where ? "Өөр газар зөөх" : "Folder руу зөөх"}
                onMoveTo={() => setMovePick({ kind: "texts", id: t.id })}
              />
            ))}

          {visiblePlain.filter((n) => full(`notes:${n.id}`)).map((n) => (
            <PlainNoteCard
              key={`n:${n.id}`}
              note={n}
              scale={vp.zoom}
              flash={flash === `notes:${n.id}`}
              autoEdit={editNoteId === n.id}
              onAutoEditDone={() => setEditNoteId(null)}
              menu={[
                doneItem("notes", n.id, n.done),
                colorItem("notes", n.id, n.color),
                moveItem("notes", n.id),
                hideItem("notes", n.id),
                deleteItem("notes", n.id),
              ]}
              onFront={() => update((b) => bringToFront(b, "notes", n.id))}
              onMove={(x, y) => update((b) => moveNote(b, "notes", n.id, x, y))}
              onSave={(text) => update((b) => editPlainNote(b, n.id, text, Date.now()))}
              onRemove={() => deleteNote("notes", n.id)}
              onDropEmpty={() =>
                update((b) => {
                  const next = { ...b.notes };
                  delete next[n.id];
                  return { ...b, notes: next };
                })
              }
            />
          ))}

          {visibleTables.filter((t) => full(`tables:${t.id}`)).map((t) => (
            <TableCard
              key={`x:${t.id}`}
              table={t}
              scale={vp.zoom}
              flash={flash === `tables:${t.id}`}
              renaming={renameTableId === t.id}
              onRenameStart={() => setRenameTableId(t.id)}
              onRename={(title) => {
                update((b) => renameTable(b, t.id, title, Date.now()));
                setRenameTableId(null);
              }}
              menu={[
                { label: "Нэр өөрчлөх", icon: <PencilIcon />, onSelect: () => setRenameTableId(t.id) },
                doneItem("tables", t.id, t.done),
                moveItem("tables", t.id),
                hideItem("tables", t.id),
                deleteItem("tables", t.id),
              ]}
              onFront={() => update((b) => bringToFront(b, "tables", t.id))}
              onMove={(x, y) => update((b) => moveNote(b, "tables", t.id, x, y))}
              onColumn={(ci, name) => update((b) => setColumn(b, t.id, ci, name, Date.now()))}
              onCell={(rowId, ci, value) => update((b) => setCell(b, t.id, rowId, ci, value, Date.now()))}
              onAddRow={(after) => update((b) => addRow(b, t.id, after, newId(), Date.now()))}
              onAddColumn={() => update((b) => addColumn(b, t.id, Date.now()))}
              onResize={(cols, rows) => update((b) => resizeTable(b, t.id, cols, rows, Date.now(), newId))}
              onColumnWidth={(ci, w) => update((b) => setColumnWidth(b, t.id, ci, w, Date.now()))}
              onFill={(ri, ci, dir, n) => {
                if (!board) return;
                const r = fillCells(board, t.id, ri, ci, dir, n, Date.now(), newId);
                setBoard(r.board);
                setUndo(r.removed);
              }}
              onPaste={(ri, ci, grid) => {
                if (!board) return;
                const r = pasteGrid(board, t.id, ri, ci, grid, Date.now(), newId);
                setBoard(r.board);
                setUndo(r.removed);
              }}
              onClear={(r1, c1, r2, c2, cut) => {
                if (!board) return;
                const r = clearCells(board, t.id, r1, c1, r2, c2, Date.now(), cut);
                if (!r.removed) return;
                setBoard(r.board);
                setUndo(r.removed);
              }}
              onRemoveRow={(rowId) => {
                if (!board) return;
                const r = removeRow(board, t.id, rowId, Date.now());
                setBoard(r.board);
                setUndo(r.removed);
              }}
              onRemoveColumn={(ci) => {
                if (!board) return;
                const r = removeColumn(board, t.id, ci, Date.now());
                setBoard(r.board);
                setUndo(r.removed);
              }}
            />
          ))}

          {board && (
            <PendingCard
              days={days}
              tags={tags}
              todayKey={todayKey}
              count={pending}
              position={cardPos}
              size={{ w: board.pendingCard.w, h: board.pendingCard.h }}
              z={board.pendingCard.z}
              scale={vp.zoom}
              onFront={() => update(bringCardToFront)}
              onMove={(x, y) => update((b) => moveCard(b, x, y))}
              onResize={(w, h) =>
                update((b) => {
                  const placed = b.pendingCard.x < 0 ? moveCard(b, cardPos.x, cardPos.y) : b;
                  return resizeCard(placed, w, h);
                })
              }
              onToggle={toggle}
              onReveal={(kind, id) => reveal(kind, id)}
              collapsed={!!board.pendingCard.collapsed}
              onCollapse={(c) => update((b) => setCardCollapsed(b, c))}
              title={folderItem ? folderItem.name : undefined}
            />
          )}
        </div>

        {isEmpty && (
          <div className="empty-hint">
            {folderItem ? (
              <>
                <strong>«{folderItem.name}» хоосон байна</strong>
                <span>Доорх талбарт бичээд Enter — «#{FOLDER_LIST_TAG}» жагсаалтад орно. #tag, #note, #table ч болно.</span>
              </>
            ) : (
              <>
                <strong>Өнөөдөр юу хийх вэ?</strong>
                <span>Доорх талбарт бичээд Enter. #ажил гэж эхэлбэл tag note, #table бол хүснэгт.</span>
              </>
            )}
          </div>
        )}

        {activeDoc && board?.docs[activeDoc.id] && (
          <DocToolbar
            editor={activeDoc.el}
            landscape={board.docs[activeDoc.id].orient === "landscape"}
            onDone={() => activeDoc.el.blur()}
            onExport={(kind) => void exportDocument(kind, activeDoc.id)}
            onOrient={(l) => update((b) => setDocOrient(b, activeDoc.id, l ? "landscape" : "portrait", Date.now()))}
            onPickImage={(range) => pickImage(activeDoc.el, range)}
            templates={tplList}
            tplMode={!!board.docs[activeDoc.id].tpl}
            onSaveAsTemplate={() => saveAsTemplate(activeDoc.id)}
            onManageTemplates={() => setTplPanel({})}
          />
        )}
        <input
          ref={imageInput}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp,image/heic"
          multiple
          hidden
          onChange={(e) => {
            const files = Array.from(e.currentTarget.files ?? []).filter((f) => f.type.startsWith("image/") || /\.(png|jpe?g|gif|webp|heic)$/i.test(f.name));
            if (files.length) void insertImages(files);
          }}
        />

        {folderItem && (
          <nav className="crumb" aria-label="Байршил" onPointerDown={(e) => e.stopPropagation()}>
            <button type="button" className="crumb-back" onClick={() => goTo(null)} title="Үндсэн board руу (⌘↑)">
              <BackIcon />
              Үндсэн board
            </button>
            <span className="crumb-sep">/</span>
            <span className="crumb-here">
              <FolderIcon />
              {folderItem.name}
            </span>
          </nav>
        )}

        <BoardMenu
          onDrawFrame={() => setDrawMode(true)}
          onCreateTable={() => createTable()}
          onCreateNote={() => createPlainNote()}
          onCreateDoc={() => createDoc()}
          onCreateText={() => createText()}
          onStickers={() => openStickers()}
          onTemplates={() => setTplPanel({})}
          onCreateFolder={where ? undefined : () => createFolder()}
          onConnect={() => {
            setSelectedLink(null);
            setDrawMode(false);
            setConnect({ from: null, to: null });
          }}
          onAbout={() => setShowHelp("about")}
          onPrivacy={() => setPrivacy(true)}
          onHelp={() => setShowHelp("features")}
          onHistory={() => setShowHistory(true)}
          theme={theme}
          onTheme={(t) => setMain((b) => (b ? setTheme(b, t) : b))}
        />

        {showHistory && history && (
          <div className="history-wrap" onPointerDown={(e) => e.stopPropagation()}>
            <HistoryPanel
              history={history}
              todayKey={todayKey}
              onRestore={restoreFromHistory}
              onClose={() => setShowHistory(false)}
            />
          </div>
        )}

        {connect && (
          <>
            <div
              className="draw-layer connect-layer"
              onPointerMove={(e) => {
                const box = boardRef.current?.getBoundingClientRect();
                if (box && connect.from) setConnect({ ...connect, to: toWorld(e.clientX - box.left, e.clientY - box.top) });
              }}
              onPointerDown={(e) => {
                // Давхаргын доорх note-ийг олно
                const hit = document
                  .elementsFromPoint(e.clientX, e.clientY)
                  .map((el) => (el as HTMLElement).closest<HTMLElement>("[data-key]"))
                  // Хүрээ, «Хийгдээгүй» картыг холбохгүй
                  .find((el) => el && !/^(frames|card):/.test(el.dataset.key!));
                if (!hit) return;
                const key = hit.dataset.key!;
                const i = key.indexOf(":");
                const end = { kind: key.slice(0, i), id: key.slice(i + 1) } as LinkEnd;
                if (!connect.from) {
                  setConnect({ from: end, to: null });
                  return;
                }
                if (connect.from.kind === end.kind && connect.from.id === end.id) return;
                const from = connect.from;
                update((b) => addLink(b, from, end, newId(), Date.now()));
                setConnect(null);
              }}
            />
            <div className="draw-hint" role="status">
              <span>{connect.from ? "Холбох note-оо сонгоно уу" : "Эхлэх note дээр дарна уу"}</span>
              <button type="button" onClick={() => setConnect(null)}>
                Болих
              </button>
            </div>
          </>
        )}

        {drawMode && (
          <>
            <div
              className="draw-layer"
              onPointerDown={onDrawDown}
              onPointerMove={onDrawMove}
              onPointerUp={onDrawUp}
              onPointerCancel={onDrawUp}
            />
            <div className="draw-hint" role="status">
              <span>Хүрээ зурахын тулд board дээр чирнэ үү</span>
              <button type="button" onClick={() => setDrawMode(false)}>
                Болих
              </button>
            </div>
          </>
        )}

        {board && <SearchBox ref={searchRef} scopes={searchScopes} todayKey={todayKey} onPick={pickSearch} />}

        <ZoomControl zoom={vp.zoom} onZoomIn={() => zoomStep(1)} onZoomOut={() => zoomStep(-1)} onReset={() => zoomBy(1 / vp.zoom)}>
          <MiniMap
            boxes={layout.list}
            viewport={vp}
            screen={size}
            onCenter={(x, y, smooth) => centerOn(x, y, smooth)}
            onFit={fit}
          />
        </ZoomControl>

        {notice && (
          <div className={`toast notice${undo ? " stacked" : ""}`} role="status" onPointerDown={(e) => e.stopPropagation()}>
            {notice.busy && <span className="spinner" aria-hidden="true" />}
            <span>{notice.text}</span>
          </div>
        )}

        {moved && !undo && (
          <div className="toast" role="status" onPointerDown={(e) => e.stopPropagation()}>
            <span>{moved.label}</span>
            {moved.to !== moved.from && (
              <button type="button" className="ghost" onClick={() => goTo(moved.to)}>
                Нээх
              </button>
            )}
            <button type="button" onClick={undoMove}>
              Буцаах
            </button>
          </div>
        )}

        {movePick && main && board && (
          <MovePicker
            what={(() => {
              const t = takeForMove(board, movePick.kind, movePick.id);
              return t ? movedName(movePick.kind, t.payload, movePick.id) : "";
            })()}
            options={[
              ...(where ? [{ id: null, name: "Үндсэн board" }] : []),
              ...Object.values(main.folders)
                .filter((f) => f.id !== where)
                .sort((a, b) => a.name.localeCompare(b.name, "mn"))
                .map((f) => ({ id: f.id as string | null, name: f.name, count: folderStats(f.id).notes })),
            ]}
            onPick={(id) => moveTo(movePick.kind, movePick.id, id)}
            onCreate={(name) => moveTo(movePick.kind, movePick.id, null, name)}
            onClose={() => setMovePick(null)}
          />
        )}

        {undo && (
          <div className="toast" role="status" onPointerDown={(e) => e.stopPropagation()}>
            <span>{removedLabel(undo)}</span>
            <button type="button" onClick={doUndo}>
              Буцаах
            </button>
          </div>
        )}

        <div className="chat-area" onPointerDown={(e) => e.stopPropagation()}>
          <ChatInput
            ref={chatRef}
            board={board}
            onSubmit={submit}
            onPasteTable={pasteTable}
            placeholder={folderItem ? `«${folderItem.name}»-д нэмэх   #tag · #note · #table` : undefined}
          />
        </div>

        <div ref={doneWrapRef} onPointerDown={(e) => e.stopPropagation()}>
          {showDone && board && (
            <DonePanel
              days={doneDays}
              hiddenTags={hiddenTags}
              hiddenTables={hiddenTables}
              hiddenNotes={hiddenPlain}
              hiddenDocs={hiddenDocs}
              todayKey={todayKey}
              onToggle={(dayId, itemId) => toggle("days", dayId, itemId)}
              onShow={(kind, id) => {
                update((b) => setHidden(b, kind, id, false, Date.now()));
                revealNext.current = { kind, id };
              }}
            />
          )}
          <button
            type="button"
            className="done-btn"
            aria-expanded={showDone}
            aria-label={`Дууссан ба нуусан: ${doneCount}`}
            onClick={() => setShowDone((v) => !v)}
          >
            <DoneIcon />
            <span>Дууссан</span>
            <span className="done-count">{doneCount}</span>
          </button>
        </div>
      </main>
      {showHelp && !privacy && <HelpPanel initialTab={showHelp} onClose={() => setShowHelp(false)} />}
      <StickerDefs />
      {showStickers && !privacy && board && (
        <StickerPicker
          zoom={vp.zoom}
          onPick={(kind) => placeSticker(kind)}
          onDrop={(kind, cx, cy) => {
            const r = boardRef.current?.getBoundingClientRect();
            if (!r) return;
            placeSticker(kind, toWorld(cx - r.left, cy - r.top));
          }}
          onClose={() => setShowStickers(false)}
        />
      )}
      {mapEdit && board?.maps[mapEdit] && !privacy && (
        <MapEditor
          map={board.maps[mapEdit]}
          onEdit={(patch) => update((b) => editMap(b, mapEdit, patch, Date.now()))}
          onToggle={(region) => update((b) => toggleVisited(b, mapEdit, region, Date.now()))}
          onAddPin={(pin) => update((b) => addPin(b, mapEdit, pin, Date.now()))}
          onEditPin={(pid, patch) => update((b) => editPin(b, mapEdit, pid, patch, Date.now()))}
          onRemovePin={(pid) => update((b) => removePin(b, mapEdit, pid, Date.now()))}
          onReorderPin={(pid, dir) => update((b) => reorderPin(b, mapEdit, pid, dir, Date.now()))}
          onClose={() => setMapEdit(null)}
        />
      )}
      {tplPanel && !privacy && templates && (
        <TemplatePanel
          templates={templates}
          assets={assets ?? {}}
          focusId={tplPanel.focus}
          renameFocus={tplPanel.rename}
          onChange={setTemplates}
          onUse={applyTemplate}
          onEdit={editTemplate}
          onClose={() => setTplPanel(null)}
        />
      )}
      {privacy && (
        <div className="privacy-shield" role="dialog" aria-label="Нууц горим">
          <div className="privacy-card">
            <LockIcon />
            <button type="button" onClick={() => setPrivacy(false)}>
              Нээх <kbd>⌘O</kbd>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
