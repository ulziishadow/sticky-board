import type { Store } from "@tauri-apps/plugin-store";
import { sanitize } from "./board";
import { sanitizeAssets, type Assets } from "./assets";
import { sanitizeHistory, type HistoryData } from "./history";
import { sanitizeTemplates, type TemplateStore } from "./templates";
import type { BoardData } from "./types";

/**
 * Хадгалалтын давхарга.
 *
 * 1-р шат: Mac дээр локал (Tauri store → board.json).
 * 2-р шат: энэ интерфэйсийг хэрэгжүүлсэн FirestoreStorage нэмээд App-д
 *          сольж залгахад л болно — UI, логик өөрчлөгдөхгүй.
 */
export interface BoardStorage {
  load(): Promise<BoardData | null>;
  save(data: BoardData): Promise<void>;
  /** Folder бүрийн доторх board (folder id → board) */
  loadFolders(): Promise<Record<string, BoardData>>;
  saveFolders(data: Record<string, BoardData>): Promise<void>;
  /** Сүүлийн 7 хоногийн үйлдлийн түүх (тусдаа файлд) */
  loadHistory(): Promise<HistoryData>;
  saveHistory(data: HistoryData): Promise<void>;
  /** Word хуудсанд оруулсан зургууд (тусдаа файлд — board-ийг хөнгөн байлгана) */
  loadAssets(): Promise<Assets>;
  saveAssets(data: Assets): Promise<void>;
  /** Хэрэглэгчийн Word загварууд */
  loadTemplates(): Promise<TemplateStore>;
  saveTemplates(data: TemplateStore): Promise<void>;
}

const KEY = "board";

export const isTauri = () =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/** ~/Library/Application Support/mn.stickyboard.app/board.json */
class TauriStorage implements BoardStorage {
  private storePromise: Promise<Store> | null = null;

  private async open(): Promise<Store> {
    const { load } = await import("@tauri-apps/plugin-store");
    return load("board.json", { autoSave: false, defaults: {} });
  }

  private store() {
    this.storePromise ??= this.open();
    return this.storePromise;
  }

  async load() {
    const store = await this.store();
    const raw = await store.get<unknown>(KEY);
    return raw ? sanitize(raw) : null;
  }

  async save(data: BoardData) {
    const store = await this.store();
    await store.set(KEY, data);
    await store.save();
  }

  /**
   * ~/Library/Application Support/mn.stickyboard.app/folders.json
   * Өмнө нь board.json-ийн «folders» түлхүүрт байсан. Тусад нь хадгалснаар үндсэн board хадгалах бүрд
   * бүх folder-ийн агуулгыг дахин бичихгүй (их өгөгдөлтэй үед хурдан).
   */
  private foldersPromise: Promise<Store> | null = null;
  private async foldersStore() {
    this.foldersPromise ??= import("@tauri-apps/plugin-store").then(({ load }) =>
      load("folders.json", { autoSave: false, defaults: {} }),
    );
    return this.foldersPromise;
  }

  async loadFolders() {
    const fs = await this.foldersStore();
    const own = await fs.get<unknown>("folders");
    if (own) return sanitizeFolders(own);
    // Хуучин хувилбараас: board.json дотроос уншина (дараагийн хадгалалтаар folders.json руу шилжинэ)
    const store = await this.store();
    return sanitizeFolders(await store.get<unknown>("folders"));
  }

  async saveFolders(data: Record<string, BoardData>) {
    const fs = await this.foldersStore();
    await fs.set("folders", data);
    await fs.save();
    // folders.json амжилттай бичигдсэний дараа л board.json-оос хуучин хуулбарыг хасна
    const store = await this.store();
    if (await store.has("folders")) {
      await store.delete("folders");
      await store.save();
    }
  }

  /** ~/Library/Application Support/mn.stickyboard.app/history.json */
  private historyPromise: Promise<Store> | null = null;
  private async history() {
    this.historyPromise ??= import("@tauri-apps/plugin-store").then(({ load }) =>
      load("history.json", { autoSave: false, defaults: {} }),
    );
    return this.historyPromise;
  }

  async loadHistory() {
    const store = await this.history();
    return sanitizeHistory(await store.get<unknown>("history"), Date.now());
  }

  async saveHistory(data: HistoryData) {
    const store = await this.history();
    await store.set("history", data);
    await store.save();
  }

  /** ~/Library/Application Support/mn.stickyboard.app/assets.json */
  private assetsPromise: Promise<Store> | null = null;
  private async assets() {
    this.assetsPromise ??= import("@tauri-apps/plugin-store").then(({ load }) =>
      load("assets.json", { autoSave: false, defaults: {} }),
    );
    return this.assetsPromise;
  }

  async loadAssets() {
    const store = await this.assets();
    return sanitizeAssets(await store.get<unknown>("assets"));
  }

  async saveAssets(data: Assets) {
    const store = await this.assets();
    await store.set("assets", data);
    await store.save();
  }

  /** ~/Library/Application Support/mn.stickyboard.app/templates.json */
  private templatesPromise: Promise<Store> | null = null;
  private async templates() {
    this.templatesPromise ??= import("@tauri-apps/plugin-store").then(({ load }) =>
      load("templates.json", { autoSave: false, defaults: {} }),
    );
    return this.templatesPromise;
  }

  async loadTemplates() {
    const store = await this.templates();
    return sanitizeTemplates(await store.get<unknown>("templates"));
  }

  async saveTemplates(data: TemplateStore) {
    const store = await this.templates();
    await store.set("templates", data);
    await store.save();
  }
}

/** Браузерт `npm run dev`-ээр нээхэд (Tauri-гүй) */
class LocalStorageStorage implements BoardStorage {
  async load() {
    try {
      const raw = window.localStorage.getItem("sticky-board");
      return raw ? sanitize(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  }

  async save(data: BoardData) {
    try {
      window.localStorage.setItem("sticky-board", JSON.stringify(data));
    } catch {
      /* хувийн цонх гэх мэт үед хадгалахгүй */
    }
  }

  async loadFolders() {
    try {
      const raw = window.localStorage.getItem("sticky-board-folders");
      return sanitizeFolders(raw ? JSON.parse(raw) : null);
    } catch {
      return {};
    }
  }

  async saveFolders(data: Record<string, BoardData>) {
    try {
      window.localStorage.setItem("sticky-board-folders", JSON.stringify(data));
    } catch {
      /* хадгалахгүй */
    }
  }

  async loadHistory() {
    try {
      const raw = window.localStorage.getItem("sticky-board-history");
      return sanitizeHistory(raw ? JSON.parse(raw) : null, Date.now());
    } catch {
      return sanitizeHistory(null, Date.now());
    }
  }

  async saveHistory(data: HistoryData) {
    try {
      window.localStorage.setItem("sticky-board-history", JSON.stringify(data));
    } catch {
      /* багтахгүй бол хадгалахгүй */
    }
  }

  async loadAssets() {
    try {
      const raw = window.localStorage.getItem("sticky-board-assets");
      return sanitizeAssets(raw ? JSON.parse(raw) : null);
    } catch {
      return {};
    }
  }

  async saveAssets(data: Assets) {
    try {
      window.localStorage.setItem("sticky-board-assets", JSON.stringify(data));
    } catch {
      /* багтахгүй бол хадгалахгүй */
    }
  }

  async loadTemplates() {
    try {
      const raw = window.localStorage.getItem("sticky-board-templates");
      return sanitizeTemplates(raw ? JSON.parse(raw) : null);
    } catch {
      return {};
    }
  }

  async saveTemplates(data: TemplateStore) {
    try {
      window.localStorage.setItem("sticky-board-templates", JSON.stringify(data));
    } catch {
      /* багтахгүй бол хадгалахгүй */
    }
  }
}

/** Folder-уудын board: өдрийн note тэнд байхгүй, folder дотор folder байхгүй */
function sanitizeFolders(raw: unknown): Record<string, BoardData> {
  const out: Record<string, BoardData> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    const b = sanitize(v);
    out[id] = { ...b, days: {}, folders: {}, theme: undefined };
  }
  return out;
}

export function createStorage(): BoardStorage {
  return isTauri() ? new TauriStorage() : new LocalStorageStorage();
}
